"""Year-by-year life protection timeline for the Step 2 scrubber.

One snapshot per age from today to 85 (99 when a Whole Life plan is in the basket), plus milestones.
The front end only reads these rows while the user scrubs, so there is no maths in the browser.
"""
from .needs import AS_OF_YEAR, assumptions
from .pricing import inr

CHILD_INDEPENDENT_AT = 25
HORIZON = 85          # support horizon for spouse and parents (life expectancy)
WHOLE_LIFE_HORIZON = 99
ULIP_LOCK_IN_YEARS = 5
GOAL_NAMES = {"child_education": "higher education", "child_marriage": "wedding", "retirement": "retirement fund",
              "home_purchase": "home purchase", "wealth_creation": "wealth goal"}


def loan_balance(loan, months):
    """Outstanding principal after `months` more EMIs (standard amortisation; zero once the tenure ends)."""
    n_left = int(loan.get("remaining_tenure_months") or 0)
    p = float(loan.get("outstanding_principal_inr") or 0)
    if months >= n_left or p <= 0:
        return 0
    r = float(loan.get("interest_rate_pct") or 0) / 1200
    if r == 0:
        return round(p * (1 - months / n_left))
    emi = float(loan.get("emi_inr") or 0) or p * r / (1 - (1 + r) ** -n_left)
    bal = p * (1 + r) ** months - emi * ((1 + r) ** months - 1) / r
    return max(0, round(bal))


def _goal_age(person, g):
    return person["age"] + int(g["target_year"]) - AS_OF_YEAR


def _cover_items(person, basket, retire):
    """(label, amount, last age covered, kind) for existing cover and each recommended plan."""
    age = person["age"]
    ex = person.get("existing_life_cover") or {}
    items = []
    if ex.get("employer_group_inr"):
        # group cover lasts while employed
        items.append(("Employer group cover", int(ex["employer_group_inr"]), retire - 1, "existing"))
    if ex.get("individual_inr"):
        # shortcut: the profile has no end date for existing individual policies, so assume they run to retirement
        items.append(("Your existing policy", int(ex["individual_inr"]), retire - 1, "existing"))
    for b in basket or []:
        items.append((b["product_name"], int(b["sum_assured"]), age + int(b["policy_term"]) - 1, b.get("product_type", "")))
    return items


def build(person, basket=(), overrides=None):
    a = assumptions(overrides)
    age, retire = person["age"], int(a["retirement_age"])
    basket = list(basket or [])
    end = WHOLE_LIFE_HORIZON if any(b.get("product_type") == "Whole Life" for b in basket) else HORIZON
    end = max(end, age + 1)
    dep = person.get("dependents") or {}
    spouse, kids, parents = dep.get("spouse"), dep.get("children") or [], dep.get("parents") or []
    loans = person.get("liabilities") or []
    goals = sorted(person.get("goals") or [], key=lambda g: int(g["target_year"]))
    covers = _cover_items(person, basket, retire)

    def snapshot(x):
        yrs = x - age
        active_kids = [i for i, c in enumerate(kids) if c["age"] + yrs < CHILD_INDEPENDENT_AT]
        active_parents = [p for p in parents if p.get("age") is not None and p["age"] + yrs < HORIZON]
        live = [(lbl, amt, kind) for lbl, amt, last, kind in covers if x <= last]
        return {
            "age": x,
            "year": AS_OF_YEAR + yrs,
            "liabilities": sum(loan_balance(l, yrs * 12) for l in loans),
            "dependents": (1 if spouse and x < HORIZON else 0) + len(active_kids) + len(active_parents),
            "goals_funded": sum(int(g['target_amount_today_inr']) for g in goals if _goal_age(person, g) <= x),
            "cover": sum(amt for _, amt, _ in live),
            "covers": [{"label": lbl, "amount": amt, "kind": kind} for lbl, amt, kind in live],
        }

    ms = [{"age": age, "kind": "today", "title": "Today",
           "detail": "Your policy starts and the family's protection gap is closed from day one."}]
    if any(b.get("product_type") == "ULIP" for b in basket) and age + ULIP_LOCK_IN_YEARS <= end:
        ms.append({"age": age + ULIP_LOCK_IN_YEARS, "kind": "ulip", "title": "ULIP lock-in ends",
                   "detail": "5-year lock-in complete; tax-free partial withdrawals unlocked."})
    for l in loans:
        n = int(l.get("remaining_tenure_months") or 0)
        if n > 0:
            paid_at = age + -(-n // 12)  # ceil to the age the last EMI falls in
            if paid_at <= end:
                ms.append({"age": paid_at, "kind": "loan", "title": f"{l['loan_type'].capitalize()} loan paid off",
                           "detail": f"₹{inr(int(l.get('outstanding_principal_inr') or 0))} of debt is cleared; the family no longer needs cover for it."})
    for i, c in enumerate(kids):
        at = age + CHILD_INDEPENDENT_AT - c["age"]
        if age < at <= end:
            ms.append({"age": at, "kind": "child", "title": f"Child {i + 1} turns {CHILD_INDEPENDENT_AT}",
                       "detail": "Usually financially independent from here, so one fewer dependent to support."})
    for g in goals:
        at = _goal_age(person, g)
        if age <= at <= end:
            who = g.get("beneficiary", "")
            whose = f"Child {who.split('_')[1]}'s " if who.startswith("child_") else ""
            ms.append({"age": at, "kind": "goal", "title": f"{whose}{GOAL_NAMES.get(g['goal_type'], g['goal_type'].replace('_', ' '))}".strip().capitalize(),
                       "detail": f"Target of ₹{inr(int(g['target_amount_today_inr']))} in today's money, due in {g['target_year']}."})
    if age < retire <= end:
        ending = [lbl for lbl, _, last, kind in covers if last < retire and kind in ("Term Life", "existing")]
        lasting = [lbl for lbl, _, last, kind in covers if last >= retire]
        ms.append({"age": retire, "kind": "retire", "title": "Retirement",
                   "detail": "Active income stops. " + (f"Ending around now: {', '.join(ending)}. " if ending else "")
                             + (f"Still running: {', '.join(lasting)}." if lasting else "No life cover runs past this age.")})
    if age < HORIZON <= end:
        ms.append({"age": HORIZON, "kind": "horizon", "title": "Life expectancy",
                   "detail": "The support horizon for your spouse and dependents is reached."})
    ms.sort(key=lambda m: (m["age"], m["kind"] != "today"))
    return {"start": age, "end": end, "milestones": ms, "snapshots": [snapshot(x) for x in range(age, end + 1)]}
