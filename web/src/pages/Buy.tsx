import { useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { useAccount, newId } from "../stores/account";
import { Crumbs } from "../components/ui";
import { CisSummary } from "./account/Account";
import { inr, MODE_WORD, toast } from "../lib/format";
import { iso } from "../lib/renewals";

const RELATIONS = ["Spouse", "Son", "Daughter", "Mother", "Father", "Brother", "Sister", "Other"];
export default function Buy() {
  const { ids = "" } = useParams();
  const user = useAccount((s) => s.user);
  const saved = useAccount((s) => s.savedPlans);
  const addPolicy = useAccount((s) => s.addPolicy);
  const nav = useNavigate();
  const plans = ids.split(",").map((id) => saved.find((s) => s.id === id)).filter(Boolean) as any[];
  const person = plans[0]?.person;
  const [step, setStep] = useState(0);
  const [proposer, setProposer] = useState({ name: user?.name || "", dob: "", city: "" });
  const [nominees, setNominees] = useState([{ name: "", relation: "Spouse", share: 100 }]);
  const [ticks, setTicks] = useState([false, false, false]);
  const [err, setErr] = useState("");
  if (!user) return <Navigate to={`/signin?next=/buy/${ids}`} replace />;
  if (!plans.length) return <main id="main" tabIndex={-1}><section className="narrow card stack"><h1>Nothing to buy here</h1>
    <p className="muted">This link doesn't match a plan saved in your account. Plans are bought from your cover check, so revo has checked you can buy them.</p>
    <Link className="btn spring" to="/account/plans">My plans</Link></section></main>;
  const total = nominees.reduce((a, n) => a + (Number(n.share) || 0), 0);
  const steps = ["Your details", "Nominees", "Review and confirm"];
  const next = () => {
    setErr("");
    if (step === 0 && (!proposer.name.trim() || !proposer.dob)) return setErr("Please enter your name and date of birth.");
    if (step === 1) {
      if (nominees.some((n) => !n.name.trim())) return setErr("Every nominee needs a name.");
      if (total !== 100) return setErr(`Nominee shares must add up to 100%. They add up to ${total}% now.`);
    }
    setStep(step + 1); window.scrollTo({ top: 0 });
  };
  const confirm = () => {
    if (!ticks.every(Boolean)) return setErr("Please tick all three boxes to continue.");
    const start = iso(new Date());
    plans.forEach((sp) => addPolicy({ id: newId(10), number: `DEMO-${newId(6)}`, start, plan: sp.plan, proposer, nominees: nominees.map((n) => ({ ...n, share: Number(n.share) })), paid: [] }));
    toast(plans.length > 1 ? `${plans.length} demo policies created` : "Demo policy created");
    nav("/account/policies", { viewTransition: true });
  };
  return <main id="main" tabIndex={-1}><section className="narrow stack">
    <Crumbs items={[["Home", "/"], ["My plans", "/account/plans"], ["Buy (demo)"]]} />
    <h1>{plans.length > 1 ? `Buy ${plans.length} plans` : `Buy ${plans[0].plan.product_name}`}</h1>
    <p className="alert-warn small">This is a demonstration. No payment is taken, no real policy is issued, and Saffron Life is fictional.</p>
    <ol className="buy-steps" aria-label="Progress">{steps.map((s, i) => <li key={s} className={i === step ? "now" : i < step ? "done" : ""}><span>{i + 1}</span> {s}</li>)}</ol>
    <div className="card stack">
      {step === 0 && <>
        <h2>About the policyholder</h2><p className="muted small">The person who owns the policy and whose life is covered.</p>
        <div className="field"><label htmlFor="b-name">Full name</label><input id="b-name" autoComplete="name" value={proposer.name} onChange={(e) => setProposer({ ...proposer, name: e.target.value })} /></div>
        <div className="grid2"><div className="field"><label htmlFor="b-dob">Date of birth</label><input id="b-dob" type="date" value={proposer.dob} onChange={(e) => setProposer({ ...proposer, dob: e.target.value })} /></div>
          <div className="field"><label htmlFor="b-city">City (optional)</label><input id="b-city" autoComplete="address-level2" value={proposer.city} onChange={(e) => setProposer({ ...proposer, city: e.target.value })} /></div></div>
        {person && <p className="small muted">Priced for age {person.age}, {person.gender}, {person.health?.smoker_status === "smoker" ? "tobacco user" : "no tobacco"}. In a real purchase these must match your documents.</p>}
      </>}
      {step === 1 && <>
        <h2>Who receives the money?</h2><p className="muted small">Nomination is mandatory. You can name several people and split the payout in shares, and change them any time.</p>
        {nominees.map((n, i) => <div className="grid2 nominee" key={i}>
          <div className="field"><label htmlFor={`n-name${i}`}>Nominee {i + 1} name</label><input id={`n-name${i}`} value={n.name} onChange={(e) => setNominees(nominees.map((x, k) => k === i ? { ...x, name: e.target.value } : x))} /></div>
          <div className="field"><label htmlFor={`n-rel${i}`}>Relationship</label><select id={`n-rel${i}`} value={n.relation} onChange={(e) => setNominees(nominees.map((x, k) => k === i ? { ...x, relation: e.target.value } : x))}>{RELATIONS.map((r) => <option key={r}>{r}</option>)}</select></div>
          <div className="field"><label htmlFor={`n-sh${i}`}>Share (%)</label><input id={`n-sh${i}`} type="number" min={1} max={100} value={n.share} onChange={(e) => setNominees(nominees.map((x, k) => k === i ? { ...x, share: Number(e.target.value) } : x))} /></div>
          {nominees.length > 1 && <div className="field"><label>&nbsp;</label><button type="button" className="btn link" onClick={() => setNominees(nominees.filter((_, k) => k !== i))}>Remove</button></div>}</div>)}
        <div className="row spread"><button type="button" className="btn ghost spring" onClick={() => setNominees([...nominees, { name: "", relation: "Son", share: Math.max(100 - total, 0) }])}>Add a nominee</button>
          <span className={`small ${total === 100 ? "" : "err"}`}>Shares add up to {total}%</span></div>
      </>}
      {step === 2 && <>
        <h2>Review</h2>
        {plans.map((sp) => <div key={sp.id} className="stack"><h3>{sp.plan.product_name}</h3><CisSummary plan={sp.plan} proposer={proposer} nominees={nominees} /></div>)}
        <p className="big-price" style={{ fontSize: "1.6rem" }}>{inr(plans.reduce((a, sp) => a + sp.plan.total_instalment, 0))}<span className="small muted">/{MODE_WORD[plans[0].plan.mode]} in total</span></p>
        <fieldset className="stack ticks"><legend className="small muted">Declarations</legend>
          {["I have read the policy summary above, including what isn't covered.", "The details I've given are true and complete. Hiding facts can lead to a claim being refused within the first 3 years.", "I understand this is a demo: no payment is taken and no real policy is issued."].map((t, i) =>
            <label className="switch tick-row" key={i}><input type="checkbox" checked={ticks[i]} onChange={(e) => setTicks(ticks.map((x, k) => k === i ? e.target.checked : x))} /> {t}</label>)}</fieldset>
      </>}
      {err && <p className="err" role="alert">{err}</p>}
      <div className="nav-row"><button type="button" className="btn ghost spring" disabled={step === 0} onClick={() => { setErr(""); setStep(step - 1); }}>Back</button>
        {step < 2 ? <button type="button" className="btn spring" onClick={next}>Next</button> : <button type="button" className="btn spring" onClick={confirm}>Confirm demo purchase</button>}</div>
    </div>
  </section></main>;
}
