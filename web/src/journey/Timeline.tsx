import { useEffect, useRef, useState } from "react";
import { api, short, reduceMotion } from "../lib/format";
import { useJourney } from "../stores/journey";

/* Life Protection Timeline: every number comes from POST /api/life-timeline (one row per age); scrubbing only reads rows. */
const GLOW: Record<string, string> = { today: "good", loan: "good", child: "good", goal: "good", ulip: "warm", retire: "warm", horizon: "warm" };
const READOUTS: [string, string, (v: number) => string][] = [
  ["liabilities", "Remaining loans", (v) => (v ? short(v) : "₹0")],
  ["dependents", "People relying on you", (v) => String(Math.round(v))],
  ["goals_funded", "Goals reached (today's ₹)", (v) => (v ? short(v) : "₹0")],
  ["cover", "Life cover in force", (v) => (v ? short(v) : "None")],
];

function Tween({ to, fmt }: { to: number; fmt: (v: number) => string }) {
  const ref = useRef<HTMLElement>(null);
  const last = useRef(to);
  useEffect(() => {
    const el = ref.current!; const from = last.current; last.current = to;
    if (reduceMotion() || from === to) { el.textContent = fmt(to); return; }
    let raf = 0; const t0 = performance.now();
    const step = (now: number) => { const t = Math.min((now - t0) / 320, 1), e = 1 - (1 - t) ** 3; el.textContent = fmt(t < 1 ? from + (to - from) * e : to); if (t < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [to]);
  return <strong ref={ref}>{fmt(to)}</strong>;
}

export default function Timeline() {
  const { person, needs, overrides } = useJourney();
  const rec = useJourney((s) => s.rec);
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [age, setAge] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const s = useJourney.getState();
        if (!s.rec && !s.needs.well_covered) await s.loadRec(); // the recommended plans decide which cover runs for how long
        const r = await api("/api/life-timeline", { person, basket: useJourney.getState().rec?.basket || [], assumptions: overrides });
        if (alive) { setD(r); setAge(r.start); }
      } catch (e: any) { if (alive) setErr(e.message); }
    })();
    return () => { alive = false; };
  }, [needs]);
  if (err) return <p className="err">{err}</p>;
  if (!d || age == null) return <><div className="skeleton-shimmer skeleton-line" style={{ width: "40%", height: 24 }}></div><div className="skeleton-shimmer skeleton-card" style={{ marginTop: 16 }} aria-hidden="true"></div></>;
  const span = Math.max(d.end - d.start, 1);
  const byAge: Record<string, any[]> = {};
  d.milestones.forEach((m: any) => (byAge[m.age] ||= []).push(m));
  const s = d.snapshots[age - d.start];
  const here = d.milestones.filter((m: any) => m.age === age);
  const next = d.milestones.find((m: any) => m.age > age);
  return <>
    <div className="row spread"><h2>Your protection timeline</h2><span className="small muted">Age {d.start} to {d.end}</span></div>
    <p className="muted small">Drag through the years, or tap a pin, to see what your family would owe, who relies on you and how much cover is in force at each age.</p>
    <div className="tl-snap" aria-live="polite">
      <div className="tl-age"><span className="small muted">At age</span><strong>{age}</strong><span className="small muted">in {s.year}</span></div>
      <div className="tl-reads">{READOUTS.map(([k, label, fmt]) => <div key={k}><span className="small muted">{label}</span><Tween to={s[k]} fmt={fmt} /></div>)}</div>
      <div className="tl-ms">{here.length ? here.map((m: any, i: number) => <div key={i} className={`tl-m ${GLOW[m.kind]}`}><strong>{m.title}</strong><span className="small muted">{m.detail}</span></div>)
        : <p className="small muted">{next ? `Next: ${next.title} at age ${next.age}.` : "No more milestones ahead."}
          {s.covers.length ? ` In force now: ${s.covers.map((c: any) => `${c.label} ${short(c.amount)}`).join(", ")}.` : ""}</p>}</div>
    </div>
    <div className="tl-track">
      <input type="range" id="tl-age" min={d.start} max={d.end} step={1} value={age} aria-label="Age on the timeline" aria-valuetext={`Age ${age}, ${s.year}`}
        style={{ ["--fill" as any]: `${((age - d.start) / span) * 100}%` }} onChange={(e) => setAge(Number(e.target.value))} />
      <div className="tl-pins">{Object.entries(byAge).map(([a, ms]) => <button key={a} type="button" className={`tl-pin ${GLOW[ms[0].kind]} ${+a === age ? "on" : ""}`}
        style={{ ["--x" as any]: `${((+a - d.start) / span) * 100}%` }} aria-label={`Age ${a}: ${ms.map((m) => m.title).join(", ")}`} title={`Age ${a}: ${ms.map((m) => m.title).join(", ")}`} onClick={() => setAge(+a)}></button>)}</div>
      <div className="row spread small muted"><span>{d.start}</span><span>{d.end}</span></div>
    </div>
  </>;
}
