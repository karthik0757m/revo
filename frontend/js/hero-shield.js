// Landing-page hero: a low-poly glass shield in Three.js, plus a magnetic CTA.
// Budget for integrated GPUs: ~300 triangles, 2 draw calls + edge lines, no post-processing,
// no transmission pass (it re-renders the scene into an extra buffer), pixel ratio capped at 1.5,
// and the loop stops while the hero is off screen or the tab is hidden.
import * as THREE from "/static/vendor/three.module.min.js";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// Classic heater-shield outline, 1 unit tall at the centre line.
function shieldShape(w, h) {
  const s = new THREE.Shape();
  s.moveTo(0, h * 0.5);
  s.quadraticCurveTo(w * 0.28, h * 0.42, w * 0.5, h * 0.44);
  s.lineTo(w * 0.5, h * 0.02);
  s.quadraticCurveTo(w * 0.46, -h * 0.32, 0, -h * 0.5);
  s.quadraticCurveTo(-w * 0.46, -h * 0.32, -w * 0.5, h * 0.02);
  s.lineTo(-w * 0.5, h * 0.44);
  s.quadraticCurveTo(-w * 0.28, h * 0.42, 0, h * 0.5);
  return s;
}

function extrude(shape, depth, bevel) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, curveSegments: 6, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1,
  });
  g.center();
  return g;
}

export function mountHeroShield(host) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  } catch {
    return () => {}; // no WebGL: the static SVG shield already in the host stays visible
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.classList.add("has-3d");
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
  camera.position.set(0, 0, 5.2);

  const dark = document.documentElement.dataset.theme === "dark";
  const saffron = new THREE.Color(css("--saffron") || "#EA580C");

  // Outer glass plate: translucent saffron with a clearcoat that catches the key light.
  const glass = new THREE.MeshPhysicalMaterial({
    color: saffron, roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08,
    transparent: true, opacity: dark ? 0.42 : 0.5, depthWrite: false, side: THREE.DoubleSide,
    forceSinglePass: true, // otherwise transparent + DoubleSide draws the mesh twice
  });
  const outer = new THREE.Mesh(extrude(shieldShape(1.7, 2.1), 0.16, 0.06), glass);

  // Inner boss: the solid core the glass protects.
  const core = new THREE.Mesh(
    extrude(shieldShape(0.86, 1.06), 0.22, 0.04),
    new THREE.MeshPhysicalMaterial({ color: saffron, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
  );
  core.position.z = 0.02;

  // Glass edges: hard creases only (threshold in degrees), drawn as thin bright lines.
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(outer.geometry, 28),
    new THREE.LineBasicMaterial({ color: dark ? 0xffe2cc : 0xffffff, transparent: true, opacity: dark ? 0.55 : 0.85 }),
  );

  const shield = new THREE.Group();
  shield.add(core, outer, edges);
  scene.add(shield);

  scene.add(new THREE.HemisphereLight(0xfff4ea, dark ? 0x1a1917 : 0xe8ecf1, dark ? 1.1 : 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(2.5, 3, 4);
  const rim = new THREE.DirectionalLight(0xffc89a, 1.4);
  rim.position.set(-3, -1, -2);
  scene.add(key, rim);

  // Pointer tilt: target angles from the cursor, eased toward each frame (critically damped feel).
  const target = { x: 0, y: 0 };
  const onMove = (e) => {
    const r = host.getBoundingClientRect();
    target.y = ((e.clientX - r.left) / r.width - 0.5) * 1.1;
    target.x = ((e.clientY - r.top) / r.height - 0.5) * 0.7;
  };
  const onLeave = () => { target.x = 0; target.y = 0; };
  const hoverZone = host.closest(".hero") || host;
  hoverZone.addEventListener("pointermove", onMove);
  hoverZone.addEventListener("pointerleave", onLeave);

  const resize = () => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  let last = performance.now();
  let t = 0;
  const frame = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05); // clamp so a stalled tab doesn't jump
    last = now;
    t += dt;
    const k = 1 - Math.exp(-dt * 4); // frame-rate independent easing
    shield.rotation.x += (target.x - shield.rotation.x) * k;
    shield.rotation.y += (target.y + Math.sin(t * 0.5) * 0.18 - shield.rotation.y) * k;
    shield.position.y = Math.sin(t * 1.1) * 0.06;
    shield.rotation.z = Math.sin(t * 0.7) * 0.02;
    renderer.render(scene, camera);
  };

  // Run only while visible; reduced motion gets one still frame.
  let running = false;
  const setRunning = (on) => {
    on = on && !reduce && !document.hidden;
    if (on === running) return;
    running = on;
    last = performance.now();
    renderer.setAnimationLoop(on ? frame : null);
  };
  let inView = true;
  const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; setRunning(inView); });
  io.observe(host);
  const onVis = () => setRunning(inView);
  document.addEventListener("visibilitychange", onVis);

  resize();
  setRunning(true);

  return function dispose() {
    setRunning(false);
    io.disconnect();
    ro.disconnect();
    document.removeEventListener("visibilitychange", onVis);
    hoverZone.removeEventListener("pointermove", onMove);
    hoverZone.removeEventListener("pointerleave", onLeave);
    shield.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    renderer.dispose();
    renderer.domElement.remove();
    host.classList.remove("has-3d");
  };
}

// Magnetic button: drifts up to `pull` px toward the cursor while it is within `radius` px of the
// button's edge, then springs back. Transform only; off for touch and reduced motion.
export function magnetic(btn, { radius = 80, pull = 10 } = {}) {
  if (reduce || !matchMedia("(hover: hover)").matches) return () => {};
  const onMove = (e) => {
    const r = btn.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const reach = Math.max(r.width, r.height) / 2 + radius;
    const d = Math.hypot(dx, dy);
    if (d > reach) { btn.style.translate = ""; return; }
    const f = (1 - d / reach) * pull / Math.max(d, 1);
    btn.style.translate = `${(dx * f).toFixed(1)}px ${(dy * f).toFixed(1)}px`;
  };
  addEventListener("pointermove", onMove, { passive: true });
  return () => { removeEventListener("pointermove", onMove); btn.style.translate = ""; };
}
