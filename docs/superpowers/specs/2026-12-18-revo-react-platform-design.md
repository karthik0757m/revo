# revo: from a 4-step tool to a full advice platform (React rewrite)

Date: 2026-12-18 · Status: draft for approval

## 1. Intent

revo is our ZENITH '26 BFSI-02 entry: a life insurance needs finder for the fictional Saffron Bank and Saffron Life. Today it is one page: a landing hero and the four-stage journey (Life Story → Protection Shield → Plan Sandbox → Expert Lounge).

The user wants revo to feel as complete and professional as Policybazaar, while **keeping revo's look**. Policybazaar feels professional because of what surrounds its quote journey:
- a header with menus;
- product catalogue and detail pages;
- a calculators hub;
- learning content;
- claims and support pages;
- a customer account;
- a rich footer.

revo gets the same breadth for **life insurance only**, and every page leads back into the four-stage journey, which is still what the judges mark.

The site's name is **revo** everywhere: the `<title>` of every page, the header wordmark, the footer, meta tags and the favicon. "Saffron Bank" and "Saffron Life" appear only as the fictional bank and insurer whose products revo advises on, as the dataset requires.

## 2. Goals, non-goals, anti-goals

**Goals**
1. A multi-page React site with Policybazaar-level breadth: home, product catalogue and detail pages, plan comparison, calculators hub, learn centre, claims and support, advisor directory, and a demo customer account with a demo purchase flow.
2. The four-stage journey works exactly as today. It reproduces every figure in HANDOFF §3.
3. revo's look is kept:
   - the tokens in `styles/tokens.css` (saffron #EA580C / #C2410C, emerald, navy ink, graphite dark mode);
   - Bricolage Grotesque and Figtree;
   - the 3D glass shield;
   - the spring, odometer, band-edge and timeline motion;
   - reduced-motion handling;
   - the WCAG contrast fixes.
4. Responsive: no sideways scroll at 375px, in light and dark mode.

**Non-goals**
- Motor, health, travel or any non-life insurance.
- Real sign-in, real payments or real policy issuance.
- Changes to the pricing, eligibility, needs or recommendation engines.

**Anti-goals** (failure even if everything "works")
- Showing fictional products or prices as real, or comparing them with real insurers.
- **Made-up trust signals:** claim settlement ratios (the brief says Saffron has none), testimonials, customer counts or star ratings for revo itself.
- A password field, or a card or UPI payment form. The demo must never collect credentials or payment details.
- **Regressions:** HANDOFF §3 numbers, the 255 Python tests, the odometer, band-edge alerts, the timeline scrubber or the 3D hero.
- Insurance maths in the browser. The HANDOFF rule still stands: every money figure comes from the API.

## 3. Constraints

- The backend is FastAPI (Python 3.11 on Render). It stays the single source of every number.
- **Deployment:** Render free plan, one web service, auto-deploys on push to `main`. The service is called `saffron-shield`. Its URL is unchanged by this work; renaming it is a separate step in Render's dashboard (HANDOFF §8).
- **Fixed demo date:** advisor slots are 2026-10-26 to 2026-11-07, served with a fixed `DEMO_DATE`. `/api/slots` already returns `demo_date`.
- **Disclaimer:** the fictional-data disclaimer must be visible on every page. The footer carries it.
- **Node:** v26 and npm 12 are installed on the dev machine.

## 4. Approaches considered

| # | Approach | Trade-off |
|---|---|---|
| 1 | Keep vanilla JS and add a hash router plus new classic-script page files | Lowest risk; no build step; but globals and load order get harder to manage as pages multiply |
| 2 | Separate static HTML pages | Simplest pages, but full reloads lose transitions and journey state; feels less polished |
| **3** | **Rewrite the front end in React with Vite** | **Chosen by the user.** Reusable components and proper routing for a site this size. Costs a full rewrite of about 1,700 lines and adds a build step to deploy. Every check must be redone |

The user picked 3 after comparing 1 and 3.

## 5. Decisions

### 5.1 Stack (builder's calls, stated to the user)

| Concern | Choice | Why |
|---|---|---|
| Framework | React 18 + Vite | User chose React; Vite is the standard fast build |
| Language | TypeScript | Typed API responses catch mistakes during a rewrite of this size |
| Routing | React Router (browser history, real URLs like `/insurance/kesaro-term`) | Shareable links; FastAPI gets a catch-all that serves `index.html` |
| State | Zustand: a `journey` store (in memory) and an `account` store (saved in `localStorage`) | Small, no boilerplate, easy persistence |
| Styling | Keep `tokens.css`, `animations.css` and `app.css` as global CSS, imported once; new components add plain CSS files that use only token variables | Preserves the look exactly; no Tailwind or UI kit that would restyle it |
| Charts | Chart.js 4 via npm (same library, same look) | The ULIP chart is unchanged |
| 3D | Three.js via npm; `hero-shield.js` logic wrapped in a `<HeroShield>` component (mount in `useEffect`, dispose on unmount) | Keeps the shield and its fallbacks and performance rules |
| Page transitions | `document.startViewTransition` + `flushSync` around route changes, skipped under reduced motion | Keeps today's morphs |
| Tests | Vitest for front-end logic (port `odometer.test.mjs`); pytest unchanged; Playwright for browser checks | |

### 5.2 Repo layout

- `web/` holds the React source: `src/pages`, `src/components`, `src/stores`, `src/api`, `src/styles`.
- `vite build` outputs to `web/dist`.
- `backend/api.py` behaviour:
  - serve `web/dist/assets` at `/assets`;
  - serve `logo.png` and other public files;
  - **every non-`/api` GET returns `web/dist/index.html`** (SPA fallback);
  - keep the `/api/*` routes as they are.
- In dev, the Vite server proxies `/api` to uvicorn.
- The old `frontend/` folder is deleted **only after** the new site passes every check in §7.

### 5.3 Deploy

The Render build command becomes:

```
pip install -r requirements.txt && cd web && npm ci && npm run build
```

Render's native Python runtime normally includes Node. **The builder verifies this on the first deploy.** If Node is missing, the fallback is to commit `web/dist` to git and keep the Python-only build. `render.yaml` keeps the service name `saffron-shield`, so the URL does not change.

### 5.4 Site map

**Global chrome (every page)**

Header:
- revo logo and wordmark on the left.
- Menus:
  - **Life insurance:** Term plans, Whole life, Savings plans (endowment), ULIPs, Child plans, Compare plans;
  - **Calculators:** Life cover need, Human Life Value, Term premium, ULIP returns;
  - **Learn:** Guides, Glossary;
  - **Claims & support.**
- On the right: theme toggle, **Talk to an advisor**, and **Sign in** (or the account menu when signed in).
- The primary button **Calculate my cover** is always visible on desktop.
- On mobile the header becomes a slide-in drawer.

The side rail goes. Inside the journey, the four-step stepper stays under the header.

Footer:
- four link columns (Life insurance, Calculators, Learn, Support);
- a revo column (about this project, ZENITH '26 BFSI-02);
- the full disclaimer;
- the fictional insurer contact (`saffronlife.example`).

**Pages**

| Route | Page | Content and data |
|---|---|---|
| `/` | Home | 3D shield hero with *Calculate my cover* and *Try a sample family*; product-type tiles (5 types, linking to a filtered catalogue); "How revo works" (the 4 stages); calculators strip; "Why revo" with honest signals only; IRDAI facts strip (free-look, grace period, claim timelines, ULIP lock-in); FAQ; final CTA |
| `/plan`, `/plan/story`, `/plan/shield`, `/plan/sandbox`, `/plan/advisor` | The 4-stage journey | Ported feature for feature from today's `app.js`, `sandbox.js` and `timeline.js`, including the judge's quick-test bar, Net Needs/HLV switch, assumptions editor, timeline scrubber, recommendations with reasons, rejected plans with reasons, sandbox sliders, odometer, band-edge celebration, compare-3, ULIP chart, advisor ranking, slot picker, booking and case summary. New: **Save this plan** (to the account) and **Buy this plan (demo)** on each recommended or tweaked plan |
| `/insurance` | Catalogue | All 14 products from `/api/products`; filter by type (Term, Whole Life, Endowment, ULIP; Child plans = Nanhika); cards show key facts (entry age, cover range, terms, payment options) and an NRI badge |
| `/insurance/:slug` | Product detail | Slug derived from the product name (e.g. `kesaro-term`). Overview, key features, benefits, exclusions, eligibility table, payment options and their rules, riders allowed, a "price it for me" mini quote (age, gender, smoker, cover, term) through `/api/quote` (ULIPs: premium input), FAQs, and CTAs *Check if this fits my family* (→ journey) and *Compare* |
| `/compare` | Compare plans | Pick up to 3 products; attributes side by side from product data; optional price row for one entered profile via `/api/quote` (blank cell with a reason if not allowed) |
| `/calculators` | Hub | Cards for the four calculators |
| `/calculators/life-cover` | Life cover need | Short form (age, income, spending, spouse and spouse income, children's ages, total loans and years left, existing cover, savings, one optional goal; other inputs use the listed defaults, see §5.7) → `/api/calculate-needs` (Net Needs); result with breakdown; *Get the full plan* carries the inputs into the journey |
| `/calculators/hlv` | Human Life Value | Same as above with `method: "hlv"` |
| `/calculators/term-premium` | Term premium | Product (term plans), age, gender, smoker, cover, term, mode, riders → `/api/quote`; shows instalments and band-edge alerts |
| `/calculators/ulip` | ULIP returns | ULIP product, premium, term, fund → `/api/ulip-projection`; 4%/8% chart and charges table |
| `/learn` | Learn centre | 5–6 short guides written by us (Term vs whole life; How much cover do I need; What riders do; How ULIP charges work; Nomination and claims; Buying as an NRI or homemaker), with glossary terms shown as tooltips |
| `/learn/glossary` | Glossary | `/api/glossary` with search and A–Z index |
| `/claims` | Claims & support | How a death claim works, step by step; IRDAI timelines (15 days, or 45 if investigated); typical documents; grace period, lapse and revival, free-look, nomination, 3-year contestability; contact block (fictional); FAQ. **No claim settlement ratio** |
| `/advisors` | Advisor directory | All 15 from `/api/advisors`; filter by language, specialisation and mode; *Book* opens the same slot picker and booking flow as journey step 4 (without a case summary if no journey has been done) |
| `/signin` | Demo sign-in | Name (and optional email with an `.example` hint); clearly labelled "Demo account: stored only in this browser". **No password** |
| `/account` | Overview | Greeting; counts and next items: saved plans, policies, next renewal, next consultation; *Continue my plan* if a journey is in progress |
| `/account/plans` | My plans | Saved quotes (product, cover, term, mode, riders, premium as quoted, date saved); actions: *Reopen in sandbox* (re-quotes through the API), *Buy (demo)*, *Remove* |
| `/account/policies` | My policies | Demo policies; each shows a **DEMO** badge, policy number `DEMO-XXXXXX`, start date, nominee(s) and shares, free-look end (start + 30 days), contestability end (start + 3 years), premium and mode; a *Policy summary* view in the style of a Customer Information Sheet |
| `/account/renewals` | Renewals | Next due dates per policy from start date and mode; grace period (15 days monthly, 30 otherwise); status (upcoming / in grace / paid (demo)); *Mark as paid (demo)* |
| `/account/consultations` | Consultations | Bookings made in this browser (the booking response is stored when booked); advisor, mode, date and time |
| `/account/profile` | My details | The saved life story (from the journey); *Edit in the journey* |
| `/buy/:planId` | Demo purchase | 3 steps: (1) proposer details: name, date of birth, contact; (2) nominees: name, relationship, share %, shares must total 100; (3) review: plan summary in CIS style, the declarations a real form has (shown, ticked), a **Confirm demo purchase** button. Creates a policy in the account store. Payment is a single line: "Payment is simulated in this demo; no payment details are collected" |
| `*` | 404 | revo-styled, with links home and to the journey |

**Honest "Why revo" signals** (all true from the data or the code):
- "Only plans you can actually buy": the eligibility engine.
- "The maths shown, step by step": the *Why this number?* breakdown.
- "14 plans across 4 types".
- "15 advisors in N languages": counted from `advisors.csv` at runtime.
- "Prices match Saffron Life's rate tables to the rupee".

### 5.5 Account model (demo)

- Everything lives in `localStorage` under one key, `revo-account`:
  - `user {name, email?}`;
  - `savedPlans[]`;
  - `policies[]`;
  - `bookings[]`;
  - `profile` (the life story).
- Signing out clears it after a confirm step.
- A saved plan stores the full quote request and the response as quoted. Reopening it re-quotes through the API.
- Purchases and bookings need sign-in. If not signed in, the user is sent to `/signin` and returned afterwards.
- Policy dates use the real current date for "today", **except** advisor booking dates, which stay on the demo calendar (`demo_date` from `/api/slots`). Date arithmetic for renewals is done in the browser: it is calendar maths, not insurance maths, and no premium is computed there.

### 5.6 Backend changes (small)

1. Static serving and the SPA fallback (§5.2), with a pytest test: `/` and `/insurance/kesaro-term` return HTML; `/api/products` still returns JSON; an unknown `/api/x` returns 404, not HTML.
2. No new insurance logic.

### 5.7 Calls settled after the builder check (designer's calls; the user can override)

1. **Booking inside the journey needs no sign-in.**
   - Step 4 books exactly as today, so the judged Arjun demo has no detour.
   - Every booking is written to the account store whether or not the user is signed in, so Consultations lists it once they sign in.
   - Sign-in is required only for `/buy` and for booking from `/advisors`.
2. **Prices outside the journey are labelled as sample prices.** `/api/quote` checks the rate table and basket caps, but not product eligibility (NRI, income, non-earner). So:
   - the product-page mini quote, the compare price row and the term-premium calculator say: "Sample price for these details. Whether you can buy this plan is checked when you build your plan";
   - each links into the journey.
   - No new eligibility API.
3. **Only eligibility-checked plans can be bought.** `/buy/:planId` accepts only saved plans that came from the journey: recommended plans or sandbox tweaks of them, both already checked for eligibility and basket caps.
   - Calculator and product-page prices offer *Build my plan*, not *Buy*.
   - A basket of several plans (e.g. Arjun's Kesaro Term + Nanhika) is bought **one policy per plan**. The basket view offers *Buy all (demo)*, which runs the proposal once and creates one policy per plan with the same nominees.
   - Demo policies are **not** fed back into the life story's existing cover. The account shows a note that a real purchase would update it.
4. **The life-cover and HLV calculators ask a few more questions:**
   - spouse yes/no and spouse income;
   - children's ages;
   - total loans and years left;
   - one goal (optional).

   Everything else uses the `reference_assumptions.json` defaults, listed on the page under "Assumptions used". *Get the full plan* copies these inputs into the journey's life story.

## 6. What's left to the builder

- Component breakdown, file names, and the copy for guides and FAQs. Copy must follow §2 anti-goals and the brief's IRDAI facts.
- Exact menu visuals within the tokens.
- How the slug map is built (from product names; a test makes sure all 14 are unique).

## 7. Done means

1. `python -m pytest -q -p no:asyncio`: all pass (255 plus the new fallback tests).
2. `npm test` (Vitest): the odometer logic and slug-uniqueness tests pass.
3. **Playwright at 1360px and 375px, light and dark:**
   - Arjun reproduces every HANDOFF §3 number in the UI;
   - every route renders;
   - no sideways scroll;
   - no console errors other than the known "Transition was skipped".
4. A demo purchase creates a policy that shows up in My policies and Renewals. A booking shows up in Consultations.
5. Every page's title starts with or contains "revo", and the disclaimer is on every page.
6. HANDOFF.md and README.md are updated for the new setup (Node step, `npm run dev` / `npm run build`).
7. Deployed to Render and checked live.
