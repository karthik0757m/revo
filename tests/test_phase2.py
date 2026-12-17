import pytest
from fastapi.testclient import TestClient

from backend import advisors
from backend.api import app
from backend.data_loader import store
from backend.eligibility import basket_check
from backend.needs import calculate
from backend.personas import ARJUN, quick_test
from backend.recommend import band_edge_alerts, combo, max_cover_for_budget, recommend
from backend.ulip import illustrate

client = TestClient(app)
P = store().profiles


@pytest.fixture(autouse=True)
def temp_bookings(tmp_path, monkeypatch):
    monkeypatch.setattr(advisors, "BOOKINGS", tmp_path / "b.json")


# ---------- needs ----------
def test_net_needs_traces_to_total():
    n = calculate(ARJUN)
    assert n["gross_need"] == sum(x["amount"] for x in n["needs"])
    assert n["recommended_cover"] == n["gross_need"] - n["assets"]
    assert n["gap"] % 500_000 == 0 and n["gap"] >= n["recommended_cover"] - n["existing_cover"]


def test_toggles_move_gap():
    with_emp = calculate(ARJUN, count_employer=True)["gap"]
    without = calculate(ARJUN, count_employer=False)["gap"]
    assert without - with_emp >= 2_500_000          # 30 L employer cover, rounded to 5 L steps
    p = P["CUS-06ISGGSQ"]                             # has retirement savings
    assert calculate(p, include_retirement=True)["assets"] > calculate(p, include_retirement=False)["assets"]


def test_assumption_override():
    assert calculate(ARJUN, overrides={"expense_horizon_years": 25})["gross_need"] > calculate(ARJUN)["gross_need"]


def test_hlv_zero_past_retirement_and_homemaker():
    old = {**ARJUN, "age": 62}
    assert calculate(old, "hlv")["recommended_cover"] == 0
    hm = P["CUS-2AA1GQGY"]
    assert calculate(hm, "hlv")["recommended_cover"] > 0   # valued via homemaker services


# ---------- recommend ----------
def test_well_covered_pushes_nothing():
    pid = next(q["profile_id"] for q in quick_test() if q["label"] == "Over-insured")
    r = recommend(P[pid], calculate(P[pid])["gap"])
    assert r["well_covered"] and r["basket"] == []


def test_every_recommendation_is_valid_for_all_profiles():
    for p in list(P.values()) + [ARJUN]:
        for method in ("net_needs", "hlv"):
            r = recommend(p, calculate(p, method)["gap"])
            ids = {e["product_id"] for e in r["eligible"]}
            items = [{"product_id": b["product_id"], "sum_assured": b["sum_assured"]} for b in r["basket"]]
            assert all(i["product_id"] in ids for i in items)
            assert basket_check(p, items) == []


def test_budget_first():
    q = max_cover_for_budget(ARJUN, "PRD-X4CBUF", 28, "regular", "monthly", 1000)
    assert q["total_instalment"] <= 1000
    from backend.recommend import try_quote
    nxt = try_quote(ARJUN, "PRD-X4CBUF", q["sum_assured"] + 100_000, 28, "regular")
    assert nxt is None or nxt["total_instalment"] > 1000


def test_band_edge_alert_is_computed():
    a = band_edge_alerts(ARJUN, "PRD-X4CBUF", 4_900_000, 28, "regular")
    assert a and a[0]["to_sa"] == 5_000_000 and a[0]["new_instalment"] <= a[0]["current_instalment"]


def test_combo_only_when_needed_and_respects_cap():
    assert combo(ARJUN, 10_000_000) is None
    hni = P["CUS-0LUEI349"]
    c = combo(hni, 300_000_000)
    assert len(c["items"]) >= 2 and c["basket_ok"]
    capped = combo(P["CUS-FX75RPSZ"], 300_000_000)
    assert capped is None or capped["cap_is_limit"] or capped["covered"] <= capped["income_cap_room"]


# ---------- ULIP ----------
def test_ulip_projection():
    ill = illustrate("PRD-UPERQ6", 30, "male", "non_smoker", 60000, 10, 20, "regular", "FND-VNJ5TV")
    lo, hi = ill["scenarios"]
    assert lo["gross_return_pct"] == 4 and hi["gross_return_pct"] == 8
    assert hi["maturity_value"] > lo["maturity_value"] > 0
    assert all(r["locked_in"] == (r["year"] <= 5) for r in lo["rows"])
    assert all(r["death_benefit"] >= 600000 for r in lo["rows"])
    assert lo["charges"]["mortality"] > 0 and lo["charges"]["admin"] == 45 * 12 * 10   # Varnex Wealth: ₹45/month for years 1-10


# ---------- API + advisors ----------
def test_api_benchmark_quote():
    body = {"person": {"age": 30, "gender": "male", "annual_income_inr": 1_500_000, "health": {"smoker_status": "non_smoker"}},
            "product_id": "PRD-X4CBUF", "sum_assured": 10_000_000, "term": 30, "option": "regular", "mode": "monthly",
            "riders": [{"rider_id": "RDR-LUR23D", "sa": 5_000_000}]}
    r = client.post("/api/quote", json=body)
    assert r.status_code == 200 and r.json()["total_instalment"] == 1045


def test_api_rejects_invalid_combo():
    body = {"person": {"age": 30, "gender": "male", "annual_income_inr": 1_500_000},
            "product_id": "PRD-X4CBUF", "sum_assured": 10_000_000, "term": 60, "option": "regular"}
    assert client.post("/api/quote", json=body).status_code == 422


def test_api_rejects_over_cap():
    body = {"person": {"age": 30, "gender": "male", "annual_income_inr": 300_000},
            "product_id": "PRD-X4CBUF", "sum_assured": 10_000_000, "term": 30, "option": "regular"}
    assert client.post("/api/quote", json=body).status_code == 422   # 25 x 3 L = 75 L cap


def test_advisor_ranking_language_first():
    ranked = advisors.rank(ARJUN)
    assert "Telugu" in ranked[0]["languages"]


def test_slots_and_booking_flow():
    adv = advisors.rank(ARJUN)[0]
    days = client.get("/api/slots", params={"advisor_id": adv["advisor_id"]}).json()["days"]
    assert days and min(days) >= "2026-10-26" and "2026-11-08" not in days
    slot = next(iter(days.values()))[0]
    mode = adv["consultation_modes"][0]
    ok = client.post("/api/bookings", json={"slot_id": slot["slot_id"], "mode": mode, "customer": {"name": "Arjun"}})
    assert ok.status_code == 200
    again = client.post("/api/bookings", json={"slot_id": slot["slot_id"], "mode": mode, "customer": {"name": "X"}})
    assert again.status_code == 409


def test_booking_rejects_unsupported_mode():
    adv = next(a for a in store().advisors if "phone" not in a["consultation_modes"])
    slot = next(s for s in store().slots if s["advisor_id"] == adv["advisor_id"] and s["status"] == "available")
    r = client.post("/api/bookings", json={"slot_id": slot["slot_id"], "mode": "phone", "customer": {}})
    assert r.status_code == 409


def test_booked_slots_never_offered():
    booked = {s["slot_id"] for s in store().slots if s["status"] == "booked"}
    for a in store().advisors:
        for day in advisors.available_slots(a["advisor_id"]).values():
            assert not booked & {s["slot_id"] for s in day}


def test_quick_test_personas():
    labels = {q["label"] for q in quick_test()}
    assert {"Homemaker", "NRI", "High earner / HNI", "Gig worker", "Over-insured", "Over-age"} <= labels


def test_glossary_endpoint():
    g = client.get("/api/glossary").json()
    assert "Rider" in g and "Sum assured (SA), or cover" in g
    assert not any("*" in v for v in g.values())
