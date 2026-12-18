import Chatbot from "./Chatbot";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { useData } from "../stores/data";
import { useAccount } from "../stores/account";
import { PLAN_TYPES } from "../lib/plans";
import { reduceMotion } from "../lib/format";

const CALCS = [
  ["/calculators/life-cover", "Life cover need"], ["/calculators/hlv", "Human Life Value"],
  ["/calculators/term-premium", "Term premium"], ["/calculators/ulip", "ULIP returns"],
];

function Icon({ d }: { d: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
}

function toggleTheme() {
  const flip = () => {
    const d = document.documentElement; d.dataset.theme = d.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem("theme", d.dataset.theme);
    window.dispatchEvent(new Event("themechange"));
  };
  const doc: any = document;
  if (!doc.startViewTransition || reduceMotion()) return flip();
  document.documentElement.classList.add("vt-theme");
  doc.startViewTransition(flip).finished.finally(() => document.documentElement.classList.remove("vt-theme"));
}

function Header() {
  const user = useAccount((s) => s.user);
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); (document.activeElement as HTMLElement)?.blur?.(); }, [loc.pathname, loc.search]);
  return (
    <header className="site">
      <Link className="brand" to="/" viewTransition aria-label="revo home"><img src="/logo.png" alt="revo" /></Link>
      <nav className="site-nav desk-only" aria-label="Main">
        <div className="menu">
          <NavLink to="/insurance" className="menu-btn" viewTransition>Life insurance</NavLink>
          <div className="menu-pop">
            <Link to="/insurance" viewTransition><strong>All plans</strong><small>14 plans across 4 types</small></Link>
            {PLAN_TYPES.map((t) => <Link key={t.key} to={`/insurance?type=${t.key}`} viewTransition><strong>{t.label}</strong><small>{t.blurb}</small></Link>)}
            <Link to="/compare" viewTransition><strong>Compare plans</strong><small>Up to 3, side by side</small></Link>
          </div>
        </div>
        <div className="menu">
          <NavLink to="/calculators" className="menu-btn" viewTransition>Calculators</NavLink>
          <div className="menu-pop narrow-pop">
            {CALCS.map(([to, l]) => <Link key={to} to={to} viewTransition><strong>{l}</strong></Link>)}
          </div>
        </div>
        <NavLink to="/learn" viewTransition>Learn</NavLink>
        <NavLink to="/advisors" viewTransition>Advisors</NavLink>
        <NavLink to="/claims" viewTransition>Claims &amp; support</NavLink>
      </nav>
      <div className="site-actions">
        <Link className="btn ghost spring hide-sm" to={user ? "/account" : "/signin"} viewTransition>{user ? user.name.split(" ")[0] : "Sign in"}</Link>
        <Link className="btn spring hide-xs" to="/plan/story" viewTransition>Calculate my cover</Link>
        <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Switch dark mode" title="Dark mode">
          <Icon d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" /></button>
        <button type="button" className="icon-btn mob-only" aria-expanded={open} aria-controls="drawer" aria-label="Menu" onClick={() => setOpen(!open)}>
          <Icon d={open ? "M6 6l12 12M18 6 6 18" : "M4 7h16M4 12h16M4 17h16"} /></button>
      </div>
      {open && <div className="drawer" id="drawer">
        <div><h3>Life insurance</h3><Link to="/insurance">All plans</Link>{PLAN_TYPES.map((t) => <Link key={t.key} to={`/insurance?type=${t.key}`}>{t.label}</Link>)}<Link to="/compare">Compare plans</Link></div>
        <div><h3>Calculators</h3>{CALCS.map(([to, l]) => <Link key={to} to={to}>{l}</Link>)}</div>
        <div><h3>Help</h3><Link to="/learn">Learn</Link><Link to="/learn/glossary">Glossary</Link><Link to="/advisors">Advisors</Link><Link to="/claims">Claims &amp; support</Link>
          <Link to={user ? "/account" : "/signin"}>{user ? "My account" : "Sign in"}</Link><Link to="/plan/story">Calculate my cover</Link></div>
      </div>}
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-foot">
      <div className="foot-cols">
        <div className="foot-brand"><Link className="brand" to="/"><img src="/logo.png" alt="revo" /></Link>
          <p className="small">Life cover that starts with your story. Work out what your family needs, see plans you can actually buy, and talk it through with an advisor.</p></div>
        <div><h3>Life insurance</h3>{PLAN_TYPES.map((t) => <Link key={t.key} to={`/insurance?type=${t.key}`}>{t.label}</Link>)}<Link to="/compare">Compare plans</Link></div>
        <div><h3>Calculators</h3>{CALCS.map(([to, l]) => <Link key={to} to={to}>{l}</Link>)}<Link to="/plan/story">Full cover check</Link></div>
        <div><h3>Help</h3><Link to="/learn">Guides</Link><Link to="/learn/glossary">Glossary</Link><Link to="/advisors">Talk to an advisor</Link><Link to="/claims">Claims &amp; support</Link><Link to="/account">My account</Link></div>
      </div>
      <p className="disclaimer">Saffron Bank, Saffron Life and every product, price, rider, fund and advisor here are fictional, created for demonstration.
        They are not IRDAI-approved. Nothing on this site is a real quote or financial, insurance, tax or legal advice. Premiums exclude taxes.
        IRDAI rules quoted are real, from its 2024 master circulars.</p>
    </footer>
  );
}

/* glossary tooltips: any .jargon element shows its data-tip */
function useTooltips() {
  useEffect(() => {
    const tip = document.getElementById("tip")!;
    const show = (el: HTMLElement) => {
      tip.textContent = el.dataset.tip || ""; tip.hidden = false;
      const r = el.getBoundingClientRect();
      const x = Math.min(window.innerWidth - tip.offsetWidth - 8, Math.max(8, r.left));
      const y = r.bottom + 8 + tip.offsetHeight > window.innerHeight ? r.top - tip.offsetHeight - 8 : r.bottom + 8;
      tip.style.left = x + "px"; tip.style.top = y + "px";
    };
    const over = (e: any) => { const el = e.target.closest?.(".jargon"); if (el) show(el); };
    const out = (e: any) => { if (e.target.closest?.(".jargon")) tip.hidden = true; };
    const focus = (e: any) => { const el = e.target.closest?.(".jargon"); el ? show(el) : (tip.hidden = true); };
    document.addEventListener("mouseover", over); document.addEventListener("mouseout", out);
    document.addEventListener("focusin", focus); document.addEventListener("click", focus);
    return () => { document.removeEventListener("mouseover", over); document.removeEventListener("mouseout", out); document.removeEventListener("focusin", focus); document.removeEventListener("click", focus); };
  }, []);
}

export default function Layout() {
  const load = useData((s) => s.load);
  const error = useData((s) => s.error);
  const loc = useLocation();
  useTooltips();
  useEffect(() => { load(); }, []);
  useEffect(() => { document.body.classList.toggle("in-journey", loc.pathname.startsWith("/plan")); }, [loc.pathname]);
  useEffect(() => { if (!loc.pathname.startsWith("/plan")) window.scrollTo({ top: 0 }); }, [loc.pathname]);
  // one heading and one key figure per screen carry a view-transition name, so they morph between pages
  useEffect(() => {
    const page = document.getElementById("page")!;
    const tag = () => {
      const main = page.querySelector("main"); if (!main) return;
      document.querySelectorAll(".vt-heading, .vt-figure").forEach((el) => el.classList.remove("vt-heading", "vt-figure"));
      main.querySelector("h1")?.classList.add("vt-heading");
      main.querySelector(".headline-num, .card .big-price")?.classList.add("vt-figure");
    };
    const mo = new MutationObserver(tag); mo.observe(page, { childList: true, subtree: true }); tag();
    return () => mo.disconnect();
  }, []);
  return (<>
    <a className="skip" href="#main">Skip to content</a>
    <Header />
    <div id="page"><Outlet /></div>
    <Footer />
    {error && <p className="offline" role="alert">{error}</p>}
    <div id="tip" role="tooltip" hidden></div>
    <div id="toast" role="status" aria-live="polite"></div>
    <Chatbot />
  </>);
}
export { CALCS };
