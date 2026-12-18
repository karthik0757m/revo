/* revo site pages outside the journey: home sections, plan catalogue, plan pages, claims & support, glossary.
   Classic script loaded before app.js: top level holds only constants and functions. */

const PLAN_TYPES = [
  { key: "term", label: "Term plans", type: "Term Life", blurb: "Pure protection. The most cover for each rupee you pay.",
    icon: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/>' },
  { key: "whole", label: "Whole life", type: "Whole Life", blurb: "Cover to age 99 or 100, so your family receives a payout.",
    icon: '<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10Z"/>' },
  { key: "savings", label: "Savings plans", type: "Endowment", blurb: "Life cover plus a lump sum when the plan matures.",
    icon: '<path d="M4 10h16v10H4zM8 10V6a4 4 0 0 1 8 0v4"/>' },
  { key: "ulip", label: "ULIPs", type: "ULIP", blurb: "Life cover with money invested in funds you choose.",
    icon: '<path d="M4 18 9 12l4 3 7-9M15 6h5v5"/>' },
  { key: "child", label: "Child plans", type: "child", blurb: "Your child's goal stays funded even if you're not there.",
    icon: '<path d="M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM7 20a5 5 0 0 1 10 0"/>' },
];
const planName = (p) => p.product_name.replace(/^Saffron /, "");
const planSlug = (p) => planName(p).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const isChild = (p) => /child/i.test(p.variant || "");
const OPT_WORD = (o) => o === "regular" ? "Every year of the term" : o === "single" ? "Once" : `For ${o.split("_")[1]} years`;
const MODE_WORDS = { annual: "Yearly", half_yearly: "Half-yearly", quarterly: "Quarterly", monthly: "Monthly" };
// dataset wording that refers to the data pack is trimmed for customers
const tidy = (t) => String(t ?? "").replace(/;?\s*not modelled in this pack/gi, "").replace(/\(simplified\)/g, "(simplified)").replace(/^In this pack, a/, "A");
const icon = (path) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;

const FAQS = [
  ["How does revo work out how much cover I need?", "We add up what your family would need: loans still owed, living costs for the years ahead (with inflation), goals like a child's education, an emergency fund and final expenses. Then we subtract the savings and cover you already have. You can switch to the Human Life Value method, which values the income you would have earned, and see every step of the sum."],
  ["Why do I only see some plans?", "revo only shows plans you can actually apply for. Each plan has rules on age, income, policy length, cover size and residency, and there is a cap on total cover as a multiple of income. Plans that don't fit are listed separately with the reason."],
  ["Is term insurance enough?", "For most families who depend on one income, a term plan gives the most cover for the money. Savings plans and ULIPs add investment, but cost much more for the same cover. revo suggests them only when your budget and goals allow."],
  ["What happens if I miss a premium?", "You get a grace period: 15 days if you pay monthly, 30 days otherwise. Your cover continues during it. After that the policy lapses, and it can usually be revived within a set period by paying what's due."],
  ["Can I cancel after buying?", "Yes. You have a 30-day free-look period from receiving the policy document to cancel it, for policies of a year or longer."],
  ["Are these real plans and prices?", "No. Saffron Bank, Saffron Life and every plan, price and advisor here are fictional, created for demonstration. The regulatory facts quoted are real IRDAI rules."],
];
const IRDAI_FACTS = [
  ["30 days", "Free-look period to cancel a new policy"],
  ["15 / 30 days", "Grace period for monthly / other payers"],
  ["15 days", "To settle a death claim (45 if investigated)"],
  ["5 years", "Lock-in on ULIPs before any withdrawal"],
];

/* ---------- home ---------- */
function homeSections() {
  const prods = S.products?.products || [];
  const count = (t) => t.type === "child" ? prods.filter(isChild).length : prods.filter((p) => p.product_type === t.type && !isChild(p)).length;
  const langs = new Set((S.advisorsAll || []).flatMap((a) => String(a.languages || "").split(/[;,]/).map((x) => x.trim()).filter(Boolean)));
  return `
  <section class="wide home-band" aria-labelledby="h-types">
    <div class="sec-head"><h2 id="h-types">Life insurance, explained plan by plan</h2>
      <a class="btn link" href="#/insurance">See all ${prods.length || 14} plans</a></div>
    <div class="type-grid">${PLAN_TYPES.map((t) => `<a class="type-tile" href="#/insurance?type=${t.key}">
      <span class="type-ico">${icon(t.icon)}</span><strong>${t.label}</strong><small>${t.blurb}</small>
      ${prods.length ? `<span class="tag">${count(t)} plan${count(t) === 1 ? "" : "s"}</span>` : ""}</a>`).join("")}</div>
  </section>

  <section class="wide home-band" aria-labelledby="h-how">
    <div class="sec-head"><h2 id="h-how">From your story to the right cover in four steps</h2></div>
    <ol class="how-grid">
      <li><span class="how-n">1</span><strong>Your life story</strong><small>Seven short questions about your family, loans, savings and goals.</small></li>
      <li><span class="how-n">2</span><strong>Your protection shield</strong><small>The cover your family needs, the gap, and the maths behind every rupee.</small></li>
      <li><span class="how-n">3</span><strong>Plan sandbox</strong><small>Plans that fit your budget. Slide cover, term and riders and watch the price change.</small></li>
      <li><span class="how-n">4</span><strong>Expert lounge</strong><small>Book a video, chat or phone call with an advisor who speaks your language.</small></li>
    </ol>
    <div class="row"><button type="button" class="btn spring" data-start>Calculate my cover</button>
      <button type="button" class="btn ghost spring" data-sample>Try a sample family</button></div>
  </section>

  <section class="wide home-band" aria-labelledby="h-why">
    <div class="sec-head"><h2 id="h-why">Why people finish their plan with revo</h2></div>
    <div class="why-grid">
      <div class="why"><strong>Only plans you can buy</strong><small>Every plan is checked against its age, income, term and cover rules before you see it.</small></div>
      <div class="why"><strong>The maths, shown</strong><small>"Why this number?" breaks your cover into loans, living costs, goals and what you already have.</small></div>
      <div class="why"><strong>Prices to the rupee</strong><small>Quotes follow Saffron Life's own rate tables, band discounts and rider limits.</small></div>
      <div class="why"><strong>Advice in your language</strong><small>${(S.advisorsAll || []).length || 15} advisors${langs.size ? ` speaking ${langs.size} languages` : ""}, by video, chat or phone.</small></div>
    </div>
  </section>

  <section class="wide home-band facts" aria-labelledby="h-facts">
    <div class="sec-head"><h2 id="h-facts">Your rights as a policyholder</h2><a class="btn link" href="#/claims">Claims &amp; support</a></div>
    <div class="fact-grid">${IRDAI_FACTS.map(([n, t]) => `<div class="fact"><span class="fact-n">${n}</span><small>${t}</small></div>`).join("")}</div>
    <p class="small muted">Rules set by IRDAI, India's insurance regulator (2024 master circulars).</p>
  </section>

  <section class="narrow home-band" aria-labelledby="h-faq">
    <h2 id="h-faq">Questions people ask</h2>
    <div class="faq">${FAQS.map(([q, a]) => `<details><summary>${q}</summary><p class="muted">${a}</p></details>`).join("")}</div>
  </section>

  <section class="wide home-band cta-band">
    <div><h2>Find out what your family needs. It takes about three minutes.</h2>
    <p class="muted">No sign-up, no phone number. Just your story and an honest number.</p></div>
    <button type="button" class="btn spring" data-start>Calculate my cover</button>
  </section>`;
}

/* ---------- catalogue ---------- */
function planCard(p) {
  return `<a class="plan-tile" href="#/insurance/${planSlug(p)}">
    <div class="row spread"><span class="tag">${isChild(p) ? "Child plan" : esc(p.product_type)}</span>${p.nri_eligible ? `<span class="tag ok">NRI eligible</span>` : ""}</div>
    <h3>${esc(planName(p))}</h3><p class="small muted">${esc(p.plain_language_summary)}</p>
    <dl class="facts-dl">
      <div><dt>Entry age</dt><dd>${p.min_entry_age}–${p.max_entry_age}</dd></div>
      <div><dt>Cover</dt><dd>${p.min_sum_assured_inr ? `${short(p.min_sum_assured_inr)}–${short(p.max_sum_assured_inr)}` : "Multiple of premium"}</dd></div>
      <div><dt>Pay</dt><dd>${String(p.premium_payment_options).split(";").map(OPT_WORD).join(" · ")}</dd></div>
    </dl><span class="more">View plan details →</span></a>`;
}
function renderCatalogue(filter) {
  const prods = S.products?.products;
  if (!prods) { main.innerHTML = skeleton("Loading plans", 3); return; }
  const t = PLAN_TYPES.find((x) => x.key === filter);
  const list = !t ? prods : t.type === "child" ? prods.filter(isChild) : prods.filter((p) => p.product_type === t.type && !isChild(p));
  main.innerHTML = `<section class="wide stack">
    <nav class="crumbs small" aria-label="Breadcrumb"><a href="#/">Home</a> / <span>Life insurance</span></nav>
    <h1>${t ? t.label : "All life insurance plans"}</h1>
    <p class="muted lead">${t ? t.blurb : "Fourteen plans from Saffron Life across four types. Not sure which suits you? Answer seven questions and revo will match them for you."}</p>
    <div class="seg filters" role="group" aria-label="Plan type"><a href="#/insurance" aria-current="${!t}">All</a>
      ${PLAN_TYPES.map((x) => `<a href="#/insurance?type=${x.key}" aria-current="${t?.key === x.key}">${x.label}</a>`).join("")}</div>
    <div class="plan-grid">${list.map(planCard).join("")}</div>
    <div class="card cta-inline row spread"><div><strong>Which of these fits your family?</strong>
      <p class="small muted" style="margin:0">revo checks every rule and your budget, then recommends a mix.</p></div>
      <button type="button" class="btn spring" data-start>Calculate my cover</button></div></section>`;
}

/* ---------- plan page ---------- */
function renderProduct(slug) {
  const prods = S.products?.products;
  if (!prods) { main.innerHTML = skeleton("Loading plan", 2); return; }
  const p = prods.find((x) => planSlug(x) === slug);
  if (!p) return renderNotFound();
  const riders = (p.riders_allowed || []).map((id) => S.products.riders.find((r) => r.rider_id === id)).filter(Boolean);
  const row = (k, v) => v && v !== "None." ? `<tr><th>${k}</th><td>${esc(tidy(v))}</td></tr>` : "";
  const nonEarner = p.non_earning_applicant_allowed ? `Allowed if your spouse earns${p.non_earning_max_cover_inr ? `, up to ${short(p.non_earning_max_cover_inr)}` : ""}` : "Not available";
  main.innerHTML = `<section class="wide stack">
    <nav class="crumbs small" aria-label="Breadcrumb"><a href="#/">Home</a> / <a href="#/insurance">Life insurance</a> / <span>${esc(planName(p))}</span></nav>
    <div class="card plan-hero"><div>
      <div class="row"><span class="tag">${isChild(p) ? "Child plan" : esc(p.product_type)}</span>${p.nri_eligible ? `<span class="tag ok">NRI eligible</span>` : `<span class="tag">Residents only</span>`}</div>
      <h1>${esc(planName(p))}</h1><p class="lead muted">${esc(p.plain_language_summary)}</p>
      <div class="row"><button type="button" class="btn spring" data-start>Check if it fits my family</button>
      <a class="btn ghost spring" href="#/insurance">Compare with other plans</a></div></div>
      <dl class="facts-dl big">
        <div><dt>Entry age</dt><dd>${p.min_entry_age}–${p.max_entry_age} years</dd></div>
        <div><dt>Cover</dt><dd>${p.min_sum_assured_inr ? `${short(p.min_sum_assured_inr)} – ${short(p.max_sum_assured_inr)}` : "Set by your premium"}</dd></div>
        <div><dt>Policy length</dt><dd>${esc(p.policy_term_rule)}</dd></div>
        <div><dt>Ends by age</dt><dd>${p.max_maturity_age}</dd></div>
      </dl></div>
    <div class="grid2 plan-cols">
      <div class="card"><h2>What you get</h2><table class="cmp small">
        ${row("Key features", p.key_features)}${row(j("Death benefit"), p.death_benefit)}${row(j("Maturity benefit"), p.maturity_benefit)}
        ${row(j("Survival benefit"), p.survival_benefits)}${row("Surrender and lock-in", p.surrender_and_lock_in)}</table></div>
      <div class="card"><h2>Who can buy it</h2><table class="cmp small">
        <tr><th>Age at entry</th><td>${p.min_entry_age} to ${p.max_entry_age}</td></tr>
        <tr><th>Minimum income</th><td>${p.min_annual_income_inr ? inr(p.min_annual_income_inr) + " a year" : "None"}</td></tr>
        <tr><th>People with no income</th><td>${nonEarner}</td></tr>
        <tr><th>NRIs</th><td>${p.nri_eligible ? "Yes" : "No"}</td></tr>
        <tr><th>${j("Medical underwriting")}</th><td>${esc(p.medical_underwriting || "—")}</td></tr></table></div>
      <div class="card"><h2>How you pay</h2><table class="cmp small">
        <tr><th>${j("Premium paying term")}</th><td>${String(p.premium_payment_options).split(";").map(OPT_WORD).join("<br>")}</td></tr>
        ${p.premium_payment_rules ? `<tr><th>Rules</th><td>${esc(p.premium_payment_rules)}</td></tr>` : ""}
        <tr><th>How often</th><td>${String(p.premium_modes || "").split(";").map((m) => MODE_WORDS[m] || m).join(", ")}</td></tr></table></div>
      <div class="card"><h2>Optional ${j("riders", "Rider")}</h2>${riders.length ? `<ul class="rider-list">${riders.map((r) => `<li><strong>${esc(r.rider_name.replace(/^Saffron Life /, ""))}</strong><span class="small muted">${esc(r.benefit)}</span></li>`).join("")}</ul>` : `<p class="muted small">No riders on this plan.</p>`}</div>
    </div>
    ${p.key_exclusions ? `<div class="card"><h2>What isn't covered</h2><p class="muted small" style="margin:0">${esc(p.key_exclusions)}</p></div>` : ""}
    <div class="card cta-inline row spread"><div><strong>See your exact price for ${esc(planName(p))}</strong>
      <p class="small muted" style="margin:0">Prices depend on your age, term and cover. revo quotes it to the rupee once it knows your story.</p></div>
      <button type="button" class="btn spring" data-start>Get my price</button></div></section>`;
}

/* ---------- claims & support ---------- */
function renderClaims() {
  const steps = [
    ["Tell Saffron Life", "The nominee informs the insurer of the death, with the policy number. This is called claim intimation."],
    ["Send the documents", "The claim form, death certificate, policy document, the nominee's ID and bank details. Hospital or police records if they apply."],
    ["The claim is assessed", "Saffron Life checks the documents against the policy. Policies in force for 3 years or more can't be disputed on any ground."],
    ["Money is paid", "Claims must be settled within 15 days of intimation, or 45 days if an investigation is needed."],
  ];
  main.innerHTML = `<section class="wide stack">
    <nav class="crumbs small" aria-label="Breadcrumb"><a href="#/">Home</a> / <span>Claims &amp; support</span></nav>
    <h1>Claims &amp; support</h1>
    <p class="muted lead">What your family does if the worst happens, and the rights you have while your policy runs.</p>
    <div class="card"><h2>How a death claim works</h2><ol class="how-grid claim-steps">
      ${steps.map(([t, s], i) => `<li><span class="how-n">${i + 1}</span><strong>${t}</strong><small>${s}</small></li>`).join("")}</ol></div>
    <div class="grid2">
      <div class="card"><h2>While your policy runs</h2><table class="cmp small">
        <tr><th>${j("Grace period")}</th><td>15 days for monthly payers, 30 days otherwise. Your cover continues.</td></tr>
        <tr><th>${j("Lapse")}</th><td>Unpaid after the grace period, the policy stops. It can usually be revived by paying the arrears.</td></tr>
        <tr><th>${j("Free-look period")}</th><td>30 days from receiving the policy document to cancel it.</td></tr>
        <tr><th>${j("Nominee")}</th><td>Nomination is mandatory. You can name several people with shares, and change them any time.</td></tr>
        <tr><th>3-year rule</th><td>After 3 years a policy can't be contested on any ground (Insurance Act, Section 45).</td></tr></table></div>
      <div class="card"><h2>Get help</h2>
        <p class="muted small">Talk to a Saffron Life advisor about your plan, a claim or a change of nominee.</p>
        <div class="row"><button type="button" class="btn spring" data-advisor>Talk to an advisor</button></div>
        <table class="cmp small" style="margin-top:16px"><tr><th>Email</th><td>care@saffronlife.example</td></tr>
        <tr><th>Website</th><td>saffronlife.example</td></tr>
        <tr><th>Hours</th><td>Advisors work 9:00–20:00 IST in shifts; video, chat or phone.</td></tr></table>
        <p class="small muted">Saffron Life is fictional, so these contacts don't reach anyone.</p></div>
    </div>
    <div class="card"><h2>Common questions</h2><div class="faq">${FAQS.slice(3, 5).map(([q, a]) => `<details><summary>${q}</summary><p class="muted">${a}</p></details>`).join("")}
      <details><summary>Does a ULIP pay out during the first 5 years?</summary><p class="muted">Only on death or another covered event. ULIPs have a 5-year lock-in; partial withdrawals are allowed only after it ends. If you stop paying in the lock-in, the money moves to a discontinued policy fund and is paid after the lock-in.</p></details></div></div>
  </section>`;
}

/* ---------- glossary ---------- */
function renderLearn() {
  const terms = Object.keys(GLOSS).sort((a, b) => a.localeCompare(b));
  main.innerHTML = `<section class="narrow stack">
    <nav class="crumbs small" aria-label="Breadcrumb"><a href="#/">Home</a> / <span>Glossary</span></nav>
    <h1>Insurance words, in plain language</h1>
    <p class="muted lead">${terms.length} terms you'll meet while buying life cover. Look for the dotted underline anywhere in revo to see these explanations.</p>
    <div class="field"><label for="gq">Search the glossary</label><input id="gq" type="search" placeholder="e.g. rider, sum assured, lock-in"></div>
    <dl class="gloss" id="gl">${terms.map((t) => `<div data-t="${esc(t.toLowerCase())}"><dt>${esc(t)}</dt><dd class="muted">${esc(tidy(GLOSS[t]))}</dd></div>`).join("")}</dl>
    <p class="muted small" id="gnone" hidden>No term matches that. Try a shorter word.</p></section>`;
  $("#gq").addEventListener("input", (e) => {
    const q = e.target.value.trim().toLowerCase(); let n = 0;
    $$("#gl > div").forEach((d) => { const hit = !q || d.dataset.t.includes(q) || d.textContent.toLowerCase().includes(q); d.hidden = !hit; n += hit; });
    $("#gnone").hidden = n > 0;
  });
}

function renderNotFound() {
  main.innerHTML = `<section class="narrow card stack"><h1>We couldn't find that page</h1>
    <p class="muted">The link may be old. Try the plans, or start your cover check.</p>
    <div class="row"><a class="btn ghost spring" href="#/insurance">Browse plans</a><button type="button" class="btn spring" data-start>Calculate my cover</button></div></section>`;
}
