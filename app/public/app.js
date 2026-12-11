// opravd.ai: the loop. Idea → assumptions ranked by risk → roast the riskiest → a test in your
// language → locked until real evidence is uploaded → traffic light → next riskiest assumption.
// The AI extracts, asks, designs and tags. It never turns a light green; only evidence does.
import { createStage } from "./stage.js";
import { createOffice } from "./office.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const STEPS = ["idea", "clarify", "board", "room", "assumptions", "roast", "test", "locked", "light"];
const RUNG_LABEL = { compliment: "kompliment", story: "priča iz prošlosti", workaround: "postojeće zaobilaženje", money_spent: "već potrošen novac", commitment: "obveza: termin, polog ili uplata" };
const STORE = "roastroom:state:v1";

const SAMPLES = [
  {
    label: "opravd.ai (ovaj alat)", showcase: true,
    text: "opravd.ai: web alat za studente i mlade u Hrvatskoj koji imaju poslovnu ideju. AI rastavi ideju na pretpostavke, postavlja neugodna pitanja o najrizičnijoj i generira test (npr. 5 razgovora s potencijalnim kupcima) na hrvatskom. Korisnik ne može dalje dok ne učita stvarne dokaze: bilješke s razgovora ili CSV iz ankete. Semafor pokazuje što je još neprovjereno. Danas ti ljudi ideju provjeravaju tako da pitaju prijatelje i ChatGPT. Kupci bi mogli biti fakulteti i studentski inkubatori koji plaćaju licencu, ili sami studenti.",
  },
  {
    label: "Cimer kojem vjeruješ",
    text: "Studenti u Zagrebu koji žive u podstanarstvu teško nalaze cimera kojem vjeruju. Danas pitaju po Facebook grupama i Njuškalu, bez ikakve provjere. Napravio bih aplikaciju gdje se ljudi verificiraju preko fakultetskog maila i ocjenjuju kao cimeri. Zaradu vidim u naplati 5 € za verificirani profil.",
  },
  {
    label: "Domaći ručak za studente",
    text: "Studenti koji nemaju X-icu ili žive daleko od menze jedu loše i skupo. Mame i bake iz kvarta kuhaju viškove. Platforma koja spaja kuharice iz susjedstva i studente za dostavu ručka po 4 €, s pretplatom na tjedan.",
  },
];

const SEAT_HR = {
  bezos: ["Strategija i odluke", "Je li ovo prava oklada i koliko je reverzibilna?"],
  graham: ["Proizvod i startupi", "Žele li ljudi ovo stvarno i raste li?"],
  hormozi: ["Ponuda, cijena i prodaja", "Hoće li ljudi platiti, koliko i kako zatvaramo prodaju?"],
  garyvee: ["Marketing i pažnja", "Odakle dolazi pažnja i je li podcijenjena?"],
  martell: ["Ljudi, zapošljavanje i vrijeme osnivača", "Tko ovo radi i koliko košta tvoj kalendar?"],
  wickman: ["Operacije i skaliranje", "Može li posao raditi bez tebe koji ga držiš na okupu?"],
  buffett: ["Novac i kapital", "Što ovo radi novcu, riziku i dugoročnoj vrijednosti?"],
  naval: ["Poluga i bogatstvo", "Gradi li ovo polugu i vlasništvo ili samo iznajmljuje tvoje vrijeme?"],
  sanchez: ["Kupnja i vođenje malih firmi", "Trebaš li ovo graditi ili kupiti nešto što već radi?"],
  blakely: ["Potrošački proizvod i brend od nule", "Hoće li ga kupci voljeti toliko da ga prodaju umjesto tebe, bez vanjskog novca?"],
  leila: ["Vodstvo i skaliranje timova", "Mogu li tvoj tim i tvoje vodstvo ovo iznijeti i tko se mora promijeniti?"],
  musk: ["Prvi principi i brzina izvedbe", "Koje je pravo ograničenje i možemo li izbaciti korake i napraviti brže?"],
};
const TYPE_LABEL = { problem: "problem", customer: "kupac", pay: "spremnost platiti", channel: "kanal", feasibility: "izvedivost", other: "ostalo" };
const KIND_LABEL = { interviews: "Razgovori o prošlom ponašanju", preorder: "Prednarudžbe ili polog", landing: "Prijave na landing stranicu", survey: "Anketa" };
const STRENGTH_LABEL = { 4: "najjači test", 3: "jak test", 2: "slab test", 1: "najslabiji test" };
const VERDICT = { potvrdjeno: ["Potvrđeno", "green"], opovrgnuto: ["Opovrgnuto", "violet"], nejasno: ["Nejasno", "amber"] };
const STATUS = { untested: ["Neprovjereno", "red"], unclear: ["Slab ili nejasan dokaz", "amber"], proven: ["Potvrđeno dokazima", "green"], refuted: ["Opovrgnuto", "violet"] };
const FIELD_LABEL = { customer: "tko", today: "danas", pay: "tko plaća", done: "što si već napravio", trigger: "okidač" };
const BRIEF_HEAD = { hr: "Dodatno, odgovori osnivača na pitanja prije panela:", en: "In addition, the founder's answers to the questions asked before the panel:" };
const BUSY = {
  clarify: ["Čitam ideju…", "Najviše 3 pitanja o onome što panelu još nedostaje."],
  assumptions: ["Rastavljam ideju na pretpostavke…", "Tražim na čemu ideja stoji ili pada, pa rangiram po riziku."],
  questions: ["Slažem pitanja…", "Pitanja o onome što se već dogodilo, ne o onome što bi moglo."],
  test: ["Biram najjači test koji možeš napraviti u tjedan dana…", "Kriterij prolaza zapisujemo prije testa, ne poslije."],
  evaluate: ["Čitam dokaze…", "Svaki zaključak dobiva oznaku: podatak, AI procjena ili dokaz."],
  board: ["Voditelj bira panel za tvoju ideju…", "Tko ima pravu leću za ovog kupca, ovu naplatu i ovaj kanal."],
};

const fresh = () => ({
  id: null, lang: "hr", idea: "", title: "", oneLiner: "", customer: "",
  assumptions: [], current: null, rounds: {}, log: [], step: "idea", show: 3, updated: null, config: null,
  takes: [], councilId: null, board: [], recommended: [],
  brief: "", clarify: null, // brief = the idea plus the founder's answers to the pre-panel questions; what the room reads
});
let state = fresh();
let config = { runner: "demo", langs: [{ code: "hr", label: "Hrvatski" }] };
let seats = [], board = [], stage = null, office = null, es = null;
let ready = false; // the founder clicked "Spreman sam": the office listens and the form is out
const short = (k) => stage?.byKey[k]?.short || k;
const face = (k) => (stage ? `<img src="${stage.portrait(k)}" alt="${esc(short(k))}" title="${esc(stage.byKey[k]?.name || k)}">` : "");
const briefed = () => state.brief || state.idea; // what every generation step reads

// ------------------------------------------------------------- boot
async function boot() {
  try {
    config = await fetch("/api/roast/config").then((r) => r.json());
  } catch { /* the UI still works for reading a saved session */ }
  const badge = $("#runner") || document.createElement("span"); // the runner badge is not shown any more
  const names = { api: `Claude · ${config.model || ""}`.trim(), cli: `Claude Code · ${config.model || ""}`.trim(), demo: "Demo način" };
  badge.textContent = names[config.runner] || "Demo način";
  badge.className = `runner ${config.runner === "demo" ? "demo" : "api"}`;
  badge.title = config.runner === "api" ? "Sadržaj generira Claude preko API-ja."
    : config.runner === "cli" ? "Sadržaj generira Claude kroz Claude Code na ovom računalu, na tvoj plan."
    : "Nema API ključa ni Claude Codea: sadržaj je proceduralni demo iz baze znanja.";
  const langSel = $("#lang");
  langSel.innerHTML = (config.langs || []).map((l) => `<option value="${esc(l.code)}">${esc(l.label)}</option>`).join("");
  try {
    const r = await fetch("/api/seats").then((x) => x.json());
    seats = (r.seats || []).map((x) => (SEAT_HR[x.key] ? { ...x, pillar: SEAT_HR[x.key][0], question: SEAT_HR[x.key][1] } : x));
    board = (config.board || r.board?.default || []).filter((k) => seats.some((s) => s.key === k));
    if (!board.length) board = seats.slice(0, 7).map((s) => s.key);
    const defBtn = document.querySelector('[data-pick="default"]'); if (defBtn) defBtn.textContent = `Zadani (${board.length})`;
  } catch { seats = []; board = []; }
  stage = createStage($("#stage"), { seats });
  office = createOffice($("#office"), { seats, portrait: stage.portrait, onPersonClick: showSeat });
  office.setPeople(board.length ? board : seats.slice(0, 9).map((s) => s.key));
  renderRoster();
  load();
  langSel.value = state.lang;
  renderSamples();
  bind();
  render();
  // a reload in the middle of the discussion picks the stream back up (the server replays it)
  if (state.councilId && !state.assumptions.length && seats.length) attachCouncil(state.councilId);
}

function load() {
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) state = { ...fresh(), ...JSON.parse(raw) };
  } catch { state = fresh(); }
}

let saveTimer = null;
function save() {
  state.updated = new Date().toISOString();
  try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* private mode */ }
  clearTimeout(saveTimer);
  if (!state.assumptions.length) return;
  saveTimer = setTimeout(async () => {
    try {
      const r = await fetch("/api/roast/sessions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: state.id, state }) }).then((x) => x.json());
      if (r.id && r.id !== state.id) { state.id = r.id; localStorage.setItem(STORE, JSON.stringify(state)); }
    } catch { /* offline is fine; localStorage has it */ }
  }, 800);
}

// ------------------------------------------------------------- api
async function api(path, body, busyKey) {
  showBusy(busyKey);
  try {
    const r = await fetch(`/api/roast/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `Greška ${r.status}`);
    return j;
  } finally {
    await hideBusy();
  }
}
// The wait is filled with what the room has already said: the assumption on the table, who raised it,
// the founder's own answers, the pre-registered criterion. Cards rotate; nothing new is claimed here.
let busyTimer = null, busyAt = 0;
function showBusy(key) {
  const [t, s] = BUSY[key] || ["Radim…", ""];
  $("#busyText").textContent = t;
  $("#busySub").textContent = s;
  const cards = recapCards(key);
  const box = $("#busyRecap");
  clearInterval(busyTimer); busyTimer = null;
  box.hidden = !cards.length;
  box.innerHTML = "";
  if (cards.length) {
    let i = 0;
    const show = () => { const k = i % cards.length; box.innerHTML = cards[k] + (cards.length > 1 ? `<div class="rdots">${cards.map((_, j) => `<i class="${j === k ? "on" : ""}"></i>`).join("")}</div>` : ""); i++; };
    show();
    if (cards.length > 1) busyTimer = setInterval(show, 3400);
  }
  busyAt = Date.now();
  $("#busy").hidden = false;
}
async function hideBusy() {
  const left = ($("#busyRecap").hidden ? 0 : 1400) - (Date.now() - busyAt); // a recap that just appeared stays long enough to be read
  if (left > 0) await wait(left);
  clearInterval(busyTimer); busyTimer = null;
  $("#busy").hidden = true;
}
const cut = (s, n) => { const t = String(s || "").replace(/\s+/g, " ").trim(); return t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…"; };
function recapCards(key) {
  if (!["questions", "test", "evaluate"].includes(key)) return []; // the first steps have nothing to recap yet
  const a = curA(); const r = a ? round(a.id) : null;
  const cards = [];
  const card = (label, html) => cards.push(`<div class="recap"><span class="eyebrow">${esc(label)}</span>${html}</div>`);
  const who = (k) => `<div class="rwho">${face(k)}<span>${esc(short(k))}</span></div>`;
  if (a) {
    card(`Na stolu · rizik ${a.risk}`, `<p class="strong">${esc(a.text)}</p>${a.why ? `<small>${esc(cut(a.why, 140))}</small>` : ""}`);
    if (a.quote?.text && stage?.byKey[a.quote.seat]) card("Tko ju je digao", `${who(a.quote.seat)}<p>„${esc(cut(a.quote.text, 200))}”</p>`);
  }
  if (key === "evaluate" && r?.test) {
    card("Kriterij prolaza, zapisan prije testa", `<p class="strong">${esc(r.test.criterion)}</p>`);
    card("Test", `<p>${esc(KIND_LABEL[r.test.kind] || r.test.kind)} · ${esc(String(r.test.sample))} ljudi · ${esc(String(r.test.deadlineDays))} dana</p><small>Zeleno pale samo dokazi koji prođu kriterij. Ne ja.</small>`);
    for (const k of (r.known || []).slice(0, 3)) card("Što tvoji odgovori pokazuju", `<p>${tag(k.tag)}${esc(cut(k.text, 160))}</p>`);
  }
  if (key === "test") for (const x of (r?.answers || []).filter((x) => x.a).slice(0, 3)) card("Tvoj odgovor", `<small>${esc(cut(x.q, 110))}</small><p>„${esc(cut(x.a, 160))}”</p>`);
  const mine = new Set(a?.seats || []); // the seats behind this assumption speak first
  [...state.takes].filter((t) => stage?.byKey[t.seat]).sort((x, y) => Number(mine.has(y.seat)) - Number(mine.has(x.seat))).slice(0, key === "evaluate" ? 2 : 4)
    .forEach((t) => card("Panel je rekao", `${who(t.seat)}<p>${esc(cut(t.text, 200))}</p>`));
  if (key !== "evaluate" && state.assumptions.length > 1) card("Rangirano po riziku", `<ol class="rlist">${byRisk(state.assumptions).slice(0, 3).map((x) => `<li><span class="st ${STATUS[x.status][1]}">${esc(String(x.risk))}</span><span>${esc(cut(x.text, 90))}</span></li>`).join("")}</ol>`);
  for (const e of state.log.slice(0, 2)) card("Dnevnik dokaza", `<p>${esc(cut(aById(e.aid)?.text || "", 90))}</p><small>${esc(VERDICT[e.verdict]?.[0] || "")} · ${esc(KIND_LABEL[e.kind] || e.kind)} · snaga ${esc(String(e.strength))}/4</small>`);
  return cards;
}

// ------------------------------------------------------------- helpers
const byRisk = (list) => [...list].sort((a, b) => b.risk - a.risk || a.id.localeCompare(b.id));
const aById = (id) => state.assumptions.find((a) => a.id === id);
const round = (id) => (state.rounds[id] ||= { questions: null, answers: [], known: null, test: null, evidence: { text: "", files: [] }, result: null });
const curA = () => aById(state.current);
const dots = (n) => `<span class="dots">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</span>`;
const bars = (n) => `<span class="bars ${n <= 2 ? "weak" : ""}">${[1, 2, 3, 4].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</span>`;
const pill = (status, extra = "") => `<span class="st ${STATUS[status][1]} ${extra}">${STATUS[status][0]}</span>`;
const tagOf = (t) => ({ podatak: ["t-data", "Podatak"], ai_procjena: ["t-ai", "AI procjena"], dokaz: ["t-proof", "Dokaz"], pretpostavka: ["t-assume", "Pretpostavka"] }[t] || ["t-verify", t]);
const tag = (t) => { const [c, l] = tagOf(t); return `<span class="tag ${c}">${esc(l)}</span>`; };
const nextUntested = () => byRisk(state.assumptions).find((a) => a.status === "untested") || byRisk(state.assumptions).find((a) => a.status === "unclear") || null;
const progress = () => {
  const c = { untested: 0, unclear: 0, proven: 0, refuted: 0 };
  for (const a of state.assumptions) c[a.status] = (c[a.status] || 0) + 1;
  return c;
};

function toast(msg, err = false) {
  const t = $("#toast");
  t.textContent = msg;
  t.className = `toast ${err ? "err" : ""}`;
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (t.hidden = true), err ? 6000 : 3200);
}

// ------------------------------------------------------------- navigation
function furthest() {
  // how far the loop is unlocked for the current assumption
  if (!state.assumptions.length) return 0;
  const a = curA();
  if (!a) return 1;
  const r = round(a.id);
  if (r.result) return 5;
  if (r.test) return 4;
  if (r.questions) return 2;
  return 1;
}

function go(step) {
  state.step = step;
  const rail = step === "room" || step === "board" ? "assumptions" : step === "clarify" ? "idea" : step; // picking the board and the room are how step 2 gets made; the pre-panel questions are still step 1
  STEPS.forEach((s) => { const v = $(`#v-${s}`); if (v) v.hidden = s !== step; });
  const f = furthest();
  $$("#loop li").forEach((li, i) => {
    const s = li.dataset.step;
    li.classList.toggle("active", s === rail);
    li.classList.toggle("done", i <= f && s !== rail);
    li.classList.toggle("locked", i > f);
    li.setAttribute("aria-current", s === rail ? "step" : "false");
  });
  if (step === "room") requestAnimationFrame(() => stage?.layout());
  if (step === "idea") office?.start(); else office?.stop();
  $("#work").scrollIntoView({ block: "start", behavior: "smooth" });
  save();
}

function render() {
  renderPanel();
  if (state.step === "room" && !state.councilId) state.step = state.assumptions.length ? "assumptions" : "idea";
  if (state.step === "board" && (!state.idea || !seats.length)) state.step = "idea";
  if (state.step === "clarify" && !(state.idea && state.clarify?.questions?.length)) state.step = "idea";
  const step = state.step;
  if (step === "clarify") renderClarify();
  if (step === "board") renderBoard();
  if (step === "assumptions") renderAssumptions();
  if (step === "roast") renderRoast();
  if (step === "test") renderTest();
  if (step === "locked") renderLocked();
  if (step === "light") renderLight();
  if (step === "idea") renderIdea();
  go(step);
}

// ------------------------------------------------------------- step 1: idea
// The homepage is the office. Nobody listens until the founder says they are ready; an idea
// that is already written (coming back from the board, a saved session) opens straight to the form.
function renderIdea() {
  $("#ideaText").value = state.idea || "";
  const has = seats.length > 0;
  $("#office").hidden = !has;
  $("#rosterLine").hidden = !has;
  setListening(has ? ready || Boolean(state.idea) : true, { focus: false });
}

function setListening(on, { focus = true } = {}) {
  ready = on;
  $("#ideaForm").hidden = !on;
  $("#officeCta").hidden = on;
  office?.listen(on);
  const n = office ? Math.min(9, (board.length || seats.length)) : 0;
  $("#ideaH1").textContent = on ? "Slušaju. Koju ideju provjeravamo?" : "Panel je u uredu.";
  $("#ideaP").textContent = on
    ? "Tko ima problem, kako ga danas rješava, što nudiš, tko plaća. Ne mora biti uredno."
    : `${n ? `${n} savjetnika` : "Savjetnici"} čeka. Kad si spreman, slušaju samo tebe.`;
  if (on && focus) setTimeout(() => $("#ideaText").focus({ preventScroll: true }), 400);
}

function renderSamples() {
  $("#samples").innerHTML = SAMPLES.map((s, i) => `<button type="button" data-i="${i}" class="${s.showcase ? "showcase" : ""}">${esc(s.label)}</button>`).join("");
}

async function onIdea(e) {
  e.preventDefault();
  const idea = $("#ideaText").value.trim();
  if (idea.length < 20) return toast("Napiši bar dvije rečenice: tko, koji problem, što nudiš.", true);
  if (state.assumptions.length && idea !== state.idea) {
    // a new idea starts a new session; the old one stays saved on the server
    const lang = state.lang;
    state = { ...fresh(), lang };
  }
  state.idea = idea;
  state.assumptions = []; state.current = null; state.rounds = {}; state.log = []; state.id = null; state.takes = []; state.councilId = null;
  state.brief = "";
  if (state.clarify?.idea !== idea) state.clarify = null; // same text, same questions: no second call
  renderPanel(); // the previous idea's takes leave the side panel
  if (!seats.length) return legacyAssumptions(); // no roster on this machine: skip the room
  openClarify();
}

// ------------------------------------------------------------- step 1⅓: up to three questions before the panel
// The AI asks only about what the idea text leaves out (who exactly, what they do today, who pays, what
// has been done). The founder's answers are appended to the idea as the brief the room reads; the AI never
// rewrites the idea in the founder's name.
async function openClarify() {
  if (!state.clarify) {
    try {
      const r = await api("clarify", { idea: state.idea, lang: state.lang }, "clarify");
      state.clarify = { idea: state.idea, questions: (r.questions || []).filter((q) => q?.q), answers: [] };
    } catch (err) { toast(err.message, true); state.clarify = { idea: state.idea, questions: [], answers: [] }; }
  }
  if (!state.clarify.questions.length) { state.brief = ""; return openBoard(); } // the text already says enough
  renderClarify(); go("clarify");
}

function renderClarify() {
  const c = state.clarify; if (!c) return;
  const qs = c.questions, n = qs.length;
  $("#cTitle").textContent = n === 1 ? "Jedna stvar prije panela." : n === 2 ? "Dvije stvari prije panela." : "Tri stvari prije panela.";
  $("#clarifyForm").innerHTML = qs.map((q, i) => {
    const ans = c.answers[i] || {};
    const opts = (q.options || []).slice(0, 4);
    const other = ans.pick === "other" || !opts.length;
    return `
    <div class="q ${ans.a ? "done" : ""}" data-i="${i}">
      <div class="qtop"><span class="qn">${i + 1} / ${n}</span>${FIELD_LABEL[q.field] ? `<span class="qfield">${esc(FIELD_LABEL[q.field])}</span>` : ""}</div>
      <div class="qt">${esc(q.q)}</div>
      ${opts.length ? `<div class="opts" role="group" aria-label="Odgovori">
        ${opts.map((o, j) => `<button type="button" class="opt ${ans.pick === j ? "on" : ""}" data-i="${i}" data-opt="${j}">${esc(o)}</button>`).join("")}
        <button type="button" class="opt other ${ans.pick === "other" ? "on" : ""}" data-i="${i}" data-opt="other">Drugo…</button>
      </div>` : ""}
      <textarea data-i="${i}" rows="2" placeholder="Svojim riječima: tko, što, koliko…" ${other ? "" : "hidden"}>${other ? esc(ans.a || "") : ""}</textarea>
    </div>`;
  }).join("");
  const done = c.answers.filter((x) => x?.a).length;
  $("#clarifyGo").textContent = done ? `Pošalji panelu (${done}/${n})` : "Pošalji panelu";
}

function pickClarify(i, opt) {
  const c = state.clarify; if (!c) return;
  const q = c.questions[i]; if (!q) return;
  const ans = c.answers[i] || (c.answers[i] = { a: "" });
  if (opt === "other") { ans.pick = "other"; ans.a = ""; renderClarify(); $(`#clarifyForm textarea[data-i="${i}"]`)?.focus(); return; }
  ans.pick = Number(opt); ans.a = (q.options || [])[ans.pick] || "";
  renderClarify(); save();
}

/** The idea as typed, then the founder's own answers. Nothing is paraphrased. */
function buildBrief() {
  const c = state.clarify; if (!c) return "";
  const lines = c.questions.map((q, i) => ({ q: q.q, a: String(c.answers[i]?.a || "").trim() })).filter((x) => x.a);
  if (!lines.length) return "";
  const head = BRIEF_HEAD[state.lang] || (["sr", "bs"].includes(state.lang) ? BRIEF_HEAD.hr : BRIEF_HEAD.en);
  return `${state.idea}\n\n${head}\n${lines.map((x) => `- ${x.q} ${x.a}`).join("\n")}`.slice(0, 8000);
}

function onClarifyGo(skip = false) {
  const c = state.clarify;
  if (c && !skip) $$("#clarifyForm textarea").forEach((t) => { const i = Number(t.dataset.i); const x = c.answers[i] || (c.answers[i] = { a: "" }); if (x.pick === "other" || x.pick === undefined) x.a = t.value.trim(); });
  state.brief = skip ? "" : buildBrief();
  save();
  openBoard();
}

// ------------------------------------------------------------- step 1½: who sits at the table
async function openBoard() {
  try {
    const r = await api("board", { idea: briefed(), lang: state.lang }, "board");
    state.recommended = (r.recommended || []).filter((x) => seats.some((s) => s.key === x.seat));
    state.board = state.recommended.length ? state.recommended.map((x) => x.seat) : board.slice();
  } catch (err) {
    toast(err.message, true);
    state.recommended = []; state.board = board.slice();
  }
  renderBoard(); go("board");
}

function renderBoard() {
  const why = Object.fromEntries((state.recommended || []).map((x) => [x.seat, x.why]));
  const on = new Set(state.board || []);
  const bcard = (s) => `
    <label class="bcard ${on.has(s.key) ? "on" : "off"}" data-seat="${s.key}">
      <img src="${stage.portrait(s.key)}" alt="">
      <span><b>${esc(s.name)}</b><small>${esc(s.pillar)}</small><span class="bq">${esc(s.question || "")}</span>${why[s.key] ? `<span class="bw">${esc(why[s.key])}</span>` : ""}</span>
      <input type="checkbox" ${on.has(s.key) ? "checked" : ""} aria-label="${esc(s.name)}">
    </label>`;
  $("#bgrid").innerHTML = seatGroups(seats).map(([c, list]) => `<h4 class="bgroup">${esc(COUNTRY_LABEL[c] || c)}<small>${list.length}</small></h4>` + list.map(bcard).join("")).join("");
  const n = on.size;
  const c = $("#boardCount");
  c.textContent = `${n}/9 za stolom`;
  c.classList.toggle("max", n >= 9);
  $("#boardGo").disabled = n < 3 || n > 9;
  $("#boardGo").textContent = n < 3 ? "Odaberi bar 3" : `Pokreni raspravu (${n})`;
}

function toggleSeat(key, force) {
  const on = new Set(state.board || []);
  const want = force ?? !on.has(key);
  if (want && on.size >= 9) { toast("Najviše 9 za stolom. Makni nekoga prvo.", true); renderBoard(); return; }
  if (want) on.add(key); else on.delete(key);
  state.board = seats.map((s) => s.key).filter((k) => on.has(k)); // keep roster order
  renderBoard(); save();
}

async function startCouncil() {
  const chosen = state.board?.length ? state.board : board;
  try {
    const r = await fetch("/api/roast/council", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idea: briefed(), lang: state.lang, seats: chosen }) })
      .then(async (x) => { const j = await x.json().catch(() => ({})); if (!x.ok) throw new Error(j.error || `Greška ${x.status}`); return j; });
    state.councilId = r.id;
    save();
    attachCouncil(r.id);
  } catch (err) { toast(err.message, true); }
}

// Without the panel (no roster, or the stream failed): the plain assumptions call.
async function legacyAssumptions() {
  try {
    const r = await api("assumptions", { idea: briefed(), lang: state.lang }, "assumptions");
    applyAssumptions(r);
    renderAssumptions(); renderPanel(); go("assumptions");
  } catch (err) { toast(err.message, true); }
}

function applyAssumptions(r) {
  state.title = r.title; state.oneLiner = r.oneLiner; state.customer = r.customer;
  state.assumptions = byRisk(r.assumptions).map((a) => ({ ...a, status: "untested" }));
  if (Array.isArray(r.takes) && r.takes.length) state.takes = r.takes;
  state.councilId = null;
}

// ------------------------------------------------------------- the room: the panel discusses the idea over SSE
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function toAssumptions() { renderAssumptions(); renderPanel(); go("assumptions"); }

function attachCouncil(id) {
  go("room");
  const table = state.board?.length ? state.board : board;
  stage.seat(table); stage.live(true); stage.resume();
  requestAnimationFrame(() => stage.layout());
  stage.chairSays("Panel čita ideju", { dots: true, tag: "uživo" });
  const pulse = document.querySelector(".room-head .pulse");
  pulse.classList.add("on"); pulse.lastChild.textContent = "Uživo";
  table.forEach((k) => stage.thinking(k, true));
  state.takes = [];
  const queue = [];
  let playing = false, done = false, got = false;
  if (es) es.close();
  es = new EventSource(`/api/roast/council/${encodeURIComponent(id)}`);
  es.onmessage = (m) => { let ev; try { ev = JSON.parse(m.data); } catch { return; } queue.push(ev); pump(); };
  es.onerror = () => {
    if (done || got) return;
    es?.close(); es = null;
    toast("Panel se nije javio. Nastavljam bez rasprave.", true);
    legacyAssumptions();
  };
  async function pump() {
    if (playing) return;
    playing = true;
    while (queue.length) {
      const ev = queue.shift();
      $("#queueInfo").textContent = queue.length ? `još ${queue.length}` : "";
      if (ev.type === "phase") stage.chairSays(ev.label, { dots: true, tag: "uživo" });
      else if (ev.type === "board" && Array.isArray(ev.seats) && ev.seats.length) {
        state.board = ev.seats.filter((k) => stage.byKey[k]);
        stage.seat(state.board); state.board.forEach((k) => stage.thinking(k, true));
        requestAnimationFrame(() => stage.layout());
      }
      else if (ev.type === "seat_start") stage.thinking(ev.seat, true);
      else if (ev.type === "seat") {
        got = true;
        state.takes.push({ seat: ev.seat, text: ev.text });
        renderPanel();
        await stage.speak(ev.seat, ev.text, { tag: stage.byKey[ev.seat]?.pillar || "", sub: ev.assumption?.text ? `Napao bih: ${esc(ev.assumption.text)}` : "" });
      } else if (ev.type === "chair") {
        got = true;
        stage.chairSays(ev.text, { tag: "voditelj" });
        await wait(stage.fast ? 0 : 1800);
      } else if (ev.type === "assumptions") {
        got = true; done = true;
        applyAssumptions(ev);
        save();
        const top = byRisk(state.assumptions)[0];
        stage.plate(`<p>Panel je složio ${state.assumptions.length} pretpostavki, rangiranih po riziku.<br>Najrizičnija: „${esc(top?.text || "")}”</p><div class="row"><button class="primary" type="button" id="toAssumptions">Vidi pretpostavke</button></div>`);
        $("#toAssumptions")?.addEventListener("click", toAssumptions);
        if (stage.fast) toAssumptions();
      } else if (ev.type === "error") {
        toast(ev.error || "Greška u panelu.", true);
        if (!done) { done = true; legacyAssumptions(); }
      } else if (ev.type === "end") {
        es?.close(); es = null;
        pulse.classList.remove("on"); pulse.lastChild.textContent = "Rasprava završena";
        if (!done) { done = true; if (!state.assumptions.length) legacyAssumptions(); }
      }
    }
    playing = false;
  }
}

// ------------------------------------------------------------- step 2: assumptions
function renderAssumptions() {
  $("#aTitle").textContent = state.title || "Pretpostavke";
  $("#aOneLiner").textContent = state.oneLiner ? `${state.oneLiner}${state.customer ? ` Kupac: ${state.customer}.` : ""}` : "";
  $$(".seg button").forEach((b) => b.setAttribute("aria-pressed", String(String(b.dataset.show) === String(state.show))));
  const list = byRisk(state.assumptions);
  const shown = state.show === "all" ? list : list.slice(0, 3);
  $("#alist").innerHTML = shown.map((a, i) => `
    <li class="acard ${i === 0 ? "top" : ""}" data-id="${a.id}">
      <div class="rank">${i + 1}<small>RIZIK ${a.risk}</small></div>
      <div class="body">
        <div class="text">${esc(a.text)}</div>
        <div class="why">${esc(a.why)}</div>
        ${a.seats?.length ? `<div class="quote"><span class="faces">${a.seats.map(face).join("")}</span> ${a.quote?.text ? `<b>${esc(short(a.quote.seat))}:</b> „${esc(a.quote.text)}”` : esc(a.seats.map(short).join(", "))}</div>` : ""}
        <div class="meta"><span class="type">${esc(TYPE_LABEL[a.type] || a.type)}</span>${pill(a.status)}${a.rules?.length ? `<span class="rules">${a.rules.map((x) => `<span class="rule">${esc(x)}</span>`).join("")}</span>` : ""}</div>
      </div>
      <div class="side">
        <div class="risk">
          <div class="row"><span>utjecaj</span>${dots(a.impact)}</div>
          <div class="row"><span>nesigurnost</span>${dots(a.uncertainty)}</div>
        </div>
        <button class="ghost small" type="button" data-roast="${a.id}">${a.status === "untested" ? "Provjeri ovu" : "Provjeri ponovno"}</button>
      </div>
    </li>`).join("");
  const n = nextUntested();
  $("#roastTop").disabled = !n;
  $("#roastTop").textContent = n ? (n.status === "untested" ? "Kreni na najrizičniju" : "Pojačaj najslabiji dokaz") : "Sve je provjereno";
}

async function startRound(id) {
  const a = aById(id);
  if (!a) return;
  state.current = id;
  const r = round(id);
  if (!r.questions) {
    try {
      const j = await api("questions", { idea: briefed(), assumption: a, lang: state.lang, council: { takes: state.takes }, board }, "questions");
      r.questions = j.questions;
      r.answers = j.questions.map((q) => ({ ...q, a: "" })); // the grader wants the question's rule, eval, roast and lesson back
    } catch (err) { return toast(err.message, true); }
  }
  renderRoast(); renderPanel(); go("roast");
}

// ------------------------------------------------------------- step 3: roast
function renderRoast() {
  const a = curA(); if (!a) return;
  const r = round(a.id);
  const qs = r.questions || [];
  $("#rTitle").textContent = `Problemi: ${TYPE_LABEL[a.type] || "pretpostavka"} #${byRisk(state.assumptions).indexOf(a) + 1}`;
  $("#rAssumption").textContent = a.text;
  // one question at a time: the next one opens once this one has an answer (a picked option or "Drugo")
  const answered = qs.map((q, i) => Boolean(r.answers[i]?.a) || r.answers[i]?.pick === "other");
  const firstOpen = answered.indexOf(false);
  const visible = firstOpen < 0 ? qs.length : firstOpen + 1;
  const done = answered.filter(Boolean).length;
  const hasOptions = qs.some((q) => q.options?.length);
  $("#roastForm").innerHTML = `<div class="qprogress"><span>${done} od ${qs.length}</span><i style="--p:${qs.length ? (100 * done) / qs.length : 0}%"></i></div>` + qs.map((q, i) => {
    const ans = r.answers[i] || {};
    const other = ans.pick === "other" || !hasOptions;
    const opts = (q.options || []).slice(0, 4);
    return `
    <div class="q ${i >= visible ? "later" : ""} ${answered[i] ? "done" : ""}" data-i="${i}">
      <div class="qtop"><span class="qn">${i + 1} / ${qs.length}</span>${q.seat && stage?.byKey[q.seat] ? `<span class="who">${face(q.seat)}<span>pita <b>${esc(short(q.seat))}</b></span></span>` : ""}</div>
      <div class="qt">${esc(q.q)}</div>
      ${opts.length ? `<div class="opts" role="group" aria-label="Odgovori">
        ${opts.map((o, j) => `<button type="button" class="opt ${ans.pick === j ? "on" : ""}" data-i="${i}" data-opt="${j}">${esc(o)}</button>`).join("")}
        <button type="button" class="opt other ${ans.pick === "other" ? "on" : ""}" data-i="${i}" data-opt="other">Drugo…</button>
      </div>` : ""}
      <textarea data-i="${i}" rows="2" placeholder="Svojim riječima: kad, tko, koliko…" ${other ? "" : "hidden"}>${other ? esc(ans.a || "") : ""}</textarea>
    </div>`;
  }).join("");
}

function pickAnswer(i, opt) {
  const a = curA(); if (!a) return;
  const r = round(a.id);
  const q = (r.questions || [])[i]; if (!q) return;
  const ans = r.answers[i] || (r.answers[i] = { ...q, a: "" });
  if (opt === "other") { ans.pick = "other"; ans.a = ""; renderRoast(); $(`#roastForm textarea[data-i="${i}"]`)?.focus(); return; }
  ans.pick = Number(opt); ans.a = (q.options || [])[ans.pick] || "";
  renderRoast(); save();
  $(`#roastForm .q[data-i="${i + 1}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
}

async function onRoastGo() {
  const a = curA(); if (!a) return;
  const r = round(a.id);
  $$("#roastForm textarea").forEach((t) => { const x = r.answers[Number(t.dataset.i)]; if (x && (x.pick === "other" || x.pick === undefined)) x.a = t.value.trim(); });
  if (!r.answers.some((x) => x.a)) return toast("Odgovori bar na jedno pitanje. „Ne znam” je valjan odgovor.", true);
  try {
    const j = await api("test", { idea: briefed(), assumption: a, answers: r.answers, lang: state.lang, council: { takes: state.takes }, board }, "test");
    r.known = j.known; r.test = j.test; r.graded = j.graded || null; r.overall = j.overall || null; r.result = null;
    renderTest(); go("test");
  } catch (err) { toast(err.message, true); }
}

// ------------------------------------------------------------- step 4: test
function renderTest() {
  const a = curA(); if (!a) return;
  const r = round(a.id);
  const t = r.test; if (!t) return;
  $("#tTitle").textContent = t.title;
  $("#tAssumption").textContent = a.text;
  const g = r.graded || [];
  if (g.length) {
    const sc = (n) => `<span class="score ${n <= 1 ? "low" : n === 2 ? "mid" : ""}">${[1, 2, 3].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}<small>${n}/3</small></span>`;
    const chips = (list) => (list || []).map((x) => `<span class="rule">${esc(x)}</span>`).join("");
    $("#known").innerHTML = `
      <details class="grades"><summary>Ocjena tvojih odgovora${r.overall?.score != null ? ` · ${esc(String(r.overall.score))}/3` : ""}</summary>
      ${r.overall ? `<div class="overall"><span class="n">${esc(String(r.overall.score ?? ""))}<small>/3</small></span><span>${esc(r.overall.summary || "")}</span>${r.overall.flags?.length ? `<span class="rules">${chips(r.overall.flags)}</span>` : ""}</div>` : ""}
      <div class="graded">${g.map((x) => `
        <div class="gcard">
          <div class="gtop"><span class="gq">${esc(x.q)}</span>${sc(Math.max(0, Math.min(3, Number(x.score) || 0)))}</div>
          <div class="ga">„${esc(x.a || "—")}”</div>
          ${x.read ? `<div class="gread">${esc(x.read)}</div>` : ""}
          ${x.roast ? `<div class="roastline"><b>Problem</b>${esc(x.roast)}</div>` : ""}
          ${x.lesson ? `<div class="lesson"><b>Lekcija:</b> ${esc(x.lesson)}</div>` : ""}
          ${x.rule || x.flags?.length ? `<span class="rules">${x.rule ? `<span class="rule">${esc(x.rule)}</span>` : ""}${chips(x.flags)}</span>` : ""}
        </div>`).join("")}</div></details>`;
  } else {
    $("#known").innerHTML = `
      <h3>Što tvoji odgovori stvarno pokazuju</h3>
      <ul>${(r.known || []).map((k) => `<li>${tag(k.tag)}<span>${esc(k.text)}</span></li>`).join("")}</ul>`;
  }
  $("#testcard").innerHTML = `
    <div class="tc-head">
      <div><h3>Predloženi test</h3><h2>${esc(KIND_LABEL[t.kind] || t.kind)}</h2></div>
      <div class="kind"><span class="k">Snaga dokaza</span>${bars(t.strength)}<small>${esc(STRENGTH_LABEL[t.strength] || "")}</small>${t.evidenceRung ? `<small>cilj: ${esc(RUNG_LABEL[t.evidenceRung] || t.evidenceRung)}</small>` : ""}</div>
    </div>
    <div class="tc-grid">
      <div class="wide">
        <h3>Pitanja za razgovor · ${esc((config.langs || []).find((l) => l.code === state.lang)?.label || state.lang)}</h3>
        <ol class="script">${(t.script || []).map((s, i) => `<li><b>${i + 1}.</b><span>${esc(s)}</span></li>`).join("")}</ol>
        <button class="ghost small copybtn" type="button" id="copyScript">Kopiraj pitanja</button>
      </div>
      <div>
        <div class="crit"><b>Kriterij prolaza, zapisan prije testa</b>${esc(t.criterion)}</div>
      </div>
      <div>
        <dl class="kv">
          <dt>uzorak</dt><dd>${esc(String(t.sample))}</dd>
          <dt>rok</dt><dd>${esc(String(t.deadlineDays))} dana</dd>
          <dt>trošak</dt><dd>0 € i tvoje vrijeme</dd>
        </dl>
      </div>
      <div><h3>Koraci</h3><ol>${(t.steps || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ol></div>
      <div>
        <h3>Koga tražiš</h3><p>${esc(t.who)}</p>
        <h3>Gdje ih naći <span class="tag t-verify">provjeri</span></h3>
        <ul class="where">${(t.where || []).map((w) => `<li><b>${esc(w.category)}</b><span>${esc((w.examples || []).join(" · "))}</span></li>`).join("")}</ul>
        <p class="where-note">Prijedlozi, ne potvrđena mjesta.</p>
      </div>
      <div class="wide"><details class="whytest"><summary>Zašto baš ovaj test ${t.rules?.length ? `<span class="rules">${t.rules.map((x) => `<span class="rule">${esc(x)}</span>`).join("")}</span>` : ""}</summary><p>${esc(t.why)}</p>
        ${(t.proposedBy && stage?.byKey[t.proposedBy]) || t.boardNote ? `<div class="boardnote">${t.proposedBy && stage?.byKey[t.proposedBy] ? `<span class="who">${face(t.proposedBy)}<span>predlaže <b>${esc(short(t.proposedBy))}</b></span></span>` : ""}${t.boardNote ? `<span>${esc(t.boardNote)}</span>` : ""}</div>` : ""}</details>
      </div>
    </div>
    <details class="alts">
      <summary>Drugi testovi, rangirani po snazi</summary>
      <ul>${(t.alternatives || []).map((x) => `<li>${bars(x.strength)}<b>${esc(KIND_LABEL[x.kind] || x.kind)}</b><span>${esc(x.why)}</span></li>`).join("")}</ul>
    </details>`;
  $("#copyScript")?.addEventListener("click", () => copy((t.script || []).map((s, i) => `${i + 1}. ${s}`).join("\n"), "Pitanja kopirana."));
}

// ------------------------------------------------------------- step 5: locked until evidence
function renderLocked() {
  const a = curA(); if (!a) return;
  const r = round(a.id);
  $("#lAssumption").textContent = a.text;
  $("#lCriterion").innerHTML = r.test ? `<div class="crit"><b>Kriterij prolaza, zapisan prije testa</b>${esc(r.test.criterion)}</div>` : "";
  $("#evText").value = r.evidence.text || "";
  renderFiles();
  const done = Boolean(r.result);
  $("#evidenceForm").hidden = done;
  $("#verdict").hidden = !done;
  $("#lockbar").classList.toggle("open", done);
  $("#lockbar b").textContent = done ? "Otključano: dokazi su predani." : "Sljedeća pretpostavka je zaključana.";
  $("#lockbar .lock-text").textContent = done ? "Upisano u dnevnik. Semafor osvježen." : "Otključavaju ga samo stvarni ljudi: što su rekli ili napravili.";
  if (done) renderVerdict();
  updateEvCount();
}

function renderFiles() {
  const r = round(state.current);
  $("#fileList").innerHTML = r.evidence.files.map((f, i) => `<li><span>${esc(f.name)} <small>${Math.max(1, Math.round(f.text.length / 1024))} KB</small></span><button type="button" data-rm="${i}" aria-label="Ukloni ${esc(f.name)}">×</button></li>`).join("");
}

function updateEvCount() {
  const r = round(state.current);
  const text = $("#evText").value.trim();
  r.evidence.text = text;
  const chars = text.length + r.evidence.files.reduce((n, f) => n + f.text.length, 0);
  const ok = text.length >= 40 || r.evidence.files.length > 0;
  const el = $("#evCount");
  el.textContent = ok ? `${r.evidence.files.length} datoteka · ${chars.toLocaleString("hr")} znakova dokaza` : (chars ? "Premalo. Bar jedan cijeli razgovor ili jedna datoteka." : "Nema dokaza.");
  el.classList.toggle("ok", ok);
  $("#evGo").disabled = !ok;
}

async function onFiles(files) {
  const r = round(state.current);
  for (const f of files) {
    if (f.size > 1.5e6) { toast(`${f.name} je prevelika (max 1,5 MB).`, true); continue; }
    const text = await f.text();
    r.evidence.files.push({ name: f.name, text });
  }
  renderFiles(); updateEvCount(); save();
}

async function onEvidence() {
  const a = curA(); if (!a) return;
  const r = round(a.id);
  updateEvCount();
  try {
    const j = await api("evaluate", { idea: briefed(), assumption: a, test: r.test, evidence: r.evidence, lang: state.lang }, "evaluate");
    r.result = { ...j, at: new Date().toISOString() };
    a.status = statusFrom(j);
    state.log.unshift({ at: r.result.at, aid: a.id, kind: r.test.kind, strength: j.strength, verdict: j.verdict, criterionMet: j.criterionMet, summary: j.summary, files: r.evidence.files.length, chars: r.evidence.text.length + r.evidence.files.reduce((n, f) => n + f.text.length, 0) });
    renderLocked(); renderPanel(); save();
  } catch (err) { toast(err.message, true); }
}

// A light turns green only when the pre-registered criterion was met by a strong enough test.
function statusFrom(j) {
  if (j.verdict === "opovrgnuto") return "refuted";
  if (j.verdict === "potvrdjeno" && j.criterionMet && (j.strength || 0) >= 3) return "proven";
  return "unclear";
}

function renderVerdict() {
  const a = curA(); const r = round(a.id); const j = r.result;
  const [vl, vc] = VERDICT[j.verdict] || ["Nejasno", "amber"];
  const weakOk = j.verdict === "potvrdjeno" && a.status !== "proven";
  $("#verdict").innerHTML = `
    <div class="vd-head">
      <div><h3>Rezultat za pretpostavku</h3><h2>${esc(vl)}${j.criterionMet ? " · kriterij ispunjen" : " · kriterij nije ispunjen"}</h2></div>
      <div class="kind"><span class="k">Snaga dokaza</span>${bars(j.strength)}<small>${esc(STRENGTH_LABEL[j.strength] || "")}</small></div>
    </div>
    <p class="vd-sum">${esc(j.summary)}</p>
    ${j.rung || j.flags?.length ? `<div class="who"><span class="tag t-verify">ljestvica dokaza</span>${j.rung ? `<span>${esc(RUNG_LABEL[j.rung] || j.rung)}</span>` : ""}${(j.flags || []).map((f) => `<span class="rule">${esc(f)}</span>`).join("")}</div>` : ""}
    ${weakOk ? `<div class="caveat"><b>Zašto nije zeleno</b>Odgovori idu u prilog pretpostavci, ali test je preslab ili kriterij nije ispunjen. Semafor ostaje žut dok ne doneseš jači dokaz.</div>` : ""}
    ${j.verdict === "opovrgnuto" ? `<div class="caveat" style="border-color:rgba(157,140,255,.4);background:var(--violet-soft)"><b style="color:var(--violet)">Dobar ishod</b>Opovrgnuta pretpostavka sad, a ne nakon šest mjeseci gradnje. Promijeni ideju ili kupca i vrati se.</div>` : ""}
    <div><h3>Zaključci iz dokaza</h3>
      <ul class="concl">${(j.conclusions || []).map((c) => `<li>${tag(c.tag)}<span>${esc(c.text)}${c.source ? `<small>izvor: ${esc(c.source)}</small>` : ""}</span></li>`).join("")}</ul>
    </div>
    <div class="caveat"><b>Što ovi dokazi ne mogu pokazati</b>${esc(j.caveat)}</div>
    <div class="form-row">
      <p class="hint"><b style="color:var(--ink)">Sljedeći korak:</b> ${esc(j.nextStep)}</p>
      <span class="st ${vc}">${esc(vl)}</span>
      <button class="primary" type="button" id="toLight">Upiši u semafor</button>
    </div>`;
  $("#toLight").addEventListener("click", () => { renderLight(); go("light"); });
}

// ------------------------------------------------------------- step 6: traffic light
function renderLight() {
  const p = progress();
  $("#gTitle").textContent = state.title ? `${state.title}: što je još neprovjereno` : "Što je još neprovjereno";
  $("#lights").innerHTML = `
    <div class="lightbox red"><div class="n"><i></i>${p.untested}</div><div class="l">Neprovjereno</div><div class="d">Nitko stvaran još nije pitan.</div></div>
    <div class="lightbox amber"><div class="n"><i></i>${p.unclear}</div><div class="l">Slabo ili nejasno</div><div class="d">Ima dokaza, ali ne dovoljno jakih.</div></div>
    <div class="lightbox green"><div class="n"><i></i>${p.proven}</div><div class="l">Potvrđeno</div><div class="d">Kriterij ispunjen stvarnim ponašanjem.</div></div>
    <div class="lightbox violet"><div class="n"><i></i>${p.refuted}</div><div class="l">Opovrgnuto</div><div class="d">Ušteđeni mjeseci. Promijeni smjer.</div></div>`;
  const n = nextUntested();
  $("#board").innerHTML = byRisk(state.assumptions).map((a, i) => {
    const r = state.rounds[a.id];
    const sub = r?.result ? `${KIND_LABEL[r.test?.kind] || ""} · snaga ${r.result.strength}/4 · ${r.result.criterionMet ? "kriterij ispunjen" : "kriterij nije ispunjen"}` : `rizik ${a.risk} · ${TYPE_LABEL[a.type] || a.type}`;
    return `<li class="brow ${n && n.id === a.id ? "next" : ""}">
      <span class="st ${STATUS[a.status][1]}">${i + 1}</span>
      <div><div class="text">${esc(a.text)}</div><div class="sub">${esc(sub)}</div></div>
      <div class="act">${pill(a.status)}<button class="ghost small" type="button" data-roast="${a.id}">${a.status === "untested" ? "Provjeri" : "Novi test"}</button></div>
    </li>`;
  }).join("");
  $("#nextBtn").disabled = !n;
  $("#nextBtn").textContent = n ? (n.status === "untested" ? "Sljedeća najrizičnija" : "Pojačaj najslabiji dokaz") : "Sve pretpostavke su provjerene";
}

// ------------------------------------------------------------- side panel
// Each box shows up only once it has something to say; before that the workspace has the room.
function renderPanel() {
  const hasTakes = state.takes.length > 0, hasA = state.assumptions.length > 0, hasLog = state.log.length > 0;
  $("#pbTakes").hidden = !hasTakes;
  $("#pbLights").hidden = !hasA;
  $("#pbLog").hidden = !hasLog;
  $("#panel").hidden = !(hasTakes || hasA || hasLog);
  $(".layout").classList.toggle("solo", !(hasTakes || hasA || hasLog));
  $("#pTakes").innerHTML = state.takes.map((t) => `<li>${face(t.seat)}<span><b>${esc(short(t.seat))}</b>${esc(t.text)}</span></li>`).join("");
  $("#pTakesCount").textContent = hasTakes ? `${state.takes.length}/${(state.board?.length || board.length || state.takes.length)}` : "";
  const list = byRisk(state.assumptions);
  $("#pCount").textContent = list.length ? `${progress().proven}/${list.length} zeleno` : "";
  $("#pLights").innerHTML = list.map((a, i) => `<li class="${STATUS[a.status][1]} ${a.id === state.current ? "now" : ""}"><i></i><span>${esc(a.text)}<small>#${i + 1} · ${esc(STATUS[a.status][0])}${a.id === state.current ? " · u obradi" : ""}</small></span></li>`).join("");
  $("#pLogCount").textContent = hasLog ? `${state.log.length} ${state.log.length === 1 ? "zapis" : "zapisa"}` : "";
  $("#pLog").innerHTML = state.log.map((e) => {
    const a = aById(e.aid);
    const [vl] = VERDICT[e.verdict] || ["Nejasno"];
    return `<li><b>${esc(a?.text || "")}</b><span>${esc(e.summary)}</span><span class="m"><span>${new Date(e.at).toLocaleString("hr", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })}</span><span>${esc(KIND_LABEL[e.kind] || e.kind)}</span>${bars(e.strength)}<span>${esc(vl)}</span><span>${e.files} dat. · ${Math.round(e.chars / 1000)}k zn.</span></span></li>`;
  }).join("");
}

// ------------------------------------------------------------- export, saved, misc
function summaryMarkdown() {
  const p = progress();
  const lines = [`# ${state.title || "Ideja"}`, "", state.oneLiner || "", "", `Semafor: ${p.proven} zeleno · ${p.unclear} žuto · ${p.untested} crveno · ${p.refuted} opovrgnuto`, "", "## Pretpostavke po riziku", ""];
  byRisk(state.assumptions).forEach((a, i) => {
    lines.push(`${i + 1}. [${STATUS[a.status][0]}] ${a.text} (rizik ${a.risk}: utjecaj ${a.impact} × nesigurnost ${a.uncertainty})`);
    const r = state.rounds[a.id];
    if (r?.test) lines.push(`   - Test: ${KIND_LABEL[r.test.kind] || r.test.kind}, snaga ${r.test.strength}/4. Kriterij: ${r.test.criterion}`);
    if (r?.result) {
      lines.push(`   - Rezultat: ${VERDICT[r.result.verdict]?.[0] || r.result.verdict}, kriterij ${r.result.criterionMet ? "ispunjen" : "nije ispunjen"}. ${r.result.summary}`);
      for (const c of r.result.conclusions || []) lines.push(`     - [${tagOf(c.tag)[1]}] ${c.text}${c.source ? ` (izvor: ${c.source})` : ""}`);
      lines.push(`   - Što dokazi ne pokazuju: ${r.result.caveat}`);
    }
  });
  lines.push("", "## Dnevnik dokaza", "");
  for (const e of state.log) lines.push(`- ${new Date(e.at).toLocaleString("hr")} · ${aById(e.aid)?.text || ""} · ${KIND_LABEL[e.kind] || e.kind} · snaga ${e.strength}/4 · ${VERDICT[e.verdict]?.[0] || e.verdict}`);
  lines.push("", "Oznake: Podatak = pročitano iz dokaza. AI procjena = zaključak modela, nije dokaz. Dokaz = iz dokaza i broji se za kriterij. AI nikad nije dokaz potražnje.");
  return lines.join("\n");
}

async function copy(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch { toast("Kopiranje nije uspjelo. Označi tekst ručno.", true); }
}

async function openSaved() {
  const ul = $("#savedList");
  ul.innerHTML = `<li class="empty">Učitavam…</li>`;
  $("#savedDialog").showModal();
  try {
    const r = await fetch("/api/roast/sessions").then((x) => x.json());
    const items = r.sessions || [];
    ul.innerHTML = items.length ? items.map((s) => `<li><div><b>${esc(s.title || s.id)}</b><small>${esc(s.id)} · ${s.done}/${s.total} provjereno · ${new Date(s.updated).toLocaleString("hr")}</small></div><button class="ghost small" type="button" data-open="${esc(s.id)}">Otvori</button></li>`).join("") : `<li class="empty">Još nema spremljenih ideja na ovom računalu.</li>`;
  } catch { ul.innerHTML = `<li class="empty">Poslužitelj nije dostupan.</li>`; }
}

async function openSession(id) {
  try {
    const s = await fetch(`/api/roast/sessions/${encodeURIComponent(id)}`).then((x) => { if (!x.ok) throw new Error("Nema te ideje."); return x.json(); });
    state = { ...fresh(), ...s, id };
    $("#savedDialog").close();
    $("#lang").value = state.lang;
    render();
    toast(`Otvoreno: ${state.title || id}`);
  } catch (err) { toast(err.message, true); }
}

let newArmed = null;
function onNew() {
  const b = $("#newBtn");
  if (!state.assumptions.length) { state = { ...fresh(), lang: state.lang }; ready = false; render(); return; }
  if (newArmed) {
    clearTimeout(newArmed); newArmed = null;
    b.textContent = "Nova ideja";
    state = { ...fresh(), lang: state.lang }; ready = false;
    save(); render(); toast("Prethodna ideja ostaje u Spremljenima.");
    return;
  }
  b.textContent = "Sigurno? Klikni opet";
  newArmed = setTimeout(() => { newArmed = null; b.textContent = "Nova ideja"; }, 4000);
}

// ------------------------------------------------------------- bind
function bind() {
  $("#ideaForm").addEventListener("submit", onIdea);
  $("#readyBtn").addEventListener("click", () => setListening(true));
  $("#ideaText").addEventListener("input", () => office?.react());
  $("#samples").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; $("#ideaText").value = SAMPLES[b.dataset.i].text; $("#ideaText").focus(); office?.react(); });
  $("#lang").addEventListener("change", (e) => { state.lang = e.target.value; save(); });
  $("#newBtn").addEventListener("click", () => { es?.close(); es = null; onNew(); });
  $("#bgrid").addEventListener("click", (e) => { const card = e.target.closest(".bcard"); if (!card) return; e.preventDefault(); toggleSeat(card.dataset.seat); });
  $$(".btools [data-pick]").forEach((b) => b.addEventListener("click", () => {
    const p = b.dataset.pick;
    state.board = p === "rec" && state.recommended?.length ? state.recommended.map((x) => x.seat) : p === "all" ? seats.slice(0, 9).map((s) => s.key) : board.slice();
    renderBoard(); save();
  }));
  $("#boardGo").addEventListener("click", startCouncil);
  $("#boardBack").addEventListener("click", () => { if (state.clarify?.questions?.length) { renderClarify(); go("clarify"); } else { renderIdea(); go("idea"); } });
  $("#clarifyBack").addEventListener("click", () => { renderIdea(); go("idea"); });
  $("#clarifySkip").addEventListener("click", () => onClarifyGo(true));
  $("#clarifyGo").addEventListener("click", () => onClarifyGo(false));
  $("#clarifyForm").addEventListener("click", (e) => { const b = e.target.closest(".opt"); if (b) pickClarify(Number(b.dataset.i), b.dataset.opt); });
  $("#clarifyForm").addEventListener("input", (e) => {
    const ta = e.target.closest("textarea"); if (!ta) return;
    const c = state.clarify; if (!c) return;
    const i = Number(ta.dataset.i); const x = c.answers[i] || (c.answers[i] = { a: "" });
    x.a = ta.value.trim(); if (x.pick === undefined) x.pick = "other";
    const done = c.answers.filter((y) => y?.a).length; $("#clarifyGo").textContent = done ? `Pošalji panelu (${done}/${c.questions.length})` : "Pošalji panelu";
  });
  $$(".speed button").forEach((b) => b.addEventListener("click", () => { $$(".speed button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); stage?.setSpeed(Number(b.dataset.speed)); }));
  $("#skipBtn").addEventListener("click", () => { stage?.skip(); if (state.assumptions.length) toAssumptions(); else stage?.chairSays("Čekam da panel završi", { dots: true, tag: "preskačem" }); });
  $("#savedBtn").addEventListener("click", openSaved);
  $("#savedList").addEventListener("click", (e) => { const b = e.target.closest("[data-open]"); if (b) openSession(b.dataset.open); });
  $$(".seg button").forEach((b) => b.addEventListener("click", () => { state.show = b.dataset.show === "all" ? "all" : 3; renderAssumptions(); save(); }));
  $("#alist").addEventListener("click", (e) => { const b = e.target.closest("[data-roast]"); if (b) startRound(b.dataset.roast); });
  $("#board").addEventListener("click", (e) => { const b = e.target.closest("[data-roast]"); if (b) { const r = round(b.dataset.roast); r.questions = null; r.test = null; r.result = null; r.evidence = { text: "", files: [] }; startRound(b.dataset.roast); } });
  $("#roastTop").addEventListener("click", () => { const n = nextUntested(); if (n) startRound(n.id); });
  $("#roastBack").addEventListener("click", () => { renderAssumptions(); go("assumptions"); });
  $("#roastGo").addEventListener("click", onRoastGo);
  $("#roastForm").addEventListener("click", (e) => { const b = e.target.closest(".opt"); if (b) pickAnswer(Number(b.dataset.i), b.dataset.opt); });
  $("#roastForm").addEventListener("input", (e) => {
    const ta = e.target.closest("textarea"); if (!ta) return;
    const r = round(state.current); const i = Number(ta.dataset.i); const x = r.answers[i]; if (!x) return;
    x.a = ta.value.trim(); if (x.pick === undefined) x.pick = "other";
    const next = $(`#roastForm .q[data-i="${i + 1}"]`); if (next && x.a) next.classList.remove("later");
  });
  $("#testBack").addEventListener("click", () => { renderRoast(); go("roast"); });
  $("#testGo").addEventListener("click", () => { renderLocked(); go("locked"); });
  $("#lockBack").addEventListener("click", () => { renderTest(); go("test"); });
  $("#evText").addEventListener("input", () => { updateEvCount(); });
  $("#evText").addEventListener("change", save);
  $("#evFiles").addEventListener("change", (e) => onFiles([...e.target.files]));
  const dz = $("#dropzone");
  ["dragenter", "dragover"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add("over"); }));
  ["dragleave", "drop"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove("over"); }));
  dz.addEventListener("drop", (e) => onFiles([...e.dataTransfer.files]));
  $("#fileList").addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (!b) return; round(state.current).evidence.files.splice(Number(b.dataset.rm), 1); renderFiles(); updateEvCount(); save(); });
  $("#evGo").addEventListener("click", onEvidence);
  $("#nextBtn").addEventListener("click", () => { const n = nextUntested(); if (n) startRound(n.id); });
  $("#exportBtn").addEventListener("click", () => copy(summaryMarkdown(), "Sažetak kopiran kao Markdown."));
  $("#loop").addEventListener("click", (e) => {
    const li = e.target.closest("li"); if (!li || !li.classList.contains("done")) return;
    const s = li.dataset.step;
    if (s === "idea") { renderIdea(); go("idea"); }
    else if (s === "assumptions") { renderAssumptions(); go("assumptions"); }
    else if (s === "roast") { renderRoast(); go("roast"); }
    else if (s === "test") { renderTest(); go("test"); }
    else if (s === "locked") { renderLocked(); go("locked"); }
    else if (s === "light") { renderLight(); go("light"); }
  });
  $$("dialog").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d) d.close(); }));
}

boot();

// ------------------------------------------------------------- who can sit at the table (shown before the idea)
const COUNTRY_LABEL = { hr: "Hrvatska", us: "SAD" };
/** Seats grouped by country, Croatia first, roster order inside each group. */
function seatGroups(list) {
  const m = new Map();
  for (const s of list) { const c = s.country || "us"; if (!m.has(c)) m.set(c, []); m.get(c).push(s); }
  return [...m.entries()].sort((a, b) => (a[0] === "hr" ? -1 : b[0] === "hr" ? 1 : 0));
}
function renderRoster() {
  if (!seats.length) return;
  const av = (s) => `<img src="${stage.portrait(s.key)}" alt="" style="--c:${esc(s.color || "#555")}">`;
  const groups = seatGroups(seats);
  $("#rosterCount").textContent = String(seats.length);
  $("#rosterGrid").innerHTML = groups.map(([c, list]) => `<h4>${esc(COUNTRY_LABEL[c] || c)}<small>${list.length}</small></h4>` + list.map((s) => `
    <div class="rcard" id="rc-${s.key}">${av(s)}<span><b>${esc(s.name)}</b><small>${esc(s.pillar)}</small><span class="rq">${esc(s.question || "")}</span></span></div>`).join("")).join("");
  $("#rosterToggle").addEventListener("click", () => openRoster($("#rosterGrid").hidden));
}
function openRoster(on) {
  const grid = $("#rosterGrid"), btn = $("#rosterToggle");
  grid.hidden = !on;
  btn.setAttribute("aria-expanded", String(on));
  btn.textContent = on ? "Sakrij savjetnike" : "Svi savjetnici";
}
/** A click on someone in the office opens the roster on their card. */
function showSeat(key) {
  openRoster(true);
  $$(".rcard.hl").forEach((x) => x.classList.remove("hl"));
  const card = $(`#rc-${key}`);
  if (card) { card.classList.add("hl"); card.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
}
