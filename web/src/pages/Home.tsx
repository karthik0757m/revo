import { EMPTY } from "../stores/data";
import { useRef } from "react";
import { Link, useNavigate } from "react-router";
import { HeroShield } from "../components/HeroShield";
import { Faq, Ico } from "../components/ui";
import { useData } from "../stores/data";
import { useJourney } from "../stores/journey";
import { PLAN_TYPES, ofType } from "../lib/plans";
import { toast } from "../lib/format";
import { FAQS, IRDAI_FACTS } from "./content";
import { CALCS } from "../components/Layout";

export function useSample() {
  const nav = useNavigate();
  const loadProfile = useJourney((s) => s.loadProfile);
  return () => loadProfile("CUSTOM-ARJUN").then(() => { toast("Loaded a sample family"); nav("/plan/shield", { viewTransition: true }); }).catch((e) => toast(e.message));
}

export default function Home() {
  const start = useRef<HTMLAnchorElement>(null);
  const prods = useData((s) => s.products?.products || EMPTY);
  const advisors = useData((s) => s.advisors);
  const sample = useSample();
  const langs = new Set(advisors.flatMap((a: any) => (Array.isArray(a.languages) ? a.languages : String(a.languages || "").split(/[;,]/)).map((x: string) => x.trim()).filter(Boolean)));
  return (<main id="main" tabIndex={-1}>
    <section className="wide hero">
      <div className="hero-copy">
        <p className="eyebrow">Life insurance needs finder</p>
        <h1>How much life cover does your family need?</h1>
        <p className="muted">Tell us about your family, loans and goals. We work out the gap, price plans that fit your budget,
          and book a Saffron Life advisor who speaks your language.</p>
        <div className="hero-actions">
          <Link className="btn spring magnetic" to="/plan/story" ref={start} id="start" viewTransition>Calculate my cover</Link>
          <button type="button" className="btn link" id="sample" onClick={sample}>Try a sample family</button>
        </div>
      </div>
      <HeroShield magnetTarget={start} />
    </section>

    <section className="wide home-band" aria-labelledby="h-types">
      <div className="sec-head"><h2 id="h-types">Life insurance, explained plan by plan</h2>
        <Link className="btn link" to="/insurance" viewTransition>See all {prods.length || 14} plans</Link></div>
      <div className="type-grid">{PLAN_TYPES.map((t) => { const n = ofType(prods, t.key).length; return (
        <Link key={t.key} className="type-tile" to={`/insurance?type=${t.key}`} viewTransition>
          <span className="type-ico"><Ico d={t.icon} /></span><strong>{t.label}</strong><small>{t.blurb}</small>
          {prods.length > 0 && <span className="tag">{n} plan{n === 1 ? "" : "s"}</span>}</Link>); })}</div>
    </section>

    <section className="wide home-band" aria-labelledby="h-how">
      <div className="sec-head"><h2 id="h-how">From your story to the right cover in four steps</h2></div>
      <ol className="how-grid">
        <li><span className="how-n">1</span><strong>Your life story</strong><small>Seven short questions about your family, loans, savings and goals.</small></li>
        <li><span className="how-n">2</span><strong>Your protection shield</strong><small>The cover your family needs, the gap, and the maths behind every rupee.</small></li>
        <li><span className="how-n">3</span><strong>Plan sandbox</strong><small>Plans that fit your budget. Slide cover, term and riders and watch the price change.</small></li>
        <li><span className="how-n">4</span><strong>Expert lounge</strong><small>Book a video, chat or phone call with an advisor who speaks your language.</small></li>
      </ol>
      <div className="row"><Link className="btn spring" to="/plan/story" viewTransition>Calculate my cover</Link>
        <button type="button" className="btn ghost spring" onClick={sample}>Try a sample family</button></div>
    </section>

    <section className="wide home-band" aria-labelledby="h-calc">
      <div className="sec-head"><h2 id="h-calc">Quick calculators</h2><Link className="btn link" to="/calculators" viewTransition>All calculators</Link></div>
      <div className="type-grid calc-strip">{CALCS.map(([to, l], i) => <Link key={to} className="type-tile" to={to} viewTransition>
        <strong>{l}</strong><small>{["What your family would need, in two minutes.", "What your future income is worth to your family.", "Price a term plan for your age and cover.", "How a ULIP could grow at 4% and 8%."][i]}</small>
        <span className="more">Open →</span></Link>)}</div>
    </section>

    <section className="wide home-band" aria-labelledby="h-why">
      <div className="sec-head"><h2 id="h-why">Why people finish their plan with revo</h2></div>
      <div className="why-grid">
        <div className="why"><strong>Only plans you can buy</strong><small>Every plan is checked against its age, income, term and cover rules before you see it.</small></div>
        <div className="why"><strong>The maths, shown</strong><small>"Why this number?" breaks your cover into loans, living costs, goals and what you already have.</small></div>
        <div className="why"><strong>Prices to the rupee</strong><small>Quotes follow Saffron Life's own rate tables, band discounts and rider limits.</small></div>
        <div className="why"><strong>Advice in your language</strong><small>{advisors.length || 15} advisors{langs.size ? ` speaking ${langs.size} languages` : ""}, by video, chat or phone.</small></div>
      </div>
    </section>

    <section className="wide home-band facts" aria-labelledby="h-facts">
      <div className="sec-head"><h2 id="h-facts">Your rights as a policyholder</h2><Link className="btn link" to="/claims" viewTransition>Claims &amp; support</Link></div>
      <div className="fact-grid">{IRDAI_FACTS.map(([n, t]) => <div className="fact" key={n}><span className="fact-n">{n}</span><small>{t}</small></div>)}</div>
      <p className="small muted">Rules set by IRDAI, India's insurance regulator (2024 master circulars).</p>
    </section>

    <section className="narrow home-band" aria-labelledby="h-faq"><h2 id="h-faq">Questions people ask</h2><Faq items={FAQS} /></section>

    <section className="wide home-band cta-band">
      <div><h2>Find out what your family needs. It takes about three minutes.</h2>
        <p className="muted">No sign-up, no phone number. Just your story and an honest number.</p></div>
      <Link className="btn spring" to="/plan/story" viewTransition>Calculate my cover</Link>
    </section>
  </main>);
}
