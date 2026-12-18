import { Link } from "react-router";
export default function NotFound() {
  return <main id="main" tabIndex={-1}><section className="narrow card stack"><h1>We couldn't find that page</h1>
    <p className="muted">The link may be old. Try the plans, or start your cover check.</p>
    <div className="row"><Link className="btn ghost spring" to="/insurance">Browse plans</Link><Link className="btn spring" to="/plan/story">Calculate my cover</Link></div></section></main>;
}
