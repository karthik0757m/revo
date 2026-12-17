"""Quick-test personas, found by querying the dataset (not hard-coded IDs), plus the labelled custom 'Arjun'."""
from functools import lru_cache

from .data_loader import store
from .needs import calculate

ARJUN = {
    "profile_id": "CUSTOM-ARJUN", "full_name": "Arjun (demo persona)", "custom": True,
    "custom_note": "Custom demo persona, not from the dataset. No profile in customer_profiles.json matches him closely.",
    "age": 32, "gender": "male", "city": "Hyderabad", "city_tier": 1, "residency_status": "resident",
    "country_of_residence": "India", "marital_status": "married", "employment_type": "salaried_private",
    "occupation": "Software engineer", "annual_income_inr": 1_800_000, "expected_income_growth_pct": 8.0,
    "monthly_household_expenses_inr": 55_000,
    "dependents": {"spouse": {"age": 30, "working": False, "annual_income_inr": 0}, "children": [{"age": 2}], "parents": []},
    "liabilities": [{"loan_type": "home", "outstanding_principal_inr": 4_500_000, "remaining_tenure_months": 216,
                     "interest_rate_pct": 8.5, "emi_inr": 40_500}],
    "existing_life_cover": {"employer_group_inr": 3_000_000, "individual_inr": 0},
    "savings_and_investments": {"liquid_savings_inr": 300_000, "market_investments_inr": 400_000, "retirement_savings_inr": 600_000},
    "goals": [{"goal_id": "ARJ-1", "goal_type": "child_education", "beneficiary": "child_1",
               "target_amount_today_inr": 2_500_000, "target_year": 2042, "priority": "high"}],
    "health": {"smoker_status": "non_smoker", "bmi": 24.0, "conditions": []},
    "preferences": {"risk_appetite": "medium", "monthly_premium_budget_inr": 2500, "preferred_policy_term_years": None,
                    "preferred_language": "Telugu"},
    "profile_date": "2026-10-01",
}


@lru_cache(maxsize=1)
def quick_test():
    P = list(store().profiles.values())
    pick = {}
    pick["Homemaker"] = next(p for p in P if p["employment_type"] == "homemaker")
    pick["NRI"] = next(p for p in P if p["residency_status"] == "nri")
    pick["High earner / HNI"] = max(P, key=lambda p: p["annual_income_inr"])
    pick["Gig worker"] = min((p for p in P if p["employment_type"] == "gig_or_contract"), key=lambda p: p["annual_income_inr"])
    over = [(p["existing_life_cover"]["individual_inr"] - calculate(p)["recommended_cover"], p) for p in P if calculate(p)["gap"] == 0]
    pick["Over-insured"] = max(over, key=lambda x: x[0])[1]
    pick["Over-age"] = max(P, key=lambda p: p["age"])
    out = [{"label": "Arjun (custom demo)", "profile_id": ARJUN["profile_id"], "custom": True}]
    out += [{"label": k, "profile_id": v["profile_id"], "custom": False, "name": v["full_name"]} for k, v in pick.items()]
    return out


def get_profile(pid):
    return ARJUN if pid == ARJUN["profile_id"] else store().profiles.get(pid)
