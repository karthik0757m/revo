"""Life timeline scrubber engine (backend/life_timeline.py) and its endpoint."""
from fastapi.testclient import TestClient

from backend.api import app
from backend.data_loader import store
from backend.life_timeline import build, loan_balance
from backend.needs import calculate
from backend.personas import ARJUN
from backend.recommend import recommend

LOAN = {"loan_type": "home", "outstanding_principal_inr": 4500000, "remaining_tenure_months": 216,
        "interest_rate_pct": 8.5, "emi_inr": 40500}


def test_loan_balance_amortises_to_zero():
    assert loan_balance(LOAN, 0) == 4500000
    bals = [loan_balance(LOAN, m) for m in range(0, 217, 12)]
    assert all(a > b for a, b in zip(bals, bals[1:-1]))  # falls every year
    assert loan_balance(LOAN, 216) == 0 and loan_balance(LOAN, 300) == 0


def test_arjun_milestones_and_snapshots():
    basket = recommend(ARJUN, calculate(ARJUN)["gap"], 2500)["basket"]
    t = build(ARJUN, basket)
    assert (t["start"], t["end"]) == (32, 85) and len(t["snapshots"]) == 54
    by_kind = {m["kind"]: m["age"] for m in t["milestones"]}
    assert by_kind == {"today": 32, "goal": 48, "loan": 50, "child": 55, "retire": 60, "horizon": 85}
    snap = {s["age"]: s for s in t["snapshots"]}
    assert snap[32]["liabilities"] == 4500000 and snap[50]["liabilities"] == 0
    assert snap[47]["goals_funded"] == 0 and snap[48]["goals_funded"] == 2500000
    assert snap[54]["dependents"] == 2 and snap[55]["dependents"] == 1 and snap[85]["dependents"] == 0
    # employer ₹30 L + term ₹1.1 Cr + child plan ₹2.5 L; everything has ended by retirement
    assert snap[32]["cover"] == 3000000 + 11000000 + 250000 and snap[60]["cover"] == 0


def test_whole_life_extends_to_99_and_ulip_adds_lock_in():
    wl = build(ARJUN, [{"product_name": "WL", "product_type": "Whole Life", "sum_assured": 1000000, "policy_term": 67}])
    # term = 99 - entry age: covered through 98, matures (pays out) at 99
    assert wl["end"] == 99 and wl["snapshots"][-2]["cover"] == 1000000 and wl["snapshots"][-1]["cover"] == 0
    u = build(ARJUN, [{"product_name": "U", "product_type": "ULIP", "sum_assured": 600000, "policy_term": 15}])
    assert any(m["kind"] == "ulip" and m["age"] == 37 for m in u["milestones"])


def test_every_profile_builds():
    for p in store().profiles.values():
        t = build(p)
        assert t["snapshots"][0]["age"] == p["age"] and t["snapshots"][-1]["age"] == t["end"]
        liab = [s["liabilities"] for s in t["snapshots"]]
        assert all(a >= b for a, b in zip(liab, liab[1:])) and liab[-1] == 0


def test_endpoint():
    r = TestClient(app).post("/api/life-timeline", json={"person": ARJUN, "basket": []})
    assert r.status_code == 200 and r.json()["milestones"][0]["kind"] == "today"
