"""Advisor matching, slot calendar and bookings. All date logic is relative to DEMO_DATE, never the system clock."""
import json
import os
import threading
from datetime import date, datetime, time
from pathlib import Path

from .data_loader import store

DEMO_DATE = date.fromisoformat(os.environ.get("DEMO_DATE", "2026-10-26"))
HOLIDAYS = {date(2026, 11, 8)}  # Diwali
BOOKINGS = Path(os.environ.get("BOOKINGS_FILE", Path(__file__).resolve().parent.parent / "state" / "bookings.json"))
_lock = threading.Lock()
DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def needed_specialisations(person, basket=()):
    deps = person.get("dependents") or {}
    tags = {"term_protection"}
    if deps.get("children"):
        tags.add("child_planning")
    if any(l["loan_type"] == "home" for l in person.get("liabilities") or []):
        tags.add("home_loan_protection")
    if person.get("residency_status") == "nri":
        tags.add("nri_clients")
    emp = person.get("employment_type")
    if emp == "homemaker":
        tags.add("women_and_homemakers")
    if emp in ("gig_or_contract", "self_employed_professional"):
        tags.add("gig_and_self_employed")
    if emp == "business_owner":
        tags.add("business_owners")
    if (person.get("annual_income_inr") or 0) >= 5_000_000:
        tags.add("high_net_worth")
    if person["age"] >= 55 or emp == "retired":
        tags.add("senior_citizens")
    if not (person.get("existing_life_cover") or {}).get("individual_inr"):
        tags.add("first_time_buyers")
    for b in basket:
        t = b.get("product_type")
        if t == "ULIP":
            tags.add("ulip_and_investments")
        elif t == "Endowment":
            tags.add("endowment_and_savings")
        elif t == "Whole Life":
            tags.add("whole_life_and_legacy")
    return tags


def rank(person, basket=()):
    lang = (person.get("preferences") or {}).get("preferred_language")
    want = needed_specialisations(person, basket)
    out = []
    for a in store().advisors:
        langs, specs = a["languages"].split(";"), a["specialisations"].split(";")
        matched = [s for s in specs if s in want]
        out.append({**a, "languages": langs, "specialisations": specs, "consultation_modes": a["consultation_modes"].split(";"),
                    "speaks_your_language": lang in langs, "matched_specialisations": matched,
                    "match_score": (2 if lang in langs else 0) + len(matched)})
    return sorted(out, key=lambda a: (-a["match_score"], -a["rating"], -a["review_count"]))


def _works(adv, dt):
    days = {"Mon-Fri": DAYS[:5], "Mon-Sat": DAYS[:6], "Tue-Sun": DAYS[1:]}[adv["working_days"]]
    if DAYS[dt.weekday()] not in days or dt.date() in HOLIDAYS:
        return False
    t = dt.time()
    if not time.fromisoformat(adv["shift_start"]) <= t < time.fromisoformat(adv["shift_end"]):
        return False
    lo, hi = adv["lunch_break"].split("-")
    return not time.fromisoformat(lo) <= t < time.fromisoformat(hi)


def load_bookings():
    return json.loads(BOOKINGS.read_text(encoding="utf-8")) if BOOKINGS.exists() else []


def available_slots(advisor_id, demo_date=None):
    demo = demo_date or DEMO_DATE
    adv = next((a for a in store().advisors if a["advisor_id"] == advisor_id), None)
    if adv is None:
        return {}
    taken = {b["slot_id"] for b in load_bookings()}
    days = {}
    for s in store().slots:
        if s["advisor_id"] != advisor_id or s["status"] != "available" or s["slot_id"] in taken:
            continue
        start = datetime.fromisoformat(s["slot_start"])
        if start.date() < demo or not _works(adv, start):
            continue
        days.setdefault(start.date().isoformat(), []).append(
            {"slot_id": s["slot_id"], "start": s["slot_start"], "end": s["slot_end"], "time": start.strftime("%H:%M")})
    return dict(sorted(days.items()))


class BookingError(ValueError):
    pass


def book(slot_id, mode, customer, case_summary):
    slot = next((s for s in store().slots if s["slot_id"] == slot_id), None)
    if slot is None:
        raise BookingError("That slot doesn't exist.")
    adv = next(a for a in store().advisors if a["advisor_id"] == slot["advisor_id"])
    if mode not in adv["consultation_modes"].split(";"):
        raise BookingError(f"{adv['advisor_name']} doesn't offer {mode} consultations.")
    with _lock:
        free = available_slots(slot["advisor_id"])
        if not any(x["slot_id"] == slot_id for day in free.values() for x in day):
            raise BookingError("Sorry, that slot has just been taken. Please pick another.")
        bookings = load_bookings()
        rec = {"booking_id": f"BKG-{len(bookings) + 1:05d}", "slot_id": slot_id, "advisor_id": adv["advisor_id"],
               "advisor_name": adv["advisor_name"], "start": slot["slot_start"], "end": slot["slot_end"],
               "mode": mode, "customer": customer, "case_summary": case_summary}
        bookings.append(rec)
        BOOKINGS.parent.mkdir(parents=True, exist_ok=True)
        BOOKINGS.write_text(json.dumps(bookings, indent=1, ensure_ascii=False), encoding="utf-8")
    return rec
