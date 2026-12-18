import { useState } from "react";
import { Link, Navigate, NavLink, Outlet, useNavigate, useSearchParams } from "react-router";
import { useAccount } from "../../stores/account";
import { useJourney } from "../../stores/journey";
import { Crumbs } from "../../components/ui";
import { inr, short, MODE_WORD, MODE_LABEL, OPT, fmtDate, riderName, toast } from "../../lib/format";
import { schedule, nextDue, addDays, addMonths, graceDays, iso } from "../../lib/renewals";
import { MODE_NAME } from "../../components/Booking";

export function SignIn() {
  const signIn = useAccount((s) => s.signIn);
  const user = useAccount((s) => s.user);
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const next = sp.get("next") || "/account";
  if (user) return <Navigate to={next} replace />;
  return <main id="main" tabIndex={-1}><section className="narrow stack">
    <div className="card stack signin"><h1>Sign in to revo</h1>
      <p className="muted">Keep your saved plans, demo policies and advisor bookings in one place.</p>
      <p className="alert-warn small">This is a demo account. It is stored only in this browser, and revo never asks for a password or payment details.</p>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; signIn({ name: name.trim(), email: email.trim() || undefined }); toast(`Welcome, ${name.trim().split(" ")[0]}`); nav(next, { replace: true }); }}>
        <div className="field"><label htmlFor="si-name">Your name</label><input id="si-name" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="field"><label htmlFor="si-email">Email (optional)</label><span className="hint">For the demo, any address works, e.g. you@example.com. Nothing is sent.</span>
          <input id="si-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <button type="submit" className="btn spring">Continue</button></form></div></section></main>;
}

export function AccountLayout() {
  const user = useAccount((s) => s.user);
  const signOut = useAccount((s) => s.signOut);
  const nav = useNavigate();
  const [confirm, setConfirm] = useState(false);
  if (!user) return <Navigate to="/signin?next=/account" replace />;
  const tabs = [["/account", "Overview"], ["/account/plans", "My plans"], ["/account/policies", "My policies"], ["/account/renewals", "Renewals"], ["/account/consultations", "Consultations"], ["/account/profile", "My details"]];
  return <main id="main" tabIndex={-1}><section className="wide stack">
    <Crumbs items={[["Home", "/"], ["My account"]]} />
    <div className="row spread"><div><h1>Hello, {user.name.split(" ")[0]}</h1><p className="muted small" style={{ margin: 0 }}>Demo account · stored in this browser only</p></div>
      {confirm ? <div className="row"><span className="small">Sign out and clear this demo account?</span><button type="button" className="btn ghost" onClick={() => { signOut(); nav("/"); }}>Yes, sign out</button><button type="button" className="btn link" onClick={() => setConfirm(false)}>Cancel</button></div>
        : <button type="button" className="btn ghost spring" onClick={() => setConfirm(true)}>Sign out</button>}</div>
    <nav className="tabs" aria-label="Account">{tabs.map(([to, l]) => <NavLink key={to} to={to} end viewTransition>{l}</NavLink>)}</nav>
    <Outlet />
  </section></main>;
}

export function Overview() {
  const { savedPlans, policies, bookings } = useAccount();
  const reached = useJourney((s) => s.reached);
  const dues = policies.map((p) => ({ p, d: nextDue(p) })).filter((x) => x.d).sort((a, b) => a.d!.date.localeCompare(b.d!.date));
  const upcoming = [...bookings].sort((a, b) => a.start.localeCompare(b.start))[0];
  return <div className="stack">
    <div className="stat-grid">
      <Link className="stat" to="/account/plans" viewTransition><span className="small muted">Saved plans</span><strong>{savedPlans.length}</strong></Link>
      <Link className="stat" to="/account/policies" viewTransition><span className="small muted">Policies (demo)</span><strong>{policies.length}</strong></Link>
      <Link className="stat" to="/account/renewals" viewTransition><span className="small muted">Next premium due</span><strong>{dues[0] ? fmtDate(dues[0].d!.date) : "—"}</strong></Link>
      <Link className="stat" to="/account/consultations" viewTransition><span className="small muted">Consultations</span><strong>{bookings.length}</strong></Link>
    </div>
    <div className="grid2">
      <div className="card stack"><h2>Your cover plan</h2>
        {reached >= 2 ? <><p className="muted small">You have a cover check in progress.</p><Link className="btn spring" to="/plan/sandbox" viewTransition>Continue my plan</Link></>
          : <><p className="muted small">Work out what your family needs and get plans matched to you.</p><Link className="btn spring" to="/plan/story" viewTransition>Calculate my cover</Link></>}</div>
      <div className="card stack"><h2>Coming up</h2>
        {dues[0] && <p className="small"><strong>{dues[0].p.plan.product_name}</strong>: {inr(dues[0].p.plan.total_instalment)} due {fmtDate(dues[0].d!.date)}</p>}
        {upcoming && <p className="small"><strong>{MODE_NAME[upcoming.mode]}</strong> with {upcoming.advisor_name}, {fmtDate(upcoming.start, { weekday: "short", day: "numeric", month: "short" })} at {new Date(upcoming.start).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</p>}
        {!dues[0] && !upcoming && <p className="muted small">Nothing yet. Premiums and advisor calls will show here.</p>}</div>
    </div>
  </div>;
}

const planLine = (p: any) => `${short(p.sum_assured)} cover · ${p.policy_term} years · ${OPT(p.option).replace("Pay ", "pay ")}`;
export function Plans() {
  const { savedPlans, removePlan } = useAccount();
  const nav = useNavigate();
  const reopen = async (sp: any) => {
    const j = useJourney.getState();
    j.patch({ person: JSON.parse(JSON.stringify(sp.person)), overrides: {}, compare: [], booking: null });
    try {
      await useJourney.getState().refreshNeeds(); await useJourney.getState().loadRec();
      const p = sp.plan;
      useJourney.getState().patch({ reached: 3, sbx: { ...useJourney.getState().sbx, product_id: p.product_id, sum_assured: p.sum_assured, term: p.policy_term, option: p.option, mode: p.mode, riders: (p.riders || []).map((r: any) => ({ rider_id: r.rider_id, sa: r.sa || 0 })), budgetMode: false } });
      await useJourney.getState().requote();
      nav("/plan/sandbox", { viewTransition: true });
    } catch (e: any) { toast(e.message); }
  };
  if (!savedPlans.length) return <div className="card stack"><h2>No saved plans yet</h2><p className="muted">Save plans from the Plan Sandbox to compare them later or buy them.</p><Link className="btn spring" to="/plan/story">Calculate my cover</Link></div>;
  return <div className="stack">{savedPlans.map((sp) => <div className="card row spread acct-row" key={sp.id}>
    <div><strong>{sp.plan.product_name}</strong><div className="small muted">{planLine(sp.plan)}</div>
      <div className="small muted">Saved {fmtDate(sp.savedAt)} for {sp.person.full_name && sp.person.full_name !== "You" ? sp.person.full_name.split(" (")[0] : "you"}, age {sp.person.age}</div></div>
    <div className="acct-price"><strong>{inr(sp.plan.total_instalment)}</strong><span className="small muted">/{MODE_WORD[sp.plan.mode]} as quoted</span></div>
    <div className="row"><button type="button" className="btn ghost spring" onClick={() => reopen(sp)}>Reopen in sandbox</button>
      {sp.plan.product_type !== "ULIP" && <Link className="btn spring" to={`/buy/${sp.id}`} viewTransition>Buy (demo)</Link>}
      <button type="button" className="btn link" onClick={() => removePlan(sp.id)}>Remove</button></div></div>)}</div>;
}

export function Policies() {
  const policies = useAccount((s) => s.policies);
  const [open, setOpen] = useState<string | null>(null);
  if (!policies.length) return <div className="card stack"><h2>No policies yet</h2><p className="muted">Buy a saved plan (demo) and it will appear here with its documents and dates.</p><Link className="btn spring" to="/account/plans">My plans</Link></div>;
  return <div className="stack">{policies.map((p) => { const start = new Date(p.start + "T00:00:00"); const d = nextDue(p); return <div className="card stack" key={p.id}>
    <div className="row spread"><div><div className="row"><strong>{p.plan.product_name}</strong><span className="tag demo">DEMO</span></div>
      <div className="small muted">Policy {p.number} · started {fmtDate(start)}</div></div>
      <div className="acct-price"><strong>{inr(p.plan.total_instalment)}</strong><span className="small muted">/{MODE_WORD[p.plan.mode]}</span></div></div>
    <dl className="facts-dl">
      <div><dt>Cover</dt><dd>{short(p.plan.sum_assured)}</dd></div>
      <div><dt>Cover ends</dt><dd>{fmtDate(addMonths(start, p.plan.policy_term * 12))}</dd></div>
      <div><dt>Next premium</dt><dd>{d ? fmtDate(d.date) : p.plan.option === "single" ? "Paid in full" : "—"}</dd></div>
      <div><dt><span className="jargon" tabIndex={0} data-tip="30 days from receiving the policy to cancel it for a refund.">Free-look ends</span></dt><dd>{fmtDate(addDays(start, 30))}</dd></div>
      <div><dt><span className="jargon" tabIndex={0} data-tip="After 3 years a policy can't be contested on any ground (Insurance Act, Section 45).">Can't be disputed from</span></dt><dd>{fmtDate(addMonths(start, 36))}</dd></div>
      <div><dt>Nominees</dt><dd>{p.nominees.map((n) => `${n.name} (${n.share}%)`).join(", ")}</dd></div>
    </dl>
    <button type="button" className="btn link" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>{open === p.id ? "Hide policy summary" : "Policy summary"}</button>
    {open === p.id && <CisSummary plan={p.plan} start={start} proposer={p.proposer} nominees={p.nominees} />}
  </div>; })}</div>;
}

export function CisSummary({ plan, start, proposer, nominees }: any) {
  return <table className="cmp small cis"><tbody>
    <tr><th>Plan</th><td>{plan.product_name} ({plan.product_type})</td></tr>
    {proposer && <tr><th>Policyholder and life assured</th><td>{proposer.name}{proposer.dob ? `, born ${fmtDate(proposer.dob)}` : ""}</td></tr>}
    <tr><th>Sum assured</th><td>{inr(plan.sum_assured)}</td></tr>
    <tr><th>Policy term</th><td>{plan.policy_term} years{start ? `, to ${fmtDate(addMonths(start, plan.policy_term * 12))}` : ""}</td></tr>
    <tr><th>Premium</th><td>{inr(plan.total_instalment)} {plan.option === "single" ? "once" : `${MODE_LABEL[plan.mode]?.toLowerCase()}`}, {OPT(plan.option).replace("Pay ", "paid ")}</td></tr>
    {plan.riders?.length > 0 && <tr><th>Riders</th><td>{plan.riders.map((r: any) => `${riderName(r.rider_name)}${r.instalment ? ` (${inr(r.instalment)})` : ""}`).join(", ")}</td></tr>}
    <tr><th>Grace period</th><td>{graceDays(plan.mode)} days after each due date; cover continues</td></tr>
    <tr><th>Free-look</th><td>30 days from receiving the policy to cancel</td></tr>
    {nominees && <tr><th>Nominees</th><td>{nominees.map((n: any) => `${n.name}, ${n.relation} (${n.share}%)`).join("; ")}</td></tr>}
    <tr><th>Claims</th><td>Death claims settled within 15 days of intimation, or 45 days if investigated</td></tr>
  </tbody></table>;
}

export function Renewals() {
  const { policies, markPaid } = useAccount();
  const rows = policies.flatMap((p) => schedule(p).map((d) => ({ p, d }))).sort((a, b) => a.d.date.localeCompare(b.d.date));
  if (!rows.length) return <div className="card stack"><h2>No premiums due</h2><p className="muted">Regular-pay policies show their upcoming premiums here, with the grace period for each.</p></div>;
  const label = { paid: "Paid (demo)", upcoming: "Upcoming", grace: "In grace period", lapsed: "Unpaid: policy would lapse" } as const;
  return <div className="card"><h2>Upcoming premiums</h2>
    <p className="small muted">You have a grace period after each due date: 15 days if you pay monthly, 30 days otherwise. Your cover continues during it.</p>
    <div style={{ overflowX: "auto" }}><table className="cmp small"><thead><tr><th>Due</th><th>Policy</th><th>Amount</th><th>Grace ends</th><th>Status</th><th></th></tr></thead><tbody>
      {rows.map(({ p, d }) => <tr key={p.id + d.date}><td>{fmtDate(d.date)}</td><td>{p.plan.product_name}<br /><span className="muted">{p.number}</span></td><td>{inr(p.plan.total_instalment)}</td>
        <td>{fmtDate(d.graceEnds)}</td><td><span className={`tag ${d.status === "paid" ? "ok" : d.status === "lapsed" ? "warn" : ""}`}>{label[d.status]}</span></td>
        <td>{d.status !== "paid" && <button type="button" className="btn link" onClick={() => { markPaid(p.id, d.date); toast("Marked as paid (demo)"); }}>Mark as paid (demo)</button>}</td></tr>)}</tbody></table></div></div>;
}

export function Consultations() {
  const bookings = useAccount((s) => s.bookings);
  if (!bookings.length) return <div className="card stack"><h2>No consultations yet</h2><p className="muted">Book a video, chat or phone call with an advisor.</p><Link className="btn spring" to="/advisors">Find an advisor</Link></div>;
  return <div className="stack">{[...bookings].sort((a, b) => a.start.localeCompare(b.start)).map((b) => <div className="card row spread acct-row" key={b.booking_id}>
    <div><strong>{MODE_NAME[b.mode]} with {b.advisor_name}</strong><div className="small muted">{fmtDate(b.start, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} at {new Date(b.start).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} IST</div></div>
    <span className="small muted">Ref {b.booking_id}</span></div>)}
    <p className="small muted">Calls are booked on the demo calendar, which starts on 26 October 2026.</p></div>;
}

export function Profile() {
  const profile = useAccount((s) => s.profile);
  const nav = useNavigate();
  if (!profile) return <div className="card stack"><h2>No details saved yet</h2><p className="muted">Your answers from the cover check are saved here when you finish the questions.</p><Link className="btn spring" to="/plan/story">Calculate my cover</Link></div>;
  const P = profile;
  const loans = (P.liabilities || []).map((l: any) => `${l.loan_type}: ${inr(l.outstanding_principal_inr)}`).join("; ") || "None";
  return <div className="card stack"><h2>My details</h2><table className="cmp small"><tbody>
    <tr><th>Age</th><td>{P.age}, {P.gender}, {P.health?.smoker_status === "smoker" ? "uses tobacco" : "no tobacco"}, {P.residency_status === "nri" ? "NRI" : "lives in India"}</td></tr>
    <tr><th>Income</th><td>{inr(P.annual_income_inr)} a year</td></tr>
    <tr><th>Household spending</th><td>{inr(P.monthly_household_expenses_inr)} a month</td></tr>
    <tr><th>Family</th><td>{P.dependents?.spouse ? "Spouse" : "No spouse"}{P.dependents?.children?.length ? `, children aged ${P.dependents.children.map((c: any) => c.age).join(", ")}` : ""}</td></tr>
    <tr><th>Loans</th><td>{loans}</td></tr>
    <tr><th>Existing cover</th><td>{inr((P.existing_life_cover?.individual_inr || 0) + (P.existing_life_cover?.employer_group_inr || 0))}</td></tr>
    <tr><th>Budget</th><td>{inr(P.preferences?.monthly_premium_budget_inr)} a month</td></tr></tbody></table>
    <p className="small muted">Demo policies you buy aren't added to your existing cover here; a real purchase would update it.</p>
    <div className="row"><button type="button" className="btn spring" onClick={() => { useJourney.getState().patch({ person: JSON.parse(JSON.stringify(P)), q: 0, needs: null, rec: null }); nav("/plan/story", { viewTransition: true }); }}>Edit in the cover check</button></div></div>;
}
