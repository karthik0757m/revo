"""Loads every data file into memory once. Money-relevant numbers are kept as Decimal."""
import json
from decimal import Decimal
from functools import lru_cache
from pathlib import Path

import pandas as pd

DATA = Path(__file__).resolve().parent.parent / "data"
DOCS = Path(__file__).resolve().parent.parent / "docs"


def D(x):
    """Decimal from a JSON/CSV number without float noise (0.0875 -> Decimal('0.0875'))."""
    return None if x is None or (isinstance(x, float) and pd.isna(x)) else Decimal(str(x))


class Store:
    def __init__(self):
        self.products = {p["product_id"]: p for p in json.load(open(DATA / "products.json", encoding="utf-8"))}

        rates = pd.read_csv(DATA / "premium_rates.csv", dtype={"rate_per_1000_sa_inr": str})
        # (product, option, age, term, gender, smoker) -> (rate per 1000, premium paying term)
        self.rates = {
            (r.product_id, r.premium_payment_option, int(r.entry_age), int(r.policy_term_years), r.gender, r.smoker_status):
                (Decimal(r.rate_per_1000_sa_inr), int(r.premium_paying_term_years))
            for r in rates.itertuples(index=False)
        }

        riders = pd.read_csv(DATA / "riders.csv", dtype=str, keep_default_na=False)
        self.riders = {r["rider_id"]: r for r in riders.to_dict("records")}

        self.funds = {f["fund_id"]: f for f in pd.read_csv(DATA / "ulip_funds.csv").to_dict("records")}

        mort = pd.read_csv(DATA / "ulip_mortality_charges.csv", dtype={"annual_rate_per_1000_sum_at_risk_inr": str})
        self.mortality = {(int(m.attained_age), m.gender, m.smoker_status): Decimal(m.annual_rate_per_1000_sum_at_risk_inr)
                          for m in mort.itertuples(index=False)}

        self.profiles = {p["profile_id"]: p for p in json.load(open(DATA / "customer_profiles.json", encoding="utf-8"))}
        raw = json.load(open(DATA / "reference_assumptions.json", encoding="utf-8"))
        self.assumptions = {k: v["value"] for k, v in raw["assumptions"].items()}
        self.assumption_meanings = {k: v["meaning"] for k, v in raw["assumptions"].items()}

        self.advisors = pd.read_csv(DATA / "advisors.csv").to_dict("records")
        self.slots = pd.read_csv(DATA / "advisor_slots.csv").to_dict("records")
        self.glossary = (DOCS / "glossary.md").read_text(encoding="utf-8")


@lru_cache(maxsize=1)
def store() -> Store:
    return Store()
