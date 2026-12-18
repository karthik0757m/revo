import { Link, useParams, useSearchParams } from "react-router";
import { useData, riderById } from "../stores/data";
import { PLAN_TYPES, ofType, planName, planSlug, OPT_WORD, typeLabel } from "../lib/plans";
import { short, inr, tidy, MODE_LABEL, riderName } from "../lib/format";
import { Crumbs, J, Skeleton } from "../components/ui";
import { QuoteTool } from "../components/QuoteTool";
import NotFound from "./NotFound";

function PlanTile({ p }: { p: any }) {
  return <Link className="plan-tile" to={`/insurance/${planSlug(p)}`} viewTransition>
    <div className="row spread"><span className="tag">{typeLabel(p)}</span>{p.nri_eligible && <span className="tag ok">NRI eligible</span>}</div>
    <h3>{planName(p)}</h3><p className="small muted">{p.plain_language_summary}</p>
    <dl className="facts-dl">
      <div><dt>Entry age</dt><dd>{p.min_entry_age}–{p.max_entry_age}</dd></div>
      <div><dt>Cover</dt><dd>{p.min_sum_assured_inr ? `${short(p.min_sum_assured_inr)}–${short(p.max_sum_assured_inr)}` : "Multiple of premium"}</dd></div>
      <div><dt>Pay</dt><dd>{String(p.premium_payment_options).split(";").map(OPT_WORD).join(" · ")}</dd></div>
    </dl><span className="more">View plan details →</span></Link>;
}

export function Catalogue() {
  const [sp] = useSearchParams();
  const prods = useData((s) => s.products?.products);
  if (!prods) return <main id="main"><Skeleton label="Loading plans" cards={3} /></main>;
  const t = PLAN_TYPES.find((x) => x.key === sp.get("type"));
  const list = ofType(prods, t?.key);
  return <main id="main" tabIndex={-1}><section className="wide stack">
    <Crumbs items={[["Home", "/"], ["Life insurance"]]} />
    <h1>{t ? t.label : "All life insurance plans"}</h1>
    <p className="muted lead">{t ? t.blurb : "Fourteen plans from Saffron Life across four types. Not sure which suits you? Answer seven questions and revo will match them for you."}</p>
    <div className="seg filters" role="group" aria-label="Plan type"><Link to="/insurance" aria-current={!t}>All</Link>
      {PLAN_TYPES.map((x) => <Link key={x.key} to={`/insurance?type=${x.key}`} aria-current={t?.key === x.key}>{x.label}</Link>)}</div>
    <div className="plan-grid">{list.map((p: any) => <PlanTile key={p.product_id} p={p} />)}</div>
    <div className="card cta-inline row spread"><div><strong>Which of these fits your family?</strong>
      <p className="small muted" style={{ margin: 0 }}>revo checks every rule and your budget, then recommends a mix.</p></div>
      <div className="row"><Link className="btn ghost spring" to="/compare" viewTransition>Compare plans</Link><Link className="btn spring" to="/plan/story" viewTransition>Calculate my cover</Link></div></div>
  </section></main>;
}

export function Product() {
  const { slug } = useParams();
  const prods = useData((s) => s.products?.products);
  if (!prods) return <main id="main"><Skeleton label="Loading plan" /></main>;
  const p = prods.find((x: any) => planSlug(x) === slug);
  if (!p) return <NotFound />;
  const riders = (p.riders_allowed || []).map(riderById).filter(Boolean);
  const row = (k: any, v: any) => v && v !== "None." ? <tr><th>{k}</th><td>{tidy(v)}</td></tr> : null;
  const nonEarner = p.non_earning_applicant_allowed ? `Allowed if your spouse earns${p.non_earning_max_cover_inr ? `, up to ${short(p.non_earning_max_cover_inr)}` : ""}` : "Not available";
  return <main id="main" tabIndex={-1}><section className="wide stack">
    <Crumbs items={[["Home", "/"], ["Life insurance", "/insurance"], [planName(p)]]} />
    <div className="card plan-hero"><div>
      <div className="row"><span className="tag">{typeLabel(p)}</span>{p.nri_eligible ? <span className="tag ok">NRI eligible</span> : <span className="tag">Residents only</span>}</div>
      <h1>{planName(p)}</h1><p className="lead muted">{p.plain_language_summary}</p>
      <div className="row"><Link className="btn spring" to="/plan/story" viewTransition>Check if it fits my family</Link>
        <Link className="btn ghost spring" to={`/compare?plans=${planSlug(p)}`} viewTransition>Compare with other plans</Link></div></div>
      <dl className="facts-dl big">
        <div><dt>Entry age</dt><dd>{p.min_entry_age}–{p.max_entry_age} years</dd></div>
        <div><dt>Cover</dt><dd>{p.min_sum_assured_inr ? `${short(p.min_sum_assured_inr)} – ${short(p.max_sum_assured_inr)}` : "Set by your premium"}</dd></div>
        <div><dt>Policy length</dt><dd>{p.policy_term_rule}</dd></div>
        <div><dt>Ends by age</dt><dd>{p.max_maturity_age}</dd></div>
      </dl></div>
    {p.product_type !== "ULIP" ? <><h2 style={{ marginTop: 24 }}>Price it for yourself</h2><QuoteTool productId={p.product_id} /></>
      : <div className="card row spread"><div><strong>See how {planName(p)} could grow</strong><p className="small muted" style={{ margin: 0 }}>Fund values at 4% and 8%, with every charge shown.</p></div>
        <Link className="btn spring" to={`/calculators/ulip?plan=${p.product_id}`} viewTransition>Open the ULIP calculator</Link></div>}
    <div className="grid2 plan-cols">
      <div className="card"><h2>What you get</h2><table className="cmp small"><tbody>
        {row("Key features", p.key_features)}{row(<J w="Death benefit" />, p.death_benefit)}{row(<J w="Maturity benefit" />, p.maturity_benefit)}
        {row(<J w="Survival benefit" />, p.survival_benefits)}{row("Surrender and lock-in", p.surrender_and_lock_in)}</tbody></table></div>
      <div className="card"><h2>Who can buy it</h2><table className="cmp small"><tbody>
        <tr><th>Age at entry</th><td>{p.min_entry_age} to {p.max_entry_age}</td></tr>
        <tr><th>Minimum income</th><td>{p.min_annual_income_inr ? inr(p.min_annual_income_inr) + " a year" : "None"}</td></tr>
        <tr><th>People with no income</th><td>{nonEarner}</td></tr>
        <tr><th>NRIs</th><td>{p.nri_eligible ? "Yes" : "No"}</td></tr>
        <tr><th><J w="Medical underwriting" /></th><td>{p.medical_underwriting || "—"}</td></tr></tbody></table></div>
      <div className="card"><h2>How you pay</h2><table className="cmp small"><tbody>
        <tr><th><J w="Premium paying term" /></th><td>{String(p.premium_payment_options).split(";").map((o) => <div key={o}>{OPT_WORD(o)}</div>)}</td></tr>
        {p.premium_payment_rules && <tr><th>Rules</th><td>{p.premium_payment_rules}</td></tr>}
        <tr><th>How often</th><td>{String(p.premium_modes || "").split(";").map((m) => MODE_LABEL[m] || m).join(", ")}</td></tr></tbody></table></div>
      <div className="card"><h2>Optional <J w="riders" k="Rider" /></h2>{riders.length ? <ul className="rider-list">{riders.map((r: any) =>
        <li key={r.rider_id}><strong>{riderName(r.rider_name)}</strong><span className="small muted">{r.benefit}</span></li>)}</ul> : <p className="muted small">No riders on this plan.</p>}</div>
    </div>
    {p.key_exclusions && <div className="card"><h2>What isn't covered</h2><p className="muted small" style={{ margin: 0 }}>{p.key_exclusions}</p></div>}
  </section></main>;
}

export function Compare() {
  const prods = useData((s) => s.products?.products);
  const [sp, setSp] = useSearchParams();
  if (!prods) return <main id="main"><Skeleton label="Loading plans" /></main>;
  const picked: any[] = (sp.get("plans") || "").split(",").filter(Boolean).map((s) => prods.find((p: any) => planSlug(p) === s)).filter(Boolean).slice(0, 3);
  const set = (list: any[]) => setSp(list.length ? { plans: list.map(planSlug).join(",") } : {}, { replace: true });
  const rows: [string, (p: any) => any][] = [
    ["Type", typeLabel], ["What it is", (p) => p.plain_language_summary],
    ["Entry age", (p) => `${p.min_entry_age}–${p.max_entry_age}`], ["Ends by age", (p) => p.max_maturity_age],
    ["Cover", (p) => p.min_sum_assured_inr ? `${short(p.min_sum_assured_inr)} – ${short(p.max_sum_assured_inr)}` : "Multiple of premium"],
    ["Policy length", (p) => p.policy_term_rule], ["How you pay", (p) => String(p.premium_payment_options).split(";").map(OPT_WORD).join(", ")],
    ["On death", (p) => tidy(p.death_benefit)], ["At maturity", (p) => tidy(p.maturity_benefit)],
    ["Minimum income", (p) => p.min_annual_income_inr ? inr(p.min_annual_income_inr) : "None"], ["NRIs", (p) => p.nri_eligible ? "Yes" : "No"],
    ["Riders", (p) => (p.riders_allowed || []).length ? (p.riders_allowed || []).map((id: string) => riderName(riderById(id)?.rider_name || "")).join(", ") : "None"],
    ["", (p) => <Link className="btn link" to={`/insurance/${planSlug(p)}`}>Plan details</Link>],
  ];
  return <main id="main" tabIndex={-1}><section className="wide stack">
    <Crumbs items={[["Home", "/"], ["Life insurance", "/insurance"], ["Compare"]]} />
    <h1>Compare plans</h1><p className="muted lead">Pick up to three plans to see them side by side.</p>
    <div className="card"><div className="row">{picked.map((p) => <span className="chip" key={p.product_id}>{planName(p)}
      <button type="button" className="chip-x" aria-label={`Remove ${planName(p)}`} onClick={() => set(picked.filter((x) => x !== p))}>×</button></span>)}
      {picked.length < 3 && <select aria-label="Add a plan" value="" onChange={(e) => set([...picked, prods.find((p: any) => p.product_id === e.target.value)])} style={{ width: "auto" }}>
        <option value="">Add a plan…</option>{prods.filter((p: any) => !picked.includes(p)).map((p: any) => <option key={p.product_id} value={p.product_id}>{planName(p)}</option>)}</select>}</div></div>
    {picked.length > 0 ? <div className="card"><div style={{ overflowX: "auto" }}><table className="cmp compare-table"><tbody>
      <tr><th></th>{picked.map((p) => <th key={p.product_id} className="cmp-head">{planName(p)}</th>)}</tr>
      {rows.map(([h, f], i) => <tr key={i}><th>{h}</th>{picked.map((p) => <td key={p.product_id}>{f(p)}</td>)}</tr>)}</tbody></table></div>
      <p className="small muted">For prices, open a plan and use "Price it for yourself", or let revo build your plan.</p></div>
      : <p className="muted">No plans picked yet.</p>}
  </section></main>;
}
