import { useEffect, useState } from "react";
import { Navigate } from "react-router";
import { useJourney } from "../stores/journey";
import { api, inr, toast } from "../lib/format";
import { Skeleton } from "../components/ui";
import { AdvisorCard, BookingConfirm, SlotPicker } from "../components/Booking";
import { useGo } from "./Journey";

export function caseSummary() {
  const s = useJourney.getState(); const p = s.person, n = s.needs;
  return {
    profile_id: p.profile_id,
    profile: { age: p.age, gender: p.gender, income: p.annual_income_inr, residency: p.residency_status, employment: p.employment_type,
      children: (p.dependents.children || []).map((c: any) => c.age), loans: (p.liabilities || []).map((l: any) => `${l.loan_type}: ${inr(l.outstanding_principal_inr)}`) },
    needs: n && { method: n.method, recommended_cover: n.recommended_cover, existing_cover: n.existing_cover, gap: n.gap },
    plan: (s.rec?.basket || []).map((b: any) => ({ product: b.product_name, cover: b.sum_assured, term: b.policy_term, instalment: b.total_instalment, mode: b.mode, riders: (b.riders || []).map((r: any) => r.rider_name) })),
  };
}

export default function Lounge() {
  const s = useJourney();
  const go = useGo();
  const [adv, setAdv] = useState<any>(null);
  useEffect(() => {
    if (s.needs && (!s.advisors.length || s.advisorsFor !== s.person.profile_id))
      api("/api/advisors/rank", { person: s.person, basket: s.rec?.basket || [] }).then((a) => s.patch({ advisors: a, advisorsFor: s.person.profile_id })).catch((e) => toast(e.message));
  }, [s.person.profile_id]);
  if (!s.needs || s.reached < 3) return <Navigate to="/plan/story" replace />;
  if (s.booking) return <BookingConfirm b={s.booking} againLabel="Start again with someone else" onAgain={() => { s.reset(); go(0); }} />;
  if (!s.advisors.length || s.advisorsFor !== s.person.profile_id) return <Skeleton label="Finding advisors who speak your language" cards={3} />;
  const lang = s.person.preferences?.preferred_language;
  const nm = s.person.full_name === "You" ? "" : String(s.person.full_name).split(" (")[0];
  return <section className="narrow stack"><div className="card"><h1>Talk to a person</h1>
    <p className="muted">A Saffron Life specialist can walk through your plan with you. These advisors fit your situation best{lang ? `, starting with those who speak ${lang}` : ""}.</p>
    <div className="stack">{s.advisors.slice(0, 5).map((x: any) => <AdvisorCard key={x.advisor_id} a={x} pressed={adv?.advisor_id === x.advisor_id} onClick={() => setAdv(x)} />)}</div></div>
    {adv && <div className="card"><SlotPicker a={adv} defaultName={nm} caseSummary={caseSummary()} onBooked={(b) => s.patch({ booking: b })} /></div>}
  </section>;
}
