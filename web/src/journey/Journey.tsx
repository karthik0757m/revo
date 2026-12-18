import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { useJourney } from "../stores/journey";

export const STEPS = [
  ["story", "Your Life Story", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0"],
  ["shield", "Your Protection Shield", "M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"],
  ["sandbox", "Plan Sandbox", "M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4"],
  ["advisor", "Expert Lounge", "M4 5h16v11H9l-5 4V5Z"],
];
export const useStep = () => {
  const loc = useLocation();
  return Math.max(STEPS.findIndex(([k]) => loc.pathname.endsWith("/" + k)), 0);
};
export function useGo() {
  const nav = useNavigate();
  return (i: number) => { nav(`/plan/${STEPS[i][0]}`, { viewTransition: true }); window.scrollTo({ top: 0 }); };
}

export default function Journey() {
  const step = useStep();
  const reached = useJourney((s) => s.reached);
  const go = useGo();
  return <>
    <nav className="rail vt-rail" aria-label="Journey">
      {STEPS.map(([k, label, d], i) => <button key={k} className="rail-btn" disabled={i > reached} aria-current={i === step ? "step" : undefined}
        aria-label={label} title={label} onClick={() => go(i)}><svg viewBox="0 0 24 24"><path d={d} /></svg></button>)}
    </nav>
    <div className="top">
      <ol className="stepper" aria-label="Progress">{STEPS.map(([k, label], i) =>
        <li key={k} className={i === step ? "now vt-step-pill" : i < step || (i <= reached && i !== step) ? "done" : ""}><span>{i + 1}</span> {label}</li>)}</ol>
    </div>
    <main id="main" tabIndex={-1}><Outlet /></main>
  </>;
}
