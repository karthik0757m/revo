import { useJourney } from "../stores/journey";
import { useData } from "../stores/data";
import { useAccount } from "../stores/account";
import { useGo } from "./Journey";
import { toast } from "../lib/format";
import { useNavigate } from "react-router";

const getPath = (o: any, p: string) => p.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
function setPath(o: any, p: string, v: any) { const ks = p.split("."); const last = ks.pop()!; ks.reduce((a, k) => (a[k] ??= {}), o)[last] = v; }

const LOANS = [["home", "Home loan"], ["car", "Car loan"], ["personal", "Personal loan"], ["education", "Education loan"]];
const GOAL_TYPES = [["child_education", "A child's education"], ["child_marriage", "A child's wedding"], ["house_purchase", "Buying a home"], ["parents_care", "Care for parents"], ["retirement", "Your retirement"]];
export const LANGS = ["English", "Hindi", "Marathi", "Kannada", "Telugu", "Tamil", "Bengali", "Gujarati", "Odia", "Malayalam", "Punjabi", "Urdu"];

export default function Story() {
  const s = useJourney();
  useJourney((x) => x.v); // re-render on in-place edits
  const quick = useData((x) => x.quick);
  const saveProfile = useAccount((x) => x.saveProfile);
  const go = useGo();
  const nav = useNavigate();
  const P = s.person;
  const set = (k: string, v: any) => { setPath(P, k, v); s.bump(); };
  const choice = (k: string, v: any, title: string, sub = "") => <button type="button" className="choice" aria-pressed={String(getPath(P, k)) === String(v)}
    onClick={() => set(k, v)}><strong>{title}</strong>{sub && <small>{sub}</small>}</button>;
  const money = (k: string, label: string, hint = "") => <div className="field"><label htmlFor={`f-${k}`}>{label}</label>{hint && <span className="hint">{hint}</span>}
    <div className="money"><input id={`f-${k}`} type="number" min={0} step={1000} inputMode="numeric" value={getPath(P, k) ?? ""}
      onChange={(e) => set(k, e.target.value === "" ? null : Number(e.target.value))} /></div></div>;
  const num = (k: string, label: string, attrs: any = {}, hint = "") => <div className="field"><label htmlFor={`f-${k}`}>{label}</label>{hint && <span className="hint">{hint}</span>}
    <input id={`f-${k}`} type="number" inputMode="numeric" {...attrs} value={getPath(P, k) ?? ""} onChange={(e) => set(k, e.target.value === "" ? null : Number(e.target.value))} /></div>;
  const listInput = (key: "children" | "parents", id: string, label: string, hint: string) => <div className="field"><label htmlFor={id}>{label}</label><span className="hint">{hint}</span>
    <input id={id} type="text" inputMode="numeric" defaultValue={(P.dependents[key] || []).map((c: any) => c.age).join(", ")}
      onChange={(e) => { P.dependents[key] = e.target.value.split(/[,\s;]+/).filter((x) => x !== "" && !isNaN(+x)).map((a) => ({ age: +a })); }} /></div>;
  const loan = (k: string) => (P.liabilities || []).find((x: any) => x.loan_type === k) || {};
  const setLoan = (k: string, f: string, v: string) => {
    let l = P.liabilities.find((x: any) => x.loan_type === k);
    if (!l) { l = { loan_type: k, outstanding_principal_inr: 0, remaining_tenure_months: 0, interest_rate_pct: null, emi_inr: 0 }; P.liabilities.push(l); }
    l[f] = Number(v) || 0;
    P.liabilities = P.liabilities.filter((x: any) => x.outstanding_principal_inr > 0 || x.remaining_tenure_months > 0);
    s.bump();
  };
  const sp = P.dependents.spouse;
  const QUESTIONS = [
    { t: "Let's start with you", s: "A few basics decide which plans you can apply for.", body: <div className="stack">
      {num("age", "How old are you?", { min: 18, max: 99 }, "Your age at your last birthday.")}
      <div className="choices">{choice("gender", "male", "Male")}{choice("gender", "female", "Female")}</div>
      <div className="choices">{choice("health.smoker_status", "non_smoker", "I don't use tobacco")}{choice("health.smoker_status", "smoker", "I smoke or chew tobacco", "Any tobacco in the last year")}</div>
      <div className="choices">{choice("residency_status", "resident", "I live in India")}{choice("residency_status", "nri", "I'm an NRI", "Living abroad")}</div></div> },
    { t: "What you earn and spend", s: "Your income is what your family would miss most.", body: <div className="stack">
      {money("annual_income_inr", "Your yearly income", "Before tax. Enter 0 if you look after the home full time.")}
      {num("expected_income_growth_pct", "How much do you expect it to grow each year? (%)", { min: 0, max: 30, step: 0.5 })}
      {money("monthly_household_expenses_inr", "Household spending each month", "Groceries, rent, school fees, bills. Leave out loan EMIs and insurance.")}</div> },
    { t: "Who depends on you?", s: "We'll plan around the people who rely on your income.", body: <div className="stack">
      <div className="choices"><button type="button" className="choice" aria-pressed={!!sp} onClick={() => { P.dependents.spouse = sp || { age: P.age, working: false, annual_income_inr: 0 }; s.bump(); }}><strong>I have a spouse</strong></button>
        <button type="button" className="choice" aria-pressed={!sp} onClick={() => { P.dependents.spouse = null; s.bump(); }}><strong>No spouse</strong></button></div>
      {sp && <div className="grid2">{num("dependents.spouse.age", "Spouse's age", { min: 18, max: 99 })}
        <div className="field"><label htmlFor="f-spinc">Spouse's yearly income</label><span className="hint">0 if not working</span><div className="money">
          <input id="f-spinc" type="number" min={0} step={1000} value={sp.annual_income_inr ?? ""} onChange={(e) => { sp.annual_income_inr = Number(e.target.value) || 0; sp.working = sp.annual_income_inr > 0; s.bump(); }} /></div></div></div>}
      {listInput("children", "kids", "Children's ages", "Separate with commas, e.g. 6, 2. Leave empty if none.")}
      {listInput("parents", "par", "Ages of parents who depend on you", "e.g. 64, 61")}</div> },
    { t: "Any loans?", s: "Loans shouldn't become your family's burden. Leave a line empty if you don't have that loan.", body: <div className="stack">{LOANS.map(([k, label]) =>
      <div className="grid2" key={k}><div className="field"><label htmlFor={`l-${k}`}>{label} still owed</label>
        <div className="money"><input id={`l-${k}`} type="number" min={0} step={10000} value={loan(k).outstanding_principal_inr || ""} onChange={(e) => setLoan(k, "outstanding_principal_inr", e.target.value)} /></div></div>
        <div className="field"><label htmlFor={`m-${k}`}>Months left</label><input id={`m-${k}`} type="number" min={0} value={loan(k).remaining_tenure_months || ""} onChange={(e) => setLoan(k, "remaining_tenure_months", e.target.value)} /></div></div>)}</div> },
    { t: "What's already in place", s: "Cover and savings you already have reduce what you need to buy.", body: <div className="stack"><div className="grid2">
      {money("existing_life_cover.individual_inr", "Life cover you bought yourself")}{money("existing_life_cover.employer_group_inr", "Life cover from your employer")}</div>
      <div className="grid2">{money("savings_and_investments.liquid_savings_inr", "Bank savings and FDs")}{money("savings_and_investments.market_investments_inr", "Mutual funds and shares")}
        {money("savings_and_investments.retirement_savings_inr", "EPF, PPF and NPS")}</div></div> },
    { t: "What are you saving for?", s: "Goals your family should still reach, even without you. Amounts in today's money.", body: <div className="stack">
      {(P.goals || []).map((g: any, i: number) => <div className="grid2" key={g.goal_id || i}>
        <div className="field"><label htmlFor={`gt${i}`}>Goal</label><select id={`gt${i}`} value={g.goal_type} onChange={(e) => { g.goal_type = e.target.value; s.bump(); }}>
          {GOAL_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div className="field"><label htmlFor={`ga${i}`}>Cost today</label><div className="money"><input id={`ga${i}`} type="number" min={0} step={50000} value={g.target_amount_today_inr} onChange={(e) => { g.target_amount_today_inr = Number(e.target.value) || 0; s.bump(); }} /></div></div>
        <div className="field"><label htmlFor={`gy${i}`}>Needed in year</label><input id={`gy${i}`} type="number" min={2026} max={2080} value={g.target_year} onChange={(e) => { g.target_year = Number(e.target.value) || 0; s.bump(); }} /></div>
        <div className="field"><label>&nbsp;</label><button type="button" className="btn ghost spring" onClick={() => { P.goals.splice(i, 1); s.bump(); }}>Remove</button></div></div>)}
      <button type="button" className="btn ghost spring" onClick={() => { P.goals.push({ goal_id: "NEW-" + Date.now(), goal_type: "child_education", beneficiary: "child_1", target_amount_today_inr: 1500000, target_year: 2040, priority: "high" }); s.bump(); }}>Add a goal</button></div> },
    { t: "How you'd like to pay", s: "We'll stay inside your budget, or tell you plainly when that isn't enough.", body: <div className="stack">
      {money("preferences.monthly_premium_budget_inr", "The most you'd pay each month for new cover")}
      <p className="muted small">How do you feel about market ups and downs?</p>
      <div className="choices">{choice("preferences.risk_appetite", "low", "Keep it safe", "Guaranteed returns")}{choice("preferences.risk_appetite", "medium", "A bit of both")}{choice("preferences.risk_appetite", "high", "Growth first", "Happy with ups and downs")}</div>
      {num("preferences.preferred_policy_term_years", "Preferred policy length in years (optional)", { min: 5, max: 40 }, "Leave empty and we'll cover you to about age 60.")}
      <div className="field"><label htmlFor="lang">Language for a chat with an advisor</label><select id="lang" value={P.preferences.preferred_language} onChange={(e) => set("preferences.preferred_language", e.target.value)}>
        {LANGS.map((l) => <option key={l}>{l}</option>)}</select></div></div> },
  ];
  const q = QUESTIONS[s.q];
  const pct = (s.q + 1) / QUESTIONS.length;
  const next = async () => {
    if (s.q < QUESTIONS.length - 1) { s.patch({ q: s.q + 1 }); return; }
    try { await s.refreshNeeds(); saveProfile(JSON.parse(JSON.stringify(P))); s.patch({ reached: Math.max(s.reached, 2) }); go(1); }
    catch (e: any) { const el = document.getElementById("err"); if (el) el.textContent = e.message; }
  };
  const loadQuick = (pid: string) => s.loadProfile(pid).then(() => { toast("Loaded a sample profile"); nav("/plan/shield", { viewTransition: true }); }).catch((e) => toast(e.message));
  return <>
    <div className="quick" role="group" aria-label="Sample profiles"><span className="lbl">Try a sample profile:</span>
      {quick.map((x: any) => <button key={x.profile_id} type="button" className="chip" aria-pressed={P.profile_id === x.profile_id} title={x.name || "Sample profile"} onClick={() => loadQuick(x.profile_id)}>{x.label}</button>)}</div>
    <section className="narrow">
      {P.custom_note && <p className="alert-warn small">{P.custom_note}</p>}
      <div className="card"><p className="q-count">Question {s.q + 1} of {QUESTIONS.length}</p>
        <div className="q-progress" aria-hidden="true"><i style={{ transform: `scaleX(${pct})` }}></i></div>
        <h1>{q.t}</h1><p className="muted">{q.s}</p>{q.body}
        <div className="nav-row"><button type="button" className="btn ghost spring" disabled={s.q === 0} onClick={() => s.patch({ q: s.q - 1 })}>Back</button>
          <button type="button" className="btn spring" id="next" onClick={next}>{s.q === QUESTIONS.length - 1 ? "Show my protection shield" : "Next"}</button></div>
        <p className="err" id="err"></p></div></section>
  </>;
}
