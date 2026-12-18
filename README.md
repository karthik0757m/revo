# revo

**ZENITH '26 · BFSI-02 · Intelligent Life Insurance Needs Finder & Digital Advisory Platform**

> Picking this up on a new machine or in a new Claude session? Start with [HANDOFF.md](HANDOFF.md).

revo is a full life insurance advice site: a home page, a catalogue with a page for every plan, plan comparison, four calculators, guides and a glossary, claims and support, an advisor directory, and a demo customer account (saved plans, demo purchase, policies, renewals, consultations). At its centre is a four-step story:

1. **Your Life Story.** One question per screen: age, income, family, loans, existing cover, goals and budget. A quick-test bar loads real dataset profiles in one click.
2. **Your Protection Shield.** Works out the cover your family needs (Net Needs or Human Life Value) *before* showing any product, and traces every rupee of the gap back to a loan, goal or expense.
3. **Plan Sandbox.** Only plans you are eligible for. Change cover, term, payment option, frequency and riders and the price updates live. It also includes a budget-first mode, the **Smart Savings Alert** (band-edge optimiser), a multi-policy combo builder, side-by-side comparison and a ULIP illustration at 4% and 8% returns.
4. **Expert Lounge.** Advisors ranked by language and specialisation, a real 30-minute slot calendar, video/chat/phone booking that can't be double-booked, and a case summary for the advisor.

> ⚠️ **Disclaimer.** Saffron Bank, Saffron Life and every product, premium, rider, fund, advisor and customer here are **fictional**, created for the hackathon. Nothing in this app is a real quote or financial, insurance, tax or legal advice. Premiums exclude taxes.

---

## Run it (Windows · PowerShell · VS Code)

Needs Python 3.10 or newer. Node.js 18+ only if you change the front end.

```powershell
cd path\to\revo
python -m venv .venv
.\.venv\Scripts\Activate.ps1          # if blocked: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
pip install -r requirements.txt
python -m uvicorn backend.api:app --port 8000
```

Open **http://127.0.0.1:8000**. The built site in `web/dist` is committed, so this works without Node.

### Change the front end

```powershell
cd web
npm install
npm run dev        # http://localhost:5173, /api proxied to uvicorn on port 8011
npm test           # Vitest: odometer, plan slugs, renewal dates
npm run build      # writes web/dist — commit it, Render serves it as is
```

macOS/Linux: `source .venv/bin/activate` instead of the `Activate.ps1` line.

### Run the tests

```powershell
python -m pytest -q
```

250 tests, including the README benchmark (**₹914 + ₹131 = ₹1,045/month**), rider caps, homemaker/NRI rules, and an audit that sends **all 200 profiles** (plus Arjun) through every API endpoint with both methods. The audit also covers age boundaries 18–99, zero income, blank BMI/term and zero-gap profiles.

If you have the `pytest-asyncio` plugin installed and it prints a warning, add `-p no:asyncio`.

### Settings

| Env var | Default | What it does |
|---|---|---|
| `DEMO_DATE` | `2026-10-26` | "Today" for the advisor calendar. All slots are 26 Oct – 7 Nov 2026, so we never filter against the system clock. |
| `BOOKINGS_FILE` | `state/bookings.json` | Where bookings are stored. Delete the file to reset the demo. |

### Deploy on Render (free)

The repo includes a `render.yaml` Blueprint.

1. Sign in at https://render.com with GitHub.
2. Click **New → Blueprint**, pick this repo, and click **Apply**.
3. Wait for the build (about 2–3 minutes). The app is served at `https://saffron-shield.onrender.com`, or a similar URL if that name is taken.

Free-tier notes:
- The service sleeps after about 15 minutes without visitors, and the next visit takes 30–60 seconds to wake it. Open the link a minute before you demo.
- Bookings live in the service's temporary disk, so they reset when it restarts or redeploys. That gives each demo a clean calendar.

---

## How it's built

```
backend/
  data_loader.py   loads every data file once; money values kept as Decimal
  pricing.py       README §6.1 premiums and §6.2 ULIP premiums, riders and caps; Decimal + ROUND_HALF_UP
  eligibility.py   README §6.3: age, NRI, income, non-earner, child-plan rules, basket cover caps
  needs.py         Net Needs and Human Life Value, with a line-by-line trace and timeline
  recommend.py     eligibility filter, basket, budget-first search, band-edge optimiser, combo builder
  ulip.py          month-by-month ULIP fund projection (allocation, admin, mortality, FMC)
  advisors.py      advisor ranking, slot calendar (working days, lunch, Diwali), bookings
  personas.py      quick-test personas found by querying the data, plus the custom "Arjun"
  api.py           FastAPI routes only, no maths
web/               React 18 + Vite + TypeScript site (React Router, Zustand, Chart.js, Three.js); web/dist is the build
data/  docs/       the organisers' data pack (docs/problem_statement.md is their README)
tests/             pytest
```

**No calculation happens in the browser or in an LLM.** Every number on screen comes from the backend engine.

### API

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/calculate-needs` | Net Needs / HLV, toggles, editable assumptions |
| POST | `/api/recommend` | Eligible/rejected products with reasons, recommended basket, comparison, alerts |
| POST | `/api/quote` | Price any valid combination (or the most cover for a budget) |
| POST | `/api/ulip-projection` | Year-by-year illustration at 4% and 8% |
| GET | `/api/profiles`, `/api/profiles/{id}` | Dataset profiles and quick-test personas |
| GET | `/api/advisors` · POST `/api/advisors/rank` | Ranked advisors |
| GET | `/api/slots?advisor_id=` | Open slots grouped by date |
| POST | `/api/options` | Payment options and terms the rate table allows for a person and plan |
| POST | `/api/bookings` | Book a slot (409 if taken or mode not offered) |
| GET | `/api/glossary`, `/api/assumptions`, `/api/products` | Reference data for the UI |

---

## Calculation choices (and why)

**Net Needs (default)** = outstanding loans + family living costs + goals + emergency fund + final expenses − liquid savings − market investments, then minus existing cover.
- Living costs: monthly household spending × 12, less the 25% that stops on death, for 15 years, rising at 5.5% inflation and discounted at the 7% return on the payout.
- Goals: today's cost inflated to the target year (8% for education, 5.5% otherwise), then discounted back at 7%.
- Emergency fund: 6 months of household spending.
- Final expenses: ₹1.5 L.
- The 15-year horizon is our own assumption (`expense_horizon_years`); every other default comes from `reference_assumptions.json`, and all of them can be edited on screen.

**Human Life Value** = present value of income until 60, less 30% self-consumption, growing 6% and discounted at 7%. A homemaker's HLV uses the ₹3 L/yr value of work at home.

The gap is rounded up to the next ₹5 lakh. If it is zero we say "You're already well covered" and recommend nothing.

| Decision | Reason |
|---|---|
| The customer's own retirement goal isn't counted as a need | Life cover replaces the family's income, not the customer's pension. Shown on screen. |
| Employer cover counted by default, with a toggle | Matches `reference_assumptions.json`; the toggle shows the risk of losing it when changing jobs. |
| Retirement savings not counted by default, with a toggle | Same as above. |
| For non-earners the 10×-income non-term cap is replaced by the product's non-earner cap | 10 × ₹0 = ₹0 would block products the data explicitly opens to non-earners. |
| The ULIP projection credits each year's premium at the start of the year | A simplification; it slightly overstates the fund for monthly payers. |
| ULIP modal factors are exactly 1/2, 1/4, 1/12 | The README says so; the data rounds 1/12 to 0.083333. |

**Smart Savings Alert.** Each time the cover changes, the next cover-band thresholds are priced (after re-checking eligibility and the income caps). The alert only shows when more cover genuinely costs the same or less. Example from the engine: ₹50 L costs ₹14/month less than ₹49 L on Kesaro Term for Arjun.

**Combo builder.** Only used when the need exceeds a single product's maximum cover. Cover is split across eligible term plans under the global income cap. When the income cap is what limits cover, the app says so: splitting can't get around it.

## Demo persona

**Arjun** (32, software engineer, Hyderabad, ₹18 LPA, ₹45 L home loan, 2-year-old daughter, ₹30 L employer cover) is a **custom persona**. No profile in `customer_profiles.json` matches him (the closest, CUS-MMCBBWAF, has a ₹1.27 Cr home loan), so the app labels him as custom.

Engine output for Arjun:
- Net Needs ₹1,46,20,048, minus ₹7 L savings and ₹30 L employer cover, gives a **₹1.1 Cr gap**.
- Recommended: Kesaro Term ₹1.1 Cr for 28 years at **₹1,077/month**, plus Nanhika Child Plan ₹2.5 L at ₹1,325/month. Total **₹2,402** against his ₹2,500 budget.

The pitch script and likely judge questions are in [`docs/pitch.md`](docs/pitch.md).
