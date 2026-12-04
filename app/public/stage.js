// The stage: advisors around a table, one speaking at a time with word-by-word captions and
// mouth shapes. Ported from the original Roast Room room (app/public/council/app.js) and
// trimmed to what the idea council needs: seats, nameplates, spotlight, captions, a plate.

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SHAPES = ["base", "open", "mid", "blink"];
const MAX_TABLE = 9;

export function createStage(root, { seats, onSeatClick } = {}) {
  const byKey = Object.fromEntries(seats.map((s) => [s.key, s]));
  const st = { table: [], geo: {}, speaking: null, fast: false, speed: 1 };
  const bustCache = new Map();

  // ------------------------------------------------------------ portraits
  function drawnBust(key, shape) {
    const id = `${key}-${shape}`;
    if (bustCache.has(id)) return bustCache.get(id);
    const s = byKey[key] || {};
    const c = /^#[0-9a-f]{6}$/i.test(s.color || "") ? s.color : "#ff7a3d";
    const initials = esc((s.initials || s.short || key).slice(0, 3).toUpperCase());
    const eyes = shape === "blink"
      ? `<path d="M226 250h30M304 250h30" stroke="#1d2733" stroke-width="7" stroke-linecap="round"/>`
      : `<circle cx="241" cy="250" r="11" fill="#1d2733"/><circle cx="319" cy="250" r="11" fill="#1d2733"/><circle cx="245" cy="246" r="3.5" fill="#fff"/><circle cx="323" cy="246" r="3.5" fill="#fff"/>`;
    const mouth = shape === "open" ? `<ellipse cx="280" cy="318" rx="24" ry="17" fill="#5a2430"/>`
      : shape === "mid" ? `<ellipse cx="280" cy="316" rx="20" ry="8" fill="#5a2430"/>`
      : `<path d="M256 312q24 16 48 0" fill="none" stroke="#5a2430" stroke-width="7" stroke-linecap="round"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 560"><g transform="translate(-14 -64) scale(1.05)">
      <path d="M70 640c0-160 86-250 210-250s210 90 210 250z" fill="${c}"/>
      <path d="M232 384h96l-48 58z" fill="#e9eef3"/>
      <rect x="248" y="330" width="64" height="70" rx="22" fill="#d9b49a"/>
      <ellipse cx="280" cy="250" rx="112" ry="128" fill="#e8c4a8"/>
      <path d="M168 236c0-90 50-122 112-122s112 32 112 122c-20-46-60-64-112-64s-92 18-112 64z" fill="#3a4654"/>
      ${eyes}${mouth}
      <text x="280" y="540" text-anchor="middle" font-family="Manrope, Arial, sans-serif" font-weight="800" font-size="54" fill="rgba(255,255,255,.92)">${initials}</text>
    </g></svg>`;
    const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    bustCache.set(id, url);
    return url;
  }
  const portrait = (key, shape = "base") => {
    const have = byKey[key]?.portraits || {};
    return have[shape] || have.base || drawnBust(key, shape);
  };

  // ------------------------------------------------------------ seats and layout
  function seat(keys) {
    const order = seats.map((s) => s.key);
    const want = order.filter((k) => keys.includes(k)).slice(0, MAX_TABLE);
    if (want.join() === st.table.join() && $(".seats", root).children.length) return;
    st.table = want;
    const list = want.map((k) => byKey[k]);
    $(".seats", root).innerHTML = list.map((s, i) => `
      <div class="seat" data-seat="${s.key}" style="--d:-${(i * 1.7) % 6}s" tabindex="0" role="button" aria-label="${esc(s.name)}, ${esc(s.pillar)}">
        <div class="think" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="bust" data-shape="base">${SHAPES.map((sh) => `<img class="${sh}" src="${portrait(s.key, sh)}" alt="" draggable="false">`).join("")}</div>
      </div>`).join("");
    $(".plates", root).innerHTML = list.map((s) => `
      <div class="nameplate" data-seat="${s.key}"><b>${esc(s.short === "Gary V" ? "Gary V" : s.name)}</b><small>${esc(s.pillar)}</small></div>`).join("");
    layout();
    startBlinking();
  }

  function layout() {
    const W = root.clientWidth;
    if (!W || !st.table.length) return;
    const narrow = matchMedia("(max-width: 820px)").matches;
    const H = narrow ? Math.round(W * 0.62) : root.clientHeight;
    const cx = W / 2, cy = H * (narrow ? 0.98 : 0.9), rx = W * 0.48, ry = H * (narrow ? 0.46 : 0.42);
    const t = $(".table", root);
    Object.assign(t.style, { left: `${cx - rx}px`, top: `${cy - ry}px`, width: `${rx * 2}px`, height: `${ry * 2}px` });
    const edge = (x) => cy - ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2));
    const n = st.table.length;
    const xs = n === 1 ? [0.5] : st.table.map((_, i) => 0.085 + (0.83 * i) / (n - 1));
    const fit = Math.min(1, 6 / Math.max(1, n - 1));
    st.geo = {};
    st.table.forEach((k, i) => {
      const x = W * xs[i];
      const d = ((x - cx) / rx) ** 2;
      const size = H * (narrow ? 0.5 + 0.08 * d : 0.37 + 0.07 * d) * fit;
      const bottom = edge(x) + size * 0.2;
      const el = $(`.seat[data-seat="${k}"]`, root);
      Object.assign(el.style, { left: `${x - size / 2}px`, top: `${bottom - size}px`, width: `${size}px`, height: `${size}px`, zIndex: 10 + Math.round(d * 10) });
      const pl = $(`.nameplate[data-seat="${k}"]`, root);
      pl.style.left = `${x}px`;
      pl.style.top = `${edge(x) + H * 0.01}px`;
      st.geo[k] = { x, head: bottom - size * 0.72, top: bottom - size * 0.9, size };
    });
    const c = $(".center", root);
    if (narrow) {
      root.style.paddingTop = `${H}px`;
      Object.assign(c.style, { left: "", width: "", top: "", height: "" });
    } else {
      root.style.paddingTop = "";
      const inner = (n > 2 ? st.table.slice(1, -1) : st.table).map((k) => $(`.nameplate[data-seat="${k}"]`, root));
      const top = Math.max(...inner.map((p) => p.offsetTop + p.offsetHeight / 2)) + H * 0.035;
      Object.assign(c.style, { left: `${W * 0.2}px`, width: `${W * 0.6}px`, top: `${top}px`, height: `${H - top - H * 0.09}px` });
    }
    if (st.speaking) moveSpot(st.speaking);
  }

  function moveSpot(key) {
    const g = st.geo[key]; const spot = $(".spot", root);
    if (!g) { spot.classList.remove("on"); return; }
    spot.style.left = `${g.x}px`;
    spot.style.top = `${g.head}px`;
    spot.style.width = spot.style.height = `${g.size * 1.9}px`;
    spot.classList.add("on");
  }

  // ------------------------------------------------------------ talking
  function shapesFor(word) {
    const out = [];
    for (const ch of word.toLowerCase()) {
      const s = "aeiáéíšžčćđ".includes(ch) ? "open" : "ouwy".includes(ch) ? "mid" : "mbpf".includes(ch) ? "base" : null;
      if (s && s !== out[out.length - 1]) out.push(s);
    }
    return out.length ? out : ["mid"];
  }
  const setShape = (key, shape) => { const b = $(`.seat[data-seat="${key}"] .bust`, root); if (b) b.dataset.shape = shape; };
  const thinking = (key, on) => { const el = $(`.seat[data-seat="${key}"]`, root); if (el) el.classList.toggle("thinking", on); };

  function setSpeaker(key) {
    st.speaking = key;
    $$(".seat", root).forEach((el) => el.classList.toggle("speaking", el.dataset.seat === key));
    $$(".nameplate", root).forEach((el) => el.classList.toggle("speaking", el.dataset.seat === key));
    const el = key && $(`.seat[data-seat="${key}"]`, root);
    if (el) { el.classList.remove("thinking"); el.style.transform = "scale(1.05)"; moveSpot(key); }
    else $(".spot", root).classList.remove("on");
    $$(".seat", root).forEach((s) => { if (s.dataset.seat !== key) s.style.transform = ""; });
  }

  function captionFor(who) {
    $(".plate", root).hidden = true;
    const c = $(".caption", root);
    c.hidden = false;
    c.style.animation = "none"; void c.offsetWidth; c.style.animation = "";
    const s = byKey[who];
    $(".cap-av", root).className = `cap-av${s ? "" : " chair"}`;
    $(".cap-av", root).innerHTML = s ? `<img src="${portrait(who)}" alt="">` : `<i></i><i></i><i></i>`;
    $(".cap-who", root).textContent = s ? s.name : "Voditelj";
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, st.fast ? 0 : ms / st.speed));

  function chairSays(text, { dots = false, tag = "" } = {}) {
    setSpeaker(null);
    captionFor(null);
    $(".cap-tag", root).textContent = tag;
    const p = $(".cap-text", root);
    p.className = "cap-text chair";
    p.innerHTML = esc(text) + (dots ? '<span class="dots"><i></i><i></i><i></i></span>' : "");
    $(".cap-sub", root).textContent = "";
  }

  async function speak(key, text, { tag = "", sub = "" } = {}) {
    setSpeaker(key);
    captionFor(key);
    $(".cap-tag", root).textContent = tag;
    $(".cap-sub", root).textContent = "";
    const p = $(".cap-text", root);
    p.className = "cap-text";
    const words = String(text).split(" ").filter(Boolean);
    p.innerHTML = words.map((w) => `<span class="w">${esc(w)}</span> `).join("");
    const spans = $$(".w", p);
    for (let i = 0; i < words.length; i++) {
      if (st.fast) break;
      const w = words[i];
      spans[i].classList.add("on");
      const shapes = shapesFor(w.replace(/[^a-zčćšžđ]/gi, ""));
      const dur = Math.max(170, w.length * 52);
      const per = dur / (shapes.length + 1);
      for (const sh of shapes) { setShape(key, sh); await sleep(per); }
      setShape(key, "base");
      await sleep(per + (/[.!?]["”)]?$/.test(w) ? 340 : /[,;:]$/.test(w) ? 170 : 25));
    }
    spans.forEach((s) => s.classList.add("on"));
    setShape(key, "base");
    $(".cap-sub", root).innerHTML = sub;
    await sleep(st.fast ? 0 : 1100);
  }

  function plate(html) {
    setSpeaker(null);
    $(".caption", root).hidden = true;
    const pl = $(".plate", root);
    pl.innerHTML = html;
    pl.hidden = false;
  }

  const blinking = new Set();
  function startBlinking() {
    const blink = (key) => {
      const b = $(`.seat[data-seat="${key}"] .bust`, root);
      if (b && b.dataset.shape === "base") {
        b.dataset.shape = "blink";
        setTimeout(() => { if (b.dataset.shape === "blink") b.dataset.shape = "base"; }, 130);
      }
      setTimeout(() => blink(key), 2400 + Math.random() * 4200);
    };
    st.table.filter((k) => !blinking.has(k)).forEach((k, i) => { blinking.add(k); setTimeout(() => blink(k), 600 + i * 530); });
  }

  function live(on) { root.classList.toggle("live", on); }
  function setSpeed(x) { st.speed = x; }
  function skip() { st.fast = true; }
  function resume() { st.fast = false; }

  root.addEventListener("click", (e) => {
    const el = e.target.closest("[data-seat]");
    if (el && onSeatClick) onSeatClick(el.dataset.seat);
  });
  new ResizeObserver(() => layout()).observe(root);

  return { seat, layout, speak, chairSays, plate, thinking, setSpeaker, live, setSpeed, skip, resume, portrait, byKey, get speaking() { return st.speaking; }, get fast() { return st.fast; } };
}
