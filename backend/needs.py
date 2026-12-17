"""Cover-need engine: Net Needs (default) and Human Life Value. Every line item is traceable."""
from decimal import ROUND_CEILING, Decimal

from .data_loader import store
from .pricing import inr
from .eligibility import existing_individual, income

EXTRA_DEFAULTS = {"expense_horizon_years": 15}
AS_OF_YEAR = 2026  # reference_assumptions as_of_date / profile_date year


def assumptions(overrides=None):
    a = {**store().assumptions, **EXTRA_DEFAULTS}
    a.update({k: v for k, v in (overrides or {}).items() if k in a and v is not None})
    return a


def pct(x):
    return Decimal(str(x)) / 100


def rupees(x):
    return int(Decimal(x).quantize(Decimal(1)))


def pv_growing(first_payment, growth, discount, years):
    """PV of `years` yearly payments starting now, growing at `growth`, discounted at `discount`."""
    total, f = Decimal(0), Decimal(first_payment)
    for t in range(int(years)):
        total += f * (1 + growth) ** t / (1 + discount) ** t
    return total


def round_up(x, step):
    step = Decimal(step)
    return int((Decimal(x) / step).to_integral_value(ROUND_CEILING) * step) if x > 0 else 0


def _goal_item(g, a, year):
    yrs = max(g["target_year"] - year, 0)
    infl = pct(a["education_inflation_pct_pa"] if g["goal_type"] == "child_education" else a["general_inflation_pct_pa"])
    future = Decimal(g["target_amount_today_inr"]) * (1 + infl) ** yrs
    today_value = future / (1 + pct(a["post_tax_return_on_payout_pct_pa"])) ** yrs
    label = g["goal_type"].replace("_", " ").capitalize()
    return {"label": f"{label} ({g['beneficiary'].replace('_', ' ')}, {g['target_year']})", "amount": rupees(today_value),
            "detail": f"₹{inr(g['target_amount_today_inr'])} today grows to ₹{inr(rupees(future))} by {g['target_year']} at {float(infl * 100):g}% inflation; "
                      f"setting aside ₹{inr(rupees(today_value))} now covers it.", "kind": "goal"}


def net_needs(person, a, count_employer, include_retirement):
    year = AS_OF_YEAR
    needs, offsets, notes = [], [], []
    for l in person.get("liabilities") or []:
        if l["outstanding_principal_inr"]:
            needs.append({"label": f"{l['loan_type'].capitalize()} loan", "amount": l["outstanding_principal_inr"], "kind": "loan",
                          "detail": "Paid off in full so the family isn't left with EMIs."})
    monthly = Decimal(person.get("monthly_household_expenses_inr") or 0)
    share_left = 1 - pct(a["household_expense_share_of_deceased_pct"])
    yearly = monthly * 12 * share_left
    horizon = int(a["expense_horizon_years"])
    living = pv_growing(yearly, pct(a["general_inflation_pct_pa"]), pct(a["post_tax_return_on_payout_pct_pa"]), horizon)
    if living:
        needs.append({"label": f"Family living costs for {horizon} years", "amount": rupees(living), "kind": "living",
                      "detail": f"₹{inr(rupees(monthly))}/month less the {a['household_expense_share_of_deceased_pct']}% that stops, "
                                f"rising {a['general_inflation_pct_pa']}% a year, with the payout earning {a['post_tax_return_on_payout_pct_pa']}%."})
    for g in person.get("goals") or []:
        if g["goal_type"] == "retirement":
            notes.append("Your own retirement goal isn't counted: life cover replaces income for the family, not your pension.")
            continue
        needs.append(_goal_item(g, a, year))
    emerg = monthly * int(a["emergency_fund_months"])
    if emerg:
        needs.append({"label": f"Emergency fund ({a['emergency_fund_months']} months)", "amount": rupees(emerg), "kind": "buffer",
                      "detail": "A cushion for the first difficult months."})
    needs.append({"label": "Final expenses", "amount": int(a["final_expenses_inr"]), "kind": "buffer",
                  "detail": "Funeral, legal and paperwork costs."})

    sav = person.get("savings_and_investments") or {}
    for key, label in (("liquid_savings_inr", "Bank savings & FDs"), ("market_investments_inr", "Mutual funds & shares")):
        if sav.get(key):
            offsets.append({"label": label, "amount": int(sav[key]), "kind": "asset"})
    if include_retirement and sav.get("retirement_savings_inr"):
        offsets.append({"label": "Retirement savings (EPF/PPF/NPS)", "amount": int(sav["retirement_savings_inr"]), "kind": "asset"})
    gross = sum(n["amount"] for n in needs)
    assets = sum(o["amount"] for o in offsets)
    return needs, offsets, notes, max(gross - assets, 0)


def human_life_value(person, a):
    age, ret = person["age"], int(a["retirement_age"])
    inc = income(person)
    years = max(ret - age, 0)
    notes = []
    if inc == 0:
        base = Decimal(a["homemaker_services_value_annual_inr"])
        notes.append(f"No income of your own, so we value the work you do at home: ₹{inr(rupees(base))} a year.")
        label = "Value of your work at home"
    else:
        base = Decimal(inc) * (1 - pct(a["self_consumption_share_of_income_pct"]))
        label = "Income your family would lose"
    hlv = pv_growing(base, pct(a["default_income_growth_pct_pa"]), pct(a["post_tax_return_on_payout_pct_pa"]), years)
    if not years:
        notes.append(f"At {age} you're past the assumed earning age of {ret}, so Human Life Value is zero.")
    item = {"label": f"{label} until age {ret}", "amount": rupees(hlv), "kind": "income",
            "detail": f"₹{inr(rupees(base))} a year after the {a['self_consumption_share_of_income_pct']}% you'd spend on yourself, "
                      f"growing {a['default_income_growth_pct_pa']}% for {years} years, discounted at {a['post_tax_return_on_payout_pct_pa']}%."}
    return [item], [], notes, rupees(hlv)


def calculate(person, method="net_needs", overrides=None, count_employer=None, include_retirement=None):
    a = assumptions(overrides)
    count_employer = a["count_employer_group_cover"] if count_employer is None else count_employer
    include_retirement = a["count_retirement_savings_as_available_assets"] if include_retirement is None else include_retirement
    if method == "hlv":
        needs, offsets, notes, recommended = human_life_value(person, a)
    else:
        needs, offsets, notes, recommended = net_needs(person, a, count_employer, include_retirement)

    cover = person.get("existing_life_cover") or {}
    existing = [{"label": "Your own policies", "amount": existing_individual(person)}]
    if count_employer:
        existing.append({"label": "Employer group cover", "amount": int(cover.get("employer_group_inr") or 0)})
    elif cover.get("employer_group_inr"):
        notes.append("Employer cover isn't counted: it usually ends when you change jobs.")
    existing_total = sum(e["amount"] for e in existing)
    gap = round_up(max(recommended - existing_total, 0), a["cover_rounding_inr"])
    return {
        "method": method, "needs": needs, "offsets": offsets, "existing": existing,
        "gross_need": sum(n["amount"] for n in needs), "assets": sum(o["amount"] for o in offsets),
        "recommended_cover": recommended, "existing_cover": existing_total, "gap": gap,
        "well_covered": gap == 0, "notes": notes, "assumptions": a,
        "toggles": {"count_employer": count_employer, "include_retirement": include_retirement},
        "timeline": timeline(person, existing_total, gap),
    }


def timeline(person, existing_total, gap, cover_until=60):
    """Key ages (adapted to the person) with what the family would have, with and without new cover."""
    age = person["age"]
    pts = sorted({age, *[x for x in (age + 5, 45, 60, 85) if x > age]})[:4]
    kids = [c["age"] for c in (person.get("dependents") or {}).get("children") or []]
    loans = person.get("liabilities") or []
    out, prev = [], age
    for p in pts:
        yrs, prev_yrs = p - age, prev - age
        events = [f"Child {i + 1} turns {k + yrs}" for i, k in enumerate(kids) if 0 < yrs and k + yrs <= 25][:2]
        events += [f"{l['loan_type'].capitalize()} loan paid off" for l in loans
                   if prev_yrs * 12 < l["remaining_tenure_months"] <= yrs * 12]
        out.append({"age": p, "events": events or (["Today"] if p == age else []),
                    "without_policy": existing_total,
                    "with_policy": existing_total + (gap if p < max(cover_until, age + 1) else 0)})
        prev = p
    return out
