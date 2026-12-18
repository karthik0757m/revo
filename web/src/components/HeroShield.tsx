import { useEffect, useRef } from "react";

/* The 3D glass shield. Three.js loads only here, as its own chunk; the SVG stays if WebGL fails. */
export function HeroShield({ magnetTarget }: { magnetTarget?: React.RefObject<HTMLElement> }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let dispose = () => {}, alive = true;
    import("../lib/heroShield.js").then(({ mountHeroShield, magnetic }: any) => {
      if (!alive || !host.current) return;
      const a = mountHeroShield(host.current);
      const b = magnetTarget?.current ? magnetic(magnetTarget.current) : () => {};
      dispose = () => { a(); b(); };
    }).catch(() => {});
    return () => { alive = false; dispose(); };
  }, []);
  return <div className="hero-shield" aria-hidden="true" ref={host}>
    <svg className="hero-fallback" viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z" /></svg></div>;
}
