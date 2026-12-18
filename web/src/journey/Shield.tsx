import { useMemo, useState } from "react";
import { Navigate } from "react-router";
import { useJourney, firstName } from "../stores/journey";
import { J } from "../components/ui";
import { inr, short, debounce, toast } from "../lib/format";
import { useGo } from "./Journey";
import Timeline from "./Timeline";

const SEG: Record<string, string> = { loan: "var(--seg-loan)", living: "var(--seg-living)", goal: "var(--seg-goal)", buffer: "var(--seg-buffer)", income: "var(--seg-income)" };
const ASSUME_EDIT = [
  ["expense_horizon_years", "Years of family living costs to cover"], ["general_inflation_pct_pa", "Everyday inflation (%)"],
  ["education_inflation_pct_pa", "Education inflation (%)"], ["post_tax_return_on_payout_pct_pa", "Return on the payout (%)"],
  ["household_expense_share_of_deceased_pct", "Share of spending that stops (%)"], ["emergency_fund_months", "Emergency fund (months)"],
  ["final_expenses_inr", "Final expenses (₹)"], ["retirement_age", "Retirement age"], ["self_consumption_share_of_income_pct", "Income spent on yourself (%)"],
  ["default_income_growth_pct_pa", "Income growth for HLV (%)"], ["homemaker_services_value_annual_inr", "Value of home-maker's work (₹/yr)"],
];

export default function Shield() {
  const s = useJourney();
  const go = useGo();
  const [sel, setSel] = useState<number | null>(null);
  const [rk, setRk] = useState(0);
  const reNeeds = useMemo(() => debounce(() => useJourney.getState().refreshNeeds().catch((e) => toast(e.message)), 300), []);
  const n = s.needs;
  if (!n) return <Navigate to="/plan/story" replace />;
  const segs = n.needs.filter((x: any) => x.amount > 0);
  const total = Math.max(n.gross_need, 1);
  const scale = Math.max(n.gross_need, n.assets + n.existing_cover + n.gap, 1);
  const fn = firstName(s.person);
  const name = fn || "your family";
  const setMethod = (m: string) => { s.patch({ method: m }); reNeeds(); };
  const setToggle = (k: string, v: boolean) => { s.patch({ toggles: { ...s.toggles, [k]: v } }); reNeeds(); };
  return <section className="wide stack">
    <div className="card hero">
      <div className="row spread"><div className="seg" role="group" aria-label="Method">
        <button type="button" aria-pressed={s.method === "net_needs"} onClick={() => setMethod("net_needs")}><J w="Net needs" k="Needs approach" /></button>
        <button type="button" aria-pressed={s.method === "hlv"} onClick={() => setMethod("hlv")}><J w="Human life value" k="Human Life Value" /></button></div>
        <div className="row"><label className="switch"><input type="checkbox" checked={s.toggles.count_employer} onChange={(e) => setToggle("count_employer", e.target.checked)} /> Count <J w="employer cover" k="Group term life" /></label>
          {s.method === "net_needs" && <label className="switch"><input type="checkbox" checked={s.toggles.include_retirement} onChange={(e) => setToggle("include_retirement", e.target.checked)} /> Count retirement savings</label>}</div></div>
      {n.well_covered ? <><h1 style={{ marginTop: 22 }}>You're already well covered</h1><p className="headline-num ok">{short(n.existing_cover)}</p>
        <p className="muted">The cover you have meets what {name} would need, so there's nothing you need to buy. You can still explore plans or talk to an advisor.</p></>
        : <><h1 style={{ marginTop: 22 }}>{fn ? fn + "'s family" : "Your family"} would need this much more <J w="cover" k="Sum assured" /></h1>
          <p className="headline-num">{short(n.gap)}</p>
          <p className="muted">That's the <J w="gap" k="Coverage gap" /> between what your family would need and what's already in place, rounded up to the next ₹5 lakh.</p></>}
      <div className="needbar" role="group" aria-label="What makes up the need">{segs.map((x: any, i: number) =>
        <button key={i} type="button" style={{ flex: x.amount / total, background: SEG[x.kind] }} aria-pressed={sel === n.needs.indexOf(x)} aria-label={`${x.label}: ${short(x.amount)}`} title={`${x.label}: ${short(x.amount)}`} onClick={() => setSel(n.needs.indexOf(x))}></button>)}</div>
      <div className="legend">{[...new Set(segs.map((x: any) => x.kind))].map((k: any) => <span key={k}><i style={{ background: SEG[k] }}></i>{({ loan: "Loans", living: "Living costs", goal: "Goals", buffer: "Safety buffer", income: "Income" } as any)[k]}</span>)}</div>
      <p className="small muted" style={{ margin: "18px 0 6px" }}>Set against what's already there:</p>
      <div className="coverbar" aria-hidden="true"><div className="assets" style={{ flex: n.assets / scale }}></div><div className="have" style={{ flex: n.existing_cover / scale }}></div><div className="gap" style={{ flex: n.gap / scale }}></div>
        <div style={{ flex: Math.max(scale - n.assets - n.existing_cover - n.gap, 0) / scale }}></div></div>
      <div className="legend"><span><i style={{ background: "#6EE7B7" }}></i>Savings {short(n.assets)}</span><span><i style={{ background: "var(--emerald)" }}></i>Existing cover {short(n.existing_cover)}</span>
        <span><i style={{ background: "var(--saffron)" }}></i>Gap {short(n.gap)}</span></div>
      <div className="row" style={{ marginTop: 22 }}><button type="button" className="btn spring" onClick={() => { s.patch({ reached: Math.max(s.reached, 3) }); go(2); }}>{n.well_covered ? "Explore plans anyway" : "Find plans that close this gap"}</button>
        <button type="button" className="btn ghost spring" onClick={() => { s.patch({ q: 0 }); go(0); }}>Change my answers</button></div>
    </div>

    <div className="card life-tl"><Timeline /></div>

    <div className="grid2" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,320px),1fr))" }}>
      <div className="card"><h2>Why this number?</h2><p className="muted small">Tap a part of the bar or a line to see how it was worked out.</p>
        <ul className="trace">{n.needs.map((x: any, i: number) => <li key={i} className={sel === i ? "sel" : ""} onClick={() => setSel(i)}><span className="dot" style={{ background: SEG[x.kind] }}></span>
          <div><strong>{x.label}</strong><div className="small muted">{x.detail || ""}</div></div><span className="amt">{inr(x.amount)}</span></li>)}
          {n.offsets.map((x: any, i: number) => <li key={"o" + i}><span className="dot" style={{ background: "#6EE7B7" }}></span><div><strong>{x.label}</strong><div className="small muted">Money your family could already use.</div></div><span className="amt minus">− {inr(x.amount)}</span></li>)}
          <li className="total"><span></span><div>Recommended cover</div><span className="amt">{inr(n.recommended_cover)}</span></li>
          {n.existing.map((x: any, i: number) => <li key={"e" + i}><span className="dot" style={{ background: "var(--emerald)" }}></span><div>{x.label}</div><span className="amt minus">− {inr(x.amount)}</span></li>)}
          <li className="total"><span></span><div>Gap, rounded up</div><span className="amt">{inr(n.gap)}</span></li></ul>
        {n.notes.map((t: string, i: number) => <p key={i} className="small muted" style={{ marginTop: 12 }}>{t}</p>)}</div>

      <div className="card"><h2>Change the assumptions</h2>
        <p className="small muted">Defaults come from the reference assumptions. Change any of them and the gap updates.</p>
        <div className="grid2" key={rk}>{ASSUME_EDIT.map(([k, l]) => <div className="field" key={k}><label htmlFor={`a-${k}`} className="small">{l}</label>
          <input id={`a-${k}`} type="number" step="any" defaultValue={s.overrides[k] ?? n.assumptions[k]} onChange={(e) => { if (e.target.value !== "") { s.patch({ overrides: { ...useJourney.getState().overrides, [k]: Number(e.target.value) } }); reNeeds(); } }} /></div>)}</div>
        <button type="button" className="btn link" onClick={async () => { s.patch({ overrides: {} }); await useJourney.getState().refreshNeeds().catch((e) => toast(e.message)); setRk(rk + 1); }}>Reset to defaults</button></div>
    </div>
  </section>;
}
