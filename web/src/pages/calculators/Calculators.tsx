import { EMPTY } from "../../stores/data";
import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Crumbs, J, Field, Money } from "../../components/ui";
import { QuoteTool } from "../../components/QuoteTool";
import { UlipTool } from "../../journey/Sandbox";
import { useData } from "../../stores/data";
import { useJourney, BLANK } from "../../stores/journey";
import { api, inr, short, toast } from "../../lib/format";
import { CALCS } from "../../components/Layout";

const BLURB = ["What your family would need if you weren't there, from loans, living costs and goals.", "What your future income is worth to your family, in today's money.",
  "Price any term or savings plan for your age, cover and term.", "How a ULIP could grow at 4% and 8%, with every charge shown."];
export function Hub() {
  return <main id="main" tabIndex={-1}><section className="wide stack">
    <Crumbs items={[["Home", "/"], ["Calculators"]]} />
    <h1>Life insurance calculators</h1><p className="muted lead">Quick answers to the questions people ask before they buy. Every number is worked out on our server with Saffron Life's own rules.</p>
    <div className="plan-grid">{CALCS.map(([to, l], i) => <Link key={to} className="plan-tile" to={to} viewTransition><h3>{l}</h3><p className="small muted">{BLURB[i]}</p><span className="more">Open →</span></Link>)}
      <Link className="plan-tile" to="/plan/story" viewTransition><h3>Full cover check</h3><p className="small muted">Seven questions, a recommended plan, live price sliders and an advisor booking.</p><span className="more">Start →</span></Link></div>
  </section></main>;
}

const SEG: Record<string, string> = { loan: "var(--seg-loan)", living: "var(--seg-living)", goal: "var(--seg-goal)", buffer: "var(--seg-buffer)", income: "var(--seg-income)" };
const SHOW_ASSUME: [string, string, string][] = [["general_inflation_pct_pa", "Everyday inflation", "%"], ["education_inflation_pct_pa", "Education inflation", "%"],
  ["post_tax_return_on_payout_pct_pa", "Return on the payout", "%"], ["expense_horizon_years", "Years of living costs covered", " yrs"], ["emergency_fund_months", "Emergency fund", " months"],
  ["final_expenses_inr", "Final expenses", "₹"], ["retirement_age", "Retirement age", ""], ["self_consumption_share_of_income_pct", "Income spent on yourself", "%"], ["default_income_growth_pct_pa", "Income growth", "%"]];

export function NeedCalc({ method }: { method: "net_needs" | "hlv" }) {
  const nav = useNavigate();
  const [f, setF] = useState<any>({ age: 32, gender: "male", income: 1200000, expenses: 40000, spouse: true, spouseIncome: 0, kids: "4", loans: 0, loanYears: 0,
    cover: 0, employer: 0, savings: 200000, goal: false, goalAmt: 2500000, goalYear: 2042 });
  const [n, setN] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: string) => (v: any) => setF({ ...f, [k]: v });
  const person = useMemo(() => {
    const p = BLANK();
    Object.assign(p, { profile_id: "CUSTOM", age: f.age, gender: f.gender, annual_income_inr: f.income || 0, monthly_household_expenses_inr: f.expenses || 0 });
    p.dependents = { spouse: f.spouse ? { age: f.age, working: f.spouseIncome > 0, annual_income_inr: f.spouseIncome || 0 } : null,
      children: String(f.kids).split(/[,\s;]+/).filter((x) => x !== "" && !isNaN(+x)).map((a) => ({ age: +a })), parents: [] };
    p.liabilities = f.loans > 0 ? [{ loan_type: "home", outstanding_principal_inr: f.loans, remaining_tenure_months: (f.loanYears || 1) * 12, interest_rate_pct: null, emi_inr: 0 }] : [];
    p.existing_life_cover = { individual_inr: f.cover || 0, employer_group_inr: f.employer || 0 };
    p.savings_and_investments = { liquid_savings_inr: f.savings || 0, market_investments_inr: 0, retirement_savings_inr: 0 };
    p.goals = f.goal ? [{ goal_id: "CALC-1", goal_type: "child_education", beneficiary: "child_1", target_amount_today_inr: f.goalAmt, target_year: f.goalYear, priority: "high" }] : [];
    return p;
  }, [f]);
  const calc = () => api("/api/calculate-needs", { person, method, assumptions: {}, count_employer: true, include_retirement: false }).then((r) => { setN(r); setErr(null); }).catch((e) => setErr(e.message));
  const full = async () => {
    const j = useJourney.getState();
    j.patch({ person: JSON.parse(JSON.stringify(person)), method, overrides: {}, q: 0, compare: [], booking: null });
    try { await useJourney.getState().refreshNeeds(); useJourney.getState().patch({ reached: 2 }); nav("/plan/shield", { viewTransition: true }); } catch (e: any) { toast(e.message); }
  };
  const title = method === "hlv" ? "Human Life Value calculator" : "Life cover calculator";
  return <main id="main" tabIndex={-1}><section className="wide stack">
    <Crumbs items={[["Home", "/"], ["Calculators", "/calculators"], [title]]} />
    <h1>{title}</h1>
    <p className="muted lead">{method === "hlv" ? <>Your <J w="Human Life Value" /> is what your future income is worth to your family: what you would earn until retirement, less what you spend on yourself, in today's money.</>
      : <>The <J w="needs approach" k="Needs approach" /> adds up what your family would need, then subtracts what's already in place.</>}</p>
    <div className="sandbox calc">
      <div className="card stack">
        <div className="grid2"><Field id="c-age" label="Your age"><input id="c-age" type="number" min={18} max={70} value={f.age} onChange={(e) => set("age")(Number(e.target.value))} /></Field>
          <Field id="c-inc" label="Your yearly income"><Money id="c-inc" value={f.income} onChange={set("income")} step={50000} /></Field></div>
        <div className="seg" role="group" aria-label="Gender">{["male", "female"].map((g) => <button key={g} type="button" aria-pressed={f.gender === g} onClick={() => set("gender")(g)}>{g === "male" ? "Male" : "Female"}</button>)}</div>
        {method === "net_needs" && <Field id="c-exp" label="Household spending each month"><Money id="c-exp" value={f.expenses} onChange={set("expenses")} /></Field>}
        <label className="switch"><input type="checkbox" checked={f.spouse} onChange={(e) => set("spouse")(e.target.checked)} /> I have a spouse</label>
        {f.spouse && <Field id="c-sp" label="Spouse's yearly income" hint="0 if not working"><Money id="c-sp" value={f.spouseIncome} onChange={set("spouseIncome")} step={50000} /></Field>}
        <Field id="c-kids" label="Children's ages" hint="Separate with commas. Leave empty if none."><input id="c-kids" type="text" value={f.kids} onChange={(e) => set("kids")(e.target.value)} /></Field>
        {method === "net_needs" && <><div className="grid2"><Field id="c-loan" label="Loans still owed (total)"><Money id="c-loan" value={f.loans} onChange={set("loans")} step={50000} /></Field>
          <Field id="c-ly" label="Years left on them"><input id="c-ly" type="number" min={0} max={30} value={f.loanYears} onChange={(e) => set("loanYears")(Number(e.target.value))} /></Field></div>
          <div className="grid2"><Field id="c-cov" label="Life cover you already have"><Money id="c-cov" value={f.cover} onChange={set("cover")} step={100000} /></Field>
            <Field id="c-emp" label="Cover from your employer"><Money id="c-emp" value={f.employer} onChange={set("employer")} step={100000} /></Field></div>
          <Field id="c-sav" label="Savings your family could use"><Money id="c-sav" value={f.savings} onChange={set("savings")} step={50000} /></Field>
          <label className="switch"><input type="checkbox" checked={f.goal} onChange={(e) => set("goal")(e.target.checked)} /> Add a child's education goal</label>
          {f.goal && <div className="grid2"><Field id="c-ga" label="Cost today"><Money id="c-ga" value={f.goalAmt} onChange={set("goalAmt")} step={50000} /></Field>
            <Field id="c-gy" label="Needed in year"><input id="c-gy" type="number" min={2027} max={2070} value={f.goalYear} onChange={(e) => set("goalYear")(Number(e.target.value))} /></Field></div>}</>}
        {method === "hlv" && <div className="grid2"><Field id="c-cov" label="Life cover you already have"><Money id="c-cov" value={f.cover} onChange={set("cover")} step={100000} /></Field>
          <Field id="c-emp" label="Cover from your employer"><Money id="c-emp" value={f.employer} onChange={set("employer")} step={100000} /></Field></div>}
        <button type="button" className="btn spring" onClick={calc}>Calculate</button>
      </div>
      <aside className="card price-panel stack" aria-live="polite">
        {err ? <p className="err">{err}</p> : !n ? <p className="muted">Fill in the form and press Calculate.</p> : <>
          <div className="small muted">{n.well_covered ? "You're already well covered" : "Extra cover your family would need"}</div>
          <div className="headline-num" style={{ fontSize: "clamp(2.2rem,5vw,3.2rem)" }}>{short(n.well_covered ? n.existing_cover : n.gap)}</div>
          <ul className="trace small">{n.needs.filter((x: any) => x.amount > 0).map((x: any, i: number) => <li key={i}><span className="dot" style={{ background: SEG[x.kind] }}></span><div>{x.label}</div><span className="amt">{inr(x.amount)}</span></li>)}
            {n.offsets.map((x: any, i: number) => <li key={"o" + i}><span className="dot" style={{ background: "#6EE7B7" }}></span><div>{x.label}</div><span className="amt minus">− {inr(x.amount)}</span></li>)}
            <li className="total"><span></span><div>Recommended cover</div><span className="amt">{inr(n.recommended_cover)}</span></li>
            {n.existing.map((x: any, i: number) => <li key={"e" + i}><span className="dot" style={{ background: "var(--emerald)" }}></span><div>{x.label}</div><span className="amt minus">− {inr(x.amount)}</span></li>)}
            <li className="total"><span></span><div>Gap, rounded up</div><span className="amt">{inr(n.gap)}</span></li></ul>
          <details><summary className="small">Assumptions used</summary><table className="cmp small"><tbody>{SHOW_ASSUME.filter(([k]) => n.assumptions?.[k] != null).map(([k, l, u]) =>
            <tr key={k}><td>{l}</td><td>{u === "₹" ? inr(n.assumptions[k]) : `${n.assumptions[k]}${u}`}</td></tr>)}</tbody></table>
            <p className="small muted">The full cover check lets you change any of these.</p></details>
          <button type="button" className="btn spring" onClick={full}>Get my full plan</button></>}
      </aside>
    </div>
  </section></main>;
}

export function TermCalc() {
  return <main id="main" tabIndex={-1}><section className="wide stack">
    <Crumbs items={[["Home", "/"], ["Calculators", "/calculators"], ["Term premium"]]} />
    <h1>Premium calculator</h1><p className="muted lead">Price any Saffron Life term, whole life or savings plan for your age, cover and term. Prices follow the insurer's rate tables to the rupee, before taxes.</p>
    <QuoteTool chooseProduct withRiders />
  </section></main>;
}

export function UlipCalc() {
  const prods = useData((s) => s.products?.products || EMPTY);
  const [sp] = useSearchParams();
  const [who, setWho] = useState({ age: 30, gender: "male", smoker: false });
  const ids = prods.filter((p: any) => p.product_type === "ULIP").map((p: any) => p.product_id);
  const person = useMemo(() => ({ ...BLANK(), age: who.age, gender: who.gender, health: { smoker_status: who.smoker ? "smoker" : "non_smoker" } }), [who]);
  const first = sp.get("plan");
  return <main id="main" tabIndex={-1}><section className="wide stack">
    <Crumbs items={[["Home", "/"], ["Calculators", "/calculators"], ["ULIP returns"]]} />
    <h1>ULIP returns calculator</h1>
    <p className="muted lead">An <strong>illustration at assumed 4% and 8% gross returns, not a forecast</strong>. Every charge is taken month by month, and your money is locked in for the first 5 years.</p>
    <div className="card stack"><div className="row">
      <Field id="ul-age" label="Your age"><input id="ul-age" type="number" min={18} max={60} value={who.age} onChange={(e) => { const v = Number(e.target.value); if (v >= 18 && v <= 99) setWho({ ...who, age: v }); }} /></Field>
      <div className="seg" role="group" aria-label="Gender">{["male", "female"].map((g) => <button key={g} type="button" aria-pressed={who.gender === g} onClick={() => setWho({ ...who, gender: g })}>{g === "male" ? "Male" : "Female"}</button>)}</div>
      <div className="seg" role="group" aria-label="Tobacco">{[false, true].map((s) => <button key={String(s)} type="button" aria-pressed={who.smoker === s} onClick={() => setWho({ ...who, smoker: s })}>{s ? "Uses tobacco" : "No tobacco"}</button>)}</div></div>
      {ids.length > 0 && <UlipTool key={first || "u"} person={person} ids={first && ids.includes(first) ? [first, ...ids.filter((i: string) => i !== first)] : ids} />}
      <p className="small muted">To see whether a ULIP fits your budget and goals, <Link to="/plan/story">do the full cover check</Link>.</p></div>
  </section></main>;
}
