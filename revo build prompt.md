# ROLE
You are a senior full-stack engineer, fintech product designer and insurance domain analyst. Build "Saffron Shield", a hackathon-winning entry for ZENITH '26, problem statement BFSI-02: Intelligent Life Insurance Needs Finder & Digital Advisory Platform.

# CONTEXT
Saffron Bank (fictional Indian retail bank) sells life insurance through Saffron Life (fictional). Customers abandon the buying journey because of jargon, manual cover calculation and no personal guidance. Build an empathetic, zero-jargon platform that turns an intimidating insurance form into an intuitive financial story.

I will provide:
- `README.md` / the official problem statement
- `data/`: products.csv, products.json, riders.csv, premium_rates.csv (39,588 rows), ulip_funds.csv, ulip_mortality_charges.csv, customer_profiles.csv, customer_profiles.json (200 customers), customer_goals.csv (371 goals), reference_assumptions.json, advisors.csv (15), advisor_slots.csv (2,201)
- `docs/glossary.md`
- A reference UI image

If any of these is missing, ask me for it. Do not invent its contents. The README is the source of truth whenever it conflicts with this prompt.

# TECH STACK
- Backend: Python 3.11+, FastAPI, pandas, `decimal`. Load all data into memory on startup.
- Frontend: semantic HTML5, modular CSS, vanilla JavaScript, Chart.js or ApexCharts. Responsive on mobile and desktop.
- Tests: pytest.
- Must run locally on Windows (PowerShell, VS Code) with clear setup commands.
- Keep all calculations in the backend, in modules separate from API routes and UI. No LLM performs any calculation.

# DESIGN: "Warm Fintech Trust"
Take the layout geometry, rounded cards and chart style from the reference image (dark fintech UI, left icon rail, glowing area charts), but make it feel safe and calm. A middle-class parent should not feel they are on a crypto terminal.

- Canvas #F8F9FA, cards #FFFFFF, borders #E5E7EB, card radius 16px
- Text and headers: Deep Trust Navy #0F172A
- Primary buttons: Warm Saffron #EA580C
- "Protected / Goal met": Emerald #10B981
- Dark mode toggle in the top-right that switches to the reference look (#0F0F0F, amber/copper gradients)
- Left icon rail + 4-step stepper: **1. Your Life Story → 2. Your Protection Shield → 3. Plan Sandbox → 4. Expert Lounge**
- Progressive disclosure: one main question or decision at a time. Never 6 dense widgets on one screen.
- Warm, conversational copy. Treat users as people, not leads.
- Every technical term (Sum Assured, Rider, Sum at Risk, Surrender Value etc.) gets a dotted underline; hover or tap opens a one-sentence plain-English explanation sourced from glossary.md.

# UX PATTERNS TO BORROW
- From Policybazaar: one question per screen (Gender → Age → Smoker → Income…), side-by-side plan comparison, rider toggles with instant price updates, monthly/annual price toggle
- From Ditto: plain-English jargon buster, transparent "What's NOT covered" section (use `key_exclusions`), calendar-based advisor booking, a checkup of the customer's existing cover
- From Acko: visual life timeline (ages 30, 45, 60, 85, adapted to the user's age), clean sliders, high-contrast cards
- From HDFC Life / ICICI Prudential: HLV and goal calculators, 4% vs 8% illustrations, riders built into the quote flow
- Beat them on: calculating true need (including loans and goals) BEFORE showing any quote, a real-time interactive sandbox, and protection + investment in one journey with no separate portals
- Do not show claim settlement ratios or any other trust statistic. The dataset has none.

# FEATURES

## 1. Your Life Story (Needs Finder)
- Capture via visual cards: age, gender, smoker status, residency, income, income growth, spouse and spouse income, children and ages, dependent parents, household expenses, all four loan types, existing individual and employer cover, savings, investments, future goals, risk appetite, monthly budget, preferred term, preferred language.
- "Judge's Quick-Test Bar" at the top: one-click loading of real profiles from customer_profiles.json, including Homemaker, NRI, High earner / HNI, Gig worker, Over-insured, and Over-age. Find these by querying the data.
- Two methods with a toggle:
  - **Net Needs (default):** all outstanding loans + family living expenses over a configurable horizon (default 15 years, inflation-adjusted, less the 25% share that stops on death) + inflation-adjusted future goals (8% for education) + emergency fund + final expenses, minus applicable existing cover, liquid savings and applicable investments. Avoid double-counting.
  - **Human Life Value:** present value of future income until age 60, less 30% self-consumption, at 6% growth and 7% discount rate.
- Live toggles: "Count employer cover?" and "Include retirement savings?". The gap updates instantly.
- All assumptions come from reference_assumptions.json and are editable.

## 2. Your Protection Shield
- Show recommended cover, existing cover and the gap, with a visual breakdown.
- "Why this number?": trace the total to each loan, goal and expense.
- Life timeline showing what the family has at key ages, with and without the policy.
- If the gap is zero, say "You're already well covered" and do not push a product.

## 3. Plan Sandbox
- Filter by every eligibility rule in the README: entry age, maturity age, term, payment option rules, SA min/max/step, minimum income, age-based income multiple on total individual cover, 10x cap on new non-term cover, non-earning applicant and spouse-income rules, NRI eligibility, `extra_rules`. Apply caps to the whole basket.
- Recommend a tailored plan or mix based on gap, budget and risk appetite (e.g. Kesaro Term for protection + Nanhika Child Plan for a child, only if both are eligible and affordable). Show "Why this fits you" bullets and, for rejected products, why not.
- Side-by-side comparison of up to 3 plans.
- Live controls: cover, policy term, payment option, payment mode, riders. Only allow combinations that exist in premium_rates.csv and pass all rules.
- Budget-first mode: "What's the most cover I can get for ₹X/month?"
- **Band-Edge Optimizer:** on every cover change, price the next band thresholds from `sa_band_factors`. If a higher cover genuinely costs the same or less, show a green "Smart Savings Alert" with the actual computed difference. Never hardcode an example, and re-check eligibility and caps at the higher cover.
- **Multi-Policy Combo Builder:** only when the needed cover exceeds a single product's actual `max_sum_assured_inr`, split across eligible term products while enforcing the global income cap. If the income cap itself is the limit, say so; splitting cannot bypass it.
- **ULIP Wealth Visualizer:** year-by-year fund value and sum at risk at 4% and 8% gross scenarios, including allocation charge, admin charge, fund management charge and monthly mortality charge. Highlight the 5-year lock-in. Label as illustrations, not forecasts.

## 4. Expert Lounge (Advisor Matchmaker)
- Rank advisors by match on preferred_language and relevant specialisations, then by rating.
- Show only available 30-minute slots, grouped by date. Respect working days, lunch breaks and the 8 Nov 2026 Diwali holiday.
- **Important:** all slots are between 26 Oct and 7 Nov 2026, which is in the past. Use a configurable `DEMO_DATE` (default 2026-10-26). Never filter against the system clock.
- User picks video, chat or phone (only modes that advisor supports). Persist the booking and prevent double booking.
- Show a case summary for the advisor: profile, gap, selected plan, riders.

# EXACT PRICING RULES
Implement README section 6 exactly. In particular:
- Base annual = rate_per_1000 × (SA / 1000) × SA band factor. Use initial SA for increasing/decreasing products.
- Riders: none on single pay. Enforce age, SA, term and category caps (health ≤ 100% of base premium, all other riders combined ≤ 30%). Waiver of premium needs entry age + paying term ≤ 70.
- Round the base instalment and each rider instalment separately to the nearest rupee with `Decimal` and `ROUND_HALF_UP`, then sum. No floats in money calculations. No taxes.
- ULIPs use the separate rules in section 6.2.

**Benchmark that must pass:** 30-year-old male, non-smoker, Kesaro Term, ₹1 Cr, 30 years, regular pay, monthly, + ₹50 L Accidental Death Rider = ₹914 + ₹131 = **₹1,045/month**.

# API
- `POST /api/calculate-needs`
- `POST /api/recommend`
- `POST /api/quote`
- `POST /api/ulip-projection`
- `GET /api/profiles`, `GET /api/advisors`, `GET /api/slots`, `POST /api/bookings`

# DEMO PERSONA
The pitch follows "Arjun": 32, software engineer, Hyderabad, ₹18 LPA, ₹45 L home loan, 2-year-old daughter, ₹30 L employer cover. First search the dataset for a real profile that closely matches. If none exists, add him as a clearly labelled custom persona and never claim he is from the dataset.

# EXECUTION PLAN (48 hours)
Work in this order. At the end of each phase, run it, show me the test results, and wait for my go-ahead.

1. **Hours 1–8, Data & math engine:** inspect the real data files first and report anything that contradicts this prompt. Build loaders and the pricing engine. Unit-test the benchmark, rider caps, homemaker rules, NRI filter and null handling.
2. **Hours 9–16, Needs & recommendation APIs:** both calculation methods, eligibility, ranking, band-edge optimizer, combo builder, ULIP projection.
3. **Hours 17–34, Frontend:** the 4-stage journey, charts, glossary tooltips, quick-test bar, booking calendar, dark mode, mobile layout.
4. **Hours 35–48, Audit & pitch:** run all 200 profiles end to end with zero crashes (blank `bmi`, blank term preference, age boundaries, zero income, zero gap). Then write a 3-minute demo script taking Arjun from confusion to a booked advisor slot, plus 10 likely judge questions with answers.

# DEFINITION OF DONE
- [ ] All four stages work end to end
- [ ] Benchmark returns exactly ₹1,045/month
- [ ] No ineligible product or invalid combination is ever shown
- [ ] All 200 profiles run without errors
- [ ] Every number on screen comes from the engine, nothing hardcoded
- [ ] Booking works with the demo date
- [ ] Usable on a phone
- [ ] README with setup and run commands
- [ ] A disclaimer that all products and prices are fictional and not financial advice

# START
Confirm you have all the files, inspect them, then give me the folder structure and begin Phase 1.
