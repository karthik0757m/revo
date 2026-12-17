"""Phase 4 audit: every profile through the real HTTP API, plus boundary cases."""
import copy

import pytest
from fastapi.testclient import TestClient

from backend import advisors
from backend.api import app
from backend.data_loader import store
from backend.personas import ARJUN

client = TestClient(app)
PEOPLE = list(store().profiles.values()) + [ARJUN]


@pytest.fixture(autouse=True)
def temp_bookings(tmp_path, monkeypatch):
    monkeypatch.setattr(advisors, "BOOKINGS", tmp_path / "b.json")


def journey(person):
    ok = lambda r: (r.status_code == 200) or pytest.fail(f"{person.get('profile_id')}: {r.status_code} {r.text[:200]}")
    for method in ("net_needs", "hlv"):
        n = client.post("/api/calculate-needs", json={"person": person, "method": method})
        ok(n)
        n = n.json()
        assert n["gap"] >= 0 and (n["gap"] == 0) == n["well_covered"]
        rec = client.post("/api/recommend", json={"person": person, "gap": n["gap"]})
        ok(rec)
        rec = rec.json()
        if n["gap"] == 0:
            assert rec["basket"] == []
        others = [{"product_id": b["product_id"], "sum_assured": b["sum_assured"]} for b in rec["basket"]]
        for b in rec["basket"]:   # every recommended item re-prices identically via /api/quote
            rest = [o for o in others if o["product_id"] != b["product_id"]]
            if b["product_type"] == "ULIP":
                body = {"person": person, "product_id": b["product_id"], "annual_premium": b["annual_premium"], "multiple": b["multiple"],
                        "term": b["policy_term"], "option": b["option"], "mode": b["mode"], "other_items": rest}
                ok(client.post("/api/ulip-projection", json={**{k: body[k] for k in ("person", "product_id", "annual_premium", "multiple", "term", "option")},
                                                              "fund_id": store().products[b["product_id"]]["ulip_fund_ids"][0]}))
            else:
                body = {"person": person, "product_id": b["product_id"], "sum_assured": b["sum_assured"], "term": b["policy_term"],
                        "option": b["option"], "mode": b["mode"], "other_items": rest}
            q = client.post("/api/quote", json=body)
            ok(q)
            assert q.json()["total_instalment"] == b["total_instalment"]
    ranked = client.post("/api/advisors/rank", json={"person": person, "basket": rec["basket"]})
    ok(ranked)


@pytest.mark.parametrize("person", PEOPLE, ids=[p["profile_id"] for p in PEOPLE])
def test_every_profile_end_to_end(person):
    journey(person)


def _variant(**changes):
    p = copy.deepcopy(ARJUN)
    for k, v in changes.items():
        p[k] = v
    return p


@pytest.mark.parametrize("age", [18, 21, 55, 60, 64, 65, 66, 75, 99])
def test_age_boundaries(age):
    journey(_variant(age=age))


def test_zero_income_no_spouse_gets_nothing_offered():
    p = _variant(annual_income_inr=0, employment_type="homemaker")
    p["dependents"] = {**p["dependents"], "spouse": None}
    journey(p)
    n = client.post("/api/calculate-needs", json={"person": p}).json()
    rec = client.post("/api/recommend", json={"person": p, "gap": n["gap"]}).json()
    assert rec["basket"] == [] and rec["eligible"] == []


def test_blank_optional_fields():
    p = _variant(goals=[], liabilities=[], dependents={"spouse": None, "children": [], "parents": []})
    p["health"] = {"smoker_status": "non_smoker", "bmi": None, "conditions": []}
    p["preferences"] = {**p["preferences"], "preferred_policy_term_years": None, "monthly_premium_budget_inr": 0}
    journey(p)


def test_zero_gap_profiles_exist_and_push_nothing():
    zero = [p for p in PEOPLE if client.post("/api/calculate-needs", json={"person": p}).json()["gap"] == 0]
    assert zero
