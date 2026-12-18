import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useData } from "../stores/data";
import { useAccount } from "../stores/account";
import { Crumbs, Skeleton } from "../components/ui";
import { AdvisorCard, BookingConfirm, SlotPicker, MODE_NAME } from "../components/Booking";

const list = (v: any) => (Array.isArray(v) ? v : String(v || "").split(";")).filter(Boolean);
export default function Advisors() {
  const advisors = useData((s) => s.advisors);
  const user = useAccount((s) => s.user);
  const profile = useAccount((s) => s.profile);
  const nav = useNavigate();
  const [lang, setLang] = useState("");
  const [spec, setSpec] = useState("");
  const [mode, setMode] = useState("");
  const [adv, setAdv] = useState<any>(null);
  const [booked, setBooked] = useState<any>(null);
  if (!advisors.length) return <main id="main"><Skeleton label="Loading advisors" cards={3} /></main>;
  const langs = [...new Set(advisors.flatMap((a: any) => list(a.languages)))].sort();
  const specs = [...new Set(advisors.flatMap((a: any) => list(a.specialisations)))].sort();
  const shown = advisors.filter((a: any) => (!lang || list(a.languages).includes(lang)) && (!spec || list(a.specialisations).includes(spec)) && (!mode || list(a.consultation_modes).includes(mode)))
    .sort((a: any, b: any) => b.rating - a.rating);
  if (booked) return <main id="main" tabIndex={-1}><BookingConfirm b={booked} againLabel="Back to advisors" onAgain={() => { setBooked(null); setAdv(null); }} /></main>;
  return <main id="main" tabIndex={-1}><section className="wide stack">
    <Crumbs items={[["Home", "/"], ["Advisors"]]} />
    <h1>Talk to a Saffron Life advisor</h1>
    <p className="muted lead">{advisors.length} specialists in {langs.length} languages. Book a 30-minute video, chat or phone consultation. For advice built around your numbers, <Link to="/plan/story">do the cover check first</Link> and book from there.</p>
    <div className="card row filters-row">
      <div className="field"><label htmlFor="f-lang">Language</label><select id="f-lang" value={lang} onChange={(e) => setLang(e.target.value)}><option value="">Any language</option>{langs.map((l) => <option key={l}>{l}</option>)}</select></div>
      <div className="field"><label htmlFor="f-spec">Speciality</label><select id="f-spec" value={spec} onChange={(e) => setSpec(e.target.value)}><option value="">Any speciality</option>{specs.map((l) => <option key={l} value={l}>{l.replace(/_/g, " ")}</option>)}</select></div>
      <div className="field"><label htmlFor="f-mode">How to talk</label><select id="f-mode" value={mode} onChange={(e) => setMode(e.target.value)}><option value="">Any way</option>{Object.entries(MODE_NAME).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
    </div>
    <div className="adv-layout">
      <div className="stack">{shown.map((a: any) => <AdvisorCard key={a.advisor_id} a={a} pressed={adv?.advisor_id === a.advisor_id} onClick={() => setAdv(a)} />)}
        {!shown.length && <p className="muted">No advisor matches all three. Try removing a filter.</p>}</div>
      <div className="card adv-side">{!adv ? <p className="muted">Pick an advisor to see their open times.</p>
        : !user ? <div className="stack"><h2>Sign in to book</h2><p className="muted small">Bookings are saved to your account so you can find them later. The demo account lives only in this browser.</p>
          <button type="button" className="btn spring" onClick={() => nav("/signin?next=/advisors")}>Sign in</button></div>
        : <SlotPicker a={adv} defaultName={user.name} caseSummary={profile ? { profile_id: profile.profile_id, profile: { age: profile.age, gender: profile.gender, income: profile.annual_income_inr, residency: profile.residency_status, employment: profile.employment_type, children: (profile.dependents?.children || []).map((c: any) => c.age), loans: [] }, plan: [] } : {}} onBooked={setBooked} />}</div>
    </div>
  </section></main>;
}
