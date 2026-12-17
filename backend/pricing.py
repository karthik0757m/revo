"""Premium engine: README section 6.1 (non-linked) and 6.2 (ULIP premium side).

All money is Decimal. Base and each rider instalment are rounded separately, ROUND_HALF_UP.
Every failure raises QuoteError with a plain-English reason; a combination that prices is valid.
"""
import re
from decimal import ROUND_HALF_UP, Decimal

from .data_loader import D, store

ONE_K = Decimal(1000)
MODES = ("annual", "half_yearly", "quarterly", "monthly")
ULIP_DIVISOR = {"annual": 1, "half_yearly": 2, "quarterly": 4, "monthly": 12}  # README 6.2: no loading
RIDER_AGE_COLS = [(18, 30), (31, 40), (41, 50), (51, 60), (61, 65)]


class QuoteError(ValueError):
    pass


def inr(n) -> str:
    """Indian digit grouping: 11000000 -> '1,10,00,000'."""
    s = str(int(n))
    neg, s = s.startswith("-"), s.lstrip("-")
    head, tail = s[:-3], s[-3:]
    while len(head) > 2:
        tail, head = head[-2:] + "," + tail, head[:-2]
    return ("-" if neg else "") + (head + "," + tail if head else tail)


def rupees(x: Decimal) -> int:
    return int(x.quantize(Decimal(1), rounding=ROUND_HALF_UP))


def allowed_terms(product, age):
    """Policy terms the product allows for this entry age (maturity-age rule applied)."""
    spec = product["allowed_policy_terms"]
    if spec.startswith("to_age_"):
        terms = [int(spec[7:]) - age]
    elif "-" in spec:
        lo, hi = map(int, spec.split("-"))
        terms = list(range(lo, hi + 1))
    else:
        terms = [int(t) for t in spec.split(";")]
    return [t for t in terms if t > 0 and age + t <= product["max_maturity_age"]]


def options(product):
    return product["premium_payment_options"].split(";")


def band_factor(product, sa):
    for b in product["sa_band_factors"]:
        if b["min_sa_inr"] <= sa and (b["max_sa_inr"] is None or sa <= b["max_sa_inr"]):
            return D(b["factor"])
    raise QuoteError(f"₹{inr(sa)} is outside every cover band of {product['product_name']}.")


def check_sa(product, sa):
    lo, hi, step = product["min_sum_assured_inr"], product["max_sum_assured_inr"], product["sum_assured_step_inr"]
    if sa < lo or sa > hi:
        raise QuoteError(f"{product['product_name']} offers cover from ₹{inr(lo)} to ₹{inr(hi)}.")
    if sa % step:
        raise QuoteError(f"Cover must be in steps of ₹{inr(step)}.")


def rider_rate(rider, age):
    for (lo, hi) in RIDER_AGE_COLS:
        if lo <= age <= hi:
            v = rider[f"rate_entry_age_{lo}_{hi}"]
            return Decimal(v) if v != "" else None
    return None


def price_riders(product, riders, age, smoker, base_sa, base_annual, ppt, option, divisor_or_factor):
    """riders: [{'rider_id', 'sa'}]. base_annual is the cap basis (ULIP: annualised premium).
    divisor_or_factor: callable(annual Decimal) -> instalment Decimal."""
    if not riders:
        return []
    if option == "single":
        raise QuoteError("Riders can't be added to a single-pay policy.")
    st = store()
    out, by_cat = [], {}
    for r in riders:
        rid = r["rider_id"]
        rd = st.riders.get(rid)
        if rd is None or rid not in (product["riders_allowed"] or []):
            raise QuoteError(f"Rider {rid} is not available on {product['product_name']}.")
        name = rd["rider_name"]
        if not int(rd["min_entry_age"]) <= age <= int(rd["max_entry_age"]):
            raise QuoteError(f"{name} is for entry ages {rd['min_entry_age']}–{rd['max_entry_age']}.")
        rate = rider_rate(rd, age)
        if rate is None:
            raise QuoteError(f"{name} is not offered at age {age}.")
        basis = rd["rate_basis"]
        rider_sa = int(r.get("sa") or 0)
        if basis == "per_1000_rider_sa":
            lo, hi, pct = int(rd["min_rider_sa_inr"]), int(rd["max_rider_sa_inr"]), int(rd["max_rider_sa_pct_of_base_sa"])
            cap = min(hi, base_sa * pct // 100)
            if rider_sa < lo or rider_sa > cap:
                raise QuoteError(f"{name}: cover must be between ₹{inr(lo)} and ₹{inr(cap)}.")
            annual = rate * Decimal(rider_sa) / ONE_K
        elif basis == "pct_of_base_annual_premium":
            if age + ppt > 70:
                raise QuoteError(f"{name} needs premiums to end by age 70 (you'd pay until {age + ppt}).")
            annual = rate / 100 * base_annual
            rider_sa = 0
        else:  # included_free
            annual = Decimal(0)
        if smoker == "smoker":
            annual *= Decimal(rd["smoker_multiplier"])
        cat = rd["rider_category"]
        if cat != "built_in":
            by_cat.setdefault(cat, [Decimal(0), Decimal(rd["max_premium_pct_of_base_premium"])])[0] += annual
        out.append({"rider_id": rid, "rider_name": name, "category": cat, "sa": rider_sa,
                    "annual_premium": rupees(annual), "instalment": rupees(divisor_or_factor(annual)), "_annual": annual})
    for cat, (total, pct) in by_cat.items():
        if total > base_annual * pct / 100:
            raise QuoteError(f"Riders in the '{cat}' group would cost more than {pct}% of the base premium.")
    for o in out:
        o.pop("_annual")
    return out


def quote(product_id, age, gender, smoker, sa, term, option, mode="monthly", riders=()):
    """Non-linked quote (README 6.1). For ULIPs use ulip_quote."""
    st = store()
    p = st.products.get(product_id)
    if p is None:
        raise QuoteError("Unknown product.")
    if p["product_type"] == "ULIP":
        raise QuoteError("ULIPs are priced from the premium you choose; use ulip_quote.")
    if option not in options(p):
        raise QuoteError(f"{p['product_name']} offers {', '.join(options(p))} payment only.")
    check_sa(p, sa)
    hit = st.rates.get((product_id, option, age, term, gender, smoker))
    if hit is None:
        raise QuoteError(f"{p['product_name']} isn't available for age {age} with a {term}-year term and {option.replace('_', ' ')} payment.")
    rate, ppt = hit
    base_annual = rate * Decimal(sa) / ONE_K * band_factor(p, sa)

    if option == "single":
        mode, factor = "single", Decimal(1)
    else:
        if mode not in p["premium_modes"].split(";"):
            raise QuoteError(f"Payment mode {mode} isn't offered.")
        factor = D(p[f"modal_factor_{mode}"])

    rider_rows = price_riders(p, list(riders), age, smoker, sa, base_annual, ppt, option, lambda a: a * factor)
    base_inst = rupees(base_annual * factor)
    total = base_inst + sum(r["instalment"] for r in rider_rows)
    per_year = 1 if mode == "single" else {"annual": 1, "half_yearly": 2, "quarterly": 4, "monthly": 12}[mode]
    return {
        "product_id": product_id, "product_name": p["product_name"], "product_type": p["product_type"],
        "sum_assured": sa, "policy_term": term, "premium_paying_term": ppt, "option": option, "mode": mode,
        "rate_per_1000": str(rate), "band_factor": str(band_factor(p, sa)),
        "base_annual_premium": rupees(base_annual), "base_instalment": base_inst,
        "riders": rider_rows, "total_instalment": total,
        "annualised_total": total * per_year,
    }


def _rule_min_term(product, option):
    """'limited_10 needs policy term >= 15' -> 15 for limited_10 (ULIP rules only; rate table encodes the rest)."""
    m = re.search(rf"{option} needs policy term >= (\d+)", product["premium_payment_rules"] or "")
    return int(m.group(1)) if m else 0


def ulip_sa_multiples(product, age):
    key = "entry_age_upto_44" if age <= 44 else "entry_age_45_plus"
    return product["sa_multiple_of_annual_premium"][key]


def ulip_quote(product_id, age, gender, smoker, annual_premium, multiple, term, option, mode="annual", riders=()):
    st = store()
    p = st.products.get(product_id)
    if p is None or p["product_type"] != "ULIP":
        raise QuoteError("Not a ULIP.")
    if not p["min_entry_age"] <= age <= p["max_entry_age"]:
        raise QuoteError(f"{p['product_name']} is for entry ages {p['min_entry_age']}–{p['max_entry_age']}.")
    if option not in options(p):
        raise QuoteError(f"{p['product_name']} offers {', '.join(options(p))} payment only.")
    if term not in allowed_terms(p, age):
        raise QuoteError(f"A {term}-year term isn't available at age {age}.")
    ppt = 1 if option == "single" else term if option == "regular" else int(option.split("_")[1])
    if option.startswith("limited_") and (term < _rule_min_term(p, option) or ppt >= term):
        raise QuoteError(f"{option.replace('_', ' ')} needs a longer policy term.")
    lo, hi = p["min_annual_premium_inr"], p["max_annual_premium_inr"]
    if not lo <= annual_premium <= hi:
        raise QuoteError(f"Premium must be between ₹{inr(lo)} and ₹{inr(hi)} a year.")
    mults = ulip_sa_multiples(p, age)
    if D(multiple) not in [D(m) for m in mults]:
        raise QuoteError(f"Cover multiple must be one of {mults}.")
    sa = rupees(Decimal(annual_premium) * D(multiple))
    if option == "single":
        mode, div = "single", Decimal(1)
    else:
        if mode not in p["premium_modes"].split(";"):
            raise QuoteError(f"Payment mode {mode} isn't offered.")
        div = Decimal(ULIP_DIVISOR[mode])
    prem = Decimal(annual_premium)
    rider_rows = price_riders(p, list(riders), age, smoker, sa, prem, ppt, option, lambda a: a / div)
    base_inst = rupees(prem / div)
    return {
        "product_id": product_id, "product_name": p["product_name"], "product_type": "ULIP",
        "sum_assured": sa, "annual_premium": annual_premium, "multiple": multiple,
        "policy_term": term, "premium_paying_term": ppt, "option": option, "mode": mode,
        "base_instalment": base_inst, "riders": rider_rows,
        "total_instalment": base_inst + sum(r["instalment"] for r in rider_rows),
    }
