"""Customer-level rules (README 6.3). A person is a dict shaped like customer_profiles.json."""
from .data_loader import store
from .pricing import inr
from .pricing import allowed_terms, ulip_sa_multiples

NON_TERM = ("Whole Life", "Endowment", "ULIP")


def income(person):
    return int(person.get("annual_income_inr") or 0)


def spouse(person):
    return (person.get("dependents") or {}).get("spouse") or None


def spouse_income(person):
    s = spouse(person)
    return int(s.get("annual_income_inr") or 0) if s and s.get("working") else 0


def existing_individual(person):
    return int((person.get("existing_life_cover") or {}).get("individual_inr") or 0)


def smoker(person):
    return (person.get("health") or {}).get("smoker_status") or person.get("smoker_status") or "non_smoker"


def cover_cap(person, product):
    """Max TOTAL individual cover (existing + new) this product's rules allow, or 0 if barred."""
    inc = income(person)
    if inc == 0:
        if not product["non_earning_applicant_allowed"] or spouse_income(person) <= 0:
            return 0
        cap = product["non_earning_max_cover_inr"]
        if product["non_earning_max_multiple_of_spouse_income"]:
            cap = min(cap, product["non_earning_max_multiple_of_spouse_income"] * spouse_income(person))
        return cap
    for band in product["income_multiple_limits"]:
        if band["min_age"] <= person["age"] <= band["max_age"]:
            return band["max_multiple_of_annual_income"] * inc
    return 0


def non_term_cap(person, product):
    """Cap on new non-term SA bought together. Interpretation: for non-earners (income 0) the
    10x-income rule would be 0 and contradict non_earning_applicant_allowed, so their own
    non-earning caps govern instead."""
    if product["product_type"] not in NON_TERM:
        return None
    inc = income(person)
    if inc == 0:
        return None
    return product["max_new_non_term_sa_multiple_of_income"] * inc


def min_sa(product, age):
    if product["product_type"] == "ULIP":
        return int(product["min_annual_premium_inr"] * min(ulip_sa_multiples(product, age)))
    return product["min_sum_assured_inr"]


def has_priceable_term(person, product):
    age = person["age"]
    if product["product_type"] == "ULIP":
        return bool(allowed_terms(product, age))
    return any(k[0] == product["product_id"] and k[2] == age and k[4] == person["gender"] and k[5] == smoker(person)
               for k in _rate_keys_for(product["product_id"]))


_RATE_KEYS = {}


def _rate_keys_for(pid):
    if pid not in _RATE_KEYS:
        _RATE_KEYS[pid] = [k for k in store().rates if k[0] == pid]
    return _RATE_KEYS[pid]


def product_eligibility(person, product):
    """Reasons this person cannot buy this product at all (empty list = eligible)."""
    why, age, inc = [], person["age"], income(person)
    name = product["product_name"]
    if person.get("residency_status") == "nri" and not product["nri_eligible"]:
        why.append(f"{name} isn't available to NRIs.")
    if not product["min_entry_age"] <= age <= product["max_entry_age"]:
        why.append(f"Entry age must be {product['min_entry_age']}–{product['max_entry_age']} (you're {age}).")
    if inc == 0:
        if not product["non_earning_applicant_allowed"]:
            why.append("Needs the applicant to have their own income.")
        elif spouse_income(person) <= 0:
            why.append("A non-earning applicant needs a working spouse with income.")
    elif inc < product["min_annual_income_inr"]:
        why.append(f"Needs an annual income of at least ₹{inr(product['min_annual_income_inr'])}.")
    extra = product.get("extra_rules") or {}
    if "child_age_min" in extra:
        kids = [c["age"] for c in (person.get("dependents") or {}).get("children") or []]
        if not any(extra["child_age_min"] <= k <= extra["child_age_max"] for k in kids):
            why.append(f"Needs a child aged {extra['child_age_min']}–{extra['child_age_max']}.")
    if not why and not has_priceable_term(person, product):
        why.append(f"No policy term fits before the maximum maturity age of {product['max_maturity_age']}.")
    if not why:
        room = headroom(person, [product["product_id"]])
        if room < min_sa(product, age):
            why.append(f"Your income-based cover limit leaves room for ₹{inr(max(room, 0))}, below this plan's minimum of ₹{inr(min_sa(product, age))}.")
    return why


def headroom(person, product_ids):
    """New cover still allowed for a basket containing these products."""
    st = store()
    prods = [st.products[p] for p in product_ids]
    total_cap = min(cover_cap(person, p) for p in prods) - existing_individual(person)
    nt = [non_term_cap(person, p) for p in prods if non_term_cap(person, p) is not None]
    if nt and all(p["product_type"] in NON_TERM for p in prods):
        total_cap = min(total_cap, min(nt))
    return max(total_cap, 0)


def basket_check(person, items):
    """items: [{'product_id', 'sum_assured'}]. Returns list of cap violations (empty = OK)."""
    st = store()
    if not items:
        return []
    prods = [st.products[i["product_id"]] for i in items]
    why = []
    total_new = sum(i["sum_assured"] for i in items)
    cap = min(cover_cap(person, p) for p in prods)
    if existing_individual(person) + total_new > cap:
        why.append(f"Total individual cover would be ₹{inr(existing_individual(person) + total_new)}, above your limit of ₹{inr(cap)}.")
    nt_caps = [non_term_cap(person, p) for p in prods if non_term_cap(person, p) is not None]
    nt_total = sum(i["sum_assured"] for i, p in zip(items, prods) if p["product_type"] in NON_TERM)
    if nt_caps and nt_total > min(nt_caps):
        why.append(f"Savings/investment plan cover would be ₹{inr(nt_total)}, above the 10× income limit of ₹{inr(min(nt_caps))}.")
    return why
