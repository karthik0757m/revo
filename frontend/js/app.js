/* Saffron Shield front end. No maths here: every number comes from the API. */
"use strict";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const main = $("#main");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const inr = (n) => "₹" + Math.round(n || 0).toLocaleString("en-IN");
const short = (n) => {
  n = n || 0;
  if (n >= 1e7) return "₹" + +(n / 1e7).toFixed(2) + " Cr";
  if (n >= 1e5) return "₹" + +(n / 1e5).toFixed(1) + " L";
  return inr(n);
};
const MODE_WORD = { monthly: "month", annual: "year", half_yearly: "half-year", quarterly: "quarter", single: "one-time" };

async function api(path, body) {
  const r = await fetch(path, body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Something went wrong. Please check the values and try again.");
  return data;
}
let toastTimer;
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("on");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), 2600);
}
const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

/* ---------- glossary tooltips ---------- */
let GLOSS = {};
function j(word, key) {
  const k = key || word;
  const hit = Object.keys(GLOSS).find((g) => g.toLowerCase().startsWith(k.toLowerCase()));
  if (!hit) return esc(word);
  return `<span class="jargon" tabindex="0" data-tip="${esc(GLOSS[hit])}">${esc(word)}</span>`;
}
const tip = $("#tip");
function showTip(el) {
  tip.textContent = el.dataset.tip; tip.hidden = false;
  const r = el.getBoundingClientRect();
  const x = Math.min(window.innerWidth - tip.offsetWidth - 8, Math.max(8, r.left));
  const y = r.bottom + 8 + tip.offsetHeight > window.innerHeight ? r.top - tip.offsetHeight - 8 : r.bottom + 8;
  tip.style.left = x + "px"; tip.style.top = y + "px";
}
document.addEventListener("mouseover", (e) => { const el = e.target.closest(".jargon"); if (el) showTip(el); });
document.addEventListener("mouseout", (e) => { if (e.target.closest(".jargon")) tip.hidden = true; });
document.addEventListener("focusin", (e) => { const el = e.target.closest(".jargon"); el ? showTip(el) : (tip.hidden = true); });
document.addEventListener("click", (e) => { const el = e.target.closest(".jargon"); el ? showTip(el) : (tip.hidden = true); });

/* ---------- state ---------- */
const BLANK = () => ({
  profile_id: "CUSTOM", full_name: "You", age: 30, gender: "male", residency_status: "resident", employment_type: "salaried_private",
  annual_income_inr: 1200000, expected_income_growth_pct: 6, monthly_household_expenses_inr: 40000,
  dependents: { spouse: null, children: [], parents: [] }, liabilities: [],
  existing_life_cover: { employer_group_inr: 0, individual_inr: 0 },
  savings_and_investments: { liquid_savings_inr: 0, market_investments_inr: 0, retirement_savings_inr: 0 },
  goals: [], health: { smoker_status: "non_smoker", bmi: null, conditions: [] },
  preferences: { risk_appetite: "medium", monthly_premium_budget_inr: 2000, preferred_policy_term_years: null, preferred_language: "English" },
});
const S = {
  step: 0, q: 0, person: BLANK(), quick: [], products: null, assumptions: null,
  method: "net_needs", toggles: { count_employer: true, include_retirement: false }, overrides: {},
  needs: null, rec: null, sel: null, sbx: null, quote: null, compare: [], ulip: null,
  advisors: [], adv: null, slots: null, day: null, slot: null, mode: null, booking: null, reached: 0,
};

/* ---------- navigation ---------- */
function go(step) {
  if (step > S.reached) return;
  S.step = step; render(); main.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: "smooth" });
}
function chrome() {
  $$(".stepper li").forEach((li, i) => { li.className = i === S.step ? "now" : i < S.reached || (i <= S.reached && i !== S.step && i < S.step) ? "done" : ""; });
  $$(".rail-btn").forEach((b) => { const i = +b.dataset.go; b.disabled = i > S.reached; i === S.step ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current"); });
}
$$(".rail-btn").forEach((b) => b.addEventListener("click", () => go(+b.dataset.go)));
$("#theme").addEventListener("click", () => {
  const d = document.documentElement; d.dataset.theme = d.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem("theme", d.dataset.theme); render();
});
if (localStorage.getItem("theme")) document.documentElement.dataset.theme = localStorage.getItem("theme");

function render() {
  chrome();
  [renderStory, renderShield, renderSandbox, renderLounge][S.step]();
}

/* ---------- path helpers for form binding ---------- */
const getPath = (o, p) => p.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
function setPath(o, p, v) { const ks = p.split("."); const last = ks.pop(); ks.reduce((a, k) => (a[k] ??= {}), o)[last] = v; }

function bind(root) {
  $$("[data-k]", root).forEach((el) => {
    const evt = el.tagName === "BUTTON" ? "click" : "input";
    el.addEventListener(evt, () => {
      let v = el.tagName === "BUTTON" ? el.dataset.v : el.value;
      if (el.dataset.num !== undefined) v = v === "" ? null : Number(v);
      if (v === "true" || v === "false") v = v === "true";
      setPath(S.person, el.dataset.k, v);
      if (el.tagName === "BUTTON") renderStory();
    });
  });
}
const pressed = (k, v) => `aria-pressed="${String(getPath(S.person, k)) === String(v)}"`;
const choice = (k, v, title, sub = "") => `<button type="button" class="choice" data-k="${k}" data-v="${v}" ${pressed(k, v)}><strong>${title}</strong>${sub ? `<small>${sub}</small>` : ""}</button>`;
const money = (k, label, hint = "") => `<div class="field"><label for="f-${k}">${label}</label>${hint ? `<span class="hint">${hint}</span>` : ""}
  <div class="money"><input id="f-${k}" type="number" min="0" step="1000" inputmode="numeric" data-k="${k}" data-num value="${getPath(S.person, k) ?? ""}"></div></div>`;
const num = (k, label, attrs = "", hint = "") => `<div class="field"><label for="f-${k}">${label}</label>${hint ? `<span class="hint">${hint}</span>` : ""}
  <input id="f-${k}" type="number" ${attrs} inputmode="numeric" data-k="${k}" data-num value="${getPath(S.person, k) ?? ""}"></div>`;

/* ---------- step 1: life story ---------- */
const LOANS = [["home", "Home loan"], ["car", "Car loan"], ["personal", "Personal loan"], ["education", "Education loan"]];
const GOAL_TYPES = [["child_education", "A child's education"], ["child_marriage", "A child's wedding"], ["house_purchase", "Buying a home"], ["parents_care", "Care for parents"], ["retirement", "Your retirement"]];
const LANGS = ["English", "Hindi", "Marathi", "Kannada", "Telugu", "Tamil", "Bengali", "Gujarati", "Odia", "Malayalam", "Punjabi", "Urdu"];

const QUESTIONS = [
  {
    t: () => "Let's start with you", s: "A few basics decide which plans you can apply for.",
    body: () => `<div class="stack">
      ${num("age", "How old are you?", 'min="18" max="99"', "Your age at your last birthday.")}
      <div class="choices">${choice("gender", "male", "Male")}${choice("gender", "female", "Female")}</div>
      <div class="choices">${choice("health.smoker_status", "non_smoker", "I don't use tobacco")}${choice("health.smoker_status", "smoker", "I smoke or chew tobacco", "Any tobacco in the last year")}</div>
      <div class="choices">${choice("residency_status", "resident", "I live in India")}${choice("residency_status", "nri", "I'm an NRI", "Living abroad")}</div></div>`,
  },
  {
    t: () => "What you earn and spend", s: "Your income is what your family would miss most.",
    body: () => `<div class="stack">${money("annual_income_inr", "Your yearly income", "Before tax. Enter 0 if you look after the home full time.")}
      ${num("expected_income_growth_pct", "How much do you expect it to grow each year? (%)", 'min="0" max="30" step="0.5"')}
      ${money("monthly_household_expenses_inr", "Household spending each month", "Groceries, rent, school fees, bills. Leave out loan EMIs and insurance.")}</div>`,
  },
  {
    t: () => "Who depends on you?", s: "We'll plan around the people who rely on your income.",
    body: () => {
      const sp = S.person.dependents.spouse;
      const kids = (S.person.dependents.children || []).map((c) => c.age).join(", ");
      const par = (S.person.dependents.parents || []).map((c) => c.age).join(", ");
      return `<div class="stack">
      <div class="choices"><button type="button" class="choice" data-spouse="1" aria-pressed="${!!sp}"><strong>I have a spouse</strong></button>
      <button type="button" class="choice" data-spouse="0" aria-pressed="${!sp}"><strong>No spouse</strong></button></div>
      ${sp ? `<div class="grid2">${num("dependents.spouse.age", "Spouse's age", 'min="18" max="99"')}
        ${money("dependents.spouse.annual_income_inr", "Spouse's yearly income", "0 if not working")}</div>` : ""}
      <div class="field"><label for="kids">Children's ages</label><span class="hint">Separate with commas, e.g. 6, 2. Leave empty if none.</span>
        <input id="kids" type="text" inputmode="numeric" value="${esc(kids)}" data-list="children"></div>
      <div class="field"><label for="par">Ages of parents who depend on you</label><span class="hint">e.g. 64, 61</span>
        <input id="par" type="text" inputmode="numeric" value="${esc(par)}" data-list="parents"></div></div>`;
    },
    after: (root) => {
      $$("[data-spouse]", root).forEach((b) => b.addEventListener("click", () => {
        S.person.dependents.spouse = b.dataset.spouse === "1" ? (S.person.dependents.spouse || { age: S.person.age, working: false, annual_income_inr: 0 }) : null;
        renderStory();
      }));
      $$("[data-list]", root).forEach((el) => el.addEventListener("input", () => {
        S.person.dependents[el.dataset.list] = el.value.split(/[,\s;]+/).filter((x) => x !== "" && !isNaN(x)).map((a) => ({ age: +a }));
      }));
      const inc = $("#f-dependents\\.spouse\\.annual_income_inr", root);
      inc && inc.addEventListener("input", () => { S.person.dependents.spouse.working = Number(inc.value) > 0; });
    },
  },
  {
    t: () => "Any loans?", s: "Loans shouldn't become your family's burden. Leave a line empty if you don't have that loan.",
    body: () => `<div class="stack">${LOANS.map(([k, label]) => {
      const l = (S.person.liabilities || []).find((x) => x.loan_type === k) || {};
      return `<div class="grid2"><div class="field"><label for="l-${k}">${label} still owed</label>
        <div class="money"><input id="l-${k}" type="number" min="0" step="10000" data-loan="${k}" data-f="outstanding_principal_inr" value="${l.outstanding_principal_inr || ""}"></div></div>
        <div class="field"><label for="m-${k}">Months left</label><input id="m-${k}" type="number" min="0" data-loan="${k}" data-f="remaining_tenure_months" value="${l.remaining_tenure_months || ""}"></div></div>`;
    }).join("")}</div>`,
    after: (root) => $$("[data-loan]", root).forEach((el) => el.addEventListener("input", () => {
      const k = el.dataset.loan;
      let l = S.person.liabilities.find((x) => x.loan_type === k);
      if (!l) { l = { loan_type: k, outstanding_principal_inr: 0, remaining_tenure_months: 0, interest_rate_pct: null, emi_inr: 0 }; S.person.liabilities.push(l); }
      l[el.dataset.f] = Number(el.value) || 0;
      S.person.liabilities = S.person.liabilities.filter((x) => x.outstanding_principal_inr > 0 || x.remaining_tenure_months > 0);
    })),
  },
  {
    t: () => "What's already in place", s: "Cover and savings you already have reduce what you need to buy.",
    body: () => `<div class="stack"><div class="grid2">
      ${money("existing_life_cover.individual_inr", "Life cover you bought yourself")}
      ${money("existing_life_cover.employer_group_inr", "Life cover from your employer")}</div>
      <div class="grid2">${money("savings_and_investments.liquid_savings_inr", "Bank savings and FDs")}
      ${money("savings_and_investments.market_investments_inr", "Mutual funds and shares")}
      ${money("savings_and_investments.retirement_savings_inr", "EPF, PPF and NPS")}</div></div>`,
  },
  {
    t: () => "What are you saving for?", s: "Goals your family should still reach, even without you. Amounts in today's money.",
    body: () => `<div class="stack">${(S.person.goals || []).map((g, i) => `<div class="grid2">
      <div class="field"><label for="gt${i}">Goal</label><select id="gt${i}" data-goal="${i}" data-f="goal_type">${GOAL_TYPES.map(([v, l]) => `<option value="${v}" ${g.goal_type === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="field"><label for="ga${i}">Cost today</label><div class="money"><input id="ga${i}" type="number" min="0" step="50000" data-goal="${i}" data-f="target_amount_today_inr" value="${g.target_amount_today_inr}"></div></div>
      <div class="field"><label for="gy${i}">Needed in year</label><input id="gy${i}" type="number" min="2026" max="2080" data-goal="${i}" data-f="target_year" value="${g.target_year}"></div>
      <div class="field"><label>&nbsp;</label><button type="button" class="btn ghost" data-rm="${i}">Remove</button></div></div>`).join("")}
      <button type="button" class="btn ghost" id="addgoal">Add a goal</button></div>`,
    after: (root) => {
      $$("[data-goal]", root).forEach((el) => el.addEventListener("input", () => {
        const g = S.person.goals[+el.dataset.goal]; g[el.dataset.f] = el.dataset.f === "goal_type" ? el.value : Number(el.value) || 0;
      }));
      $$("[data-rm]", root).forEach((b) => b.addEventListener("click", () => { S.person.goals.splice(+b.dataset.rm, 1); renderStory(); }));
      $("#addgoal", root).addEventListener("click", () => {
        S.person.goals.push({ goal_id: "NEW-" + Date.now(), goal_type: "child_education", beneficiary: "child_1", target_amount_today_inr: 1500000, target_year: 2040, priority: "high" });
        renderStory();
      });
    },
  },
  {
    t: () => "How you'd like to pay", s: "We'll stay inside your budget, or tell you plainly when that isn't enough.",
    body: () => `<div class="stack">${money("preferences.monthly_premium_budget_inr", "The most you'd pay each month for new cover")}
      <p class="muted small">How do you feel about market ups and downs?</p>
      <div class="choices">${choice("preferences.risk_appetite", "low", "Keep it safe", "Guaranteed returns")}
      ${choice("preferences.risk_appetite", "medium", "A bit of both")}${choice("preferences.risk_appetite", "high", "Growth first", "Happy with ups and downs")}</div>
      ${num("preferences.preferred_policy_term_years", "Preferred policy length in years (optional)", 'min="5" max="40"', "Leave empty and we'll cover you to about age 60.")}
      <div class="field"><label for="lang">Language for a chat with an advisor</label><select id="lang" data-k="preferences.preferred_language">
      ${LANGS.map((l) => `<option ${S.person.preferences.preferred_language === l ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>`,
  },
];

function quickBar() {
  return `<div class="quick" role="group" aria-label="Judge's quick test"><span class="lbl">Judge's quick test:</span>
    ${S.quick.map((q) => `<button type="button" class="chip" data-pid="${q.profile_id}" aria-pressed="${S.person.profile_id === q.profile_id}" title="${esc(q.name || "Custom demo persona")}">${esc(q.label)}</button>`).join("")}</div>`;
}
async function loadProfile(pid) {
  const p = await api(`/api/profiles/${pid}`);
  p.liabilities ||= []; p.goals ||= []; p.dependents ||= { spouse: null, children: [], parents: [] };
  S.person = JSON.parse(JSON.stringify(p));
  S.overrides = {}; S.rec = null; S.compare = []; S.booking = null; S.adv = null;
  toast(`Loaded ${p.full_name}`);
  await refreshNeeds(); S.reached = Math.max(S.reached, 2); go(1);
}

function renderStory() {
  const q = QUESTIONS[S.q];
  const pct = Math.round(((S.q + 1) / QUESTIONS.length) * 100);
  main.innerHTML = `${quickBar()}<section class="narrow">
    ${S.person.custom_note ? `<p class="alert-warn small">${esc(S.person.custom_note)}</p>` : ""}
    <div class="card"><p class="q-count">Question ${S.q + 1} of ${QUESTIONS.length}</p>
    <div class="q-progress" aria-hidden="true"><i style="width:${pct}%"></i></div>
    <h1>${q.t()}</h1><p class="muted">${q.s}</p>${q.body()}
    <div class="nav-row"><button type="button" class="btn ghost" id="back" ${S.q === 0 ? "disabled" : ""}>Back</button>
    <button type="button" class="btn" id="next">${S.q === QUESTIONS.length - 1 ? "Show my protection shield" : "Next"}</button></div>
    <p class="err" id="err"></p></div></section>`;
  bind(main); q.after && q.after(main);
  $$(".chip", main).forEach((c) => c.addEventListener("click", () => loadProfile(c.dataset.pid).catch((e) => toast(e.message))));
  $("#back").addEventListener("click", () => { S.q--; renderStory(); });
  $("#next").addEventListener("click", async () => {
    if (S.q < QUESTIONS.length - 1) { S.q++; renderStory(); return; }
    try { await refreshNeeds(); S.reached = Math.max(S.reached, 2); go(1); } catch (e) { $("#err").textContent = e.message; }
  });
}

/* ---------- step 2: shield ---------- */
const SEG = { loan: "var(--seg-loan)", living: "var(--seg-living)", goal: "var(--seg-goal)", buffer: "var(--seg-buffer)", income: "var(--seg-income)" };
async function refreshNeeds() {
  S.needs = await api("/api/calculate-needs", { person: S.person, method: S.method, assumptions: S.overrides, ...S.toggles });
  S.rec = null;
}
const ASSUME_EDIT = [
  ["expense_horizon_years", "Years of family living costs to cover"], ["general_inflation_pct_pa", "Everyday inflation (%)"],
  ["education_inflation_pct_pa", "Education inflation (%)"], ["post_tax_return_on_payout_pct_pa", "Return on the payout (%)"],
  ["household_expense_share_of_deceased_pct", "Share of spending that stops (%)"], ["emergency_fund_months", "Emergency fund (months)"],
  ["final_expenses_inr", "Final expenses (₹)"], ["retirement_age", "Retirement age"], ["self_consumption_share_of_income_pct", "Income spent on yourself (%)"],
  ["default_income_growth_pct_pa", "Income growth for HLV (%)"], ["homemaker_services_value_annual_inr", "Value of home-maker's work (₹/yr)"],
];

function renderShield() {
  const n = S.needs; if (!n) return go(0);
  const segs = n.needs.filter((x) => x.amount > 0);
  const total = Math.max(n.gross_need, 1);
  const scale = Math.max(n.gross_need, n.assets + n.existing_cover + n.gap, 1);
  const name = S.person.full_name && S.person.full_name !== "You" ? esc(S.person.full_name.split(" (")[0].split(" ")[0]) : "your family";
  main.innerHTML = `<section class="wide stack">
  <div class="card hero">
    <div class="row spread"><div class="seg" role="group" aria-label="Method">
      <button type="button" data-m="net_needs" aria-pressed="${S.method === "net_needs"}">${j("Net needs", "Needs approach")}</button>
      <button type="button" data-m="hlv" aria-pressed="${S.method === "hlv"}">${j("Human life value", "Human Life Value")}</button></div>
      <div class="row"><label class="switch"><input type="checkbox" id="t-emp" ${S.toggles.count_employer ? "checked" : ""}> Count ${j("employer cover", "Group term life")}</label>
      ${S.method === "net_needs" ? `<label class="switch"><input type="checkbox" id="t-ret" ${S.toggles.include_retirement ? "checked" : ""}> Count retirement savings</label>` : ""}</div></div>
    ${n.well_covered
      ? `<h1 style="margin-top:22px">You're already well covered</h1><p class="headline-num ok">${short(n.existing_cover)}</p>
         <p class="muted">The cover you have meets what ${name} would need, so there's nothing you need to buy. You can still explore plans or talk to an advisor.</p>`
      : `<h1 style="margin-top:22px">${name === "your family" ? "Your family" : name + "'s family"} would need this much more ${j("cover", "Sum assured")}</h1>
         <p class="headline-num">${short(n.gap)}</p>
         <p class="muted">That's the ${j("gap", "Coverage gap")} between what your family would need and what's already in place, rounded up to the next ₹5 lakh.</p>`}
    <div class="needbar" role="group" aria-label="What makes up the need">${segs.map((x, i) =>
      `<button type="button" data-i="${i}" style="flex:${x.amount / total};background:${SEG[x.kind]}" aria-label="${esc(x.label)}: ${short(x.amount)}" title="${esc(x.label)}: ${short(x.amount)}"></button>`).join("")}</div>
    <div class="legend">${[...new Set(segs.map((x) => x.kind))].map((k) => `<span><i style="background:${SEG[k]}"></i>${{ loan: "Loans", living: "Living costs", goal: "Goals", buffer: "Safety buffer", income: "Income" }[k]}</span>`).join("")}</div>
    <p class="small muted" style="margin:18px 0 6px">Set against what's already there:</p>
    <div class="coverbar" aria-hidden="true"><div class="assets" style="flex:${n.assets / scale}"></div><div class="have" style="flex:${n.existing_cover / scale}"></div><div class="gap" style="flex:${n.gap / scale}"></div>
      <div style="flex:${Math.max(scale - n.assets - n.existing_cover - n.gap, 0) / scale}"></div></div>
    <div class="legend"><span><i style="background:#6EE7B7"></i>Savings ${short(n.assets)}</span><span><i style="background:var(--emerald)"></i>Existing cover ${short(n.existing_cover)}</span>
      <span><i style="background:var(--saffron)"></i>Gap ${short(n.gap)}</span></div>
    <div class="row" style="margin-top:22px"><button type="button" class="btn" id="toplans">${n.well_covered ? "Explore plans anyway" : "Find plans that close this gap"}</button>
      <button type="button" class="btn ghost" id="edit">Change my answers</button></div>
  </div>

  <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr))">
    <div class="card"><h2>Why this number?</h2><p class="muted small">Tap a part of the bar or a line to see how it was worked out.</p>
      <ul class="trace">${n.needs.map((x, i) => `<li data-i="${i}"><span class="dot" style="background:${SEG[x.kind]}"></span>
        <div><strong>${esc(x.label)}</strong><div class="small muted">${esc(x.detail || "")}</div></div><span class="amt">${inr(x.amount)}</span></li>`).join("")}
        ${n.offsets.map((x) => `<li><span class="dot" style="background:#6EE7B7"></span><div><strong>${esc(x.label)}</strong><div class="small muted">Money your family could already use.</div></div><span class="amt minus">− ${inr(x.amount)}</span></li>`).join("")}
        <li class="total"><span></span><div>Recommended cover</div><span class="amt">${inr(n.recommended_cover)}</span></li>
        ${n.existing.map((x) => `<li><span class="dot" style="background:var(--emerald)"></span><div>${esc(x.label)}</div><span class="amt minus">− ${inr(x.amount)}</span></li>`).join("")}
        <li class="total"><span></span><div>Gap, rounded up</div><span class="amt">${inr(n.gap)}</span></li></ul>
      ${n.notes.map((t) => `<p class="small muted" style="margin-top:12px">${esc(t)}</p>`).join("")}</div>

    <div class="card"><h2>Your family over the years</h2><p class="muted small">What your family would receive at each age, with and without the new cover.</p>
      <div class="tl">${n.timeline.map((t) => `<div><div class="age">${t.age}</div><div class="ev">${t.events.map(esc).join("<br>")}</div>
        <div class="with">${short(t.with_policy)}</div><div class="without">without: ${short(t.without_policy)}</div></div>`).join("")}</div>
      <details style="margin-top:24px"><summary>Change the assumptions</summary>
        <p class="small muted">Defaults come from the reference assumptions. Change any of them and the gap updates.</p>
        <div class="grid2">${ASSUME_EDIT.map(([k, l]) => `<div class="field"><label for="a-${k}" class="small">${l}</label>
          <input id="a-${k}" type="number" step="any" data-a="${k}" value="${S.overrides[k] ?? n.assumptions[k]}"></div>`).join("")}</div>
        <button type="button" class="btn link" id="resetA">Reset to defaults</button></details></div>
  </div></section>`;

  const reNeeds = debounce(async () => { try { await refreshNeeds(); renderShield(); } catch (e) { toast(e.message); } }, 300);
  $$("[data-m]").forEach((b) => b.addEventListener("click", () => { S.method = b.dataset.m; reNeeds(); }));
  $("#t-emp").addEventListener("change", (e) => { S.toggles.count_employer = e.target.checked; reNeeds(); });
  $("#t-ret")?.addEventListener("change", (e) => { S.toggles.include_retirement = e.target.checked; reNeeds(); });
  $$("[data-a]").forEach((el) => el.addEventListener("change", () => { if (el.value !== "") { S.overrides[el.dataset.a] = Number(el.value); reNeeds(); } }));
  $("#resetA").addEventListener("click", () => { S.overrides = {}; reNeeds(); });
  const pick = (i) => { $$(".trace li").forEach((li) => li.classList.toggle("sel", li.dataset.i === String(i))); $$(".needbar button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.i === String(i))); };
  $$(".needbar button, .trace li[data-i]").forEach((el) => el.addEventListener("click", () => pick(el.dataset.i)));
  $("#edit").addEventListener("click", () => { S.q = 0; go(0); });
  $("#toplans").addEventListener("click", () => { S.reached = Math.max(S.reached, 3); go(2); });
}

/* ---------- step 3: sandbox ---------- */
const prodById = (id) => S.products.products.find((p) => p.product_id === id);
const riderById = (id) => S.products.riders.find((r) => r.rider_id === id);
const OPT = (o) => o === "regular" ? "Pay every year of the term" : o === "single" ? "Pay once" : `Pay for ${o.split("_")[1]} years`;

async function loadRec() {
  S.rec = await api("/api/recommend", { person: S.person, gap: S.needs.gap });
  const first = S.rec.basket.find((b) => b.product_type !== "ULIP") || S.rec.comparison[0];
  S.sel = 0;
  S.sbx = first ? { product_id: first.product_id, sum_assured: first.sum_assured, term: first.policy_term, option: first.option, mode: "monthly", riders: [], budgetMode: false, budget: S.rec.budget }
    : null;
  if (S.sbx) await requote();
}
function others() {
  return S.rec.basket.filter((b) => b.product_id !== S.sbx.product_id).map((b) => ({ product_id: b.product_id, sum_assured: b.sum_assured }));
}
async function requote() {
  const b = S.sbx;
  try {
    S.quote = await api("/api/quote", { person: S.person, product_id: b.product_id, sum_assured: b.sum_assured, term: b.term, option: b.option, mode: b.mode,
      riders: b.riders, other_items: others(), budget: b.budgetMode ? b.budget : null });
    if (b.budgetMode) b.sum_assured = S.quote.sum_assured;
    S.quoteErr = null;
  } catch (e) { S.quoteErr = e.message; }
}

function renderSandbox() {
  if (!S.needs) return go(0);
  if (!S.products) { api("/api/products").then((p) => { S.products = p; renderSandbox(); }); return; }
  if (!S.rec) { main.innerHTML = `<p class="narrow muted">Matching plans to your story…</p>`; loadRec().then(renderSandbox).catch((e) => toast(e.message)); return; }
  const r = S.rec, b = S.sbx, q = S.quote;
  const basketTotal = r.basket_total_instalment || 0;
  main.innerHTML = `<section class="wide stack">
    <div class="card"><div class="row spread"><div><h1>Plans picked for you</h1>
      <p class="muted">${r.well_covered ? "You don't need more cover. These are here if you want to explore." :
        `Built around your ${short(r.gap)} gap and your ${inr(r.budget)}/month budget.`}</p></div>
      ${r.basket.length ? `<div><div class="small muted">Together</div><div class="big-price">${inr(basketTotal)}<span class="small muted">/month</span></div></div>` : ""}</div>
      ${r.notes.map((t) => `<p class="alert-warn">${esc(t)}</p>`).join("")}
      ${r.combo ? `<p class="alert-warn">One plan can't hold all your cover, so we've split it across ${r.combo.items.length} plans. ${esc(r.combo.message || "")}</p>` : ""}
      <div class="grid2" style="margin-top:16px">${r.basket.map((x, i) => `<div class="plan-card ${x.product_id === b?.product_id ? "active" : ""}">
        <div class="row spread"><strong>${esc(x.product_name)}</strong><span class="tag ${x.role === "protection" ? "green" : ""}">${{ protection: "Protection", child: "For your child", savings: "Savings" }[x.role]}</span></div>
        <div style="margin-top:6px">${short(x.sum_assured)} ${j("cover", "Sum assured")} · ${inr(x.total_instalment)}/${MODE_WORD[x.mode]}</div>
        <div class="why"><ul>${x.why.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></div>
        ${x.product_type !== "ULIP" ? `<button type="button" class="btn link" data-tune="${i}">Fine-tune this plan</button>` : `<button type="button" class="btn link" data-ulipgo="${i}">See how it could grow</button>`}</div>`).join("")}</div>
      <details style="margin-top:16px"><summary>Plans that don't fit you, and why</summary><ul class="small muted">
        ${r.rejected.map((x) => `<li><strong>${esc(x.product_name)}</strong>: ${x.reasons.map(esc).join(" ")}</li>`).join("") || "<li>Every plan is open to you.</li>"}</ul></details></div>

    ${b ? sandboxBlock(b, q) : ""}
    ${S.compare.length ? compareBlock() : ""}
    ${ulipEligible().length ? ulipBlock() : ""}
    <div class="row"><button type="button" class="btn" id="tolounge">Talk it through with an advisor</button></div></section>`;
  wireSandbox();
}

function sandboxBlock(b, q) {
  const p = prodById(b.product_id);
  const opts = q?.options || [];
  const optionList = [...new Set(opts.map((o) => o[1]))];
  const terms = opts.filter((o) => o[1] === b.option).map((o) => o[0]);
  const eligibleTerm = S.rec.eligible.filter((e) => e.product_type !== "ULIP");
  const riders = (p.riders_allowed || []).map(riderById).filter(Boolean);
  return `<div class="sandbox">
    <div class="card stack"><div class="row spread"><h2>Plan sandbox</h2>
      <select id="sb-prod" aria-label="Plan" style="width:auto">${eligibleTerm.map((e) => `<option value="${e.product_id}" ${e.product_id === b.product_id ? "selected" : ""}>${esc(e.product_name)}</option>`).join("")}</select></div>
      <p class="muted small" style="margin:0">${esc(p.plain_language_summary)}</p>
      <div class="row"><label class="switch"><input type="checkbox" id="sb-budget" ${b.budgetMode ? "checked" : ""}> Start from my budget</label></div>
      ${b.budgetMode
        ? `<div class="field"><label for="sb-bud">What's the most cover I can get for…</label><div class="money"><input id="sb-bud" type="number" min="100" step="100" value="${b.budget}"></div><span class="hint">per ${MODE_WORD[b.mode]}</span></div>`
        : `<div class="field"><label for="sb-sa">${j("Cover", "Sum assured")}: <strong>${short(b.sum_assured)}</strong></label>
          <input id="sb-sa" type="range" min="${q?.min_sa ?? p.min_sum_assured_inr}" max="${q?.max_sa ?? p.max_sum_assured_inr}" step="${p.sum_assured_step_inr}" value="${b.sum_assured}">
          <div class="row spread small muted"><span>${short(q?.min_sa ?? p.min_sum_assured_inr)}</span><span>${short(q?.max_sa ?? p.max_sum_assured_inr)} (your limit)</span></div></div>`}
      <div class="grid2"><div class="field"><label for="sb-opt">How you pay</label><select id="sb-opt">${optionList.map((o) => `<option value="${o}" ${o === b.option ? "selected" : ""}>${OPT(o)}</option>`).join("")}</select></div>
        <div class="field"><label for="sb-term">${j("Policy term", "Policy term")}</label><select id="sb-term">${terms.map((t) => `<option value="${t}" ${t === b.term ? "selected" : ""}>${t} years (to age ${S.person.age + t})</option>`).join("")}</select></div></div>
      ${b.option !== "single" ? `<div class="seg" role="group" aria-label="Payment frequency">${["monthly", "quarterly", "half_yearly", "annual"].map((m) =>
        `<button type="button" data-mode="${m}" aria-pressed="${b.mode === m}">${{ monthly: "Monthly", quarterly: "Quarterly", half_yearly: "Half-yearly", annual: "Yearly" }[m]}</button>`).join("")}</div>` : ""}
      ${riders.length && b.option !== "single" ? `<div><h3 style="margin-top:8px">${j("Riders", "Rider")}</h3>${riders.map((rd) => {
        const on = b.riders.find((x) => x.rider_id === rd.rider_id);
        const free = rd.rate_basis === "included_free", sabased = rd.rate_basis === "per_1000_rider_sa";
        const maxR = Math.min(Number(rd.max_rider_sa_inr) || 0, b.sum_assured);
        const priced = q?.riders?.find((x) => x.rider_id === rd.rider_id);
        return `<div class="rider"><label class="switch"><input type="checkbox" data-rider="${rd.rider_id}" ${on || free ? "checked" : ""} ${free ? "disabled" : ""}> ${esc(rd.rider_name.replace("Saffron Life ", ""))}</label>
          <span class="small">${free ? "Included free" : priced ? `+${inr(priced.instalment)}` : ""}</span>
          <div class="rsa small muted">${esc(rd.benefit)}</div>
          ${on && sabased ? `<div class="rsa"><input type="range" data-rsa="${rd.rider_id}" min="${rd.min_rider_sa_inr}" max="${maxR}" step="100000" value="${on.sa}" aria-label="Rider cover"><span class="small">Rider cover ${short(on.sa)}</span></div>` : ""}</div>`;
      }).join("")}</div>` : ""}
      <details><summary>What's not covered</summary><p class="small muted" style="margin-top:8px">${esc(p.key_exclusions)}</p></details>
    </div>
    <aside class="card price-panel stack" aria-live="polite">
      ${S.quoteErr ? `<p class="err">${esc(S.quoteErr)}</p>` : q ? `
      <div class="small muted">You'd pay</div>
      <div class="big-price">${inr(q.total_instalment)}<span class="small muted">/${MODE_WORD[q.mode]}</span></div>
      <div class="small muted">${short(q.sum_assured)} cover for ${q.policy_term} years, paying for ${q.premium_paying_term} year${q.premium_paying_term > 1 ? "s" : ""}</div>
      <table class="cmp small"><tr><td>Base plan</td><td>${inr(q.base_instalment)}</td></tr>
        ${q.riders.map((x) => `<tr><td>${esc(x.rider_name.replace("Saffron Life ", ""))}</td><td>${inr(x.instalment)}</td></tr>`).join("")}</table>
      ${q.band_alerts.map((a) => `<div class="alert-save"><strong>Smart savings alert</strong><p class="small" style="margin:6px 0 8px">
        ${short(a.to_sa)} of cover costs ${inr(a.new_instalment)}/${MODE_WORD[a.mode]}, ${a.saving > 0 ? `${inr(a.saving)} less than` : "the same as"} ${short(a.from_sa)} today. That's ${short(a.extra_cover)} more cover${a.saving > 0 ? " for less" : " for free"}.</p>
        <button type="button" class="btn" data-bump="${a.to_sa}">Switch to ${short(a.to_sa)}</button></div>`).join("")}
      ${S.rec.budget && q.mode === "monthly" ? (q.total_instalment <= S.rec.budget ? `<span class="tag green">Within your ${inr(S.rec.budget)} budget</span>` : `<span class="tag">Above your ${inr(S.rec.budget)} budget</span>`) : ""}
      <button type="button" class="btn ghost" id="cmp" ${S.compare.length >= 3 ? "disabled" : ""}>${S.compare.length >= 3 ? "Comparing 3 plans (the limit)" : "Add to comparison"}</button>
      <button type="button" class="btn" id="usebasket">Use this in my plan</button>` : ""}
    </aside></div>`;
}

function compareBlock() {
  const rows = [["Plan", (c) => esc(c.product_name)], ["Cover", (c) => short(c.sum_assured)], ["Term", (c) => `${c.policy_term} years`],
    ["Payment", (c) => OPT(c.option)], ["Price", (c) => `<strong>${inr(c.total_instalment)}</strong>/${MODE_WORD[c.mode]}`],
    ["Riders", (c) => c.riders.map((r) => esc(r.rider_name.replace("Saffron Life ", ""))).join(", ") || "None"],
    ["Not covered", (c) => `<span class="small muted">${esc(c.exclusions)}</span>`], ["", (c, i) => `<button type="button" class="btn link" data-uncmp="${i}">Remove</button>`]];
  return `<div class="card"><h2>Side by side</h2><div style="overflow-x:auto"><table class="cmp">
    ${rows.map(([h, f]) => `<tr><th>${h}</th>${S.compare.map((c, i) => `<td>${f(c, i)}</td>`).join("")}</tr>`).join("")}</table></div></div>`;
}

/* ULIP wealth visualiser */
function ulipEligible() { return (S.rec?.eligible || []).filter((e) => e.product_type === "ULIP"); }
function ulipBlock() {
  const ids = ulipEligible().map((e) => e.product_id).sort((a, b) => (prodById(a).premium_payment_options === "single") - (prodById(b).premium_payment_options === "single"));
  const fromBasket = S.rec.basket.find((x) => x.product_type === "ULIP");
  S.ulip ||= { product_id: fromBasket?.product_id || ids[0], annual_premium: fromBasket?.annual_premium || 60000, multiple: fromBasket?.multiple, term: fromBasket?.policy_term || 15, fund_id: null, data: null, err: null };
  const u = S.ulip, p = prodById(u.product_id);
  u.annual_premium = Math.min(Math.max(u.annual_premium, p.min_annual_premium_inr), p.max_annual_premium_inr);
  const mults = p.sa_multiple_of_annual_premium[S.person.age <= 44 ? "entry_age_upto_44" : "entry_age_45_plus"];
  u.multiple = mults.includes(u.multiple) ? u.multiple : mults[0];
  u.fund_id ||= p.ulip_fund_ids[0];
  const funds = S.products.funds.filter((f) => p.ulip_fund_ids.includes(f.fund_id));
  return `<div class="card stack"><h2>${j("ULIP", "ULIP")} wealth visualiser</h2>
    <p class="muted small">Insurance plus market-linked investing. The chart is an <strong>illustration at assumed 4% and 8% returns, not a forecast</strong>. Your money is locked in for the first 5 years (${j("lock-in", "Lock-in period")}).</p>
    <div class="grid2"><div class="field"><label for="u-prod">Plan</label><select id="u-prod">${ids.map((id) => `<option value="${id}" ${id === u.product_id ? "selected" : ""}>${esc(prodById(id).product_name)}</option>`).join("")}</select></div>
      <div class="field"><label for="u-prem">${p.premium_payment_options === "single" ? "One-time premium" : "Premium a year"}</label><div class="money"><input id="u-prem" type="number" step="1000" min="${p.min_annual_premium_inr}" max="${p.max_annual_premium_inr}" value="${u.annual_premium}"></div></div>
      <div class="field"><label for="u-mult">${j("Cover", "Sum assured")} as a multiple of premium</label><select id="u-mult">${mults.map((m) => `<option ${m === u.multiple ? "selected" : ""}>${m}</option>`).join("")}</select></div>
      <div class="field"><label for="u-term">Term (years)</label><input id="u-term" type="number" min="${p.min_policy_term_years}" max="${p.max_policy_term_years}" value="${u.term}"></div>
      <div class="field"><label for="u-fund">Fund</label><select id="u-fund">${funds.map((f) => `<option value="${f.fund_id}" ${f.fund_id === u.fund_id ? "selected" : ""}>${esc(f.fund_name.replace("Saffron Varnex ", ""))} (${f.risk_level.replace(/_/g, " ")} risk)</option>`).join("")}</select></div></div>
    <p class="err" id="u-err">${esc(u.err || "")}</p>
    <div class="chart-box"><canvas id="u-chart" aria-label="Fund value over time at 4% and 8%"></canvas></div>
    ${u.data ? `<div class="grid2 small">${u.data.scenarios.map((s) => `<div><strong>At ${s.gross_return_pct}%:</strong> ${short(s.maturity_value)} at maturity.
      Charges over the term: allocation ${inr(s.charges.allocation)}, admin ${inr(s.charges.admin)}, ${j("mortality", "Mortality charge")} ${inr(s.charges.mortality)}, ${j("fund management", "Fund management charge")} ${inr(s.charges.fmc)}.</div>`).join("")}</div>` : ""}</div>`;
}
let chart;
async function refreshUlip() {
  const u = S.ulip, p = prodById(u.product_id);
  const option = p.premium_payment_options.split(";")[0];
  try {
    u.data = await api("/api/ulip-projection", { person: S.person, product_id: u.product_id, annual_premium: u.annual_premium, multiple: u.multiple, term: u.term, option, fund_id: u.fund_id });
    u.err = null;
  } catch (e) { u.data = null; u.err = e.message; }
}
function drawUlip() {
  const u = S.ulip; const el = $("#u-chart"); if (!el || !u?.data || !window.Chart) return;
  chart?.destroy();
  const dark = document.documentElement.dataset.theme === "dark";
  const ink = dark ? "#B9AEA4" : "#475569", grid = dark ? "#2E2925" : "#E5E7EB";
  const [lo, hi] = u.data.scenarios;
  const ctx = el.getContext("2d");
  const fill = ctx.createLinearGradient(0, 0, 0, 280); fill.addColorStop(0, "rgba(234,88,12,.35)"); fill.addColorStop(1, "rgba(234,88,12,0)");
  const lockIn = { id: "lock", beforeDraw(c) {
    const x = c.scales.x, y = c.chartArea; const end = x.getPixelForValue(Math.min(u.data.scenarios[0].lock_in_years, lo.rows.length) - 1);
    c.ctx.save(); c.ctx.fillStyle = dark ? "rgba(255,255,255,.04)" : "rgba(15,23,42,.04)"; c.ctx.fillRect(y.left, y.top, end - y.left, y.bottom - y.top);
    c.ctx.fillStyle = ink; c.ctx.font = "12px Figtree, sans-serif"; c.ctx.fillText("5-year lock-in", y.left + 8, y.top + 16); c.ctx.restore(); } };
  chart = new Chart(el, {
    type: "line", plugins: [lockIn],
    data: { labels: lo.rows.map((r) => `Yr ${r.year}`), datasets: [
      { label: "Fund value at 8%", data: hi.rows.map((r) => r.fund_value), borderColor: "#EA580C", backgroundColor: fill, fill: true, tension: .35, pointRadius: 0, borderWidth: 2.5 },
      { label: "Fund value at 4%", data: lo.rows.map((r) => r.fund_value), borderColor: "#F59E0B", tension: .35, pointRadius: 0, borderWidth: 2 },
      { label: "Premiums paid", data: lo.rows.map((r) => r.premiums_paid), borderColor: ink, borderDash: [4, 4], pointRadius: 0, borderWidth: 1.5 },
      { label: "Sum at risk (at 4%)", data: lo.rows.map((r) => r.sum_at_risk), borderColor: "#10B981", pointRadius: 0, borderWidth: 1.5 },
    ] },
    options: { maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
      plugins: { legend: { labels: { color: ink, boxWidth: 12 } }, tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${inr(c.parsed.y)}` } } },
      scales: { x: { ticks: { color: ink }, grid: { display: false } }, y: { ticks: { color: ink, callback: (v) => short(v) }, grid: { color: grid } } } },
  });
}

function wireSandbox() {
  const b = S.sbx;
  const re = async () => { await requote(); renderSandbox(); };
  const reD = debounce(re, 200);
  $$("[data-tune]").forEach((x) => x.addEventListener("click", () => {
    const it = S.rec.basket[+x.dataset.tune];
    Object.assign(S.sbx, { product_id: it.product_id, sum_assured: it.sum_assured, term: it.policy_term, option: it.option, riders: [], budgetMode: false });
    re().then(() => $(".sandbox")?.scrollIntoView({ behavior: "smooth" }));
  }));
  $$("[data-ulipgo]").forEach((x) => x.addEventListener("click", () => $("#u-chart")?.scrollIntoView({ behavior: "smooth", block: "center" })));
  $("#tolounge").addEventListener("click", () => { S.reached = 3; go(3); });
  if (b) {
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
    sa?.addEventListener("input", () => { b.sum_assured = Number(sa.value); sa.previousElementSibling.querySelector("strong").textContent = short(b.sum_assured); reD(); });
    $("#sb-opt").addEventListener("change", (e) => {
      b.option = e.target.value; const ts = S.quote.options.filter((o) => o[1] === b.option).map((o) => o[0]);
      if (!ts.includes(b.term)) b.term = ts.reduce((a, t) => (Math.abs(t - b.term) < Math.abs(a - b.term) ? t : a), ts[0]);
      if (b.option === "single") b.riders = [];
      re();
    });
    $("#sb-term").addEventListener("change", (e) => { b.term = Number(e.target.value); re(); });
    $$("[data-mode]").forEach((x) => x.addEventListener("click", () => { b.mode = x.dataset.mode; re(); }));
    $$("[data-rider]").forEach((x) => x.addEventListener("change", () => {
      const rd = riderById(x.dataset.rider);
      if (x.checked) b.riders.push({ rider_id: rd.rider_id, sa: rd.rate_basis === "per_1000_rider_sa" ? Math.min(Number(rd.min_rider_sa_inr) * 10, b.sum_assured, Number(rd.max_rider_sa_inr)) : 0 });
      else b.riders = b.riders.filter((r) => r.rider_id !== rd.rider_id);
      re();
    }));
    $$("[data-rsa]").forEach((x) => x.addEventListener("input", () => { b.riders.find((r) => r.rider_id === x.dataset.rsa).sa = Number(x.value); x.nextElementSibling.textContent = "Rider cover " + short(Number(x.value)); reD(); }));
    $$("[data-bump]").forEach((x) => x.addEventListener("click", () => { b.sum_assured = Number(x.dataset.bump); b.budgetMode = false; re(); toast("Cover increased at no extra cost"); }));
    $("#cmp")?.addEventListener("click", () => { S.compare.push({ ...S.quote }); renderSandbox(); toast("Added to comparison"); });
    $("#usebasket")?.addEventListener("click", () => {
      const q = S.quote; const i = S.rec.basket.findIndex((x) => x.product_id === q.product_id);
      const item = { ...q, role: "protection", why: [`You set this up yourself: ${short(q.sum_assured)} for ${q.policy_term} years.`] };
      if (i >= 0) S.rec.basket[i] = { ...S.rec.basket[i], ...q }; else S.rec.basket = [item, ...S.rec.basket.filter((x) => x.role !== "protection")];
      S.rec.basket_total_instalment = S.rec.basket.filter((x) => x.mode === "monthly").reduce((a, x) => a + x.total_instalment, 0);
      renderSandbox(); toast("Your plan is updated");
    });
  }
  $$("[data-uncmp]").forEach((x) => x.addEventListener("click", () => { S.compare.splice(+x.dataset.uncmp, 1); renderSandbox(); }));
  if (S.ulip) {
    const u = S.ulip;
    const ure = debounce(async () => { await refreshUlip(); renderSandbox(); }, 300);
    $("#u-prod").addEventListener("change", (e) => { u.product_id = e.target.value; const p = prodById(u.product_id); u.annual_premium = Math.max(u.annual_premium, p.min_annual_premium_inr); u.term = Math.max(Math.min(u.term, p.max_policy_term_years), p.min_policy_term_years); u.fund_id = null; u.multiple = null; renderSandbox(); ure(); });
    $("#u-prem").addEventListener("change", (e) => { u.annual_premium = Number(e.target.value); ure(); });
    $("#u-mult").addEventListener("change", (e) => { u.multiple = Number(e.target.value); ure(); });
    $("#u-term").addEventListener("change", (e) => { u.term = Number(e.target.value); ure(); });
    $("#u-fund").addEventListener("change", (e) => { u.fund_id = e.target.value; ure(); });
    if (!u.data && !u.err) ure(); else drawUlip();
  }
}

/* ---------- step 4: lounge ---------- */
async function renderLounge() {
  if (!S.advisors.length || S.advisorsFor !== S.person.profile_id) {
    main.innerHTML = `<p class="narrow muted">Finding advisors who speak your language…</p>`;
    S.advisors = await api("/api/advisors/rank", { person: S.person, basket: S.rec?.basket || [] });
    S.advisorsFor = S.person.profile_id; S.adv = null;
  }
  if (S.booking) return renderConfirm();
  const lang = S.person.preferences.preferred_language;
  const top = S.advisors.slice(0, 5);
  const a = S.adv;
  if (a && !S.slots) { S.slots = (await api(`/api/slots?advisor_id=${a.advisor_id}`)).days; S.day = Object.keys(S.slots)[0]; }
  const days = S.slots ? Object.keys(S.slots) : [];
  main.innerHTML = `<section class="narrow stack"><div class="card"><h1>Talk to a person</h1>
    <p class="muted">A Saffron Life specialist can walk through your plan with you. These advisors fit your situation best${lang ? `, starting with those who speak ${esc(lang)}` : ""}.</p>
    <div class="stack">${top.map((x) => `<button type="button" class="adv" data-adv="${x.advisor_id}" aria-pressed="${a?.advisor_id === x.advisor_id}">
      <span class="avatar">${esc(x.advisor_name.split(" ").map((w) => w[0]).join("").slice(0, 2))}</span>
      <span><strong>${esc(x.advisor_name)}</strong><br><span class="small muted">${x.languages.map(esc).join(", ")} · ${x.years_experience} years</span><br>
      <span class="small">${x.matched_specialisations.map((s) => `<span class="tag green">${esc(s.replace(/_/g, " "))}</span>`).join(" ")}</span></span>
      <span class="small">★ ${x.rating}<br><span class="muted">${x.review_count} reviews</span></span></button>`).join("")}</div></div>
    ${a ? `<div class="card stack"><h2>Pick a time with ${esc(a.advisor_name.split(" ")[0])}</h2>
      ${days.length ? `<div class="days" role="group" aria-label="Day">${days.map((d) => { const dt = new Date(d + "T00:00:00");
        return `<button type="button" class="day" data-day="${d}" aria-pressed="${d === S.day}"><span class="small">${dt.toLocaleDateString("en-IN", { weekday: "short" })}</span><b>${dt.getDate()}</b><span class="small">${dt.toLocaleDateString("en-IN", { month: "short" })}</span></button>`; }).join("")}</div>
      <div class="times" role="group" aria-label="Time">${(S.slots[S.day] || []).map((s) => `<button type="button" class="time" data-slot="${s.slot_id}" aria-pressed="${S.slot?.slot_id === s.slot_id}">${s.time}</button>`).join("")}</div>`
        : `<p class="muted">No open slots left with this advisor. Try another advisor above.</p>`}
      <div><p class="small muted" style="margin-bottom:6px">How would you like to talk?</p><div class="seg" role="group" aria-label="Consultation type">${a.consultation_modes.map((m) =>
        `<button type="button" data-cm="${m}" aria-pressed="${S.mode === m}">${{ video: "Video call", chat: "Chat", phone: "Phone call" }[m]}</button>`).join("")}</div></div>
      <div class="field"><label for="cname">Your name</label><input id="cname" type="text" autocomplete="name" value="${esc(S.person.full_name === "You" ? "" : S.person.full_name.split(" (")[0])}"></div>
      <button type="button" class="btn" id="book" ${S.slot && S.mode ? "" : "disabled"}>Book ${S.slot ? `${new Date(S.slot.start).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })} at ${S.slot.time}` : "this slot"}</button>
      <p class="err" id="berr"></p><p class="small muted">Times are in IST. Calendar shown from ${new Date("2026-10-26T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}, the demo date.</p></div>` : ""}
  </section>`;
  $$("[data-adv]").forEach((x) => x.addEventListener("click", () => { S.adv = S.advisors.find((y) => y.advisor_id === x.dataset.adv); S.slots = null; S.slot = null; S.mode = S.adv.consultation_modes[0]; renderLounge(); }));
  $$("[data-day]").forEach((x) => x.addEventListener("click", () => { S.day = x.dataset.day; S.slot = null; renderLounge(); }));
  $$("[data-slot]").forEach((x) => x.addEventListener("click", () => { S.slot = S.slots[S.day].find((s) => s.slot_id === x.dataset.slot); renderLounge(); }));
  $$("[data-cm]").forEach((x) => x.addEventListener("click", () => { S.mode = x.dataset.cm; renderLounge(); }));
  $("#book")?.addEventListener("click", async () => {
    try {
      S.booking = await api("/api/bookings", { slot_id: S.slot.slot_id, mode: S.mode, customer: { name: $("#cname").value || "Customer", profile_id: S.person.profile_id }, case_summary: caseSummary() });
      renderLounge();
    } catch (e) { $("#berr").textContent = e.message; S.slots = null; S.slot = null; setTimeout(renderLounge, 1500); }
  });
}
function caseSummary() {
  const p = S.person, n = S.needs;
  return {
    profile: { age: p.age, gender: p.gender, income: p.annual_income_inr, residency: p.residency_status, employment: p.employment_type,
      children: (p.dependents.children || []).map((c) => c.age), loans: (p.liabilities || []).map((l) => `${l.loan_type}: ${inr(l.outstanding_principal_inr)}`) },
    needs: n && { method: n.method, recommended_cover: n.recommended_cover, existing_cover: n.existing_cover, gap: n.gap },
    plan: (S.rec?.basket || []).map((b) => ({ product: b.product_name, cover: b.sum_assured, term: b.policy_term, instalment: b.total_instalment, mode: b.mode,
      riders: (b.riders || []).map((r) => r.rider_name) })),
  };
}
function renderConfirm() {
  const b = S.booking, c = b.case_summary;
  const when = new Date(b.start);
  main.innerHTML = `<section class="narrow stack"><div class="card confirm"><div class="tick" aria-hidden="true">✓</div>
    <h1>You're booked in</h1><p class="muted">${esc(b.advisor_name)} will meet you by ${{ video: "video call", chat: "chat", phone: "phone" }[b.mode]} on
    <strong>${when.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} at ${when.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} IST</strong>.</p>
    <p class="small muted">Booking reference ${esc(b.booking_id)}</p></div>
    <div class="card"><h2>What ${esc(b.advisor_name.split(" ")[0])} will see before the call</h2>
      <table class="cmp small"><tr><th>About you</th><td>${c.profile.age}, ${esc(c.profile.employment.replace(/_/g, " "))}, ${inr(c.profile.income)} a year${c.profile.residency === "nri" ? ", NRI" : ""}${c.profile.children.length ? `, children aged ${c.profile.children.join(", ")}` : ""}</td></tr>
      <tr><th>Loans</th><td>${c.profile.loans.map(esc).join("; ") || "None"}</td></tr>
      ${c.needs ? `<tr><th>Cover needed</th><td>${inr(c.needs.recommended_cover)} (${c.needs.method === "hlv" ? "human life value" : "net needs"}); has ${inr(c.needs.existing_cover)}; gap ${inr(c.needs.gap)}</td></tr>` : ""}
      <tr><th>Selected plan</th><td>${c.plan.map((p) => `${esc(p.product)}: ${short(p.cover)}, ${p.term} yrs, ${inr(p.instalment)}/${MODE_WORD[p.mode]}${p.riders.length ? ` + ${p.riders.map((r) => esc(r.replace("Saffron Life ", ""))).join(", ")}` : ""}`).join("<br>") || "None yet"}</td></tr></table></div>
    <button type="button" class="btn ghost" id="again">Start again with someone else</button></section>`;
  $("#again").addEventListener("click", () => { S.booking = null; S.adv = null; S.slot = null; S.slots = null; S.q = 0; go(0); });
}

/* ---------- boot ---------- */
(async function boot() {
  try {
    const [g, prof] = await Promise.all([api("/api/glossary"), api("/api/profiles")]);
    GLOSS = g; S.quick = prof.quick_test;
  } catch (e) { toast("Couldn't reach the server. Is it running?"); }
  render();
})();
