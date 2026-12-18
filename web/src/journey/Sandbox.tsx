import { EMPTY } from "../stores/data";
import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router";
import Chart from "chart.js/auto";
import { useJourney } from "../stores/journey";
import { useData, prodById, riderById } from "../stores/data";
import { useAccount } from "../stores/account";
import { J, Odometer, Skeleton } from "../components/ui";
import { api, inr, short, MODE_WORD, OPT, riderName, toast, debounce } from "../lib/format";
import { useGo } from "./Journey";

const termLabel = (age: number, t: number) => `${t} years (to age ${age + t})`;
let celebrated = "";

function SavingsPill({ h, q }: any) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const key = `${h.to}|${q.total_instalment}`; if (celebrated !== key) { celebrated = key; ref.current?.classList.add("celebrate"); } }, [h.to, q.total_instalment]);
  return <div className="savings-pill" role="status" ref={ref}><strong>Smart savings alert</strong>
    <span>{short(h.to)} costs {h.saving > 0 ? `${inr(h.saving)} less than` : "the same as"} {short(h.from)}: {short(h.to - h.from)} more cover{h.saving > 0 ? " for less" : " free"}</span>
    <span className="sparks" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ ["--a" as any]: `${i * 36}deg`, ["--d" as any]: `${(i % 3) * 40}ms` }}></i>)}</span></div>;
}

/* Save a plan to the demo account and, optionally, go on to buy it */
export function useSaveAndBuy() {
  const nav = useNavigate();
  const savePlan = useAccount((s) => s.savePlan);
  return (items: any[], buy: boolean) => {
    const person = JSON.parse(JSON.stringify(useJourney.getState().person));
    const ids = items.map((it) => savePlan(stripPlan(it), person, "journey").id);
    if (buy) nav(`/buy/${ids.join(",")}`, { viewTransition: true }); else toast(items.length > 1 ? "Plans saved to your account" : "Plan saved to your account");
  };
}
export const stripPlan = (x: any) => ({
  product_id: x.product_id, product_name: x.product_name, product_type: x.product_type, sum_assured: x.sum_assured, policy_term: x.policy_term,
  premium_paying_term: x.premium_paying_term ?? x.policy_term, option: x.option, mode: x.mode, total_instalment: x.total_instalment,
  base_instalment: x.base_instalment, annual_premium: x.annual_premium, riders: (x.riders || []).map((r: any) => ({ rider_id: r.rider_id, rider_name: r.rider_name, sa: r.sa, instalment: r.instalment })),
});

function PricePanel() {
  const s = useJourney();
  const q = s.quote;
  const saveAndBuy = useSaveAndBuy();
  if (s.quoteErr) return <p className="err">{s.quoteErr}</p>;
  if (!q) return <div className="skeleton-shimmer skeleton-card" aria-hidden="true"></div>;
  const reprice = (patch: any) => { s.patch({ sbx: { ...s.sbx, ...patch } }); useJourney.getState().requote(); };
  return <>
    <div className="small muted">You'd pay</div>
    <div className="big-price"><Odometer value={q.total_instalment} /><span className="small muted">/{MODE_WORD[q.mode]}</span></div>
    <div className="small muted">{short(q.sum_assured)} cover for {q.policy_term} years, paying for {q.premium_paying_term} year{q.premium_paying_term > 1 ? "s" : ""}</div>
    {s.bandHit && s.bandHit.to === q.sum_assured && <SavingsPill h={s.bandHit} q={q} />}
    <table className="cmp small"><tbody><tr><td>Base plan</td><td>{inr(q.base_instalment)}</td></tr>
      {q.riders.map((x: any) => <tr key={x.rider_id}><td>{riderName(x.rider_name)}</td><td>{inr(x.instalment)}</td></tr>)}</tbody></table>
    {q.band_alerts.map((a: any) => <div className="alert-save" key={a.to_sa}><strong>Smart savings alert</strong><p className="small" style={{ margin: "6px 0 8px" }}>
      {short(a.to_sa)} of cover costs {inr(a.new_instalment)}/{MODE_WORD[a.mode]}, {a.saving > 0 ? `${inr(a.saving)} less than` : "the same as"} {short(a.from_sa)} today. That's {short(a.extra_cover)} more cover{a.saving > 0 ? " for less" : " for free"}.</p>
      <button type="button" className="btn spring" onClick={() => reprice({ sum_assured: a.to_sa, budgetMode: false })}>Switch to {short(a.to_sa)}</button></div>)}
    {s.rec.budget && q.mode === "monthly" ? (q.total_instalment <= s.rec.budget ? <span className="tag green">Within your {inr(s.rec.budget)} budget</span> : <span className="tag">Above your {inr(s.rec.budget)} budget</span>) : null}
    <button type="button" className="btn ghost spring" id="cmp" disabled={s.compare.length >= 3} onClick={() => { s.patch({ compare: [...s.compare, { ...q }] }); toast("Added to comparison"); }}>{s.compare.length >= 3 ? "Comparing 3 plans (the limit)" : "Add to comparison"}</button>
    <button type="button" className="btn spring" id="usebasket" onClick={() => {
      const rec = { ...s.rec }; const i = rec.basket.findIndex((x: any) => x.product_id === q.product_id);
      const item = { ...q, role: "protection", why: [`You set this up yourself: ${short(q.sum_assured)} for ${q.policy_term} years.`] };
      rec.basket = i >= 0 ? rec.basket.map((x: any, k: number) => k === i ? { ...x, ...q } : x) : [item, ...rec.basket.filter((x: any) => x.role !== "protection")];
      rec.basket_total_instalment = rec.basket.filter((x: any) => x.mode === "monthly").reduce((a: number, x: any) => a + x.total_instalment, 0);
      s.patch({ rec }); toast("Your plan is updated");
    }}>Use this in my plan</button>
    <div className="row"><button type="button" className="btn link" onClick={() => saveAndBuy([q], false)}>Save this plan</button>
      <button type="button" className="btn link" onClick={() => saveAndBuy([q], true)}>Buy this plan (demo)</button></div>
  </>;
}

function SandboxBlock() {
  const s = useJourney();
  const b = s.sbx, q = s.quote;
  const p = prodById(b.product_id);
  const requoteSoon = useMemo(() => debounce(() => useJourney.getState().requote(), 160), []);
  const upd = (patch: any, now = false) => {
    const next = { ...useJourney.getState().sbx, ...patch };
    // a rider's cover can never exceed the plan's cover
    next.riders = (next.riders || []).map((r: any) => (r.sa > next.sum_assured ? { ...r, sa: next.sum_assured } : r));
    useJourney.getState().patch({ sbx: next }); now ? useJourney.getState().requote() : requoteSoon(); };
  if (!p) return null;
  const opts: [number, string][] = q?.options || [];
  const optionList = [...new Set(opts.map((o) => o[1]))];
  const terms = opts.filter((o) => o[1] === b.option).map((o) => o[0]).sort((x, y) => x - y);
  const ti = Math.max(terms.indexOf(b.term), 0);
  const eligibleTerm = s.rec.eligible.filter((e: any) => e.product_type !== "ULIP");
  const riders = (p.riders_allowed || []).map(riderById).filter(Boolean);
  const minSa = q?.min_sa ?? p.min_sum_assured_inr, maxSa = q?.max_sa ?? p.max_sum_assured_inr;
  return <div className="sandbox">
    <div className="card stack"><div className="row spread"><h2>Plan sandbox</h2>
      <select id="sb-prod" aria-label="Plan" style={{ width: "auto" }} value={b.product_id} onChange={(e) => {
        const np = prodById(e.target.value), el = s.rec.eligible.find((x: any) => x.product_id === np.product_id);
        const step = np.sum_assured_step_inr, clamped = Math.min(Math.max(b.sum_assured, np.min_sum_assured_inr), np.max_sum_assured_inr);
        upd({ product_id: np.product_id, riders: [], term: el.default_term, option: el.default_option, sum_assured: clamped - ((clamped - np.min_sum_assured_inr) % step) }, true);
      }}>{eligibleTerm.map((e: any) => <option key={e.product_id} value={e.product_id}>{e.product_name}</option>)}</select></div>
      <p className="muted small" style={{ margin: 0 }}>{p.plain_language_summary}</p>
      <div className="row"><label className="switch"><input type="checkbox" id="sb-budget" checked={b.budgetMode} onChange={(e) => upd({ budgetMode: e.target.checked }, true)} /> Start from my budget</label></div>
      {b.budgetMode
        ? <div className="field"><label htmlFor="sb-bud">What's the most cover I can get for…</label><div className="money"><input id="sb-bud" type="number" min={100} step={100} value={b.budget} onChange={(e) => upd({ budget: Number(e.target.value) || 0 })} /></div><span className="hint">per {MODE_WORD[b.mode]}</span></div>
        : <div className="field"><label htmlFor="sb-sa"><J w="Cover" k="Sum assured" />: <strong>{short(b.sum_assured)}</strong></label>
          <input id="sb-sa" type="range" min={minSa} max={maxSa} step={p.sum_assured_step_inr} value={b.sum_assured} onChange={(e) => upd({ sum_assured: Number(e.target.value) })} />
          <div className="row spread small muted"><span>{short(minSa)}</span><span>{short(maxSa)} (your limit)</span></div></div>}
      <div className="field"><label htmlFor="sb-opt">How you pay</label><select id="sb-opt" value={b.option} onChange={(e) => {
        const option = e.target.value; const ts = opts.filter((o) => o[1] === option).map((o) => o[0]);
        const term = ts.includes(b.term) ? b.term : ts.reduce((a, t) => (Math.abs(t - b.term) < Math.abs(a - b.term) ? t : a), ts[0]);
        upd({ option, term, riders: option === "single" ? [] : b.riders }, true);
      }}>{optionList.map((o) => <option key={o} value={o}>{OPT(o)}</option>)}</select></div>
      {terms.length > 0 && <div className="field"><label htmlFor="sb-term"><J w="Policy term" />: <strong>{termLabel(s.person.age, terms[ti])}</strong></label>
        <input id="sb-term" type="range" min={0} max={terms.length - 1} step={1} value={ti} disabled={terms.length < 2} aria-valuetext={termLabel(s.person.age, terms[ti])}
          onChange={(e) => upd({ term: terms[Number(e.target.value)] })} />
        <div className="row spread small muted"><span>{terms[0]} years</span><span>{terms[terms.length - 1]} years</span></div></div>}
      {b.option !== "single" && <div className="seg" role="group" aria-label="Payment frequency">{["monthly", "quarterly", "half_yearly", "annual"].map((m) =>
        <button key={m} type="button" aria-pressed={b.mode === m} onClick={() => upd({ mode: m }, true)}>{({ monthly: "Monthly", quarterly: "Quarterly", half_yearly: "Half-yearly", annual: "Yearly" } as any)[m]}</button>)}</div>}
      {riders.length > 0 && b.option !== "single" && <div><h3 style={{ marginTop: 8 }}><J w="Riders" k="Rider" /></h3>{riders.map((rd: any) => {
        const on = b.riders.find((x: any) => x.rider_id === rd.rider_id);
        const free = rd.rate_basis === "included_free", sabased = rd.rate_basis === "per_1000_rider_sa";
        const maxR = Math.min(Number(rd.max_rider_sa_inr) || 0, b.sum_assured);
        const priced = q?.riders?.find((x: any) => x.rider_id === rd.rider_id);
        return <div className="rider" key={rd.rider_id}><label className="switch"><input type="checkbox" data-rider={rd.rider_id} checked={!!on || free} disabled={free} onChange={(e) => upd({ riders: e.target.checked
          ? [...b.riders, { rider_id: rd.rider_id, sa: sabased ? Math.min(Number(rd.min_rider_sa_inr) * 10, b.sum_assured, Number(rd.max_rider_sa_inr)) : 0 }]
          : b.riders.filter((r: any) => r.rider_id !== rd.rider_id) }, true)} /> {riderName(rd.rider_name)}</label>
          <span className="small">{free ? "Included free" : priced ? `+${inr(priced.instalment)}` : ""}</span>
          <div className="rsa small muted">{rd.benefit}</div>
          {on && sabased && <div className="rsa"><input type="range" min={rd.min_rider_sa_inr} max={maxR} step={100000} value={on.sa} aria-label="Rider cover"
            onChange={(e) => upd({ riders: b.riders.map((r: any) => r.rider_id === rd.rider_id ? { ...r, sa: Number(e.target.value) } : r) })} /><span className="small">Rider cover {short(on.sa)}</span></div>}</div>;
      })}</div>}
      <details><summary>What's not covered</summary><p className="small muted" style={{ marginTop: 8 }}>{p.key_exclusions}</p></details>
    </div>
    <aside className="card price-panel stack vt-price" aria-live="polite"><PricePanel /></aside></div>;
}

function CompareBlock() {
  const s = useJourney();
  const rows: [string, (c: any, i: number) => any][] = [["Plan", (c) => c.product_name], ["Cover", (c) => short(c.sum_assured)], ["Term", (c) => `${c.policy_term} years`],
    ["Payment", (c) => OPT(c.option)], ["Price", (c) => <><strong>{inr(c.total_instalment)}</strong>/{MODE_WORD[c.mode]}</>],
    ["Riders", (c) => c.riders.map((r: any) => riderName(r.rider_name)).join(", ") || "None"],
    ["Not covered", (c) => <span className="small muted">{c.exclusions}</span>],
    ["", (c, i) => <button type="button" className="btn link" onClick={() => s.patch({ compare: s.compare.filter((_, k) => k !== i) })}>Remove</button>]];
  return <div className="card"><h2>Side by side</h2><div style={{ overflowX: "auto" }}><table className="cmp"><tbody>
    {rows.map(([h, f], r) => <tr key={r}><th>{h}</th>{s.compare.map((c, i) => <td key={i}>{f(c, i)}</td>)}</tr>)}</tbody></table></div></div>;
}

export function UlipChart({ data }: { data: any }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  useEffect(() => { const f = () => setTheme(document.documentElement.dataset.theme); window.addEventListener("themechange", f); return () => window.removeEventListener("themechange", f); }, []);
  useEffect(() => {
    if (!ref.current || !data) return;
    const dark = theme === "dark";
    const ink = dark ? "#B9AEA4" : "#475569", grid = dark ? "#2E2925" : "#E5E7EB";
    const [lo, hi] = data.scenarios;
    const ctx = ref.current.getContext("2d")!;
    const fill = ctx.createLinearGradient(0, 0, 0, 280); fill.addColorStop(0, "rgba(234,88,12,.35)"); fill.addColorStop(1, "rgba(234,88,12,0)");
    const lockIn = { id: "lock", beforeDraw(c: any) {
      const x = c.scales.x, y = c.chartArea; const end = x.getPixelForValue(Math.min(data.scenarios[0].lock_in_years, lo.rows.length) - 1);
      c.ctx.save(); c.ctx.fillStyle = dark ? "rgba(255,255,255,.04)" : "rgba(15,23,42,.04)"; c.ctx.fillRect(y.left, y.top, end - y.left, y.bottom - y.top);
      c.ctx.fillStyle = ink; c.ctx.font = "12px Figtree, sans-serif"; c.ctx.fillText("5-year lock-in", y.left + 8, y.top + 16); c.ctx.restore(); } };
    const chart = new Chart(ref.current, {
      type: "line", plugins: [lockIn],
      data: { labels: lo.rows.map((r: any) => `Yr ${r.year}`), datasets: [
        { label: "Fund value at 8%", data: hi.rows.map((r: any) => r.fund_value), borderColor: "#EA580C", backgroundColor: fill, fill: true, tension: .35, pointRadius: 0, borderWidth: 2.5 },
        { label: "Fund value at 4%", data: lo.rows.map((r: any) => r.fund_value), borderColor: "#F59E0B", tension: .35, pointRadius: 0, borderWidth: 2 },
        { label: "Premiums paid", data: lo.rows.map((r: any) => r.premiums_paid), borderColor: ink, borderDash: [4, 4], pointRadius: 0, borderWidth: 1.5 },
        { label: "Sum at risk (at 4%)", data: lo.rows.map((r: any) => r.sum_at_risk), borderColor: "#10B981", pointRadius: 0, borderWidth: 1.5 },
      ] } as any,
      options: { maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
        plugins: { legend: { labels: { color: ink, boxWidth: 12 } }, tooltip: { callbacks: { label: (c: any) => `${c.dataset.label}: ${inr(c.parsed.y)}` } } },
        scales: { x: { ticks: { color: ink }, grid: { display: false } }, y: { ticks: { color: ink, callback: (v: any) => short(v) }, grid: { color: grid } } } } as any,
    });
    return () => chart.destroy();
  }, [data, theme]);
  return <div className="chart-box"><canvas ref={ref} aria-label="Fund value over time at 4% and 8%"></canvas></div>;
}

/* ULIP controls + projection, shared by the sandbox and the ULIP calculator */
export function UlipTool({ person, ids, initial }: { person: any; ids: string[]; initial?: any }) {
  const funds = useData((s) => s.products?.funds || EMPTY);
  const [u, setU] = useState<any>(() => ({ product_id: initial?.product_id || ids[0], annual_premium: initial?.annual_premium || 60000, multiple: initial?.multiple, term: initial?.policy_term || 15, fund_id: null }));
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const p = prodById(u.product_id);
  const mults: number[] = p ? p.sa_multiple_of_annual_premium[person.age <= 44 ? "entry_age_upto_44" : "entry_age_45_plus"] : [];
  const fixed = p && { ...u, annual_premium: Math.min(Math.max(u.annual_premium, p.min_annual_premium_inr), p.max_annual_premium_inr),
    multiple: mults.includes(u.multiple) ? u.multiple : mults[0], fund_id: u.fund_id || p.ulip_fund_ids[0] };
  const run = useMemo(() => debounce((args: any) => api("/api/ulip-projection", args).then((d) => { setData(d); setErr(null); }).catch((e) => { setData(null); setErr(e.message); }), 300), []);
  useEffect(() => { if (fixed) run({ person, product_id: fixed.product_id, annual_premium: fixed.annual_premium, multiple: fixed.multiple, term: fixed.term, option: p.premium_payment_options.split(";")[0], fund_id: fixed.fund_id }); },
    [JSON.stringify(fixed), person.age, person.gender, person.health?.smoker_status]);
  if (!p) return null;
  const myFunds = funds.filter((f: any) => p.ulip_fund_ids.includes(f.fund_id));
  return <div className="stack">
    <div className="grid2"><div className="field"><label htmlFor="u-prod">Plan</label><select id="u-prod" value={u.product_id} onChange={(e) => {
        const np = prodById(e.target.value); setU({ ...u, product_id: np.product_id, annual_premium: Math.max(u.annual_premium, np.min_annual_premium_inr), term: Math.max(Math.min(u.term, np.max_policy_term_years), np.min_policy_term_years), fund_id: null, multiple: null }); }}>
        {ids.map((id) => <option key={id} value={id}>{prodById(id).product_name}</option>)}</select></div>
      <div className="field"><label htmlFor="u-prem">{p.premium_payment_options === "single" ? "One-time premium" : "Premium a year"}</label><div className="money"><input id="u-prem" type="number" step={1000} min={p.min_annual_premium_inr} max={p.max_annual_premium_inr} defaultValue={fixed.annual_premium} key={u.product_id} onBlur={(e) => setU({ ...u, annual_premium: Number(e.target.value) })} /></div></div>
      <div className="field"><label htmlFor="u-mult"><J w="Cover" k="Sum assured" /> as a multiple of premium</label><select id="u-mult" value={fixed.multiple} onChange={(e) => setU({ ...u, multiple: Number(e.target.value) })}>{mults.map((m) => <option key={m}>{m}</option>)}</select></div>
      <div className="field"><label htmlFor="u-term">Term (years)</label><input id="u-term" type="number" min={p.min_policy_term_years} max={p.max_policy_term_years} defaultValue={fixed.term} key={"t" + u.product_id} onBlur={(e) => setU({ ...u, term: Number(e.target.value) })} /></div>
      <div className="field"><label htmlFor="u-fund">Fund</label><select id="u-fund" value={fixed.fund_id} onChange={(e) => setU({ ...u, fund_id: e.target.value })}>{myFunds.map((f: any) =>
        <option key={f.fund_id} value={f.fund_id}>{f.fund_name.replace("Saffron Varnex ", "")} ({f.risk_level.replace(/_/g, " ")} risk)</option>)}</select></div></div>
    {err && <p className="err">{err}</p>}
    {data && <UlipChart data={data} />}
    {data && <div className="grid2 small">{data.scenarios.map((sc: any) => <div key={sc.gross_return_pct}><strong>At {sc.gross_return_pct}%:</strong> {short(sc.maturity_value)} at maturity.
      Charges over the term: allocation {inr(sc.charges.allocation)}, admin {inr(sc.charges.admin)}, <J w="mortality" k="Mortality charge" /> {inr(sc.charges.mortality)}, <J w="fund management" k="Fund management charge" /> {inr(sc.charges.fmc)}.</div>)}</div>}
  </div>;
}

export default function Sandbox() {
  const s = useJourney();
  const products = useData((x) => x.products);
  const go = useGo();
  const saveAndBuy = useSaveAndBuy();
  useEffect(() => { if (s.needs && products && !s.rec) s.loadRec().catch((e) => toast(e.message)); }, [!!s.needs, !!products, !!s.rec]);
  if (!s.needs) return <Navigate to="/plan/story" replace />;
  if (!products || !s.rec) return <Skeleton label="Matching plans to your story" />;
  const r = s.rec;
  const ulipIds = (r.eligible || []).filter((e: any) => e.product_type === "ULIP").map((e: any) => e.product_id)
    .sort((a: string, b: string) => (Number(prodById(a).premium_payment_options === "single") - Number(prodById(b).premium_payment_options === "single")));
  const tune = (it: any) => { s.patch({ sbx: { ...s.sbx, product_id: it.product_id, sum_assured: it.sum_assured, term: it.policy_term, option: it.option, riders: [], budgetMode: false } });
    useJourney.getState().requote().then(() => document.querySelector(".sandbox")?.scrollIntoView({ behavior: "smooth" })); };
  return <section className="wide stack">
    <div className="card"><div className="row spread"><div><h1>Plans picked for you</h1>
      <p className="muted">{r.well_covered ? "You don't need more cover. These are here if you want to explore." : `Built around your ${short(r.gap)} gap and your ${inr(r.budget)}/month budget.`}</p></div>
      {r.basket.length > 0 && <div><div className="small muted">Together</div><div className="big-price">{inr(r.basket_total_instalment || 0)}<span className="small muted">/month</span></div></div>}</div>
      {r.notes.map((t: string, i: number) => <p key={i} className="alert-warn">{t}</p>)}
      {r.combo && <p className="alert-warn">One plan can't hold all your cover, so we've split it across {r.combo.items.length} plans. {r.combo.message || ""}</p>}
      <div className="grid2" style={{ marginTop: 16 }}>{r.basket.map((x: any, i: number) => <div key={i} className={`plan-card ${x.product_id === s.sbx?.product_id ? "active" : ""}`}>
        <div className="row spread"><strong>{x.product_name}</strong><span className={`tag ${x.role === "protection" ? "green" : ""}`}>{({ protection: "Protection", child: "For your child", savings: "Savings" } as any)[x.role] || "Plan"}</span></div>
        <div style={{ marginTop: 6 }}>{short(x.sum_assured)} <J w="cover" k="Sum assured" /> · {inr(x.total_instalment)}/{MODE_WORD[x.mode]}</div>
        <div className="why"><ul>{(x.why || []).map((w: string, k: number) => <li key={k}>{w}</li>)}</ul></div>
        <div className="row">{x.product_type !== "ULIP" ? <button type="button" className="btn link" onClick={() => tune(x)}>Fine-tune this plan</button>
          : <button type="button" className="btn link" onClick={() => document.querySelector(".chart-box")?.scrollIntoView({ behavior: "smooth", block: "center" })}>See how it could grow</button>}
          <button type="button" className="btn link" onClick={() => saveAndBuy([x], false)}>Save</button></div></div>)}</div>
      {r.basket.length > 0 && <div className="row" style={{ marginTop: 16 }}>
        <button type="button" className="btn spring" onClick={() => saveAndBuy(r.basket, true)}>{r.basket.length > 1 ? "Buy these plans (demo)" : "Buy this plan (demo)"}</button>
        <span className="small muted">A demo purchase: no payment is taken and no real policy is issued.</span></div>}
      <details style={{ marginTop: 16 }}><summary>Plans that don't fit you, and why</summary><ul className="small muted">
        {r.rejected.length ? r.rejected.map((x: any) => <li key={x.product_id}><strong>{x.product_name}</strong>: {x.reasons.join(" ")}</li>) : <li>Every plan is open to you.</li>}</ul></details></div>
    {s.sbx && <SandboxBlock />}
    {s.compare.length > 0 && <CompareBlock />}
    {ulipIds.length > 0 && <div className="card stack"><h2><J w="ULIP" /> wealth visualiser</h2>
      <p className="muted small">Insurance plus market-linked investing. The chart is an <strong>illustration at assumed 4% and 8% returns, not a forecast</strong>. Your money is locked in for the first 5 years (<J w="lock-in" k="Lock-in period" />).</p>
      <UlipTool person={s.person} ids={ulipIds} initial={r.basket.find((x: any) => x.product_type === "ULIP")} /></div>}
    <div className="row"><button type="button" className="btn spring" id="tolounge" onClick={() => { s.patch({ reached: 3 }); go(3); }}>Talk it through with an advisor</button></div>
  </section>;
}
