import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { useData } from "../stores/data";
import { inr, reduceMotion } from "../lib/format";
import { odoDigits } from "../lib/odometer";

/* A word with a glossary tooltip */
export function J({ w, k }: { w: string; k?: string }) {
  const gloss = useData((s) => s.gloss);
  const key = (k || w).toLowerCase();
  const hit = Object.keys(gloss).find((g) => g.toLowerCase().startsWith(key));
  if (!hit) return <>{w}</>;
  return <span className="jargon" tabIndex={0} data-tip={gloss[hit]}>{w}</span>;
}

export function Skeleton({ label, cards = 2 }: { label: string; cards?: number }) {
  return <section className="wide card skeleton-stack" aria-busy="true" aria-label={label}>
    <div className="skeleton-shimmer skeleton-line" style={{ width: "32%", height: 28 }}></div>
    <div className="skeleton-shimmer skeleton-line" style={{ width: "56%" }}></div>
    <div className="skeleton-row">{Array.from({ length: cards }, (_, i) => <div key={i} className="skeleton-shimmer skeleton-card" aria-hidden="true"></div>)}</div>
    <span className="muted small">{label}…</span></section>;
}

export function Ico({ d }: { d: string }) {
  return <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
}

/* Odometer: each digit rolls on a 0–9(0) strip; the price is read out once for screen readers */
const ODO_MS = 700;
export function Odometer({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef<number | null>(null);
  const s = Math.round(value).toLocaleString("en-IN");
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const strips = [...el.querySelectorAll<HTMLElement>(".odo-s")];
    const setTo = (v: number) => odoDigits(v, strips.length).forEach((pos, i) => { strips[i].style.transform = `translateY(${(-pos * 100 / 11).toFixed(3)}%)`; });
    // a longer `from` can't fit in fewer columns: roll down from all 9s instead
    const from = Math.min(shown.current ?? value, 10 ** String(Math.round(value)).length - 1);
    shown.current = value;
    if (reduceMotion() || from === value) return setTo(value);
    let raf = 0; const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min((now - t0) / ODO_MS, 1), e = 1 - (1 - t) ** 3;
      setTo(from + (value - from) * e);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className="odo-host"><span className="odo" aria-hidden="true" ref={ref}>₹{[...s].map((c, i) => /\d/.test(c)
    ? <span className="odo-d" key={i}><span className="odo-s">{"01234567890".split("").map((d, k) => <i key={k}>{d}</i>)}</span></span>
    : <span className="odo-sep" key={i}>{c}</span>)}</span><span className="sr-only">{inr(value)}</span></span>;
}

export function Field({ label, hint, children, id }: any) {
  return <div className="field"><label htmlFor={id}>{label}</label>{hint && <span className="hint">{hint}</span>}{children}</div>;
}
export function Money({ id, value, onChange, step = 1000, min = 0 }: any) {
  return <div className="money"><input id={id} type="number" min={min} step={step} inputMode="numeric" value={value ?? ""}
    onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} /></div>;
}
export function Faq({ items }: { items: [string, string][] }) {
  return <div className="faq">{items.map(([q, a]) => <details key={q}><summary>{q}</summary><p className="muted">{a}</p></details>)}</div>;
}
export function Crumbs({ items }: { items: [string, string?][] }) {
  return <nav className="crumbs small" aria-label="Breadcrumb">{items.map(([l, to], i) => <span key={i}>{i > 0 && " / "}{to ? <Link to={to} viewTransition>{l}</Link> : <span>{l}</span>}</span>)}</nav>;
}
