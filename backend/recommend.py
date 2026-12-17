"""Recommendation engine: eligibility, basket, budget-first search, band-edge optimizer, combo builder."""
from .data_loader import store
from .pricing import inr
from .eligibility import (NON_TERM, _rate_keys_for, basket_check, cover_cap, existing_individual,
                          headroom, income, non_term_cap, product_eligibility, smoker)
from .pricing import QuoteError, quote, ulip_quote, ulip_sa_multiples

PROTECTION_VARIANTS = ("level_term", "increasing_cover_term", "small_cover_level_term")
RISK_TO_SAVINGS = {"high": "PRD-UPERQ6", "medium": "PRD-HJG1P7", "low": "PRD-SD9E19"}
CHILD_PLAN = "PRD-7HLWPZ"
MODE_WORD = {"monthly": "month", "quarterly": "quarter", "half_yearly": "half-year", "annual": "year", "single": "one-time"}


def _p(pid):
    return store().products[pid]


def priceable(person, pid, option=None):
    """[(term, option)] the rate table allows for this person."""
    return sorted({(k[3], k[1]) for k in _rate_keys_for(pid)
                   if k[2] == person["age"] and k[4] == person["gender"] and k[5] == smoker(person)
                   and (option is None or k[1] == option)})


def default_term_option(person, pid, want_term=None):
    """Preferred term if allowed, else cover to ~60 (or the nearest allowed); regular pay preferred."""
    combos = priceable(person, pid)
    if not combos:
        return None, None
    pref = want_term or (person.get("preferences") or {}).get("preferred_policy_term_years")
    target = pref or max(60 - person["age"], 10)
    opts = [o for o in ("regular", "limited_10", "limited_15", "limited_20", "limited_5", "single") if any(c[1] == o for c in combos)]
    option = opts[0]
    terms = [t for t, o in combos if o == option]
    term = min(terms, key=lambda t: (abs(t - target), -t))
    return term, option


def try_quote(person, pid, sa, term, option, mode="monthly", riders=()):
    try:
        return quote(pid, person["age"], person["gender"], smoker(person), sa, term, option, mode, riders)
    except QuoteError:
        return None


def fit_sa(product, sa, up=True):
    step = product["sum_assured_step_inr"]
    sa = -(-sa // step) * step if up else sa // step * step
    return max(product["min_sum_assured_inr"], min(sa, product["max_sum_assured_inr"]))


def max_cover_for_budget(person, pid, term, option, mode, budget, riders=(), room=None):
    """Highest SA whose instalment fits the budget, checked band by band (bands break monotonicity)."""
    p = _p(pid)
    room = headroom(person, [pid]) if room is None else room
    hi_cap = min(p["max_sum_assured_inr"], room)
    step, best = p["sum_assured_step_inr"], None
    for band in p["sa_band_factors"]:
        lo = max(band["min_sa_inr"], p["min_sum_assured_inr"])
        hi = min(band["max_sa_inr"] or hi_cap, hi_cap)
        lo, hi = -(-lo // step), hi // step
        if lo > hi:
            continue
        q_lo = try_quote(person, pid, lo * step, term, option, mode, riders)
        if not q_lo or q_lo["total_instalment"] > budget:
            continue
        while lo < hi:  # instalment is monotone inside a band
            mid = (lo + hi + 1) // 2
            q = try_quote(person, pid, mid * step, term, option, mode, riders)
            lo, hi = (mid, hi) if q and q["total_instalment"] <= budget else (lo, mid - 1)
        q = try_quote(person, pid, lo * step, term, option, mode, riders)
        if q and (best is None or q["sum_assured"] > best["sum_assured"]):
            best = q
    return best


def band_edge_alerts(person, pid, sa, term, option, mode="monthly", riders=(), other_items=()):
    """Price each higher band threshold; alert when more cover costs the same or less."""
    cur = try_quote(person, pid, sa, term, option, mode, riders)
    if not cur:
        return []
    alerts = []
    for band in _p(pid)["sa_band_factors"]:
        edge = band["min_sa_inr"]
        if edge <= sa or edge > _p(pid)["max_sum_assured_inr"]:
            continue
        basket = list(other_items) + [{"product_id": pid, "sum_assured": edge}]
        if basket_check(person, basket):
            continue
        q = try_quote(person, pid, edge, term, option, mode, riders)
        if q and q["total_instalment"] <= cur["total_instalment"]:
            alerts.append({"from_sa": sa, "to_sa": edge, "current_instalment": cur["total_instalment"],
                           "new_instalment": q["total_instalment"], "saving": cur["total_instalment"] - q["total_instalment"],
                           "extra_cover": edge - sa, "mode": q["mode"]})
    return alerts


def combo(person, need, mode="monthly"):
    """Split cover over eligible term products only when one product's max SA isn't enough."""
    cands = []
    for pid, p in store().products.items():
        if p["product_type"] == "Term Life" and p["variant"] in PROTECTION_VARIANTS and not product_eligibility(person, p):
            term, option = default_term_option(person, pid)
            if term:
                cands.append((pid, term, option))
    if not cands:
        return None
    biggest = max(_p(c[0])["max_sum_assured_inr"] for c in cands)
    if need <= biggest:
        return None
    room = headroom(person, [c[0] for c in cands])
    target = min(need, room)
    # cheapest per rupee of cover first
    def unit_cost(c):
        q = try_quote(person, c[0], _p(c[0])["max_sum_assured_inr"], c[1], c[2], mode)
        return q["total_instalment"] / q["sum_assured"] if q else 1e9
    items, left = [], target
    for pid, term, option in sorted(cands, key=unit_cost):
        if left < _p(pid)["min_sum_assured_inr"]:
            continue
        sa = min(fit_sa(_p(pid), left, up=False), left)
        q = try_quote(person, pid, sa, term, option, mode)
        if q:
            items.append(q)
            left -= sa
    covered = sum(i["sum_assured"] for i in items)
    msg = None
    if room < need:
        msg = (f"Your income-based limit allows ₹{inr(room)} of new cover in total, below the ₹{inr(need)} you need. "
               "Splitting across plans can't get around this limit.")
    elif covered < need:
        msg = f"Even combined, our protection plans reach ₹{inr(covered)}, short of ₹{inr(need)}. An advisor can help with the rest."
    return {"items": items, "covered": covered, "need": need, "income_cap_room": room,
            "cap_is_limit": room < need, "message": msg,
            "basket_ok": not basket_check(person, [{"product_id": i["product_id"], "sum_assured": i["sum_assured"]} for i in items])}


def _why(person, p, q, gap, budget):
    b = [f"₹{inr(q['sum_assured'])} of cover for {q['policy_term']} years (to age {person['age'] + q['policy_term']})."]
    if q["sum_assured"] >= gap > 0:
        b.append("Closes your whole protection gap.")
    elif gap:
        b.append(f"Covers {round(100 * q['sum_assured'] / gap)}% of your gap.")
    b.append(f"₹{inr(q['total_instalment'])}/{MODE_WORD[q['mode']]}"
             + (f", within your ₹{inr(budget)} budget." if budget and q["mode"] == "monthly" and q["total_instalment"] <= budget else "."))
    if p["plain_language_summary"]:
        b.append(p["plain_language_summary"])
    return b


def recommend(person, gap, budget=None, mode="monthly"):
    st = store()
    budget = budget if budget is not None else int((person.get("preferences") or {}).get("monthly_premium_budget_inr") or 0)
    eligible, rejected = [], []
    for pid, p in st.products.items():
        why = product_eligibility(person, p)
        entry = {"product_id": pid, "product_name": p["product_name"], "product_type": p["product_type"], "reasons": why}
        if not why and p["product_type"] != "ULIP":
            entry["default_term"], entry["default_option"] = default_term_option(person, pid)
        (rejected if why else eligible).append(entry)
    ok = {e["product_id"] for e in eligible}
    result = {"gap": gap, "budget": budget, "eligible": eligible, "rejected": rejected, "basket": [],
              "comparison": [], "combo": None, "band_alerts": [], "budget_alternative": None, "notes": []}
    if gap <= 0:
        result["well_covered"] = True
        result["notes"].append("You're already well covered. There's nothing you need to buy right now.")
        return result

    # --- protection: compare eligible pure-protection plans at the gap ---
    comps = []
    for pid in ok:
        p = _p(pid)
        if p["product_type"] != "Term Life" or p["variant"] not in PROTECTION_VARIANTS + ("return_of_premium_term",):
            continue
        term, option = default_term_option(person, pid)
        if not term:
            continue
        sa = fit_sa(p, min(gap, headroom(person, [pid])), up=True)
        sa = min(sa, fit_sa(p, headroom(person, [pid]), up=False))
        q = try_quote(person, pid, sa, term, option, mode)
        if q and not basket_check(person, [{"product_id": pid, "sum_assured": sa}]):
            comps.append(q)
    comps.sort(key=lambda q: (-min(q["sum_assured"], gap), q["total_instalment"]))
    result["comparison"] = comps[:3]
    if not comps:
        result["notes"].append("No protection plan is open to you right now; an advisor can look at other options.")
        return result

    cmb = combo(person, gap, mode)
    if cmb and cmb["items"] and cmb["covered"] > comps[0]["sum_assured"]:
        result["combo"] = cmb
        picks = cmb["items"]
    else:
        picks = [comps[0]]
        if cmb and cmb["cap_is_limit"]:
            result["notes"].append(cmb["message"])
    covered = sum(q["sum_assured"] for q in picks)
    if covered < gap and not any("limit" in n for n in result["notes"]) and not (cmb and cmb["message"]):
        result["notes"].append(
            f"Saffron's rules cap your total cover at ₹{inr(covered + existing_individual(person))}"
            + (" because you don't have your own income (the cap depends on your spouse's income)." if income(person) == 0
               else " based on your income.")
            + f" That leaves ₹{inr(gap - covered)} of your need uncovered. An advisor can suggest other ways to close it.")
    for q in picks:
        result["basket"].append({**q, "role": "protection", "why": _why(person, _p(q["product_id"]), q, gap, budget)})
    top = picks[0]
    others = [{"product_id": q["product_id"], "sum_assured": q["sum_assured"]} for q in picks[1:]]
    result["band_alerts"] = band_edge_alerts(person, top["product_id"], top["sum_assured"], top["policy_term"],
                                             top["option"], mode, other_items=others)

    spent = sum(q["total_instalment"] for q in picks)
    if budget and spent > budget:
        alt = max_cover_for_budget(person, top["product_id"], top["policy_term"], top["option"], mode, budget)
        result["budget_alternative"] = alt
        result["notes"].append(f"Full protection costs ₹{inr(spent)}/month, more than your ₹{inr(budget)} budget. "
                               + (f"Within budget you could get ₹{inr(alt['sum_assured'])} of cover." if alt else
                                  "Even the smallest cover is above your budget."))
    left = budget - spent

    # --- child plan / savings only with spare budget, eligibility and room under the caps ---
    basket_items = [{"product_id": q["product_id"], "sum_assured": q["sum_assured"]} for q in picks]
    extras = []
    if CHILD_PLAN in ok and any(g["goal_type"] == "child_education" for g in person.get("goals") or []):
        extras.append(CHILD_PLAN)
    risk = (person.get("preferences") or {}).get("risk_appetite") or "medium"
    if RISK_TO_SAVINGS[risk] in ok:
        extras.append(RISK_TO_SAVINGS[risk])
    for pid in extras:
        if left <= 0:
            result["notes"].append(f"{_p(pid)['product_name']} would suit you, but there's no budget left after protection.")
            continue
        q = _extra(person, pid, left, basket_items, mode)
        if q is None:
            result["notes"].append(f"{_p(pid)['product_name']} doesn't fit the ₹{inr(left)}/month left in your budget.")
            continue
        role = "child" if pid == CHILD_PLAN else "savings"
        why = [f"Uses ₹{inr(q['total_instalment'])} of the ₹{inr(left)}/month left after protection."]
        why.append("Builds a fund for your child's education; premiums are waived if something happens to you."
                   if role == "child" else f"Matches your {risk} risk appetite.")
        result["basket"].append({**q, "role": role, "why": why + [_p(pid)["plain_language_summary"]]})
        basket_items.append({"product_id": pid, "sum_assured": q["sum_assured"]})
        left -= q["total_instalment"]

    assert not basket_check(person, basket_items), basket_check(person, basket_items)
    result["basket_total_instalment"] = sum(b["total_instalment"] for b in result["basket"])
    return result


def _extra(person, pid, budget, basket_items, mode):
    p = _p(pid)
    room = min(cover_cap(person, p) for p in [p] + [_p(i["product_id"]) for i in basket_items]) \
        - existing_individual(person) - sum(i["sum_assured"] for i in basket_items)
    nt = non_term_cap(person, p)
    if nt is not None:
        room = min(room, nt - sum(i["sum_assured"] for i in basket_items if _p(i["product_id"])["product_type"] in NON_TERM))
    if p["product_type"] == "ULIP":
        term, option = default_term_option_ulip(person, p)
        mult = min(ulip_sa_multiples(p, person["age"]))
        prem = min(budget * 12 // 1000 * 1000, p["max_annual_premium_inr"], int(room / mult) // 1000 * 1000)
        if not term or prem < p["min_annual_premium_inr"]:
            return None
        try:
            q = ulip_quote(pid, person["age"], person["gender"], smoker(person), prem, mult, term, option, mode)
        except QuoteError:
            return None
        return q if q["total_instalment"] <= budget else None
    term, option = default_term_option(person, pid)
    if pid == CHILD_PLAN:
        kids = [c["age"] for c in person["dependents"]["children"] if c["age"] <= 15]
        term, option = default_term_option(person, pid, want_term=max(18 - min(kids), 10))
    if not term or room < p["min_sum_assured_inr"]:
        return None
    return max_cover_for_budget(person, pid, term, option, mode, budget, room=room)


def default_term_option_ulip(person, p):
    from .pricing import allowed_terms, options
    terms = allowed_terms(p, person["age"])
    if not terms:
        return None, None
    pref = (person.get("preferences") or {}).get("preferred_policy_term_years") or 15
    option = options(p)[0]
    return min(terms, key=lambda t: abs(t - pref)), option
