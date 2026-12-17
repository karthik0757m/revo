"""ULIP benefit illustration (README 6.2 simplification). Illustrations at 4%/8% gross, not forecasts."""
from decimal import Decimal

from .data_loader import store
from .pricing import QuoteError, rupees, ulip_quote


def _band(schedule, year, key):
    for b in schedule:
        if b["from_year"] <= year and (b["to_year"] is None or year <= b["to_year"]):
            return Decimal(str(b[key]))
    return Decimal(0)


def project(product_id, age, gender, smoker, annual_premium, multiple, term, option, fund_id, gross_pct):
    st = store()
    q = ulip_quote(product_id, age, gender, smoker, annual_premium, multiple, term, option, "annual")
    p = st.products[product_id]
    if fund_id not in p["ulip_fund_ids"]:
        raise QuoteError("That fund isn't offered on this plan.")
    fund_meta = st.funds[fund_id]
    ch = p["ulip_charges"]
    sa, ppt, prem = Decimal(q["sum_assured"]), q["premium_paying_term"], Decimal(annual_premium)
    net = Decimal(str(gross_pct)) / 100 - Decimal(str(fund_meta["fmc_pct_pa"])) / 100
    monthly_growth = (1 + net) ** (Decimal(1) / 12)

    fund = paid = Decimal(0)
    rows = []
    tot = {"allocation": Decimal(0), "admin": Decimal(0), "mortality": Decimal(0), "fmc": Decimal(0)}
    for year in range(1, term + 1):
        attained = age + year - 1
        if year <= ppt:   # shortcut: whole annualised premium credited at the start of each paying year
            alloc = prem * _band(ch["premium_allocation_charge_pct"], year, "pct") / 100
            fund += prem - alloc
            paid += prem
            tot["allocation"] += alloc
        admin = _band(ch["policy_admin_charge_inr_per_month"], year, "inr")
        rate = st.mortality[(min(attained, 99), gender, smoker)]
        for _ in range(12):
            db = max(sa, fund, paid * Decimal("1.05"))
            sar = max(db - fund, Decimal(0))
            mort = rate / 12 * sar / 1000
            fund -= admin + mort
            tot["admin"] += admin
            tot["mortality"] += mort
            before = fund
            fund = max(fund, Decimal(0)) * monthly_growth
            # FMC shown as the gap between gross and net growth (charged through NAV)
            tot["fmc"] += max(before, Decimal(0)) * ((1 + Decimal(str(gross_pct)) / 100) ** (Decimal(1) / 12) - monthly_growth)
        db = max(sa, fund, paid * Decimal("1.05"))
        rows.append({"year": year, "age": attained + 1, "premiums_paid": rupees(paid), "fund_value": rupees(fund),
                     "death_benefit": rupees(db), "sum_at_risk": rupees(max(db - fund, Decimal(0))),
                     "locked_in": year <= (p["lock_in_years"] or 0)})
    return {"gross_return_pct": gross_pct, "fund": fund_meta["fund_name"], "fmc_pct": fund_meta["fmc_pct_pa"],
            "sum_assured": q["sum_assured"], "rows": rows, "maturity_value": rows[-1]["fund_value"],
            "charges": {k: rupees(v) for k, v in tot.items()}, "lock_in_years": p["lock_in_years"]}


def illustrate(product_id, age, gender, smoker, annual_premium, multiple, term, option, fund_id, scenarios=None):
    scenarios = scenarios or store().assumptions["benefit_illustration_gross_returns_pct"]
    return {"label": "Illustration at assumed returns, not a forecast or guarantee.",
            "scenarios": [project(product_id, age, gender, smoker, annual_premium, multiple, term, option, fund_id, g)
                          for g in scenarios]}
