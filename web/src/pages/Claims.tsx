import { Link } from "react-router";
import { Crumbs, Faq, J } from "../components/ui";
import { FAQS } from "./content";

const STEPS: [string, string][] = [
  ["Tell Saffron Life", "The nominee informs the insurer of the death, with the policy number. This is called claim intimation."],
  ["Send the documents", "The claim form, death certificate, policy document, the nominee's ID and bank details. Hospital or police records if they apply."],
  ["The claim is assessed", "Saffron Life checks the documents against the policy. Policies in force for 3 years or more can't be disputed on any ground."],
  ["Money is paid", "Claims must be settled within 15 days of intimation, or 45 days if an investigation is needed."],
];
export default function Claims() {
  return <main id="main" tabIndex={-1}><section className="wide stack">
    <Crumbs items={[["Home", "/"], ["Claims & support"]]} />
    <h1>Claims &amp; support</h1>
    <p className="muted lead">What your family does if the worst happens, and the rights you have while your policy runs.</p>
    <div className="card"><h2>How a death claim works</h2><ol className="how-grid claim-steps">
      {STEPS.map(([t, s], i) => <li key={t}><span className="how-n">{i + 1}</span><strong>{t}</strong><small>{s}</small></li>)}</ol></div>
    <div className="grid2">
      <div className="card"><h2>While your policy runs</h2><table className="cmp small"><tbody>
        <tr><th><J w="Grace period" /></th><td>15 days for monthly payers, 30 days otherwise. Your cover continues.</td></tr>
        <tr><th><J w="Lapse" /></th><td>Unpaid after the grace period, the policy stops. It can usually be revived by paying the arrears.</td></tr>
        <tr><th><J w="Free-look period" /></th><td>30 days from receiving the policy document to cancel it.</td></tr>
        <tr><th><J w="Nominee" /></th><td>Nomination is mandatory. You can name several people with shares, and change them any time.</td></tr>
        <tr><th>3-year rule</th><td>After 3 years a policy can't be contested on any ground (Insurance Act, Section 45).</td></tr></tbody></table></div>
      <div className="card"><h2>Get help</h2>
        <p className="muted small">Talk to a Saffron Life advisor about your plan, a claim or a change of nominee.</p>
        <div className="row"><Link className="btn spring" to="/advisors" viewTransition>Talk to an advisor</Link><Link className="btn ghost spring" to="/account/policies" viewTransition>My policies</Link></div>
        <table className="cmp small" style={{ marginTop: 16 }}><tbody><tr><th>Email</th><td>care@saffronlife.example</td></tr>
          <tr><th>Website</th><td>saffronlife.example</td></tr>
          <tr><th>Hours</th><td>Advisors work in shifts between 9:00 and 20:00 IST, by video, chat or phone.</td></tr></tbody></table>
        <p className="small muted">Saffron Life is fictional, so these contacts don't reach anyone.</p></div>
    </div>
    <div className="card"><h2>Common questions</h2><Faq items={[FAQS[3], FAQS[4],
      ["Does a ULIP pay out during the first 5 years?", "Only on death or another covered event. ULIPs have a 5-year lock-in; partial withdrawals are allowed only after it ends. If you stop paying in the lock-in, the money moves to a discontinued policy fund and is paid after the lock-in."],
      ["Can I change my nominee?", "Yes, any time, and you can split the payout between several nominees in shares."]]} /></div>
  </section></main>;
}
