# revo: handoff notes

Everything needed to pick this project up on another machine, or in a new Claude session, without the old chat.
Last updated 18 Dec 2026, after the React rewrite (full site: catalogue, calculators, learn, claims, advisors, demo account).

- **What it is:** revo, our entry for ZENITH '26 problem **BFSI-02**, an intelligent life insurance needs finder and digital advisory platform. The full brief is in [`revo build prompt.md`](revo%20build%20prompt.md); the organisers' problem statement is in [`docs/problem_statement.md`](docs/problem_statement.md).
- **Repo:** https://github.com/karthik0757m/revo (branch `main`).
- **Live site:** https://saffron-shield.onrender.com (Render free plan, redeploys on every push to `main`).
- **Setup README:** [`README.md`](README.md) covers setup, the API table and the reasoning behind each calculation choice. This file is the "where are we and how do we work" companion to it.

---

## 1. Start on a new laptop

Install **Git**, **Python 3.10+** (tick "Add Python to PATH" on Windows), **Node.js 18+** (only to change or test the front end) and, if you want, **Claude Code**. Then:

```
git clone https://github.com/karthik0757m/revo.git
cd revo
pip install -r requirements.txt
python -m pytest -q -p no:asyncio      # expect: 263 passed
cd web && npm install && npm test && cd ..   # expect: 8 passed (Vitest)
python -m uvicorn backend.api:app --port 8000
```

Open http://127.0.0.1:8000. The first `git push` asks you to sign in to GitHub as **karthik0757m** in the browser.

- `-p no:asyncio` only silences a pytest plugin that was installed on the original laptop. It is harmless anywhere else.
- Before you start, run `git pull`. Before you stop, commit and push. That keeps two laptops in step.
- The built site (`web/dist`) is committed, so the server works without Node. **After any front-end change run `npm run build` in `web/` and commit `web/dist`.**
- **Demo bookings** live in `state/bookings.json`, which git ignores. Delete that file before a demo so the calendar starts empty.

### Prompt for a new Claude Code session

Open Claude Code in the `revo` folder and paste:

> This is revo, my ZENITH '26 BFSI-02 hackathon entry (life insurance needs finder). Read HANDOFF.md first, then README.md. Run both test commands from HANDOFF.md section 1 before changing anything. Then let's continue with …

---

## 2. Where the project stands

Every phase in the build prompt is done, plus four rounds of extra features. All of it is pushed and tested.

| Commit | What it added |
|---|---|
| `70ec262` | Phases 1–4: data loaders, pricing engine, eligibility, needs (Net Needs and HLV), recommender, ULIP illustration, advisor matching and booking, FastAPI, the four-step front end, a 200-profile audit, README, pitch |
| `0a07599` | `render.yaml` Blueprint for free hosting on Render |
| `c827c11` | Design tokens and motion CSS, the 3D glass-shield landing hero, the live Plan Sandbox (sliders, odometer price, band-edge celebration), a mobile overflow fix |
| `52000d0` | Step 2 Life Protection Timeline scrubber; app renamed from "Saffron Shield" to **revo** |
| `pro-shell` merge | Site header and footer, home sections, plan catalogue and plan pages, claims, glossary; hackathon wording removed from the site |
| React rewrite | Front end rebuilt in React (`web/`). Adds compare, four calculators, guides, advisor directory, demo account (sign-in by name only, saved plans, 3-step demo purchase, policies, renewals, consultations), `/api/options`, SPA serving. Old `frontend/` removed. Design: `docs/superpowers/specs/2026-12-18-revo-react-platform-design.md` |

**Tests:** 263 Python tests pass (some are parametrised). 8 Vitest tests pass: odometer carry, unique plan slugs, renewal dates and grace periods.

**Last browser checks (Playwright):**
- desktop at 1360px;
- 375px phone width in light and dark mode, with no sideways scroll on the landing page, Step 2 or the sandbox;
- the live site was checked after the Render setup.

**Not yet checked:** the live site has not been checked since the last two pushes. Open it once and confirm the tab title says "revo".

---

## 3. Key numbers (use these to spot regressions)

| Check | Expected |
|---|---|
| Official benchmark (30, male, non-smoker, ₹1 Cr, 30 years, regular pay, monthly, with ADB rider) | ₹914 base + ₹131 rider = **₹1,045/month** |
| Arjun's protection gap | **₹1.1 Cr** (gross need ₹1,46,20,048) |
| Arjun's recommended plans | Kesaro Term ₹1.1 Cr for 28 years, ₹1,077/month, plus Nanhika Child Plan ₹2.5 L at ₹1,325/month, **₹2,402/month** in total |
| Band-edge alert (Kesaro Term, 28 years) | ₹49 L costs ₹528/month; ₹50 L costs **₹514/month**, which is ₹14 less |
| Arjun's timeline | Loans ₹45 L → ₹5.8 L at 49 → paid off at 50. Education goal (₹25 L) at 48. Child turns 25 at 55. Cover ₹1.43 Cr until 47, ₹1.4 Cr from 48 to 59, none from 60. Ends at 85 |
| Top advisor for Arjun | Manjunath Gowda (speaks Telugu) |

**Arjun** is a labelled custom demo persona (`CUSTOM-ARJUN` in `backend/personas.py`), not a profile from the data:
- 32-year-old man in Hyderabad, earning ₹18 L a year;
- non-working spouse and a 2-year-old child;
- ₹45 L home loan over 216 months at 8.5%;
- ₹30 L of employer cover;
- ₹25 L child-education goal for 2042;
- budget of ₹2,500 a month.

---

## 4. Architecture

```
Browser (vanilla JS, no build step)  ──HTTP/JSON──►  FastAPI (backend/api.py)  ──►  engine modules  ──►  data/*.csv|json
```

**Rule:** the front end does no insurance maths. Every number comes from the API. The browser only formats and animates.

### Backend (`backend/`)

| File | Job |
|---|---|
| `data_loader.py` | Loads the 12 data files once (`store()`, cached). Rates are keyed `(pid, option, age, term, gender, smoker)` → `(Decimal rate, ppt)`. `D()` builds a `Decimal` from a string |
| `pricing.py` | README §6.1 pricing: rate × SA/1000 × band factor × modal factor. Uses `Decimal` with ROUND_HALF_UP, rounding the base and each rider separately. Also has `inr()` for Indian digit grouping, rider caps and ULIP quotes (§6.2, exact 1/12-style modal factors) |
| `eligibility.py` | §6.3 rules: entry age, NRI, income limits, non-earners, Nanhika child age 0–15, and basket caps (`basket_check`, `headroom`) |
| `needs.py` | Net Needs (loans + 15-year inflation-adjusted living costs + discounted goals + emergency fund + final expenses − savings − existing cover; gap rounded up to ₹5 L) and Human Life Value. Also the older 4-point `timeline()` used by the "Your family over the years" card. `AS_OF_YEAR = 2026` |
| `recommend.py` | Basket builder: picks a protection plan, then child, savings or ULIP plans if budget and limits allow. Also the budget-first search, band-edge alerts and the multi-plan split (only when one product's maximum SA is too small) |
| `ulip.py` | Month-by-month ULIP fund illustration at 4% and 8%, with every charge |
| `advisors.py` | Ranks advisors (shared language counts double, then matching specialisms, then rating). Finds free slots (working days, no lunch hour, Diwali 2026-11-08 is a holiday, `DEMO_DATE`). Books with a file lock; a double booking returns 409 |
| `life_timeline.py` | **Newest.** One snapshot per age (amortised loan balances, dependents, goals reached, cover in force) plus milestones, for the Step 2 scrubber |
| `personas.py` | Arjun plus the quick-test personas: homemaker, NRI, high earner, gig worker, over-insured, oldest customer |
| `api.py` | HTTP layer only: validation and wiring. Serves `frontend/` at `/static` and `index.html` at `/` |

### API

| Method | Path | Returns |
|---|---|---|
| POST | `/api/calculate-needs` | Gap, need breakdown, offsets, notes and the 4-point timeline |
| POST | `/api/life-timeline` | `{start, end, milestones[], snapshots[]}` for the scrubber |
| POST | `/api/recommend` | Basket, eligible and rejected plans (with reasons), band alerts, combo split, notes |
| POST | `/api/quote` | One priced plan: instalments, riders, `min_sa`/`max_sa`/step, options, band alerts. Also supports budget mode |
| POST | `/api/ulip-projection` | Year-by-year ULIP fund values and charges |
| GET | `/api/profiles`, `/api/profiles/{pid}` | The 200 dataset profiles and the custom personas |
| GET | `/api/products`, `/api/assumptions`, `/api/glossary` | Reference data (glossary text has markdown `*` stripped) |
| GET/POST | `/api/advisors`, `/api/advisors/rank`, `/api/slots`, `/api/bookings` | Advisor matching and booking |

### Front end (`web/`)

React 18 + Vite + TypeScript (loose: `strict` off), React Router 7 (browser URLs, `viewTransition` on links), Zustand stores, Chart.js and Three.js from npm. The styles are the original `tokens.css`, `animations.css` and `app.css`, unchanged, plus `site.css` for the new pages. `#root` and `#page` use `display: contents` so the body grid from `app.css` still lays out header, rail, stepper, main and footer.

| Path | Job |
|---|---|
| `src/main.tsx` | Router (all routes below) and page titles ("revo · …") |
| `src/components/Layout.tsx` | Header with Life insurance and Calculators menus, phone drawer, theme toggle, footer with disclaimer, glossary tooltips, view-transition tagging |
| `src/stores/journey.ts` | The four-step state (was `S`): person, needs, rec, sandbox, quote with stale-reply guard, band-edge detection |
| `src/stores/data.ts` | Products, glossary, sample profiles, advisors (loaded once). **Selectors must not return a fresh `[]`**: use `EMPTY`, or Zustand loops (React error 185) |
| `src/stores/account.ts` | Demo account in `localStorage` key `revo-account`: user, saved plans, policies, bookings, profile |
| `src/journey/*` | Story, Shield (+ Timeline), Sandbox (+ ULIP tool and chart), Lounge |
| `src/components/QuoteTool.tsx` | Sample price for any non-ULIP plan (plan pages, premium calculator). Terms come from `/api/options` |
| `src/components/Booking.tsx` | Advisor card, slot picker, confirmation; used by the journey and `/advisors` |
| `src/pages/*` | Home, Insurance (catalogue, plan page, compare), Calculators, Learn (guides, glossary), Claims, Advisors, Account, Buy, NotFound |
| `src/lib/renewals.ts` | Calendar maths for demo policies (due dates, 15/30-day grace). Uses local dates, never `toISOString` |
| `src/lib/heroShield.js` | The 3D shield, loaded as its own chunk on the home page only |

**Routes:** `/`, `/insurance`, `/insurance/:slug`, `/compare`, `/calculators` (+ `/life-cover`, `/hlv`, `/term-premium`, `/ulip`), `/learn`, `/learn/:guide`, `/learn/glossary`, `/claims`, `/advisors`, `/signin`, `/account` (+ `/plans`, `/policies`, `/renewals`, `/consultations`, `/profile`), `/buy/:savedPlanIds`, `/plan/story|shield|sandbox|advisor`.

**Honesty rules kept on purpose:** prices outside the journey are labelled "Sample price" (`/api/quote` doesn't check product eligibility); only plans saved from the journey can be bought; sign-in asks for a name only, never a password; the demo purchase collects no payment details; no claim settlement ratio, testimonials or customer counts anywhere.

### The user journey

0. **Home page:** 3D shield, **Calculate my cover** (goes to `/plan/story`), **Try a sample family** (loads Arjun and jumps to `/plan/shield`), plan types, how it works, calculators, rights as a policyholder, FAQ.
1. **Your Life Story:** 7 questions, plus a quick-test bar for loading personas.
2. **Your Protection Shield:**
   - the gap figure, need bar and cover bar;
   - Net Needs / Human Life Value switch and toggles;
   - the **Life Protection Timeline scrubber**;
   - the "Why this number?" breakdown and the 4-point timeline;
   - editable assumptions.
3. **Plan Sandbox:**
   - recommended plans with reasons, and plans that don't fit with reasons;
   - the sandbox, with cover, term and rider sliders, the odometer price and band-edge alerts;
   - side-by-side comparison of up to 3 plans;
   - the ULIP growth chart.
4. **Expert Lounge:** ranked advisors, slot picker, booking confirmation and the case summary the advisor sees.

---

## 5. Features added after the four phases

### Design system (`styles/tokens.css`, `styles/animations.css`)
- **Palette:**
  - canvas #F8F9FA, cards #FFFFFF, ink #0F172A;
  - saffron accent #EA580C, emerald protection colour #10B981;
  - dark mode: graphite surfaces #0F0F0F / #1A1917 / #24221F.
- **Contrast fixes** (both measured; everything else passes WCAG 4.5:1):
  - **Filled buttons use #C2410C, not #EA580C,** because white text on #EA580C is only 3.6:1. #C2410C gives 5.2:1.
  - **Muted text is #64748B,** because #94A3B8 failed at 2.6:1.
- **Motion:**
  - normal transitions: `cubic-bezier(0.22,1,0.36,1)`;
  - springy button hover: `cubic-bezier(0.34,1.56,0.64,1)`;
  - durations 140 / 200 / 380 ms;
  - everything is disabled under `prefers-reduced-motion`.
- **First visit:** the theme follows the device's dark/light setting, then the user's choice is saved in `localStorage`.
- **Removed on purpose:** the dark-mode copper glows and gradient cards (an "AI-made" look).

### 3D landing hero (`js/hero-shield.js`)
- **The shield:** low-poly extruded saffron glass (`MeshPhysicalMaterial` with a clearcoat) around a solid core, with bright edge lines.
- **Motion:** tilts toward the cursor and bobs gently when idle.
- **Built for weak GPUs:**
  - about 300 triangles and no post-processing;
  - no `transmission` (it would draw the scene a second time every frame);
  - pixel ratio capped at 1.5 and a low-power GPU setting;
  - the animation stops when off screen or when the tab is hidden;
  - everything is cleaned up when you leave the landing page.
- **Fallbacks:** an SVG shield if WebGL fails; a single still frame under reduced motion.
- **Magnetic button:** **Calculate my cover** drifts up to 10px toward the cursor within 80px. It uses the CSS `translate` property so it combines with the spring hover. Off on touch screens and under reduced motion.

### Live Plan Sandbox (`js/sandbox.js`)
- **Sliders:** cover, term (steps only through terms the plan allows) and rider cover reprice through `/api/quote`.
  - While dragging, only the price panel redraws, 160 ms after movement stops, so a drag is never interrupted.
  - Old replies that arrive late are ignored.
- **Odometer price:**
  - each digit is a 0–9 strip that rolls; higher digits move only while the digits below carry (9 → 0);
  - 700 ms ease-out with `requestAnimationFrame`;
  - screen readers hear only the final price;
  - logic tested in `tests/js/odometer.test.mjs`.
- **Band-edge celebration:**
  - fires when cover lands exactly on a band edge (₹50 L, ₹1 Cr …, from the product's `sa_band_factors`) and one step below costs the same or more;
  - if you jump there from far away, it makes one extra quote request to price the step below;
  - shows an emerald "Smart savings alert" pill with a spring pop, two ring pulses and 10 CSS sparks that pass behind the text;
  - plays once per landing.

### Life Protection Timeline (`backend/life_timeline.py`, `js/timeline.js`)
- **Range:** current age to 85, or to 99 if a Whole Life plan is in the basket.
- **Milestones:**
  - today;
  - ULIP lock-in ends (age + 5);
  - each loan paid off (rounded up to a whole year);
  - each goal's target year;
  - each child turns 25;
  - retirement (60, listing which cover ends and which keeps running);
  - 85, the support horizon.
- **Snapshot at age X:**
  - remaining loans, properly amortised with each loan's own EMI and interest rate;
  - dependents: spouse until you're 85, children under 25, parents under 85;
  - goals reached, in today's money;
  - cover in force: existing cover plus each plan, for its term.
- **Interaction:**
  - the scrubber only reads precomputed rows: no request per drag and no page redraw;
  - readouts ease to new values; the milestone card glows in once;
  - pins glow emerald for family events and saffron for lock-in, retirement and 85.
- **Loading:** fetches the plan recommendation itself, because Step 2 comes before Step 3.

---

## 6. Calculation choices to be ready to defend

These are covered in full in the README "Calculation choices" section. In short:
- **Homemakers:** the "10× income" limit for savings plans would allow ₹0 for someone with no income, so the plan's own non-earner limit applies instead.
- **Own retirement goal:** left out of the cover need, because life cover replaces the family's income, not your pension.
- **Living costs:** 15-year horizon, adjustable; it's an added default, not one from `reference_assumptions.json`. 25% of spending stops if the customer dies.
- **Homemaker HLV:** work at home is valued at ₹3 L a year, from the assumptions file.
- **Band-edge alerts and rounding:** alerts never fire on the default recommendation, because the gap is rounded to ₹5 L steps, which already sit on band edges. They appear when the user moves the cover slider.
- **ULIP shortcut:** each year's premium is credited at the start of the year even for monthly payers, which slightly overstates fund growth. There's a note in the code.
- **Timeline, existing cover:** profiles don't record when existing personal policies end, so the timeline assumes they last until retirement. Employer cover ends at retirement too.
- **Timeline, Whole Life:** these plans run "to age 99" (term = 99 − entry age) and pay out then, so at 99 the cover shows as matured.
- **Rate table:** all 39,588 rows obey the written product rules, so the engine trusts the table to say which age/term combinations exist.

---

## 7. Workflows

### Before every change
1. `git pull`
2. Run both test commands from §1.

### Making a change
- **Insurance maths goes in `backend/`,** with a pytest test. Never put calculations in the front end.
- **Styles use token variables** (`var(--saffron)`, `var(--space-4)` …), not hard-coded colours or sizes.
- **New motion** goes in `styles/animations.css`, with a reduced-motion override in the block at the bottom.
- **New pages** go in `web/src/pages` with a route in `main.tsx`. Use the token variables and existing classes (`card`, `btn`, `seg`, `plan-tile` …).
- **Rebuild and commit `web/dist`** after every front-end change; Render serves the committed build.
- **Code edited by script:** edit with a script file instead of a long inline shell command when the code contains `$$` or many quotes. Claude Code's shell checker has blocked inline edits like that before.

### Checking in a browser
1. Run `npm run build` in `web/`, then start the server on a spare port, e.g. `python -m uvicorn backend.api:app --port 8011`. (Or `npm run dev` in `web/` with uvicorn on 8011.) (Port 8000 got stuck on the old laptop; see gotchas.)
2. Click through **Try a sample family** (Arjun) → Step 2 → Step 3 → **Fine-tune this plan** → move the sliders.
3. Check light and dark mode, and a **375px** width. The page must not scroll sideways: `document.documentElement.scrollWidth <= clientWidth`.
4. Compare the numbers with §3.

Claude Code used the Playwright browser tools for this, setting slider values through `input` events and reading results with `browser_evaluate`.

### Committing and deploying
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` when Claude writes them.
- Pushing to `main` deploys to Render automatically (2–3 minutes). The free plan sleeps after about 15 minutes idle; the first visit after that takes 30–60 seconds. **Open the site a minute before a demo.**
- Live bookings reset whenever Render restarts.
- `render.yaml` sets `PYTHON_VERSION=3.11.9` and `DEMO_DATE=2026-10-26`, with `/api/assumptions` as the health check.

### Gotchas we hit
- **Port 8000 stuck:** a leftover server process held port 8000 on the old laptop. Use another port, or restart the computer.
- **`uvicorn --reload` didn't reload** in that setup. Restart the server after backend changes.
- **₹ crashes Python output on Windows:** printing ₹ to the console raises `UnicodeEncodeError`. Prefix the command with `PYTHONIOENCODING=utf-8`.
- **Python 3.10 f-strings:** you can't reuse the same quote character inside an f-string's `{}` (that only works from Python 3.12). Use single quotes inside.
- **`debounce` and load order:** `debounce` lives in `app.js`, which loads after `sandbox.js` and `timeline.js`. Calling it at their top level broke slider repricing once. That's why `sandbox.js` has its own timer.
- **Phone-width overflow:** mobile grid columns must be `minmax(0, 1fr)`, not `1fr`, or wide content pushes the page sideways.
- **Headless browsers throttle animation frames** (about 4 per second), so animations look jumpy in automated checks. Test animation maths with fake timestamps instead (see the odometer test).
- **"Transition was skipped" in the console** is harmless. It means one page transition interrupted another, for example when the sample family jumps straight to Step 2.
- **Git line-ending warnings** (LF/CRLF) on Windows are harmless.

---

## 8. Open items and ideas

- [ ] **Push access:** on the new laptop git is signed in as `AgentZero09`, which can't push to `karthik0757m/revo`. Sign in as karthik0757m or add AgentZero09 as a collaborator, then `git push origin main`.
- [ ] Open the live site after the push and click through home → sample family → sandbox → buy (demo) → My policies.
- [ ] Optional: rename the Render service from `saffron-shield` to `revo` **in Render's settings** for a "revo" web address. Don't just edit `render.yaml`, because that may create a new service at a new URL. Update the README links afterwards.
- [ ] Optional: delete the older 4-point "Your family over the years" card on Step 2 now that the scrubber covers it.
- [ ] Optional: let the sandbox's "Use this in my plan" also refresh the Step 2 timeline (today it uses the plan recommendation as loaded).
- [ ] Rehearse with [`docs/pitch.md`](docs/pitch.md): the 3-minute script and 10 likely judge questions, with numbers checked against the app.
- [ ] Before the demo: delete `state/bookings.json`, warm up the Render site, and use Arjun.

**Legal and naming:**
- "Saffron Life", "Saffron Bank" and every product, rider, fund and advisor come from the hackathon's fictional dataset. Keep the on-screen disclaimer.
- The app's own name is **revo**.
