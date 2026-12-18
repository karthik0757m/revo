import { useState } from "react";
import { Link, useParams } from "react-router";
import { useData } from "../stores/data";
import { Crumbs } from "../components/ui";
import { GUIDES } from "./guides";
import NotFound from "./NotFound";

export function Learn() {
  return <main id="main" tabIndex={-1}><section className="wide stack">
    <Crumbs items={[["Home", "/"], ["Learn"]]} />
    <h1>Learn about life insurance</h1>
    <p className="muted lead">Short, plain-language guides to the decisions that matter. Every insurance word in revo with a dotted underline is explained in the glossary.</p>
    <div className="plan-grid">{GUIDES.map((g) => <Link key={g.slug} className="plan-tile" to={`/learn/${g.slug}`} viewTransition>
      <span className="tag">Guide · {Math.max(2, Math.round(g.body.reduce((a, [, t]) => a + t.split(" ").length, 0) / 200))} min read</span>
      <h3>{g.title}</h3><p className="small muted">{g.lead}</p><span className="more">Read the guide →</span></Link>)}
      <Link className="plan-tile" to="/learn/glossary" viewTransition><span className="tag">Reference</span><h3>Glossary</h3>
        <p className="small muted">Every insurance word you'll meet, in plain language, with search.</p><span className="more">Open the glossary →</span></Link></div>
  </section></main>;
}

export function Guide() {
  const { slug } = useParams();
  const g = GUIDES.find((x) => x.slug === slug);
  if (!g) return <NotFound />;
  const next = GUIDES[(GUIDES.indexOf(g) + 1) % GUIDES.length];
  return <main id="main" tabIndex={-1}><article className="narrow stack guide">
    <Crumbs items={[["Home", "/"], ["Learn", "/learn"], [g.title]]} />
    <h1>{g.title}</h1><p className="lead muted">{g.lead}</p>
    {g.body.map(([h, t]) => <section key={h}><h2>{h}</h2><p>{t}</p></section>)}
    <div className="card cta-inline row spread"><div><strong>Put a number on your family's need</strong>
      <p className="small muted" style={{ margin: 0 }}>Seven questions, every step of the maths shown.</p></div>
      <Link className="btn spring" to="/plan/story" viewTransition>Calculate my cover</Link></div>
    <p className="small">Next guide: <Link to={`/learn/${next.slug}`} viewTransition>{next.title}</Link></p>
  </article></main>;
}

export function Glossary() {
  const gloss = useData((s) => s.gloss);
  const [q, setQ] = useState("");
  const terms = Object.keys(gloss).sort((a, b) => a.localeCompare(b));
  const shown = terms.filter((t) => !q || (t + " " + gloss[t]).toLowerCase().includes(q.toLowerCase()));
  const letters = [...new Set(terms.map((t) => t[0].toUpperCase()))];
  return <main id="main" tabIndex={-1}><section className="narrow stack">
    <Crumbs items={[["Home", "/"], ["Learn", "/learn"], ["Glossary"]]} />
    <h1>Insurance words, in plain language</h1>
    <p className="muted lead">{terms.length} terms you'll meet while buying life cover.</p>
    <div className="field"><label htmlFor="gq">Search the glossary</label><input id="gq" type="search" placeholder="e.g. rider, sum assured, lock-in" value={q} onChange={(e) => setQ(e.target.value)} /></div>
    {!q && <nav className="az small" aria-label="Jump to letter">{letters.map((l) => <a key={l} href={`#l-${l}`}>{l}</a>)}</nav>}
    <dl className="gloss">{shown.map((t, i) => <div key={t} id={!q && (i === 0 || shown[i - 1][0].toUpperCase() !== t[0].toUpperCase()) ? `l-${t[0].toUpperCase()}` : undefined}>
      <dt>{t}</dt><dd className="muted">{gloss[t]}</dd></div>)}</dl>
    {shown.length === 0 && <p className="muted small">No term matches that. Try a shorter word.</p>}
  </section></main>;
}
