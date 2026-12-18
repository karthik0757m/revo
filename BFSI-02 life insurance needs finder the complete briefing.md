# BFSI-02 life insurance needs finder: the complete briefing

Dec 18, 2026 · @SK

## The story in brief

BFSI-02 asks us to build a customer-facing web or mobile platform that works out how much life insurance a family needs, recommends products that fit, and connects the customer to an advisor. Everything else in this briefing explains that one sentence.

**The setting.** Saffron Bank is a fictional Indian retail bank. It sells life insurance from its partner, Saffron Life Insurance Co., also fictional (website `saffronlife.example`).

**What goes wrong today.** Saffron Bank’s customers find life insurance confusing for three reasons:

1. **Jargon.** Words like sum assured, rider and surrender value mean nothing to most people.
2. **Manual cover estimation.** Customers have to work out by hand how much cover they need.
3. **No personal guidance.** Nobody looks at their family’s situation with them.

So many customers abandon the buying journey. For the insurer, that means high drop-off and low digital sales.

**What we are asked to build.** A platform that replaces the static sales funnel with an intelligent needs-assessment engine. It must:

1. capture the customer’s financial details;
2. calculate their exact life-insurance need, using a method such as Human Life Value or Net Needs Approach;
3. recommend suitable products by matching them to the customer’s profile;
4. offer digital advice: policy customisation, scenario modelling and booking a consultation with a specialist.

**What we are given.** A data pack only: 14 fictional products with premium rates, riders and ULIP funds; 200 customer profiles with 371 future goals; 15 advisors with two weeks of consultation slots; optional assumptions; and a glossary. The pack adds no requirements, formulas or scoring of its own.

**The one rule to remember.** Saffron Life, its products and its rates are invented. They are not real quotes and not financial advice.

## The problem statement, line by line

The published statement has three parts: the problem, the student goal and the expected outcome. Each line is quoted below, followed by what it means for us.

### Part 1: the problem

> Navigating life insurance purchases is often overwhelming for retail banking customers due to complex financial jargon, manual coverage estimation, and a lack of personalized guidance.

Three pain points: words people don’t understand, maths they have to do themselves, and no one to guide them. Our platform must remove all three.

> This leads to high drop-off rates and low digital sales conversion for insurance providers.

The business cost. Customers start buying online and quit. The success measure is a journey people finish.

> BFSI institutions need an end-to-end digital advice platform that replaces static sales funnels with an intelligent needs-assessment engine…

BFSI means banking, financial services and insurance. A static sales funnel shows the same product list to everyone. We must replace it with something that first assesses each person’s needs.

> …one that calculates precise coverage requirements, matches users to tailored life insurance products, and provides interactive advisory features to complete the purchase journey seamlessly.

Three jobs, in order: calculate the cover needed, match products to the person, and advise interactively until the journey ends.

### Part 2: the student goal

> Develop an interactive customer-facing web or mobile platform…

The user is the bank’s customer, not an agent or an actuary. Web or mobile is our choice.

> …that captures user financial parameters…

A questionnaire or profile form: income, family, loans, savings, goals and so on.

> …runs automated algorithms to calculate their exact life insurance needs (such as Human Life Value or Net Needs Approach)…

The app, not the customer, does the maths. The two named methods are examples; we may use either, both or another.

> …recommends appropriate insurance products based on profile matching…

Products are chosen from the customer’s profile: age, income, budget, risk appetite, residency and so on.

> …and offers integrated digital advice capabilities (such as policy customization, scenario modeling, and specialist consultation booking).

Three examples of advice features: changing a policy’s settings, trying “what if” scenarios, and booking an advisor.

### Part 3: the expected outcome

The statement names three deliverables.

1. **Financial Needs Calculation Engine.** “A functional backend algorithm that accurately evaluates user inputs (Age, Annual Income, Dependents, Outstanding Liabilities, Future Goals) to recommend an optimal life cover sum.” It must run in the backend and use at least those five inputs.
2. **Algorithmic Recommendation Engine.** “A dynamic decision engine that maps calculated coverage gaps, budget constraints, and risk profiles to specific insurance product types (e.g., Term Life, Whole Life, Endowment, ULIPs).” Its inputs are the gap, the budget and the risk profile. Its output is product types.
3. **Interactive Frontend Journey.** “A responsive digital interface (Web, App, or Streamlit application) leading users through a seamless four-stage experience”:
   1. Assessment Questionnaire / Profile Inputs
   2. Calculated Coverage Recommendation & Visual Breakdown
   3. Product Selection & Interactive Benefit Tweaking (slider adjustments for premiums/tenure)
   4. Digital Advisory Module (a simulated video/chat consultation scheduler with a financial advisor)

Responsive means it must work on phones as well as desktops. Stage 3 names sliders explicitly. Stage 4 is a simulated scheduler: no real video call is required.

*Diagram: Four stages for the customer, two backend engines, one data pack (the expected outcome · 4 stages, 2 engines)*

The customer sees only the four stages; the two engines run in the backend and feed stages 2 and 3, and the advisor calendar feeds stage 4.

## Every term explained

These are the words used across the problem statement, README and glossary, in plain language. Terms marked IRDAI are real Indian rules; everything about Saffron Life is fictional.

### People and roles

| Term | Meaning |
| --- | --- |
| Policyholder (proposer) | The person who buys and owns the policy and pays the premium. |
| Life assured (insured) | The person whose life is covered. Usually the same as the policyholder. |
| Nominee | Whoever receives the money if the life assured dies. IRDAI: nomination is mandatory, can name several people with shares, and can be changed at any time. |
| IRDAI | Insurance Regulatory and Development Authority of India, the insurance regulator. |
| Advisor | A fictional Saffron Life specialist the customer can book for a video, chat or phone consultation. |
| BFSI | Banking, financial services and insurance: the industry track this problem belongs to. |
| NRI | Non-resident Indian. Can buy only products marked `nri_eligible`. |

### Money words

| Term | Meaning |
| --- | --- |
| Sum assured (SA), or cover | The amount the policy promises to pay, for example ₹1 crore on death. |
| Premium | What the policyholder pays for the policy. |
| Policy term | How long the policy and its cover last, for example 30 years. |
| Premium paying term (PPT) | How long premiums are paid: the whole term (regular pay), fewer years (limited pay, e.g. `limited_10`), or once (single pay). |
| Premium mode | How often premiums are paid: annual, half-yearly, quarterly or monthly. |
| Modal factor | The number that turns the annual premium into one instalment. Monthly is 0.0875, so 12 instalments cost 1.05 × the annual premium. |
| Entry age | Age at last birthday when the policy starts (the `age` column). |
| Attained age | The person’s current age as the policy runs. |
| Grace period | IRDAI: extra time to pay after the due date. 15 days for monthly payers, 30 days otherwise. Cover continues meanwhile. |
| Lapse and revival | Unpaid after the grace period, a policy lapses (stops). It can usually be revived within a set period by paying the arrears. |
| Rider | An optional add-on to a base policy for extra benefits, at extra cost. IRDAI caps: health riders ≤ 100% of base premium; all other riders together ≤ 30%. |
| Waiver of premium | If a stated event happens (critical illness, disability), future premiums are waived and the policy continues. |
| Underwriting | How the insurer assesses risk before accepting a proposal: age, health, smoking, income, occupation. |
| Financial underwriting | Limiting cover to a multiple of income. Saffron’s multiples are fictional. |
| Smoker / non-smoker rates | Tobacco users pay more because their mortality risk is higher. |
| SA band factor | A multiplier that lowers the rate per ₹1,000 for larger covers. |

### Types of life insurance

| Term | Meaning |
| --- | --- |
| Term insurance | Pure protection. Pays on death during the term, nothing on survival. The most cover per rupee. |
| Level term | Cover stays the same throughout. |
| Increasing cover term | Cover rises over time, for example against inflation. |
| Decreasing cover term | Cover falls over time, typically to match a reducing loan. |
| Return of premium (ROP) term | Refunds premiums if the life assured survives. Costs much more than plain term. |
| Whole life | Cover to a high age such as 99 or 100, so a payout is almost certain. Often used to leave a legacy. |
| Endowment | Savings plus life cover. Pays on death during the term or on survival to maturity. |
| Money-back | An endowment that pays parts of the sum assured at intervals during the term. |
| Participating (par) | Shares in the insurer’s profits through bonuses, which are not guaranteed. |
| Non-participating (non-par) | Fixed, guaranteed benefits. |
| Linked | A ULIP: benefits depend on investment funds. |
| Bonus | For par policies, an amount added to benefits. A simple reversionary bonus is declared yearly per ₹1,000 SA; a terminal bonus may be added at the end. Neither is guaranteed. |
| ULIP | Unit Linked Insurance Plan: insurance plus market-linked investment. The policyholder bears the investment risk. |

### ULIP words

| Term | Meaning |
| --- | --- |
| Fund / NAV | Net Asset Value per unit. Fund value = units × NAV. |
| Premium allocation charge | A percentage taken from each premium before units are bought. |
| Policy administration charge | A fixed monthly charge for running the policy. |
| Mortality charge | The monthly cost of the life cover, charged on the sum at risk. |
| Sum at risk | Death benefit minus fund value, never below 0. |
| Fund management charge (FMC) | A yearly percentage of fund value, taken through the NAV. |
| Switch | Moving money between funds inside the ULIP. Saffron allows 4 free switches a year, then ₹100 each. |
| Lock-in period | IRDAI: 5 years for linked products. No payout to the policyholder in that time except on death or other covered events. |
| Discontinued policy fund | Where the money goes if premiums stop during the lock-in; paid out only after lock-in ends. |
| Discontinuance charge | A charge for stopping in the first 4 policy years; zero from year 5. |
| Partial withdrawal | Taking out part of the fund. IRDAI: allowed only after the 5-year lock-in. |

### Benefits and documents

| Term | Meaning |
| --- | --- |
| Death benefit | What is paid if the life assured dies during the term. |
| Maturity benefit | What is paid on surviving to the end of the term (none for plain term). |
| Survival benefit | Amounts paid during the term while the life assured is alive, such as money-back instalments. |
| Surrender / surrender value | Ending a policy early, and the amount paid back. Not tabulated in this pack. |
| Benefit illustration | A personalised table of what a policy may pay. IRDAI: for par plans and ULIPs it must show 4% and 8% gross-return scenarios. This rule binds insurers, not hackathon apps. |
| Customer Information Sheet (CIS) | IRDAI: a short plain-language summary given with every policy. |
| Free-look period | IRDAI: 30 days from receiving the policy document to cancel it, for terms of a year or more. |
| Exclusions | Situations where the policy pays nothing or less, such as suicide within 12 months. |
| 3-year contestability | IRDAI and Insurance Act Section 45: after 3 years a policy cannot be contested on any ground. |
| Medical underwriting | When medical tests are needed, e.g. above ₹1 crore or entry age over 45 for Kesaro Term (simplified). |

### Claims

| Term | Meaning |
| --- | --- |
| Claim | A request for payment, e.g. by the nominee after a death. |
| Claim settlement timelines | IRDAI: death claims settled within 15 days of intimation, or 45 days if investigated. |
| Claim settlement ratio | Share of decided claims an insurer paid. Saffron Life has no such figure. |

### Planning words

| Term | Meaning |
| --- | --- |
| Human Life Value (HLV) | Cover estimated from income: the present value of what the person would have earned and spent on the family over their working life, minus what they spend on themselves. |
| Needs approach (Net Needs) | Cover estimated from the family’s needs: living expenses for some years, loans, goals and final expenses, minus existing cover and savings. |
| Coverage gap | Recommended cover minus existing cover. Zero or negative means no more cover may be needed. |
| Present value / discount rate | Converting future money to today’s value, because today’s money can earn a return. |
| Inflation | The rise in prices. A ₹20 lakh goal costs more in 10 years. |
| Emergency fund | Cash kept aside for a few months of expenses. |
| Group term life (employer cover) | Cover from an employer. It usually ends when the person leaves that job. |
| Final expenses | One-time costs at death: funeral, legal and administrative. |
| EMI | Equated monthly instalment: the fixed monthly loan payment. |
| City tier | Saffron Bank’s own segment (1 = large metro, 3 = smaller city), not an official classification. |

## What the data pack contains

The pack is 12 data files plus a glossary, all small (the largest is about 2 MB). Every team gets the same files from the “Download all files” link on the problem page.

### The files

| File | Rows | What it holds |
| --- | --- | --- |
| `products.csv` / `products.json` | 14 | The product catalogue: 5 Term Life, 2 Whole Life, 4 Endowment, 3 ULIP. Eligibility rules, benefits, exclusions, charges. The CSV stores nested fields as JSON text; the JSON stores them as real objects. |
| `riders.csv` | 5 | Add-ons: accidental death, accidental disability, critical illness, waiver of premium, built-in terminal illness. |
| `premium_rates.csv` | 39,588 | Annual premium per ₹1,000 SA, one row per allowed product × payment option × entry age × term × gender × smoker status. |
| `ulip_funds.csv` | 4 | Equity, balanced, bond and money-market funds, with risk level and fund management charge. |
| `ulip_mortality_charges.csv` | 328 | Yearly ULIP mortality charge per ₹1,000 sum at risk, by attained age 18–99, gender and smoker status. |
| `customer_profiles.csv` / `.json` | 200 | Customers: personal details, income, expenses, dependants, loans, existing cover, savings, health, risk appetite, budget. |
| `customer_goals.csv` | 371 | Future goals: child education, child marriage, retirement, house purchase, parents’ care. |
| `reference_assumptions.json` | 16 values | Optional defaults: inflation, return, retirement age and more. |
| `advisors.csv` | 15 | Advisors: languages, specialisations, modes, rating, working hours. |
| `advisor_slots.csv` | 2,201 | 30-minute slots from 2026-10-26 to 2026-11-07 (IST): 1,517 available, 684 booked. |
| `docs/glossary.md` | — | Plain-language terms, with IRDAI facts cited. |

### The 14 products

| Product | Type | What it is | Entry age | Payment options |
| --- | --- | --- | --- | --- |
| Kesaro Term (`PRD-X4CBUF`) | Term | Level cover ₹25 L–₹25 Cr, term 10–40 years, ends by 85 | 18–65 | regular, limited\_10, single |
| Kesaro Mini (`PRD-02YUOF`) | Term | Small cover ₹5 L–₹50 L, simplified underwriting, min income ₹1 L | 18–60 | regular |
| Kesaro Return (`PRD-VDIJSF`) | Term | Refunds base premiums on survival; terms 20–40 | 18–55 | regular, limited\_10 |
| Kesaro Rising Cover (`PRD-KPBXLP`) | Term | Cover rises 5% of starting cover a year, up to 2× | 18–55 | regular |
| Kesaro Loan Cover (`PRD-24CQIR`) | Term | Cover falls like a 9% loan balance; terms 5–30 | 18–60 | single, limited\_5 |
| Amarvel Guaranteed (`PRD-BWKM04`) | Whole Life | Guaranteed cover to age 99, no bonuses; payments end by 75 | 30–65 | limited\_10, limited\_15, single |
| Amarvel Par (`PRD-4V0ZZ7`) | Whole Life | Cover to 100 with non-guaranteed bonuses; payments end by 70 | 18–60 | limited\_10, 15, 20 |
| Nanhika Child Plan (`PRD-7HLWPZ`) | Endowment | On a parent’s life for a child aged 0–15; premiums waived if the parent dies | 21–50 | regular |
| Sanvela Guaranteed (`PRD-SD9E19`) | Endowment | Guaranteed maturity; terms 10, 12, 15, 20 | 18–60 | regular, limited\_5, limited\_10 |
| Sanvela Money Back (`PRD-QZM4KL`) | Endowment | Pays parts of SA during the term; terms 20 or 25 | 18–50 | limited\_15, limited\_20 |
| Sanvela Par (`PRD-HJG1P7`) | Endowment | SA plus bonuses at maturity; terms 10–30 in 5s | 18–55 | regular, limited\_10 |
| Varnex Single Premium (`PRD-2WDWU3`) | ULIP | One lump sum, small cover (1.25× or 1.1× premium) | 18–60 | single |
| Varnex Wealth (`PRD-UPERQ6`) | ULIP | Regular-pay ULIP, terms 10–30, cover 7–20× premium | 18–60 | regular |
| Varnex Wealth Limited Pay (`PRD-OTOY8G`) | ULIP | Pay 5, 7 or 10 years; terms 10–25 | 18–55 | limited\_5, 7, 10 |

### How the files link

- `customer_goals.csv` joins to a customer by `profile_id`.
- `premium_rates.csv` joins to a non-linked product by `product_id`.
- A ULIP lists its funds in `ulip_fund_ids`, looked up in `ulip_funds.csv`; its mortality charges come from `ulip_mortality_charges.csv`.
- A product lists its riders in `riders_allowed`, looked up in `riders.csv`.
- `advisor_slots.csv` joins to an advisor by `advisor_id`.
- `reference_assumptions.json` is linked to nothing.

### Where each input of the statement lives

| Statement input | Data columns |
| --- | --- |
| Age | `age` |
| Annual income | `annual_income_inr`, `expected_income_growth_pct`, plus `spouse_annual_income_inr` |
| Dependents | `spouse_*`, `num_children`, `children_ages`, `num_dependent_parents`, `dependent_parent_ages` |
| Outstanding liabilities | `home_`, `car_`, `personal_`, `education_loan_*` columns |
| Future goals | `customer_goals.csv` |
| Budget constraints | `monthly_premium_budget_inr`, `preferred_policy_term_years` |
| Risk profile | `risk_appetite`, `smoker_status`, `health_conditions`, `bmi` |

The 200 profiles are ready-made test users. Our questionnaire may ask for other inputs too.

### Hour Zero quick start

The pack’s setup check loads every file with pandas and prints the rate for a 30-year-old non-smoking man on Kesaro Term, regular pay, 30-year term. The expected output is `1.044`. Seeing it proves the data loads correctly.

## How Saffron Life prices a policy

Pricing is product data, not our choice: these are Saffron Life’s prices, and the app must reproduce them exactly. Term, Whole Life and Endowment use a rate table; ULIPs work differently.

### Term, Whole Life and Endowment: five steps

1. **Find the rate.** Look up one row of `premium_rates.csv` matching all six of: product, payment option, entry age, policy term, gender and smoker status. **No row means the combination is not allowed**, for example because the term runs past the maximum maturity age.
2. **Base annual premium.** Multiply the rate by the number of thousands of cover, then by the band factor.
3. **Riders (optional).** Price each rider the product allows, then check the rider limits below.
4. **Instalment.** Multiply each annual premium by the modal factor for the chosen mode, round each separately, and add them up.
5. **Taxes.** Not modelled. Premiums in the pack are the full amounts payable.

```latex
\text{Base annual premium} = \text{rate per 1000} \times \frac{\text{sum assured}}{1000} \times \text{band factor}
```

- The **band factor** comes from the product’s `sa_band_factors`: pick the band where min ≤ SA ≤ max (empty max = no limit). Larger covers get a lower factor.
- For increasing and decreasing cover products, “sum assured” always means the **initial** sum assured: for the rate, band, limits and riders.
- For **single pay**, the “annual” premium is a one-time premium. No modal factor; round it to the nearest rupee.

### Rider pricing

| Rate basis | Rider annual premium |
| --- | --- |
| `per_1000_rider_sa` | Rate for the customer’s entry-age band × (rider SA ÷ 1,000), × smoker multiplier for smokers only |
| `pct_of_base_annual_premium` (waiver of premium) | Rate % × base annual premium after the band factor, × smoker multiplier for smokers only |
| `included_free` (terminal illness) | ₹0, built in |

When riders apply:

- Only with regular or limited pay, **never with single pay**.
- Rider premiums are paid yearly with the base premium, for the base premium-paying term. Rider cover lasts for that same period, so with limited pay it ends when base premiums end.
- Cover and premiums also stop at the rider’s `max_cover_age` (70 for most riders).

Rider limits, all of which must hold:

1. Entry age within the rider’s minimum and maximum entry age.
2. Rider SA between its minimum and maximum, and no more than `max_rider_sa_pct_of_base_sa` % of the base SA.
3. Waiver of premium needs entry age + premium-paying term ≤ 70.
4. The annual premiums of all riders in one category must not exceed: **100% of base premium for health riders; 30% for all other riders together.**

### The five riders

| Rider | Category | Pays | Rate (age 18–30 band) |
| --- | --- | --- | --- |
| Accidental Death Benefit (`RDR-LUR23D`) | other | Rider SA extra if death is by accident within 180 days | ₹0.30 per ₹1,000 |
| Accidental Total & Permanent Disability (`RDR-I0Q2E6`) | other | Rider SA on accidental permanent disability | ₹0.25 per ₹1,000 |
| Critical Illness (`RDR-GRH8AS`) | health | Rider SA on diagnosis of 1 of 20 illnesses; 90-day wait; smokers ×1.4 | ₹2.20 per ₹1,000 |
| Waiver of Premium (`RDR-XBHTE9`) | other | Waives future base premiums on critical illness or disability | 2.5% of base premium |
| Terminal Illness (`RDR-ZG7SVA`) | built-in | Pays the death benefit early (up to ₹2 Cr) if life expectancy is under 6 months | Free |

### Rounding: exact decimals, half up

Round the base instalment and each rider’s instalment **separately** to the nearest rupee, with halves rounding up, then add. Use exact decimal arithmetic such as Python’s `decimal.Decimal`. In ordinary floating point, 10,440 × 0.0875 gives 913.4999… instead of 913.5, and rounds to the wrong rupee.

### The worked example

A 30-year-old male non-smoker buys Kesaro Term: ₹1 crore, 30 years, regular pay, monthly, plus a ₹50 lakh accidental death rider.

| Step | Calculation | Result |
| --- | --- | --- |
| Rate | Row in `premium_rates.csv` | 1.044 per ₹1,000 |
| Base annual premium | 1.044 × 10,000 × band factor 1.00 | ₹10,440 |
| Rider annual premium | 0.3 × 5,000 | ₹1,500 |
| Rider limit check | 1,500 ÷ 10,440 = 14% | Within the 30% cap |
| Monthly base | 10,440 × 0.0875 = 913.5, rounded | ₹914 |
| Monthly rider | 1,500 × 0.0875 = 131.25, rounded | ₹131 |
| **Total** | 914 + 131 | **₹1,045 a month** |

### ULIPs

ULIPs have no rate table.

- The customer **chooses the annualised premium**, between the product’s minimum and maximum (for example ₹24,000 to ₹25 lakh on Varnex Wealth).
- The instalment is that premium × 1, 1/2, 1/4 or 1/12, with no loading: paying more often costs nothing extra. Round to the nearest rupee.
- **Sum assured = premium × an allowed multiple**, which depends on entry age. Varnex Wealth: 10, 15 or 20 up to age 44; 7 or 10 from 45.
- An accidental death rider, where allowed, is priced as above; its 30% cap is measured against the annualised ULIP premium.

One suggested way to model the fund, month by month (teams may model it their own way):

1. Each premium, minus the premium allocation charge for that policy year, buys units.
2. Every month, deduct the policy administration charge and the mortality charge.
3. The fund grows at the gross return minus the fund management charge, converted to a monthly rate: (1 + gross − FMC)^(1/12) − 1.
4. Death benefit = highest of the sum assured, the fund value and 105% of premiums paid. Maturity benefit = the fund value.

```latex
\text{monthly mortality charge} = \frac{\text{rate for current age}}{12} \times \frac{\text{sum at risk}}{1000}, \quad \text{sum at risk} = \max(\text{death benefit} - \text{fund value},\ 0)
```

No past fund returns exist, because the funds are fictional. Projections may use the 4% and 8% gross-return scenarios, which are illustrations, not forecasts. ULIPs have a 5-year lock-in.

## Eligibility rules and constraints

A product may be offered only if every rule below holds. Most live in `products.csv`; the cover caps apply to the **whole basket** of plans bought together, not to one plan at a time.

### Age and term

- Entry age must lie between the product’s minimum and maximum entry age. Entry age is the age at last birthday, the `age` column.
- Entry age + policy term must not exceed `max_maturity_age` (85 for Kesaro Term, 75 for most others, 70 for Mini, Nanhika and Money Back).
- Whole Life covers to a fixed age, so the term is that age minus the entry age (99 − age for Amarvel Guaranteed, 100 − age for Amarvel Par).
- Terms must be ones the product allows: a range like 10–40, or a list like 10, 12, 15, 20.

### Payment-option rules

| Product | Rule |
| --- | --- |
| Kesaro Term, Sanvela Par, Varnex Limited Pay | `limited_10` needs a policy term of at least 15 |
| Kesaro Return | `limited_10` needs a policy term of at least 20 |
| Kesaro Loan Cover | `limited_5` needs a policy term of at least 10 |
| Sanvela Guaranteed | `limited_5` needs term ≥ 10; `limited_10` needs term ≥ 15 |
| Sanvela Money Back | 20-year term uses `limited_15`; 25-year term uses `limited_20` |
| Amarvel Guaranteed | Premium payments must end by age 75 |
| Amarvel Par | Premium payments must end by age 70 |

### Sum assured

Cover must lie between the product’s minimum and maximum, in its step size. Kesaro Term, for example, runs from ₹25 lakh to ₹25 crore in steps of ₹1 lakh. ULIPs have no SA range: their cover comes from the premium multiple.

### Income

Annual income must be at least `min_annual_income_inr`: ₹1 lakh for Mini and the three non-child endowments, ₹2 lakh for Amarvel Par and Nanhika, ₹3 lakh for most term plans and ULIPs, ₹5 lakh for Amarvel Guaranteed and Varnex Limited Pay. A retiree’s pension counts as income.

### Cover caps on the whole basket

Saffron’s fictional financial-underwriting rule. Both must hold after the purchase:

1. **Total individual cover** (existing individual cover + the SA of every new Saffron policy, ULIPs included) must not exceed the age-band multiple of income. Employer group cover is not counted.
2. **New non-term SA** (Whole Life + Endowment + ULIP bought together) must not exceed 10 × income.

| Age band | Maximum total individual cover |
| --- | --- |
| 18–35 | 25 × income |
| 36–45 | 20 × income |
| 46–50 | 15 × income |
| 51–55 | 12 × income |
| 56 and over | 10 × income |

Worked example from the pack: age 34, income ₹12 lakh, existing cover ₹50 lakh. The cap is 25 × ₹12 lakh = ₹3 crore, so up to ₹2.5 crore of new cover is allowed, of which at most ₹1.2 crore may be Whole Life, Endowment or ULIP.

### People with no income

- They may buy only products where `non_earning_applicant_allowed` is true, **and only if their spouse works and has income**.
- Their total individual cover is capped at the product’s `non_earning_max_cover_inr`, and also at a multiple of the spouse’s income where one is set.
- The minimum-income rule and income multiples do not apply to them.

| Product | Non-earner cap on total cover |
| --- | --- |
| Kesaro Term | Lower of 10 × spouse’s income and ₹1 crore |
| Kesaro Return | Lower of 5 × spouse’s income and ₹50 lakh |
| Kesaro Mini, Amarvel Par | ₹25 lakh |
| Sanvela Guaranteed, Money Back, Par | ₹10 lakh |
| Loan Cover, Rising Cover, Amarvel Guaranteed, Nanhika, all ULIPs | Not available |

### NRIs

Non-resident Indians may buy only products with `nri_eligible = true`. Three are closed to them: Kesaro Mini, Nanhika Child Plan and Sanvela Money Back.

### Product-specific extras

- **Nanhika Child Plan:** the child must be aged 0 to 15.
- **Kesaro Loan Cover:** cover in year t follows the balance of a loan at 9% a year, repaid in equal yearly instalments over the term.
- **Kesaro Rising Cover:** cover rises by 5% of the starting cover each year, up to 200%.

### Health

Saffron’s rates assume standard health. `health_conditions` and `bmi` are used by no rate or rule in the pack. Whether and how to use them is our choice.

## Scenarios the data deliberately contains

The README says some profiles are routine and others are “tricky on purpose”. The app should handle every one of them without crashing and without showing a product the person cannot buy. Counts below come from `customer_profiles.csv`, all captured on 2026-10-01.

| Scenario | How many in the data | What the app must get right |
| --- | --- | --- |
| People with no income (homemakers) | 3 homemakers with ₹0 income | Offer only non-earner products, only if the spouse earns, within the non-earner cap; HLV on income gives ₹0 |
| Close to or beyond product age limits | Ages run 22–64; 14 people over 55, 3 over 60 | Many products stop at entry age 50, 55 or 60; terms shrink as age + term hits maturity limits |
| Budgets far too small for the need | Budgets run from ₹400 to ₹1,56,000 a month (median ₹2,300) | Show the honest gap, then the most cover the budget can buy |
| Already well covered | Present in the data (the README names them) | Gap of zero or less: say so and don’t push a product |
| Very high earners | 3 people earn over ₹1 crore a year | Need may exceed one product’s maximum SA; split across plans while still obeying the income cap |
| NRIs | 2 | Hide Kesaro Mini, Nanhika and Sanvela Money Back |
| Gig workers with low incomes | 11 gig or contract workers; 12 people earn under ₹3 lakh | Many products need ₹3 lakh income; Mini and some endowments need only ₹1 lakh |
| Single parents | 10 single, divorced or widowed people with children | No spouse income; children depend on one earner |
| Supporting only parents | 18 with no spouse or children but dependent parents | Dependants are parents, whose support runs to about age 85 |
| Retirees | 2 | Pension counts as income; earned income has stopped |
| Smokers | 21 | Smoker rates; rider smoker multipliers |

### Fields that are blank on purpose

- `preferred_policy_term_years` is empty for 44 people with no preference.
- `bmi` is missing for 10 people.
- Spouse fields are empty for anyone without a spouse.
- Loan interest rates are empty where there is no such loan.

### Design choices the README hands to us

- Whether the customer’s **own retirement goal** counts in a life-cover need.
- Whether **adult children** still count as dependants.
- Whether a **working spouse** reduces the need.
- Whether **employer group cover** counts as existing cover.
- Whether **retirement savings** count as money available to the family.

### Other customer facts worth knowing

- 139 married, 51 single, 6 divorced, 4 widowed.
- Risk appetite: 47 high, 91 medium, 62 low.
- Health conditions recorded for 30 people (diabetes, hypertension, asthma, thyroid), though no rate uses them.
- Preferred consultation languages: English 81, Hindi 34, Marathi 19, Kannada 16, Telugu 15, Tamil 13, Bengali 9, Gujarati 8, Odia 5.

## Test conditions and checks

The pack sets no scoring or metrics of its own, but it gives exact expected values and warnings that make natural tests. A correct app passes all of these.

### Exact values the pack states

| Check | Input | Expected |
| --- | --- | --- |
| Setup works | Kesaro Term, regular, age 30, term 30, male, non-smoker | Rate `1.044` |
| Base premium | Same, ₹1 crore cover | ₹10,440 a year |
| Rider premium | ₹50 lakh accidental death rider, age 30 | ₹1,500 a year |
| Monthly total | Both, monthly mode | ₹914 + ₹131 = **₹1,045** |
| Float trap | 10,440 × 0.0875 | Exactly 913.5, rounding to ₹914 (floats give 913.4999… and ₹913) |
| Basket cap | Age 34, income ₹12 lakh, existing cover ₹50 lakh | New cover ≤ ₹2.5 crore; non-term ≤ ₹1.2 crore |
| Modal loading | 12 monthly instalments | 1.05 × the annual premium (non-linked); exactly 1.00 (ULIPs) |

### Behaviours to test

- [ ] **A missing rate row means “not allowed”.** Sliders for term or cover should offer only combinations that exist in `premium_rates.csv`.
- [ ] **No ineligible product is ever shown** for any of the 200 profiles: age, maturity, term, payment rules, SA range and step, income, caps, non-earner, NRI, child age.
- [ ] **Caps are checked on the whole basket**, not plan by plan; ULIP SA counts towards the total; employer cover does not.
- [ ] **No riders on single pay**; rider limits and category caps hold; waiver of premium only when entry age + paying term ≤ 70.
- [ ] **Band edges**: a cover just below an edge (₹49 lakh) may cost more than the edge itself (₹50 lakh).
- [ ] **Increasing and decreasing cover** products price on the initial SA.
- [ ] **ULIP death benefit** = highest of SA, fund value and 105% of premiums; mortality is charged only on the sum at risk.
- [ ] **Blank fields** (no term preference, no BMI, no spouse, no loan rate) never crash the app.
- [ ] **Zero-income** customers get only non-earner products, and only when the spouse earns.
- [ ] **Zero gap**: an already well-covered customer is told so.
- [ ] **Advisor booking** shows only available slots, respects working days, lunch breaks and Diwali, and never double-books.
- [ ] **Responsive**: the four-stage journey works on a phone.

### How the rates behave (sanity checks)

- Rates rise with entry age.
- Smokers pay more than non-smokers; women pay less than men.
- Level and increasing term: longer terms cost more per year.
- Endowments: longer terms cost **less** per year, because the maturity payout is funded over more years.
- Return-of-premium term sits in between: longer terms are cheaper per year at young ages and dearer at older ages.
- Rider rates vary only by entry-age band and smoker status, not by term or gender.

## Mandatory versus open

What we must build is exactly the published statement; the pack adds nothing to it. How we build it is largely ours, as long as Saffron’s prices and rules are applied as written.

### Mandatory

| Requirement | Source |
| --- | --- |
| A customer-facing web or mobile platform | Student goal |
| Capture the customer’s financial parameters | Student goal |
| Backend needs engine using at least age, annual income, dependents, outstanding liabilities and future goals, giving an optimal cover sum | Expected outcome 1 |
| Recommendation engine mapping coverage gap, budget and risk profile to product types (Term, Whole Life, Endowment, ULIP) | Expected outcome 2 |
| Responsive front end (web, app or Streamlit) with four stages: questionnaire; cover recommendation with visual breakdown; product selection with sliders for premium or tenure; simulated video/chat advisor scheduler | Expected outcome 3 |
| Integrated advice: policy customisation, scenario modelling, consultation booking (given as examples) | Student goal |
| Saffron’s prices computed as section 6 states, including separate half-up rounding | README §6 (product data) |
| Only eligible products and allowed combinations offered | README §6.3 |
| Follow the Participant Coding Guidelines and organisers’ instructions when submitting | README, “In short” |
| Never present the fictional products or rates as real | README §8 and disclaimer |

### Open to us

- **Cover method:** Human Life Value, Net Needs, a mix, or something else.
- **Assumptions:** use, change or ignore `reference_assumptions.json`.
- **Recommendation logic:** how products are ranked and combined.
- **Design of the four stages:** layout, wording, charts, flow.
- **Extra inputs:** the questionnaire may ask for more than the profiles hold.
- **Health data:** whether and how to use `health_conditions` and `bmi`.
- **ULIP modelling:** the suggested month-by-month method, or our own.
- **Dependants and offsets:** adult children, working spouse, own retirement goal, employer cover, retirement savings.
- **Quote date:** `profile_date` may be used, optionally.
- **Tech stack:** web, app or Streamlit; any language.

### The optional default assumptions

| Assumption | Default | What it means |
| --- | --- | --- |
| General inflation | 5.5% a year | Rise in everyday living costs |
| Education inflation | 8% a year | Rise in education costs |
| Return on payout | 7% a year | After-tax return on a payout; often the discount rate |
| Income growth | 6% a year | Alternative to each profile’s own growth figure |
| Retirement age | 60 | When earned income stops |
| Self-consumption | 30% of income | What the person spends on themselves (HLV deduction) |
| Household expense share of deceased | 25% | Household spending that stops on death |
| Child dependency end age | 25 | When a child stops depending on the parent |
| Life expectancy | 85 | How long a spouse or parent may need support |
| Emergency fund | 6 months of expenses | Family’s cash buffer |
| Final expenses | ₹1,50,000 | Funeral, legal and administrative costs |
| Homemaker services | ₹3,00,000 a year | One way to value cover for a non-earner |
| Count employer cover | Yes | Whether group cover counts as existing cover |
| Count retirement savings | No | Whether EPF, PPF and NPS count as family assets |
| Cover rounding | ₹5,00,000 | Round recommended cover up to this multiple |
| Illustration returns | 4% and 8% | IRDAI illustration scenarios for ULIP and par projections |

## Advisor calendar rules

Stage 4 books a 30-minute consultation with one of 15 fictional advisors, from a two-week calendar that already lies in the past (26 October to 7 November 2026).

- **Slots:** 2,201 in total, 1,517 available and 684 already booked (about 31%). Busier advisors and evening or weekend slots fill faster.
- **Dates:** the calendar covers 2026-10-26 to 2026-11-08. 8 November is Diwali, so the last slots fall on 7 November.
- **Gaps:** no slots on an advisor’s days off (`Mon-Fri`, `Mon-Sat` or `Tue-Sun`), in lunch breaks, or on one random leave day for some advisors.
- **Times:** IST, in each advisor’s shift (for example 10:00–18:00 with lunch 13:00–14:00).
- **Modes:** a slot can be held in any of the advisor’s modes: video, chat or phone. Not every advisor offers all three.
- **State is ours:** the file is a snapshot. Bookings our app makes, and the chosen mode, are our app’s own data.
- **Matching inputs:** advisors list languages, specialisations (term protection, child planning, NRI clients, home-loan protection and more), years of experience, rating and review count. Customers list a `preferred_language`.

Because the slot dates are in the past, an app that filters slots against today’s date shows nothing. A fixed demo date is needed.

## Real regulatory facts quoted in the pack

These IRDAI rules are real and cited in the glossary, current as of October 2026. Everything about Saffron Life is fictional; these facts are not.

| Rule | What it says | Source |
| --- | --- | --- |
| Nomination | Mandatory; several nominees with shares allowed; changeable at any time | Protection of Policyholders’ Interests 2024, Part A |
| Grace period | 15 days for monthly payers, 30 days otherwise; policy stays in force | Life Insurance Products 2024, Section I item 8 |
| Rider caps | Health or critical-illness riders ≤ 100% of base premium; all others together ≤ 30%. Rider benefit ≤ base SA, except accidental death up to 3× | Life Insurance Products 2024, para 7.17 |
| ULIP lock-in | 5 years; no payout to the policyholder except on death or covered events; stopped premiums go to a discontinued policy fund | Life Insurance Products 2024, Section I item 4 and para 40 |
| Partial withdrawal | Linked policies only after the 5-year lock-in | Protection of Policyholders’ Interests 2024, Part A |
| Benefit illustrations | Par plans and ULIPs show 4% and 8% gross-return scenarios; these bind insurers, not hackathon apps | Life Insurance Products 2024, paras 33.1 and 54.7.1 |
| Customer Information Sheet | A plain-language summary with every policy | Life Insurance Products 2024, Section I item 2 |
| Free-look period | 30 days from receiving the policy document, for terms of one year or more | Life Insurance Products 2024, Section I item 5 |
| Suicide exclusion, non-linked | Within 12 months: at least 80% of premiums paid, or surrender value if higher | Life Insurance Products 2024, para 21 |
| Suicide exclusion, ULIP | Within 12 months: fund value on intimation, plus certain charges deducted after death | Life Insurance Products 2024, para 35 |
| Contestability | No policy contestable on any ground after 3 years (Insurance Act 1938, Section 45) | Life Insurance Products 2024, Section I item 10 |
| Death claims | Settled within 15 days of intimation, or 45 days if investigated | Protection of Policyholders’ Interests 2024, Part A |

Saffron Life’s own rider limits are stricter than the IRDAI caps: for example, its accidental death rider allows at most 100% of the base SA, not 3×.

## Disclaimers, limits and licence

Every product, rate, rider, fund, charge, rule, advisor and customer in the pack is fictional, created only for the TalentAP Mega Hackathon 2026. The app must keep that clear on screen.

### The disclaimer, in the pack’s terms

- Saffron Life and everything about it is **fictional**.
- The products are **not IRDAI-approved**.
- The rates are **not real quotes**. Premium levels were tuned to look broadly like the Indian market, but must not be used for real decisions.
- Nothing in the pack is **financial, insurance, tax or legal advice**.
- Do not compare Saffron’s prices with real insurers’, and do not present them as real prices.

### Synthetic data notice

- Every person, contact detail, product, rate and advisor is synthetic.
- Names are random combinations of common Indian first names and surnames and refer to no real person.
- Emails use the reserved `.example` domain.
- There is no real customer or personal data.
- The IRDAI facts in the glossary are real and cited; regulations change, so check irdai.gov.in before relying on them outside the hackathon.

### What the pack leaves out

- Surrender values (described, never tabulated).
- Bonuses actually declared (only illustrative 4% and 8% rates for par products; terminal bonus not illustrated).
- Claim experience and claim settlement ratios: Saffron Life has none, so none may be shown.
- Taxes.
- Past fund returns for ULIPs.
- Medical underwriting beyond simplified notes.

### Licence and contact

- Licence: “Synthetic data generated.”
- Questions about the brief go to the organisers’ contact address on the problem page.

## Sources

- [BFSI-02 problem page, ZENITH ‘26](https://www.zenith2k26.tech/problem-statements/?id=BFSI-02), opened 18 December 2026. Its text matches the data pack README.
- Data pack `README.md`, `docs/glossary.md` and the files in `data/`.
- Scenario counts computed from `customer_profiles.csv` and `advisor_slots.csv`.
- IRDAI, *Master Circular on Life Insurance Products*, IRDAI/ACTL/MSTCIR/MISC/89/6/2024, 12 June 2024.
- IRDAI, *Master Circular on Protection of Policyholders’ Interests, 2024*, IRDAI/PP&GR/CIR/MISC/117/9/2024, 5 September 2024.
