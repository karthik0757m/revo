# Saffron Shield: 3-minute demo script

Every number below is what the engine produces for the custom persona **Arjun**. If you change the data or assumptions, re-run the app and read the numbers off the screen.

Setup: start the server and delete `state/bookings.json` so the calendar is clean. Open the app in light mode.

---

### 0:00 – 0:20 · The problem

> "Meet Arjun. He's 32, a software engineer in Hyderabad earning ₹18 lakh, with a ₹45 lakh home loan and a two-year-old daughter. His company gives him ₹30 lakh of life cover, so he thinks he's fine. He opened an insurance site once, saw 'sum assured', 'riders', 'premium paying term'… and closed the tab. Most bank customers drop off right there."

### 0:20 – 0:50 · Stage 1: Your Life Story

- Click **Arjun (custom demo)** in the *Judge's quick test* bar. Say clearly that he's a labelled custom persona, because no dataset profile matched.
- Click back to stage 1 for a moment to show that it's one question per screen, in plain language: "What you earn and spend", "Who depends on you?".

> "No form with 40 fields. One question at a time, the way you'd talk to a friend who understands money."

### 0:50 – 1:30 · Stage 2: Your Protection Shield

- Point at **₹1.1 Cr**: "Before we show a single product, we work out what his family actually needs."
- Click the bar segments, and the matching lines under *Why this number?*: home loan ₹45 L, 15 years of family costs ₹67.4 L, daughter's education ₹29 L (₹25 L today becomes ₹85.6 L by 2042 at 8% education inflation), then savings and employer cover subtracted.
- Turn off **Count employer cover**. The gap jumps to **₹1.4 Cr**. "If Arjun changes jobs, that ₹30 lakh walks out the door with him."
- Turn it back on. Switch to **Human life value** for a second (₹2.85 Cr), then back. "Two standard methods; Net Needs is the default because it counts his actual loans and goals."
- Hover a dotted word such as *cover* or *gap*: the tooltip comes straight from the glossary.

### 1:30 – 2:20 · Stage 3: Plan Sandbox

- Click **Find plans that close this gap**.
- "**Saffron Kesaro Term**, ₹1.1 Cr to age 60, **₹1,077 a month**. With ₹1,423 of his budget left, a **Nanhika Child Plan** for his daughter. Total ₹2,402, inside his ₹2,500."
- Open *Plans that don't fit you, and why*: "No ineligible plan is ever shown. Here's the honest reason for each one we filtered out."
- In the sandbox, drag cover to **₹49 L**. The green **Smart Savings Alert** appears: "**₹50 L costs ₹14 a month less than ₹49 L.** That's computed live from the price bands, not hard-coded, and only shown after re-checking his income limit."
- Toggle the **Accidental Death rider**. The price updates instantly, and the 30% rider cap is enforced by the engine.
- Scroll to the **ULIP wealth visualiser**: "For customers who want investment too: the same journey, no separate portal. 4% and 8% are IRDAI illustration rates, not forecasts. Shaded area: the 5-year lock-in."

### 2:20 – 2:50 · Stage 4: Expert Lounge

- Click **Talk it through with an advisor**.
- "Ranked for Arjun: Telugu speakers first, then home-loan and child-planning specialists, then rating."
- Pick a day and a time, choose **Chat**, click **Book**. Show the confirmation and the case summary: "The advisor walks in already knowing his gap, his plan and his loans. No repeating your story."

### 2:50 – 3:00 · Close

> "From confusion to a protected family and a booked expert in under three minutes. Every number came from a tested engine: 250 tests, the official ₹1,045 benchmark, and all 200 customer profiles run end to end with zero errors."

Optional, if time allows: switch to **dark mode**, or click **Over-insured** to show *"You're already well covered"* (we don't push products).

---

## 10 likely judge questions

**1. How do you know your premiums are right?**
The engine implements README §6.1 step by step with Python `Decimal` and `ROUND_HALF_UP`, rounding the base and each rider instalment separately. A test checks the official benchmark: 30M non-smoker, Kesaro Term ₹1 Cr, 30 years, monthly, ₹50 L ADB = ₹914 + ₹131 = **₹1,045**. Floats would give ₹913.

**2. Could the app ever show a plan someone can't buy?**
No. Price combinations exist only if the row is in `premium_rates.csv` (we verified all 39,588 rows obey the written product rules). Customer rules (age, NRI, income, non-earner, child age) filter products, and the basket caps (total cover ≤ age-based income multiple; new non-term cover ≤ 10× income) are checked on the whole basket. A test asserts this for every recommendation across all 200 profiles and both methods.

**3. Why Net Needs as the default instead of HLV?**
HLV only looks at income. Net Needs counts what the family would actually face: loans, years of living costs, children's goals, an emergency buffer, minus savings. Both are available with one toggle, and every assumption is editable.

**4. Aren't you double-counting?**
Loans are paid off from the payout, and EMIs are already excluded from household expenses (per the data dictionary). The 25% of spending that stops on death is removed. Goals are discounted back to today's value. Savings are subtracted once, and retirement savings only if the user chooses.

**5. Why not count his own retirement goal?**
Life cover replaces income for the family. The customer's own pension isn't a need if he dies. The app says this on screen; it's a stated design choice the README leaves to teams.

**6. What happens when the need is bigger than any single plan?**
The combo builder splits cover across eligible term plans, but only when the need exceeds a product's maximum cover. It always enforces the global income cap. If the cap is what limits cover (e.g. a gig worker earning ₹2 L), the app says so plainly: splitting can't get around it.

**7. How does the Smart Savings Alert work?**
Larger covers fall into cheaper price bands. On every cover change we price each higher band threshold from `sa_band_factors`, re-check eligibility and caps at that cover, and only alert when the higher cover costs the same or less. The saving is computed live, never hard-coded.

**8. How do you handle homemakers, NRIs and older customers?**
- *Homemakers:* need a working spouse. Cover is capped at the product's non-earner limit (and the spouse-income multiple), and HLV values their work at ₹3 L/yr. The app explains the cap when it limits cover.
- *NRIs:* see only NRI-eligible products.
- *Older customers:* only terms that end by the maximum maturity age. Riders respect their own entry ages and the age-70 waiver rule.

**9. The slots are in the past. How does booking work?**
A configurable `DEMO_DATE` (default 26 Oct 2026) replaces the system clock. We show only `available` slots on the advisor's working days, outside lunch, never on Diwali (8 Nov), and never slots already booked in our own store. Booking is locked and re-checked, so a second booking of the same slot returns an error. Only modes the advisor offers can be chosen.

**10. Where's the AI? Could an LLM get the numbers wrong?**
Deliberately, no LLM touches any number. The "intelligence" is a deterministic needs engine, an eligibility engine and a recommender that maps gap, budget and risk appetite to product types:
- protection first;
- a child plan if the customer has a young child and an education goal;
- then ULIP / participating / guaranteed savings for high / medium / low risk appetite.

In insurance, trust comes from numbers you can trace, and every rupee on screen can be traced to a line in *Why this number?*.
