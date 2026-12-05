// The office: before the founder shares an idea, the advisors mill around a drawn room, bump
// into each other and trade one-liners. When the founder says they are ready, everyone walks to
// the front, turns to the camera and listens. Pure DOM plus one requestAnimationFrame loop.
// Positions are in room units: x 0..1 across, d 0 (back wall) .. 1 (front edge); size follows d.

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SHAPES = ["base", "open", "mid", "blink"];
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const MAX_PEOPLE = 9;

// Office chatter. Short, in the house tone: roast the assumption, never the person.
const CHAT = [
  "Tko je kupac?", "Koliko ih je platilo?", "Kad si to zadnji put vidio?", "Imaš brojke?", "Pokaži mi kupca.",
  "Kava?", "To je kompliment, ne dokaz.", "Pet razgovora, pa pričamo.", "Mama ne broji.", "ChatGPT nije kupac.",
  "Anketa nije ponašanje.", "Ručak?", "Što rade danas bez toga?", "Opet landing stranica?", "Prvo kupac, pa pitch deck.",
  "Ja bih to testirao do petka.", "Koliko košta jedan korisnik?", "Tko to plaća?", "Lajk nije uplata.", "Pitaj ih što su već probali.",
  "Koliko dugo već traje problem?", "Zašto baš sad?", "Ima li netko to već platio?", "Tko je zadnji rekao ne?",
];
const LISTEN = ["Mhm.", "Slušam.", "Nastavi.", "Aha.", "Zanimljivo.", "I tko to plaća?"];

export function createOffice(root, { seats, portrait, onPersonClick } = {}) {
  const byKey = Object.fromEntries(seats.map((s) => [s.key, s]));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const people = [];
  const convs = new Map();
  let W = 0, H = 0, raf = 0, last = 0, running = false, wanted = false, listening = false, convId = 0, idleT = 0;

  const scene = document.createElement("div");
  scene.className = "of-scene";
  scene.setAttribute("aria-hidden", "true");
  scene.innerHTML = `
    <div class="of-wall">
      <div class="of-window"><i></i></div>
      <div class="of-brand"><span>Algebra</span> office</div>
      <div class="of-sign"><span>AI nije dokaz.<br>Kupac je.</span></div>
      <div class="of-board"><i></i><i></i><i></i><em><u class="r"></u><u class="a"></u><u class="g"></u></em></div>
      <div class="of-clock"><i></i><i></i></div>
    </div>
    <div class="of-floor"></div>
    <div class="of-rug"></div>
    <div class="of-desk"><i class="lap"></i><i class="mug"></i><i class="paper"></i></div>
    <div class="of-plant"><i></i><i></i><i></i><i></i></div>
    <div class="of-cooler"><i></i></div>
    <div class="of-people"></div>`;
  root.prepend(scene);
  const box = $(".of-people", scene);

  const shortPillar = (p) => String(p || "").split(":")[0].trim();

  // ------------------------------------------------------------ people
  function setPeople(keys) {
    const want = keys.filter((k) => byKey[k]).slice(0, MAX_PEOPLE);
    for (const id of [...convs.keys()]) endConv(id);
    box.innerHTML = want.map((k) => {
      const s = byKey[k];
      return `
      <div class="person" data-seat="${k}" role="button" tabindex="0" aria-label="${esc(s.name)}, ${esc(s.pillar)}" style="--d:-${rnd(0, 3).toFixed(2)}s">
        <div class="bubble" hidden></div>
        <div class="tag"><b>${esc(s.name || s.short)}</b><small>${esc(shortPillar(s.pillar))}</small></div>
        <div class="bob"><div class="bust" data-shape="base">${SHAPES.map((sh) => `<img class="${sh}" src="${portrait(k, sh)}" alt="" draggable="false">`).join("")}</div></div>
      </div>`;
    }).join("");
    people.length = 0;
    want.forEach((k, i) => {
      const el = box.children[i];
      const p = {
        key: k, el, bob: $(".bob", el), bust: $(".bust", el), bubble: $(".bubble", el),
        x: rnd(0.08, 0.92), d: rnd(0.15, 0.7), f: Math.random() < 0.5 ? -1 : 1, w: 0,
        mode: "idle", until: rnd(0.3, 2.5), cool: rnd(1, 6) + i * 0.7, speed: rnd(0.07, 0.1), talk: null, timers: [],
      };
      p.tx = p.x; p.td = p.d;
      people.push(p);
    });
    if (listening) gather();
    measure(); place();
    startBlinking();
  }

  // ------------------------------------------------------------ geometry
  function measure() { W = root.clientWidth; H = root.clientHeight; }
  function geom(p) {
    const narrow = W < 640;
    const floorTop = H * 0.4;
    const y = floorTop + p.d * (H - floorTop);
    const size = W * (narrow ? 0.17 : 0.105) * (0.5 + 0.72 * p.d);
    return { x: p.x * W, y, size };
  }
  function place() {
    if (!W || !H) return;
    for (const p of people) {
      const g = geom(p);
      if (Math.abs(g.size - p.w) > 0.4) { p.w = g.size; p.el.style.width = `${g.size}px`; }
      p.el.style.transform = `translate(${(g.x - g.size / 2).toFixed(1)}px, ${(g.y - g.size).toFixed(1)}px)`;
      p.el.style.zIndex = 10 + Math.round(p.d * 40);
      p.bust.style.setProperty("--f", p.f);
    }
  }

  // ------------------------------------------------------------ movement
  function tick(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    for (const p of people) step(p, dt);
    if (!listening) meet();
    place();
    raf = requestAnimationFrame(tick);
  }

  function step(p, dt) {
    p.cool -= dt;
    if (p.mode === "walk" || p.mode === "gather") {
      const dx = p.tx - p.x, dd = p.td - p.d;
      const dist = Math.hypot(dx, dd * 0.55);
      if (dist < 0.005) { p.x = p.tx; p.d = p.td; arrive(p); return; }
      const v = p.speed * (p.mode === "gather" ? 1.35 : 1) * dt;
      const k = Math.min(1, v / dist);
      p.x += dx * k; p.d += dd * k;
      if (Math.abs(dx) > 0.004) p.f = dx < 0 ? -1 : 1;
    } else if (p.mode === "idle") {
      p.until -= dt;
      if (p.until <= 0) wander(p);
    }
  }

  function wander(p) {
    p.mode = "walk"; p.el.classList.add("walk");
    let tx, td, tries = 0;
    do {
      // the front band stays clear: that is where the call to action sits
      tx = rnd(0.07, 0.93); td = rnd(0.12, 0.7); tries++;
    } while (tries < 10 && Math.abs(tx - p.x) < 0.16);
    p.tx = tx; p.td = td;
  }

  function arrive(p) {
    p.el.classList.remove("walk");
    if (p.mode === "gather") { p.mode = "listen"; p.f = 1; return; }
    if (p.talk) {
      const c = convs.get(p.talk);
      p.mode = "wait";
      if (c && ++c.waiting === 2) exchange(c);
      return;
    }
    p.mode = "idle"; p.until = rnd(1, 4);
  }

  // ------------------------------------------------------------ conversations
  const free = (p) => (p.mode === "walk" || p.mode === "idle") && p.cool <= 0 && !p.talk;
  function meet() {
    const max = W < 640 ? 1 : 2; // a small room holds one conversation at a time
    if (convs.size >= max) return;
    for (let i = 0; i < people.length; i++) {
      for (let j = i + 1; j < people.length; j++) {
        const a = people[i], b = people[j];
        if (!free(a) || !free(b)) continue;
        if (Math.abs(a.x - b.x) < 0.11 && Math.abs(a.d - b.d) < 0.18) { converse(a, b); if (convs.size >= max) return; }
      }
    }
  }
  function converse(a, b) {
    const id = ++convId;
    const left = a.x < b.x ? a : b, right = left === a ? b : a;
    const mid = clamp((a.x + b.x) / 2, 0.14, 0.86), dep = clamp((a.d + b.d) / 2, 0.15, 0.7);
    const gap = W < 640 ? 0.085 : 0.055;
    for (const p of [a, b]) { p.talk = id; p.mode = "walk"; p.el.classList.add("walk"); }
    left.tx = mid - gap; right.tx = mid + gap; left.td = right.td = dep;
    convs.set(id, { id, a, b, left, right, waiting: 0 });
  }
  async function exchange(c) {
    c.left.f = 1; c.right.f = -1;
    const n = 2 + Math.floor(Math.random() * 3);
    let who = Math.random() < 0.5 ? c.a : c.b;
    for (let i = 0; i < n; i++) {
      if (!convs.has(c.id) || !running) break;
      await say(who, pick(CHAT), rnd(1500, 2400));
      who = who === c.a ? c.b : c.a;
      if (convs.has(c.id)) await new Promise((r) => setTimeout(r, rnd(150, 450)));
    }
    endConv(c.id);
  }
  function endConv(id) {
    const c = convs.get(id); if (!c) return;
    convs.delete(id);
    for (const p of [c.a, c.b]) {
      p.talk = null; p.cool = rnd(9, 18); hush(p);
      if (!listening && p.mode !== "gather") { p.mode = "idle"; p.until = rnd(0.3, 1.2); }
    }
  }

  // ------------------------------------------------------------ talking and listening
  function hush(p) {
    for (const t of p.timers) { clearTimeout(t); clearInterval(t); }
    p.timers = [];
    p.bubble.hidden = true;
    p.bust.dataset.shape = "base";
    p.el.classList.remove("speaking");
  }
  function say(p, text, ms) {
    return new Promise((res) => {
      hush(p);
      const b = p.bubble;
      b.textContent = text; b.hidden = false;
      b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
      p.el.classList.add("speaking");
      const shapes = ["open", "mid", "base", "mid", "open", "base", "mid"];
      let i = 0;
      const mouth = setInterval(() => { p.bust.dataset.shape = shapes[i++ % shapes.length]; }, 110);
      p.timers.push(mouth,
        setTimeout(() => { clearInterval(mouth); p.bust.dataset.shape = "base"; p.el.classList.remove("speaking"); }, Math.max(300, ms - 350)),
        setTimeout(() => { b.hidden = true; res(); }, ms));
    });
  }
  function nod(p) {
    p.el.classList.remove("nod"); void p.el.offsetWidth; p.el.classList.add("nod");
    setTimeout(() => p.el.classList.remove("nod"), 950);
  }

  function gather() {
    const n = people.length;
    people.forEach((p, i) => {
      p.tx = n === 1 ? 0.5 : 0.1 + (0.8 * i) / (n - 1);
      const back = n > 5 && i % 2 === 0; // two rows: even seats stand behind, odd seats in front
      p.td = n > 5 ? (back ? 0.6 : 0.9) : 0.82;
      p.el.classList.toggle("back", back);
      p.mode = "gather"; p.el.classList.add("walk"); p.el.classList.remove("nod");
      if (reduce) { p.x = p.tx; p.d = p.td; arrive(p); }
    });
  }
  function listen(on) {
    listening = on;
    root.classList.toggle("listening", on);
    for (const id of [...convs.keys()]) endConv(id);
    if (on) gather();
    else people.forEach((p) => { p.el.classList.remove("nod", "back"); p.mode = "idle"; p.until = rnd(0.2, 2.2); p.cool = rnd(3, 10); });
    place();
    scheduleIdle();
  }
  function scheduleIdle() {
    clearTimeout(idleT);
    if (!listening || !running || reduce) return;
    idleT = setTimeout(() => {
      const ls = people.filter((p) => p.mode === "listen");
      if (ls.length) { const p = pick(ls); if (Math.random() < 0.75) nod(p); else say(p, pick(LISTEN), 1500); }
      scheduleIdle();
    }, rnd(3500, 7500));
  }
  // the founder is typing: somebody nods
  let reactAt = 0;
  function react() {
    const now = performance.now();
    if (now - reactAt < 2500 || reduce) return;
    reactAt = now;
    const ls = people.filter((p) => p.mode === "listen" && !p.el.classList.contains("nod"));
    if (ls.length) nod(pick(ls));
  }

  const blinking = new Set();
  function startBlinking() {
    if (reduce) return;
    const blink = (p) => {
      if (!people.includes(p)) { blinking.delete(p.key); return; }
      if (p.bust.dataset.shape === "base") {
        p.bust.dataset.shape = "blink";
        setTimeout(() => { if (p.bust.dataset.shape === "blink") p.bust.dataset.shape = "base"; }, 130);
      }
      setTimeout(() => blink(p), 2400 + Math.random() * 4200);
    };
    people.filter((p) => !blinking.has(p.key)).forEach((p, i) => { blinking.add(p.key); setTimeout(() => blink(p), 600 + i * 530); });
  }

  // ------------------------------------------------------------ run control
  function start() {
    wanted = true;
    if (running || document.hidden) return;
    running = true; last = performance.now();
    measure(); place();
    if (reduce) { people.forEach((p) => { p.x = p.tx; p.d = p.td; if (p.mode === "walk" || p.mode === "gather") arrive(p); }); place(); return; }
    raf = requestAnimationFrame(tick);
    scheduleIdle();
  }
  function pause() { running = false; cancelAnimationFrame(raf); clearTimeout(idleT); }
  function stop() { wanted = false; pause(); }
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); else if (wanted) start(); });
  new ResizeObserver(() => { measure(); place(); }).observe(root);

  root.addEventListener("click", (e) => {
    const el = e.target.closest(".person");
    if (el && onPersonClick) onPersonClick(el.dataset.seat);
  });
  root.addEventListener("keydown", (e) => {
    const el = e.target.closest(".person");
    if (el && (e.key === "Enter" || e.key === " ") && onPersonClick) { e.preventDefault(); onPersonClick(el.dataset.seat); }
  });

  return { setPeople, listen, react, start, stop, get listening() { return listening; } };
}
