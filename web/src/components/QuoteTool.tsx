import { EMPTY } from "../stores/data";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { api, inr, short, MODE_WORD, OPT, riderName, debounce } from "../lib/format";
import { useData, prodById, riderById } from "../stores/data";
import { Odometer, J } from "./ui";
import { SAMPLE_NOTE } from "../pages/content";
import { planName } from "../lib/plans";

/* Sample price for any non-ULIP plan. Prices come from /api/quote; terms offered come from /api/options. */
export function QuoteTool({ productId, chooseProduct = false, withRiders = false }: { productId?: string; chooseProduct?: boolean; withRiders?: boolean }) {
  const prods = useData((s) => s.products?.products || EMPTY);
  const choices = prods.filter((p: any) => p.product_type !== "ULIP");
  const [pid, setPid] = useState(productId || "PRD-X4CBUF");
  const [who, setWho] = useState({ age: 30, gender: "male", smoker: false, income: 1200000 });
  const [cover, setCover] = useState<number | null>(null);
  const [term, setTerm] = useState<number | null>(null);
  const [option, setOption] = useState<string | null>(null);
  const [mode, setMode] = useState("monthly");
  const [riders, setRiders] = useState<{ rider_id: string; sa: number }[]>([]);
  const [opts, setOpts] = useState<[number, string][]>([]);
  const [q, setQ] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const p = prodById(pid);
  const person = useMemo(() => ({ profile_id: "SAMPLE", full_name: "You", age: who.age, gender: who.gender, annual_income_inr: who.income,
    residency_status: "resident", dependents: { spouse: null, children: [], parents: [] }, liabilities: [], goals: [],
    existing_life_cover: { employer_group_inr: 0, individual_inr: 0 }, health: { smoker_status: who.smoker ? "smoker" : "non_smoker" } }), [who]);

  useEffect(() => { if (productId) setPid(productId); }, [productId]);
  // allowed terms for this age, gender and smoker status
  useEffect(() => {
    if (!p) return;
    api("/api/options", { person, product_id: pid }).then((r) => {
      const o: [number, string][] = r.options; setOpts(o);
      if (!o.length) { setErr(`${planName(p)} isn't open at age ${who.age}.`); setQ(null); return; }
      setErr(null);
      const optList = [...new Set(o.map((x) => x[1]))];
      const opt = option && optList.includes(option) ? option : (optList.includes("regular") ? "regular" : optList[0]);
      const ts = o.filter((x) => x[1] === opt).map((x) => x[0]);
      const want = term ?? Math.max(60 - who.age, ts[0]);
      setOption(opt);
      setTerm(ts.includes(want) ? want : ts.reduce((a, t) => (Math.abs(t - want) < Math.abs(a - want) ? t : a), ts[0]));
      setCover((c) => { const lo = p.min_sum_assured_inr, hi = p.max_sum_assured_inr; const v = c ?? Math.min(Math.max(10000000, lo), hi); return Math.min(Math.max(v, lo), hi); });
    }).catch((e) => setErr(e.message));
  }, [pid, person, !!p]);
  const reprice = useMemo(() => debounce((args: any) => {
    api("/api/quote", args).then((r) => { setQ(r); setErr(null); }).catch((e) => { setQ(null); setErr(e.message); });
  }, 180), []);
  useEffect(() => {
    if (!p || term == null || !option || cover == null || !opts.length) return;
    reprice({ person, product_id: pid, sum_assured: cover, term, option, mode: option === "single" ? "annual" : mode, riders: option === "single" ? [] : riders.map((r) => (r.sa ? { ...r, sa: Math.min(r.sa, cover || 0) } : r)) });
  }, [pid, person, cover, term, option, mode, riders, opts]);
  if (!p) return null;
  const terms = opts.filter((o) => o[1] === option).map((o) => o[0]);
  const optList = [...new Set(opts.map((o) => o[1]))];
  const maxSa = q?.max_sa ?? p.max_sum_assured_inr;
  const riderList = withRiders && option !== "single" ? (p.riders_allowed || []).map(riderById).filter((r: any) => r && r.rate_basis !== "included_free") : [];
  return (<div className="sandbox quote-tool">
    <div className="card stack">
      {chooseProduct && <div className="field"><label htmlFor="qt-p">Plan</label><select id="qt-p" value={pid} onChange={(e) => { setPid(e.target.value); setRiders([]); setCover(null); }}>
        {choices.map((x: any) => <option key={x.product_id} value={x.product_id}>{planName(x)}</option>)}</select></div>}
      <div className="grid2">
        <div className="field"><label htmlFor="qt-age">Age</label><input id="qt-age" type="number" min={18} max={65} value={who.age}
          onChange={(e) => { const v = Number(e.target.value); if (v >= 18 && v <= 99) setWho({ ...who, age: v }); }} /></div>
        <div className="field"><label htmlFor="qt-inc">Yearly income</label><div className="money"><input id="qt-inc" type="number" step={50000} value={who.income}
          onChange={(e) => setWho({ ...who, income: Number(e.target.value) || 0 })} /></div></div>
      </div>
      <div className="row">
        <div className="seg" role="group" aria-label="Gender">{["male", "female"].map((g) => <button key={g} type="button" aria-pressed={who.gender === g} onClick={() => setWho({ ...who, gender: g })}>{g === "male" ? "Male" : "Female"}</button>)}</div>
        <div className="seg" role="group" aria-label="Tobacco">{[false, true].map((s) => <button key={String(s)} type="button" aria-pressed={who.smoker === s} onClick={() => setWho({ ...who, smoker: s })}>{s ? "Uses tobacco" : "No tobacco"}</button>)}</div>
      </div>
      {cover != null && <div className="field"><label htmlFor="qt-sa"><J w="Cover" k="Sum assured" />: <strong>{short(cover)}</strong></label>
        <input id="qt-sa" type="range" min={p.min_sum_assured_inr} max={maxSa} step={p.sum_assured_step_inr} value={Math.min(cover, maxSa)} onChange={(e) => setCover(Number(e.target.value))} />
        <div className="row spread small muted"><span>{short(p.min_sum_assured_inr)}</span><span>{short(maxSa)}</span></div></div>}
      {optList.length > 0 && <div className="field"><label htmlFor="qt-opt">How you pay</label><select id="qt-opt" value={option || ""} onChange={(e) => setOption(e.target.value)}>
        {optList.map((o) => <option key={o} value={o}>{OPT(o)}</option>)}</select></div>}
      {terms.length > 0 && term != null && <div className="field"><label htmlFor="qt-term"><J w="Policy term" />: <strong>{term} years (to age {who.age + term})</strong></label>
        <input id="qt-term" type="range" min={0} max={terms.length - 1} step={1} value={Math.max(terms.indexOf(term), 0)} disabled={terms.length < 2}
          onChange={(e) => setTerm(terms[Number(e.target.value)])} />
        <div className="row spread small muted"><span>{terms[0]} years</span><span>{terms[terms.length - 1]} years</span></div></div>}
      {option !== "single" && <div className="seg" role="group" aria-label="Payment frequency">{["monthly", "quarterly", "half_yearly", "annual"].map((m) =>
        <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{{ monthly: "Monthly", quarterly: "Quarterly", half_yearly: "Half-yearly", annual: "Yearly" }[m]}</button>)}</div>}
      {riderList.length > 0 && <div><h3 style={{ marginTop: 8 }}><J w="Riders" k="Rider" /></h3>{riderList.map((rd: any) => {
        const on = riders.find((x) => x.rider_id === rd.rider_id);
        return <div className="rider" key={rd.rider_id}><label className="switch"><input type="checkbox" checked={!!on} onChange={(e) => setRiders(e.target.checked
          ? [...riders, { rider_id: rd.rider_id, sa: rd.rate_basis === "per_1000_rider_sa" ? Math.min(Number(rd.min_rider_sa_inr) * 10, cover || 0, Number(rd.max_rider_sa_inr)) : 0 }]
          : riders.filter((r) => r.rider_id !== rd.rider_id))} /> {riderName(rd.rider_name)}</label>
          <span className="small">{q?.riders?.find((x: any) => x.rider_id === rd.rider_id) ? `+${inr(q.riders.find((x: any) => x.rider_id === rd.rider_id).instalment)}` : ""}</span>
          <div className="rsa small muted">{rd.benefit}</div>
          {on && rd.rate_basis === "per_1000_rider_sa" && <div className="rsa"><input type="range" min={rd.min_rider_sa_inr} max={Math.min(Number(rd.max_rider_sa_inr) || 0, cover || 0)} step={100000} value={Math.min(on.sa, cover || 0)} aria-label="Rider cover"
            onChange={(e) => setRiders(riders.map((r) => r.rider_id === rd.rider_id ? { ...r, sa: Number(e.target.value) } : r))} /><span className="small">Rider cover {short(Math.min(on.sa, cover || 0))}</span></div>}</div>;
      })}</div>}
    </div>
    <aside className="card price-panel stack" aria-live="polite">
      {err ? <p className="err">{err}</p> : q ? <>
        <div className="small muted">Sample price</div>
        <div className="big-price"><Odometer value={q.total_instalment} /><span className="small muted">/{MODE_WORD[q.mode]}</span></div>
        <div className="small muted">{short(q.sum_assured)} cover for {q.policy_term} years, paying for {q.premium_paying_term} year{q.premium_paying_term > 1 ? "s" : ""}</div>
        <table className="cmp small"><tbody><tr><td>Base plan</td><td>{inr(q.base_instalment)}</td></tr>
          {q.riders.map((x: any) => <tr key={x.rider_id}><td>{riderName(x.rider_name)}</td><td>{inr(x.instalment)}</td></tr>)}</tbody></table>
        {q.band_alerts.map((a: any) => <div className="alert-save" key={a.to_sa}><strong>Smart savings alert</strong><p className="small" style={{ margin: "6px 0 8px" }}>
          {short(a.to_sa)} of cover costs {inr(a.new_instalment)}/{MODE_WORD[a.mode]}, {a.saving > 0 ? `${inr(a.saving)} less than` : "the same as"} {short(a.from_sa)}.</p>
          <button type="button" className="btn spring" onClick={() => setCover(a.to_sa)}>Switch to {short(a.to_sa)}</button></div>)}
        <p className="small muted">{SAMPLE_NOTE}</p>
        <Link className="btn spring" to="/plan/story" viewTransition>Build my plan</Link>
      </> : <div className="skeleton-shimmer skeleton-card" aria-hidden="true"></div>}
    </aside>
  </div>);
}
