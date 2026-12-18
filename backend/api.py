"""HTTP layer only: validation and wiring. All maths lives in the engine modules."""
import re
import os
import json
import urllib.request
import urllib.error
from pathlib import Path
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import advisors, life_timeline, needs, recommend, ulip
from .chatbot import ask_gemini
from .data_loader import store
from .eligibility import basket_check, headroom, smoker
from .personas import get_profile, quick_test
from .pricing import QuoteError, quote, ulip_quote

app = FastAPI(title="revo")
WEB = Path(__file__).resolve().parent.parent / "web" / "dist"


class Person(BaseModel):
    """Same shape as customer_profiles.json; extra keys pass through."""
    model_config = {"extra": "allow"}
    age: int = Field(ge=18, le=99)
    gender: Literal["male", "female"]
    annual_income_inr: int = Field(ge=0)
    residency_status: Literal["resident", "nri"] = "resident"


class NeedsReq(BaseModel):
    person: Person
    method: Literal["net_needs", "hlv"] = "net_needs"
    assumptions: dict = {}
    count_employer: Optional[bool] = None
    include_retirement: Optional[bool] = None


class RecReq(BaseModel):
    person: Person
    gap: int = Field(ge=0)
    budget: Optional[int] = Field(default=None, ge=0)
    mode: Literal["annual", "half_yearly", "quarterly", "monthly"] = "monthly"


class Rider(BaseModel):
    rider_id: str
    sa: int = 0


class QuoteReq(BaseModel):
    person: Person
    product_id: str
    sum_assured: Optional[int] = None
    annual_premium: Optional[int] = None
    multiple: Optional[float] = None
    term: int
    option: str
    mode: str = "monthly"
    riders: list[Rider] = []
    budget: Optional[int] = None
    other_items: list[dict] = []


class UlipReq(BaseModel):
    person: Person
    product_id: str
    annual_premium: int
    multiple: float
    term: int
    option: str
    fund_id: str


class BookReq(BaseModel):
    slot_id: str
    mode: Literal["video", "chat", "phone"]
    customer: dict
    case_summary: dict = {}


class ChatReq(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[dict] = []


class TTSReq(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    language: Literal[
        "en-IN",
        "hi-IN",
        "te-IN",
        "ta-IN",
        "kn-IN",
        "ml-IN",
        "bn-IN",
        "mr-IN",
        "gu-IN",
        "pa-IN"
    ]


def _p(m: BaseModel):
    return m.model_dump()


@app.post("/api/calculate-needs")
def calc_needs(r: NeedsReq):
    return needs.calculate(
        _p(r.person), r.method, r.assumptions,
        r.count_employer, r.include_retirement
    )


class TimelineReq(BaseModel):
    person: Person
    basket: list[dict] = []
    assumptions: dict = {}


@app.post("/api/life-timeline")
def do_life_timeline(r: TimelineReq):
    return life_timeline.build(_p(r.person), r.basket, r.assumptions)


@app.post("/api/recommend")
def do_recommend(r: RecReq):
    return recommend.recommend(_p(r.person), r.gap, r.budget, r.mode)


@app.post("/api/quote")
def do_quote(r: QuoteReq):
    p = _p(r.person)
    riders = [x.model_dump() for x in r.riders]
    prod = store().products.get(r.product_id)

    if prod is None:
        raise HTTPException(404, "Unknown product")

    try:
        if prod["product_type"] == "ULIP":
            q = ulip_quote(
                r.product_id, p["age"], p["gender"], smoker(p),
                r.annual_premium or 0, r.multiple or 0,
                r.term, r.option, r.mode, riders
            )
            alerts = []
        else:
            if r.budget is not None:
                q = recommend.max_cover_for_budget(
                    p, r.product_id, r.term, r.option,
                    r.mode, r.budget, riders
                )
                if q is None:
                    raise QuoteError(
                        f"No cover on this plan fits ₹{r.budget:,}."
                    )
            else:
                q = quote(
                    r.product_id, p["age"], p["gender"], smoker(p),
                    r.sum_assured or 0, r.term, r.option, r.mode, riders
                )

            alerts = recommend.band_edge_alerts(
                p, r.product_id, q["sum_assured"],
                r.term, r.option, r.mode, riders, r.other_items
            )

    except QuoteError as e:
        raise HTTPException(422, str(e))

    caps = basket_check(
        p,
        r.other_items + [{
            "product_id": r.product_id,
            "sum_assured": q["sum_assured"]
        }]
    )

    if caps:
        raise HTTPException(422, " ".join(caps))

    max_sa = None

    if prod["product_type"] != "ULIP":
        room = headroom(
            p, [r.product_id] + [i["product_id"] for i in r.other_items]
        ) - sum(i["sum_assured"] for i in r.other_items)

        step = prod["sum_assured_step_inr"]
        max_sa = max(
            min(prod["max_sum_assured_inr"], room) // step * step,
            prod["min_sum_assured_inr"]
        )

    return {
        **q,
        "band_alerts": alerts,
        "max_sa": max_sa,
        "min_sa": prod.get("min_sum_assured_inr"),
        "step": prod.get("sum_assured_step_inr"),
        "exclusions": prod["key_exclusions"],
        "options": (
            recommend.priceable(p, r.product_id)
            if prod["product_type"] != "ULIP" else None
        )
    }


class OptionsReq(BaseModel):
    person: Person
    product_id: str


@app.post("/api/options")
def options(r: OptionsReq):
    """Payment options and terms that exist in the rate table for this person."""
    p = _p(r.person)

    if r.product_id not in store().products:
        raise HTTPException(404, "Unknown product")

    return {"options": recommend.priceable(p, r.product_id)}


@app.post("/api/ulip-projection")
def ulip_projection(r: UlipReq):
    p = _p(r.person)

    try:
        return ulip.illustrate(
            r.product_id, p["age"], p["gender"], smoker(p),
            r.annual_premium, r.multiple, r.term,
            r.option, r.fund_id
        )
    except QuoteError as e:
        raise HTTPException(422, str(e))


@app.get("/api/profiles")
def profiles():
    return {
        "quick_test": quick_test(),
        "profiles": [
            {
                "profile_id": k,
                "full_name": v["full_name"],
                "age": v["age"],
                "occupation": v["occupation"]
            }
            for k, v in store().profiles.items()
        ]
    }


@app.get("/api/profiles/{pid}")
def profile(pid: str):
    p = get_profile(pid)

    if p is None:
        raise HTTPException(404, "Unknown profile")

    return p


@app.get("/api/products")
def products():
    return {
        "products": list(store().products.values()),
        "riders": list(store().riders.values()),
        "funds": list(store().funds.values())
    }


@app.get("/api/assumptions")
def get_assumptions():
    return {
        "values": needs.assumptions(),
        "meanings": store().assumption_meanings
    }


@app.get("/api/glossary")
def glossary():
    out = {}

    for m in re.finditer(
        r"^\s*- \*\*(.+?):\*\*\s*(.+)$",
        store().glossary,
        re.M
    ):
        first = re.split(
            r"(?<=[.!?])\s",
            re.sub(r"\*\*\[IRDAI\]\*\*\s*", "", m.group(2))
        )[0]
        first = first.replace("*", "")
        out[m.group(1)] = first[:1].upper() + first[1:]

    return out


@app.get("/api/advisors")
def get_advisors(profile_id: Optional[str] = None, language: Optional[str] = None):
    person = get_profile(profile_id) if profile_id else None
    person = person or {
        "age": 30,
        "preferences": {"preferred_language": language}
    }

    if language:
        person = {
            **person,
            "preferences": {
                **(person.get("preferences") or {}),
                "preferred_language": language
            }
        }

    return advisors.rank(person)


@app.post("/api/advisors/rank")
def rank_advisors(body: dict):
    return advisors.rank(body["person"], body.get("basket", []))


@app.get("/api/slots")
def get_slots(advisor_id: str):
    return {
        "demo_date": advisors.DEMO_DATE.isoformat(),
        "days": advisors.available_slots(advisor_id)
    }


@app.post("/api/bookings")
def create_booking(r: BookReq):
    try:
        return advisors.book(
            r.slot_id, r.mode, r.customer, r.case_summary
        )
    except advisors.BookingError as e:
        raise HTTPException(409, str(e))


@app.post("/api/chat")
def chat(r: ChatReq):
    try:
        answer = ask_gemini(r.message, r.history)

        if not answer:
            raise HTTPException(
                status_code=502,
                detail="Gemini returned an empty response."
            )

        return {"reply": answer}

    except RuntimeError as e:
        print("GEMINI CONFIG ERROR:", repr(e), flush=True)
        raise HTTPException(status_code=503, detail=str(e))

    except HTTPException:
        raise

    except Exception as e:
        print("GEMINI ERROR:", repr(e), flush=True)
        raise HTTPException(
            status_code=502,
            detail="AI service is temporarily unavailable. Please try again."
        )


@app.post("/api/tts")
def generate_speech(r: TTSReq):
    api_key = os.getenv("GOOGLE_TTS_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Google TTS API key is not configured."
        )

    url = (
        "https://texttospeech.googleapis.com/v1/text:synthesize"
        f"?key={api_key}"
    )

    voice_names = {
        "ta-IN": "ta-IN-Standard-A",
        "kn-IN": "kn-IN-Standard-A"
    }

    voice = {
        "languageCode": r.language
    }

    if r.language in voice_names:
        voice["name"] = voice_names[r.language]

    payload = {
        "input": {
            "text": r.text
        },
        "voice": voice,
        "audioConfig": {
            "audioEncoding": "MP3",
            "speakingRate": 0.95
        }
    }

    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST"
    )

    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            result = json.loads(response.read().decode("utf-8"))

        return {
            "audioContent": result["audioContent"]
        }

    except urllib.error.HTTPError as e:
        print("GOOGLE TTS ERROR:", e.read().decode(), flush=True)
        raise HTTPException(
            status_code=502,
            detail="Voice generation failed."
        )

    except Exception as e:
        print("TTS ERROR:", repr(e), flush=True)
        raise HTTPException(
            status_code=502,
            detail="Unable to generate speech."
        )


# The React site (web/dist, built by npm run build in web/).
# Every non-API path returns index.html.
if (WEB / "index.html").exists():
    app.mount(
        "/assets",
        StaticFiles(directory=WEB / "assets"),
        name="assets"
    )

    @app.get("/{path:path}", include_in_schema=False)
    def site(path: str):
        if path == "api" or path.startswith("api/"):
            raise HTTPException(404, "Not found")

        f = (WEB / path).resolve()

        if path and f.is_file() and WEB.resolve() in f.parents:
            return FileResponse(f)

        return FileResponse(
            WEB / "index.html",
            headers={"cache-control": "no-cache"}
        )
