from decimal import Decimal

import pytest

from backend.data_loader import store
from backend.eligibility import basket_check, cover_cap, product_eligibility
from backend.pricing import QuoteError, quote, rupees, ulip_quote

KT = "PRD-X4CBUF"      # Kesaro Term
ADB = "RDR-LUR23D"     # accidental death
ATPD = "RDR-I0Q2E6"    # accidental disability
CI = "RDR-GRH8AS"      # critical illness
WOP = "RDR-XBHTE9"     # waiver of premium


def P(pid):
    return store().profiles[pid]


# ---------- pricing ----------
def test_benchmark_1045():
    q = quote(KT, 30, "male", "non_smoker", 10_000_000, 30, "regular", "monthly", [{"rider_id": ADB, "sa": 5_000_000}])
    assert q["base_annual_premium"] == 10440
    assert q["base_instalment"] == 914
    assert q["riders"][0]["instalment"] == 131
    assert q["total_instalment"] == 1045


def test_half_up_needs_decimal():
    # 10440 x 0.0875 = 913.5 exactly; float gives 913.4999...
    assert rupees(Decimal("10440") * Decimal("0.0875")) == 914


def test_band_factor_applies():
    small = quote(KT, 30, "male", "non_smoker", 4_900_000, 30, "regular", "annual")
    assert small["band_factor"] == "1.1"
    assert small["base_annual_premium"] == rupees(Decimal("1.044") * 4900 * Decimal("1.1"))


def test_missing_rate_row_rejected():
    with pytest.raises(QuoteError):          # 30 + 60 > max maturity 85
        quote(KT, 30, "male", "non_smoker", 10_000_000, 60, "regular", "monthly")
    with pytest.raises(QuoteError):          # limited_10 needs term >= 15
        quote(KT, 30, "male", "non_smoker", 10_000_000, 12, "limited_10", "monthly")


def test_sa_limits_and_step():
    with pytest.raises(QuoteError):
        quote(KT, 30, "male", "non_smoker", 2_000_000, 30, "regular")
    with pytest.raises(QuoteError):
        quote(KT, 30, "male", "non_smoker", 10_050_000, 30, "regular")


def test_single_pay_no_riders_and_no_modal():
    q = quote(KT, 30, "male", "non_smoker", 10_000_000, 30, "single", "monthly")
    assert q["mode"] == "single" and q["total_instalment"] == q["base_annual_premium"]
    with pytest.raises(QuoteError, match="single-pay"):
        quote(KT, 30, "male", "non_smoker", 10_000_000, 30, "single", riders=[{"rider_id": ADB, "sa": 1_000_000}])


# ---------- rider caps ----------
def test_rider_sa_cannot_exceed_base():
    with pytest.raises(QuoteError):
        quote(KT, 30, "male", "non_smoker", 5_000_000, 30, "regular", riders=[{"rider_id": ADB, "sa": 6_000_000}])


def test_other_riders_30pct_cap():
    # ADB 1cr + ATPD 1cr on a 1cr base: (3000 + 2500) > 30% of 10440
    with pytest.raises(QuoteError, match="30%"):
        quote(KT, 30, "male", "non_smoker", 10_000_000, 30, "regular",
              riders=[{"rider_id": ADB, "sa": 10_000_000}, {"rider_id": ATPD, "sa": 10_000_000}])


def test_health_rider_100pct_cap():
    # CI at 50 lakh, age 30: 2.2 x 5000 = 11000 > 100% of base on a 25 lakh base
    with pytest.raises(QuoteError, match="100%"):
        quote(KT, 30, "male", "non_smoker", 2_500_000, 10, "regular", riders=[{"rider_id": CI, "sa": 2_500_000}])


def test_wop_age_plus_ppt_rule():
    quote(KT, 30, "male", "non_smoker", 10_000_000, 40, "regular", riders=[{"rider_id": WOP}])       # 70 ok
    with pytest.raises(QuoteError, match="age 70"):
        quote(KT, 31, "male", "non_smoker", 10_000_000, 40, "regular", riders=[{"rider_id": WOP}])   # 71


def test_smoker_multiplier():
    q = quote(KT, 30, "male", "smoker", 10_000_000, 30, "regular", "annual", [{"rider_id": CI, "sa": 1_000_000}])
    assert q["riders"][0]["annual_premium"] == 3080   # 2.2 x 1000 x 1.4


# ---------- ULIP ----------
def test_ulip_quote():
    q = ulip_quote("PRD-UPERQ6", 30, "male", "non_smoker", 24000, 10, 20, "regular", "monthly")
    assert q["sum_assured"] == 240000 and q["base_instalment"] == 2000
    with pytest.raises(QuoteError):
        ulip_quote("PRD-UPERQ6", 50, "male", "non_smoker", 24000, 20, 20, "regular")   # 45+: only 7 or 10


# ---------- eligibility ----------
def test_homemaker_rules():
    hm = P("CUS-2AA1GQGY")  # income 0, working spouse 17.3 L
    kt = store().products[KT]
    assert product_eligibility(hm, kt) == []
    assert cover_cap(hm, kt) == min(10_000_000, 10 * 1_730_000)
    assert product_eligibility(hm, store().products["PRD-24CQIR"])  # Loan Cover: non-earners barred
    nospouse = {**hm, "dependents": {**hm["dependents"], "spouse": {"age": 36, "working": False, "annual_income_inr": 0}}}
    assert any("spouse" in r for r in product_eligibility(nospouse, kt))


def test_homemaker_basket_cap():
    hm = P("CUS-2AA1GQGY")
    assert basket_check(hm, [{"product_id": KT, "sum_assured": 10_000_000}]) == []
    assert basket_check(hm, [{"product_id": KT, "sum_assured": 10_100_000}])


def test_nri_filter():
    nri = P("CUS-YPIQLV0F")
    st = store()
    for pid, p in st.products.items():
        if not p["nri_eligible"]:
            assert any("NRI" in r for r in product_eligibility(nri, p)), pid


def test_income_cap_example_from_readme():
    person = {"age": 34, "gender": "male", "annual_income_inr": 1_200_000, "existing_life_cover": {"individual_inr": 5_000_000},
              "health": {"smoker_status": "non_smoker"}, "dependents": {}}
    assert basket_check(person, [{"product_id": KT, "sum_assured": 25_000_000}]) == []
    assert basket_check(person, [{"product_id": KT, "sum_assured": 25_100_000}])
    end = "PRD-HJG1P7"
    assert basket_check(person, [{"product_id": KT, "sum_assured": 13_000_000}, {"product_id": end, "sum_assured": 12_000_000}]) == []
    assert basket_check(person, [{"product_id": KT, "sum_assured": 12_000_000}, {"product_id": end, "sum_assured": 12_500_000}])


def test_null_fields_do_not_crash():
    for pid in ("CUS-URELZGU3", "CUS-2AA1GQGY", "CUS-Z579W9SO"):   # blank bmi / term / no spouse
        p = P(pid)
        for prod in store().products.values():
            product_eligibility(p, prod)


def test_every_profile_every_product():
    for p in store().profiles.values():
        for prod in store().products.values():
            assert isinstance(product_eligibility(p, prod), list)
