import { useEffect, useState } from "react";
import { api, inr, short, MODE_WORD, riderName } from "../lib/format";
import { useAccount } from "../stores/account";

export const MODE_NAME: Record<string, string> = { video: "Video call", chat: "Chat", phone: "Phone call" };
export const initials = (n: string) => n.split(" ").map((w) => w[0]).join("").slice(0, 2);

export function AdvisorCard({ a, pressed, onClick }: { a: any; pressed?: boolean; onClick?: () => void }) {
  const langs = Array.isArray(a.languages) ? a.languages : String(a.languages || "").split(";");
  const specs = a.matched_specialisations || (Array.isArray(a.specialisations) ? a.specialisations : String(a.specialisations || "").split(";"));
  return <button type="button" className="adv" aria-pressed={!!pressed} onClick={onClick}>
    <span className="avatar">{initials(a.advisor_name)}</span>
    <span><strong>{a.advisor_name}</strong><br /><span className="small muted">{langs.join(", ")} · {a.years_experience} years</span><br />
      <span className="small">{specs.filter(Boolean).map((sp: string) => <span key={sp} className="tag green">{sp.replace(/_/g, " ")}</span>)}</span></span>
    <span className="small">★ {a.rating}<br /><span className="muted">{a.review_count} reviews</span></span></button>;
}

/* Day, time and mode picker for one advisor; books through POST /api/bookings and keeps a copy in the account */
export function SlotPicker({ a, defaultName, caseSummary, onBooked }: { a: any; defaultName: string; caseSummary: any; onBooked: (b: any) => void }) {
  const addBooking = useAccount((s) => s.addBooking);
  const modes: string[] = Array.isArray(a.consultation_modes) ? a.consultation_modes : String(a.consultation_modes || "").split(";");
  const [slots, setSlots] = useState<Record<string, any[]> | null>(null);
  const [demo, setDemo] = useState("2026-10-26");
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<any>(null);
  const [mode, setMode] = useState(modes[0]);
  const [name, setName] = useState(defaultName);
  const [err, setErr] = useState("");
  const load = () => api(`/api/slots?advisor_id=${a.advisor_id}`).then((r) => { setSlots(r.days); setDemo(r.demo_date); setDay(Object.keys(r.days)[0] || null); setSlot(null); });
  useEffect(() => { setMode(modes[0]); load(); }, [a.advisor_id]);
  if (!slots) return <div className="skeleton-shimmer skeleton-card" aria-hidden="true"></div>;
  const days = Object.keys(slots);
  const book = async () => {
    try {
      const b = await api("/api/bookings", { slot_id: slot.slot_id, mode, customer: { name: name || "Customer", profile_id: caseSummary?.profile_id || "GUEST" }, case_summary: caseSummary || {} });
      addBooking(b); onBooked(b);
    } catch (e: any) { setErr(e.message); setTimeout(load, 1200); }
  };
  return <div className="stack"><h2>Pick a time with {a.advisor_name.split(" ")[0]}</h2>
    {days.length ? <><div className="days" role="group" aria-label="Day">{days.map((d) => { const dt = new Date(d + "T00:00:00");
      return <button key={d} type="button" className="day" aria-pressed={d === day} onClick={() => { setDay(d); setSlot(null); }}><span className="small">{dt.toLocaleDateString("en-IN", { weekday: "short" })}</span><b>{dt.getDate()}</b><span className="small">{dt.toLocaleDateString("en-IN", { month: "short" })}</span></button>; })}</div>
      <div className="times" role="group" aria-label="Time">{(slots[day!] || []).map((s) => <button key={s.slot_id} type="button" className="time" aria-pressed={slot?.slot_id === s.slot_id} onClick={() => setSlot(s)}>{s.time}</button>)}</div></>
      : <p className="muted">No open slots left with this advisor. Try another advisor.</p>}
    <div><p className="small muted" style={{ marginBottom: 6 }}>How would you like to talk?</p><div className="seg" role="group" aria-label="Consultation type">{modes.map((m) =>
      <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{MODE_NAME[m]}</button>)}</div></div>
    <div className="field"><label htmlFor="cname">Your name</label><input id="cname" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></div>
    <button type="button" className="btn spring" id="book" disabled={!slot || !mode} onClick={book}>Book {slot ? `${new Date(slot.start).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })} at ${slot.time}` : "this slot"}</button>
    <p className="err">{err}</p><p className="small muted">Times are in IST. The calendar starts on {new Date(demo + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}, the demo date.</p></div>;
}

export function BookingConfirm({ b, onAgain, againLabel }: { b: any; onAgain?: () => void; againLabel?: string }) {
  const c = b.case_summary || {};
  const when = new Date(b.start);
  return <section className="narrow stack"><div className="card confirm"><div className="tick" aria-hidden="true">✓</div>
    <h1>You're booked in</h1><p className="muted">{b.advisor_name} will meet you by {({ video: "video call", chat: "chat", phone: "phone" } as any)[b.mode]} on{" "}
      <strong>{when.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} at {when.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} IST</strong>.</p>
    <p className="small muted">Booking reference {b.booking_id}. You'll also find it under My account → Consultations.</p></div>
    {c.profile && <div className="card"><h2>What {b.advisor_name.split(" ")[0]} will see before the call</h2>
      <table className="cmp small"><tbody><tr><th>About you</th><td>{c.profile.age}, {String(c.profile.employment || "").replace(/_/g, " ")}, {inr(c.profile.income)} a year{c.profile.residency === "nri" ? ", NRI" : ""}{c.profile.children?.length ? `, children aged ${c.profile.children.join(", ")}` : ""}</td></tr>
        <tr><th>Loans</th><td>{c.profile.loans?.join("; ") || "None"}</td></tr>
        {c.needs && <tr><th>Cover needed</th><td>{inr(c.needs.recommended_cover)} ({c.needs.method === "hlv" ? "human life value" : "net needs"}); has {inr(c.needs.existing_cover)}; gap {inr(c.needs.gap)}</td></tr>}
        <tr><th>Selected plan</th><td>{c.plan?.length ? c.plan.map((p: any, i: number) => <div key={i}>{p.product}: {short(p.cover)}, {p.term} yrs, {inr(p.instalment)}/{MODE_WORD[p.mode]}{p.riders.length ? ` + ${p.riders.map(riderName).join(", ")}` : ""}</div>) : "None yet"}</td></tr></tbody></table></div>}
    {onAgain && <button type="button" className="btn ghost spring" onClick={onAgain}>{againLabel || "Book another"}</button>}</section>;
}
