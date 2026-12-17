/* Plan Sandbox: cover / term / rider sliders priced live by POST /api/quote.
   Classic script sharing app.js's globals (S, api, inr, short, esc, $, $$ …); everything here runs at call time. */

/* ---------- pricing ---------- */
async function requote() {
  const b = S.sbx, prev = S.quote;
  try {
    S.quote = await api("/api/quote", { person: S.person, product_id: b.product_id, sum_assured: b.sum_assured, term: b.term, option: b.option, mode: b.mode,
      riders: b.riders, other_items: others(), budget: b.budgetMode ? b.budget : null });
    if (b.budgetMode) b.sum_assured = S.quote.sum_assured;
    S.quoteErr = null;
    S.bandHit = await bandHit(prev, S.quote);
  } catch (e) { S.quoteErr = e.message; S.bandHit = null; }
}

// Band edges are where a cheaper per-₹1,000 rate starts (e.g. ₹50 L, ₹1 Cr). Landing on one is a "hit"
// when the cover just below the edge costs the same or more.
const bandEdges = (pid) => (prodById(pid).sa_band_factors || []).slice(1).map((x) => x.min_sa_inr);
const sameShape = (a, b) => a && a.product_id === b.product_id && a.policy_term === b.policy_term && a.option === b.option && a.mode === b.mode
  && JSON.stringify(a.riders.map((r) => [r.rider_id, r.sa])) === JSON.stringify(b.riders.map((r) => [r.rider_id, r.sa]));
async function bandHit(prev, q) {
  if (!bandEdges(q.product_id).includes(q.sum_assured)) return null;
  let below = sameShape(prev, q) && prev.sum_assured === q.sum_assured - prodById(q.product_id).sum_assured_step_inr ? prev : null;
  if (!below) {
    // jumped onto the edge from further away: price one step below to compare like for like
    const b = S.sbx;
    below = await api("/api/quote", { person: S.person, product_id: b.product_id, sum_assured: q.sum_assured - prodById(q.product_id).sum_assured_step_inr,
      term: b.term, option: b.option, mode: b.mode, riders: b.riders, other_items: others() }).catch(() => null);
  }
  if (!below || below.total_instalment < q.total_instalment) return null;
  return { to: q.sum_assured, from: below.sum_assured, saving: below.total_instalment - q.total_instalment, mode: q.mode };
}

/* ---------- odometer ---------- */
// Each digit is a 0–9(0) strip that rolls. Lower digits spin through; a higher digit only moves while the
// digits below it carry over (9 → 0), like a mechanical counter.
const ODO_MS = 700;
function odoDigits(v, places) {
  const out = [];
  for (let k = 0; k < places; k++) {
    const p = 10 ** k, base = Math.floor(v / p) % 10;
    const lower = v % p; // value of the digits below this one
    out.push(k === 0 ? v % 10 : base + Math.max(0, lower - (p - 1))); // carry fraction during the last unit
  }
  return out.reverse(); // most significant first
}
function odoHtml(n) {
  const s = Math.round(n).toLocaleString("en-IN"); // ₹ grouping decides where separators sit
  return `<span class="odo" aria-hidden="true">₹${[...s].map((c) => /\d/.test(c)
    ? `<span class="odo-d"><span class="odo-s">${"01234567890".split("").map((d) => `<i>${d}</i>`).join("")}</span></span>`
    : `<span class="odo-sep">${c}</span>`).join("")}</span><span class="sr-only">${inr(n)}</span>`;
}
function odoSet(el, v) {
  const strips = $$(".odo-s", el);
  odoDigits(v, strips.length).forEach((pos, i) => { strips[i].style.transform = `translateY(${(-pos * 100 / 11).toFixed(3)}%)`; });
}
let odoRaf = 0;
function odometer(el, from, to) {
  cancelAnimationFrame(odoRaf);
  el.innerHTML = odoHtml(to);
  // a longer `from` can't fit in fewer columns: roll down from all 9s instead (₹12,000 → ₹980 starts at ₹999)
  from = Math.min(from, 10 ** String(Math.round(to)).length - 1);
  if (reduceMotion.matches || from === to) return odoSet(el, to);
  const t0 = performance.now();
  const step = (now) => {
    const t = Math.min((now - t0) / ODO_MS, 1), e = 1 - (1 - t) ** 3; // ease-out cubic
    odoSet(el, from + (to - from) * e);
    if (t < 1) odoRaf = requestAnimationFrame(step);
  };
  odoRaf = requestAnimationFrame(step);
}
function showPrice(panel) {
  const el = $(".odo-host", panel), q = S.quote;
  if (!el || !q) return;
  odometer(el, S.shownPrice ?? q.total_instalment, q.total_instalment);
  S.shownPrice = q.total_instalment;
}

/* ---------- celebration ---------- */
function savingsPill(h) {
  return `<div class="savings-pill" role="status"><strong>Smart savings alert</strong>
    <span>${short(h.to)} costs ${h.saving > 0 ? `${inr(h.saving)} less than` : "the same as"} ${short(h.from)}: ${short(h.to - h.from)} more cover${h.saving > 0 ? " for less" : " free"}</span>
    <span class="sparks" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i style="--a:${i * 36}deg;--d:${(i % 3) * 40}ms"></i>`).join("")}</span></div>`;
}
function celebrate(panel) {
  const pill = $(".savings-pill", panel);
  if (!pill || S.celebrated === `${S.bandHit.to}|${S.quote.total_instalment}`) return;
  S.celebrated = `${S.bandHit.to}|${S.quote.total_instalment}`; // once per landing, not on every re-render
  pill.classList.add("celebrate");
}

/* ---------- markup ---------- */
function pricePanel(q) {
  if (S.quoteErr) return `<p class="err">${esc(S.quoteErr)}</p>`;
  if (!q) return "";
  return `<div class="small muted">You'd pay</div>
    <div class="big-price"><span class="odo-host"></span><span class="small muted">/${MODE_WORD[q.mode]}</span></div>
    <div class="small muted">${short(q.sum_assured)} cover for ${q.policy_term} years, paying for ${q.premium_paying_term} year${q.premium_paying_term > 1 ? "s" : ""}</div>
    ${S.bandHit && S.bandHit.to === q.sum_assured ? savingsPill(S.bandHit) : ""}
    <table class="cmp small"><tr><td>Base plan</td><td>${inr(q.base_instalment)}</td></tr>
      ${q.riders.map((x) => `<tr><td>${esc(x.rider_name.replace("Saffron Life ", ""))}</td><td>${inr(x.instalment)}</td></tr>`).join("")}</table>
    ${q.band_alerts.map((a) => `<div class="alert-save"><strong>Smart savings alert</strong><p class="small" style="margin:6px 0 8px">
      ${short(a.to_sa)} of cover costs ${inr(a.new_instalment)}/${MODE_WORD[a.mode]}, ${a.saving > 0 ? `${inr(a.saving)} less than` : "the same as"} ${short(a.from_sa)} today. That's ${short(a.extra_cover)} more cover${a.saving > 0 ? " for less" : " for free"}.</p>
      <button type="button" class="btn spring" data-bump="${a.to_sa}">Switch to ${short(a.to_sa)}</button></div>`).join("")}
    ${S.rec.budget && q.mode === "monthly" ? (q.total_instalment <= S.rec.budget ? `<span class="tag green">Within your ${inr(S.rec.budget)} budget</span>` : `<span class="tag">Above your ${inr(S.rec.budget)} budget</span>`) : ""}
    <button type="button" class="btn ghost spring" id="cmp" ${S.compare.length >= 3 ? "disabled" : ""}>${S.compare.length >= 3 ? "Comparing 3 plans (the limit)" : "Add to comparison"}</button>
    <button type="button" class="btn spring" id="usebasket">Use this in my plan</button>`;
}

const termLabel = (t) => `${t} years (to age ${S.person.age + t})`;
function sandboxBlock(b, q) {
  const p = prodById(b.product_id);
  const opts = q?.options || [];
  const optionList = [...new Set(opts.map((o) => o[1]))];
  const terms = opts.filter((o) => o[1] === b.option).map((o) => o[0]).sort((x, y) => x - y);
  const ti = Math.max(terms.indexOf(b.term), 0);
  const eligibleTerm = S.rec.eligible.filter((e) => e.product_type !== "ULIP");
  const riders = (p.riders_allowed || []).map(riderById).filter(Boolean);
  const minSa = q?.min_sa ?? p.min_sum_assured_inr, maxSa = q?.max_sa ?? p.max_sum_assured_inr;
  return `<div class="sandbox">
    <div class="card stack"><div class="row spread"><h2>Plan sandbox</h2>
      <select id="sb-prod" aria-label="Plan" style="width:auto">${eligibleTerm.map((e) => `<option value="${e.product_id}" ${e.product_id === b.product_id ? "selected" : ""}>${esc(e.product_name)}</option>`).join("")}</select></div>
      <p class="muted small" style="margin:0">${esc(p.plain_language_summary)}</p>
      <div class="row"><label class="switch"><input type="checkbox" id="sb-budget" ${b.budgetMode ? "checked" : ""}> Start from my budget</label></div>
      ${b.budgetMode
        ? `<div class="field"><label for="sb-bud">What's the most cover I can get for…</label><div class="money"><input id="sb-bud" type="number" min="100" step="100" value="${b.budget}"></div><span class="hint">per ${MODE_WORD[b.mode]}</span></div>`
        : `<div class="field"><label for="sb-sa">${j("Cover", "Sum assured")}: <strong>${short(b.sum_assured)}</strong></label>
          <input id="sb-sa" type="range" min="${minSa}" max="${maxSa}" step="${p.sum_assured_step_inr}" value="${b.sum_assured}">
          <div class="row spread small muted"><span>${short(minSa)}</span><span>${short(maxSa)} (your limit)</span></div></div>`}
      <div class="field"><label for="sb-opt">How you pay</label><select id="sb-opt">${optionList.map((o) => `<option value="${o}" ${o === b.option ? "selected" : ""}>${OPT(o)}</option>`).join("")}</select></div>
      ${terms.length ? `<div class="field"><label for="sb-term">${j("Policy term", "Policy term")}: <strong>${termLabel(terms[ti])}</strong></label>
        <input id="sb-term" type="range" min="0" max="${terms.length - 1}" step="1" value="${ti}" ${terms.length < 2 ? "disabled" : ""}
          aria-valuetext="${termLabel(terms[ti])}" data-terms="${terms.join(",")}">
        <div class="row spread small muted"><span>${terms[0]} years</span><span>${terms[terms.length - 1]} years</span></div></div>` : ""}
      ${b.option !== "single" ? `<div class="seg" role="group" aria-label="Payment frequency">${["monthly", "quarterly", "half_yearly", "annual"].map((m) =>
        `<button type="button" data-mode="${m}" aria-pressed="${b.mode === m}">${{ monthly: "Monthly", quarterly: "Quarterly", half_yearly: "Half-yearly", annual: "Yearly" }[m]}</button>`).join("")}</div>` : ""}
      ${riders.length && b.option !== "single" ? `<div><h3 style="margin-top:8px">${j("Riders", "Rider")}</h3>${riders.map((rd) => {
        const on = b.riders.find((x) => x.rider_id === rd.rider_id);
        const free = rd.rate_basis === "included_free", sabased = rd.rate_basis === "per_1000_rider_sa";
        const maxR = Math.min(Number(rd.max_rider_sa_inr) || 0, b.sum_assured);
        const priced = q?.riders?.find((x) => x.rider_id === rd.rider_id);
        return `<div class="rider"><label class="switch"><input type="checkbox" data-rider="${rd.rider_id}" ${on || free ? "checked" : ""} ${free ? "disabled" : ""}> ${esc(rd.rider_name.replace("Saffron Life ", ""))}</label>
          <span class="small" data-rprice="${rd.rider_id}">${free ? "Included free" : priced ? `+${inr(priced.instalment)}` : ""}</span>
          <div class="rsa small muted">${esc(rd.benefit)}</div>
          ${on && sabased ? `<div class="rsa"><input type="range" data-rsa="${rd.rider_id}" min="${rd.min_rider_sa_inr}" max="${maxR}" step="100000" value="${on.sa}" aria-label="Rider cover"><span class="small">Rider cover ${short(on.sa)}</span></div>` : ""}</div>`;
      }).join("")}</div>` : ""}
      <details><summary>What's not covered</summary><p class="small muted" style="margin-top:8px">${esc(p.key_exclusions)}</p></details>
    </div>
    <aside class="card price-panel stack vt-price" aria-live="polite">${pricePanel(q)}</aside></div>`;
}

/* ---------- wiring ---------- */
// Sliders re-price and redraw only the price panel, so a drag in progress is never interrupted.
let panelSeq = 0;
async function repricePanel() {
  const seq = ++panelSeq;
  await requote();
  if (seq !== panelSeq) return; // a newer slider value is already on its way
  const panel = $(".price-panel");
  if (!panel) return;
  panel.innerHTML = pricePanel(S.quote);
  S.quote?.riders.forEach((x) => { const el = $(`[data-rprice="${x.rider_id}"]`); if (el) el.textContent = `+${inr(x.instalment)}`; });
  wirePanel(S.sbx, () => requote().then(renderSandbox));
}
let repriceTimer;
const repriceSoon = () => { clearTimeout(repriceTimer); repriceTimer = setTimeout(repricePanel, 160); };

function wirePanel(b, re) {
  const panel = $(".price-panel");
  showPrice(panel);
  if (S.bandHit && S.quote && S.bandHit.to === S.quote.sum_assured) celebrate(panel);
  $$("[data-bump]", panel).forEach((x) => x.addEventListener("click", () => { b.sum_assured = Number(x.dataset.bump); b.budgetMode = false; re(); }));
  $("#cmp")?.addEventListener("click", () => { S.compare.push({ ...S.quote }); renderSandbox(); toast("Added to comparison"); });
  $("#usebasket")?.addEventListener("click", () => {
    const q = S.quote; const i = S.rec.basket.findIndex((x) => x.product_id === q.product_id);
    const item = { ...q, role: "protection", why: [`You set this up yourself: ${short(q.sum_assured)} for ${q.policy_term} years.`] };
    if (i >= 0) S.rec.basket[i] = { ...S.rec.basket[i], ...q }; else S.rec.basket = [item, ...S.rec.basket.filter((x) => x.role !== "protection")];
    S.rec.basket_total_instalment = S.rec.basket.filter((x) => x.mode === "monthly").reduce((a, x) => a + x.total_instalment, 0);
    renderSandbox(); toast("Your plan is updated");
  });
}

function wireSandboxBlock(b, re) {
  const reD = debounce(re, 200);
  $("#sb-prod").addEventListener("change", (e) => {
    const p = prodById(e.target.value), el = S.rec.eligible.find((x) => x.product_id === p.product_id);
    const step = p.sum_assured_step_inr, clamped = Math.min(Math.max(b.sum_assured, p.min_sum_assured_inr), p.max_sum_assured_inr);
    Object.assign(b, { product_id: p.product_id, riders: [], term: el.default_term, option: el.default_option,
      sum_assured: clamped - ((clamped - p.min_sum_assured_inr) % step) });
    re();
  });
  $("#sb-budget").addEventListener("change", (e) => { b.budgetMode = e.target.checked; re(); });
  $("#sb-bud")?.addEventListener("input", (e) => { b.budget = Number(e.target.value) || 0; reD(); });
  const sa = $("#sb-sa");
  sa?.addEventListener("input", () => { b.sum_assured = Number(sa.value); sa.previousElementSibling.querySelector("strong").textContent = short(b.sum_assured); repriceSoon(); });
  sa?.addEventListener("change", () => re()); // on release: refresh rider limits that depend on cover
  const term = $("#sb-term");
  term?.addEventListener("input", () => {
    b.term = Number(term.dataset.terms.split(",")[term.value]);
    term.previousElementSibling.querySelector("strong").textContent = termLabel(b.term);
    term.setAttribute("aria-valuetext", termLabel(b.term));
    repriceSoon();
  });
  $("#sb-opt").addEventListener("change", (e) => {
    b.option = e.target.value; const ts = S.quote.options.filter((o) => o[1] === b.option).map((o) => o[0]);
    if (!ts.includes(b.term)) b.term = ts.reduce((a, t) => (Math.abs(t - b.term) < Math.abs(a - b.term) ? t : a), ts[0]);
    if (b.option === "single") b.riders = [];
    re();
  });
  $$("[data-mode]").forEach((x) => x.addEventListener("click", () => { b.mode = x.dataset.mode; S.shownPrice = null; re(); }));
  $$("[data-rider]").forEach((x) => x.addEventListener("change", () => {
    const rd = riderById(x.dataset.rider);
    if (x.checked) b.riders.push({ rider_id: rd.rider_id, sa: rd.rate_basis === "per_1000_rider_sa" ? Math.min(Number(rd.min_rider_sa_inr) * 10, b.sum_assured, Number(rd.max_rider_sa_inr)) : 0 });
    else b.riders = b.riders.filter((r) => r.rider_id !== rd.rider_id);
    re();
  }));
  $$("[data-rsa]").forEach((x) => x.addEventListener("input", () => {
    b.riders.find((r) => r.rider_id === x.dataset.rsa).sa = Number(x.value);
    x.nextElementSibling.textContent = "Rider cover " + short(Number(x.value));
    repriceSoon();
  }));
  wirePanel(b, re);
}
