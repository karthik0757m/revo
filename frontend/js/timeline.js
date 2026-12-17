/* Life Protection Timeline scrubber for Step 2. Classic script sharing app.js globals (S, api, inr, short, esc, $, $$).
   Every number comes from POST /api/life-timeline (one row per age); scrubbing only reads rows, no requests. */

const TL_KIND_GLOW = { today: "good", loan: "good", child: "good", goal: "good", ulip: "warm", retire: "warm", horizon: "warm" };
const TL_READOUTS = [
  ["liabilities", "Remaining loans", (v) => (v ? short(v) : "₹0")],
  ["dependents", "People relying on you", (v) => String(Math.round(v))],
  ["goals_funded", "Goals reached (today's ₹)", (v) => (v ? short(v) : "₹0")],
  ["cover", "Life cover in force", (v) => (v ? short(v) : "None")],
];

// Tween a readout from its last value to the new one; integers for counts, rupees rounded by the formatter.
function tlTween(el, to, fmt) {
  const from = Number(el.dataset.v ?? to);
  el.dataset.v = to;
  cancelAnimationFrame(el._raf);
  if (reduceMotion.matches || from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), ms = 320;
  const step = (now) => {
    const t = Math.min((now - t0) / ms, 1), e = 1 - (1 - t) ** 3;
    el.textContent = fmt(t < 1 ? from + (to - from) * e : to);
    if (t < 1) el._raf = requestAnimationFrame(step);
  };
  el._raf = requestAnimationFrame(step);
}

function tlMarkup(d) {
  const span = Math.max(d.end - d.start, 1);
  const byAge = {};
  d.milestones.forEach((m) => (byAge[m.age] ||= []).push(m));
  return `<div class="row spread"><h2>Your protection timeline</h2><span class="small muted">Age ${d.start} to ${d.end}</span></div>
    <p class="muted small">Drag through the years, or tap a pin, to see what your family would owe, who relies on you and how much cover is in force at each age.</p>
    <div class="tl-snap" aria-live="polite">
      <div class="tl-age"><span class="small muted">At age</span><strong data-tl="age">${d.start}</strong><span class="small muted" data-tl="year"></span></div>
      <div class="tl-reads">${TL_READOUTS.map(([k, label]) => `<div><span class="small muted">${label}</span><strong data-tl="${k}"></strong></div>`).join("")}</div>
      <div class="tl-ms" data-tl="ms"></div>
    </div>
    <div class="tl-track">
      <input type="range" id="tl-age" min="${d.start}" max="${d.end}" step="1" value="${d.start}" aria-label="Age on the timeline">
      <div class="tl-pins">${Object.entries(byAge).map(([age, ms]) => `<button type="button" class="tl-pin ${TL_KIND_GLOW[ms[0].kind]}" data-age="${age}"
        style="--x:${((age - d.start) / span) * 100}%" aria-label="Age ${age}: ${esc(ms.map((m) => m.title).join(", "))}" title="Age ${age}: ${esc(ms.map((m) => m.title).join(", "))}"></button>`).join("")}</div>
      <div class="row spread small muted"><span>${d.start}</span><span>${d.end}</span></div>
    </div>`;
}

function tlShow(host, d, age) {
  const s = d.snapshots[age - d.start];
  if (!s) return;
  $('[data-tl="age"]', host).textContent = age;
  $('[data-tl="year"]', host).textContent = `in ${s.year}`;
  TL_READOUTS.forEach(([k, , fmt]) => tlTween($(`[data-tl="${k}"]`, host), s[k], fmt));
  const here = d.milestones.filter((m) => m.age === age);
  const next = d.milestones.find((m) => m.age > age);
  $('[data-tl="ms"]', host).innerHTML = here.length
    ? here.map((m) => `<div class="tl-m ${TL_KIND_GLOW[m.kind]}"><strong>${esc(m.title)}</strong><span class="small muted">${esc(m.detail)}</span></div>`).join("")
    : `<p class="small muted">${next ? `Next: ${esc(next.title)} at age ${next.age}.` : "No more milestones ahead."}
        ${s.covers.length ? ` In force now: ${s.covers.map((c) => `${esc(c.label)} ${short(c.amount)}`).join(", ")}.` : ""}</p>`;
  $$(".tl-pin", host).forEach((p) => p.classList.toggle("on", +p.dataset.age === age));
  const r = $("#tl-age", host);
  r.setAttribute("aria-valuetext", `Age ${age}, ${s.year}`);
  r.style.setProperty("--fill", `${((age - d.start) / Math.max(d.end - d.start, 1)) * 100}%`);
}

async function mountTimeline(host) {
  host.innerHTML = `<div class="skeleton-shimmer skeleton-line" style="width:40%;height:24px"></div><div class="skeleton-shimmer skeleton-card" style="margin-top:16px" aria-hidden="true"></div>`;
  host.setAttribute("aria-busy", "true");
  try {
    if (!S.rec && !S.needs.well_covered) await loadRec(); // the recommended plans decide which cover runs for how long
    const d = await api("/api/life-timeline", { person: S.person, basket: S.rec?.basket || [], assumptions: S.overrides });
    if (!host.isConnected) return;
    host.innerHTML = tlMarkup(d);
    host.removeAttribute("aria-busy");
    const r = $("#tl-age", host);
    r.addEventListener("input", () => tlShow(host, d, Number(r.value)));
    $$(".tl-pin", host).forEach((p) => p.addEventListener("click", () => { r.value = p.dataset.age; tlShow(host, d, Number(r.value)); }));
    tlShow(host, d, d.start);
  } catch (e) {
    if (host.isConnected) host.innerHTML = `<p class="err">${esc(e.message)}</p>`;
  }
}
