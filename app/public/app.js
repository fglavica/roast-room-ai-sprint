// Roast Room: the loop. Idea → assumptions ranked by risk → roast the riskiest → a test in your
// language → locked until real evidence is uploaded → traffic light → next riskiest assumption.
// The AI extracts, asks, designs and tags. It never turns a light green; only evidence does.

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const STEPS = ["idea", "assumptions", "roast", "test", "locked", "light"];
const STORE = "roastroom:state:v1";

const SAMPLES = [
  {
    label: "Roast Room (ovaj alat)", showcase: true,
    text: "Roast Room: web alat za studente i mlade u Hrvatskoj koji imaju poslovnu ideju. AI rastavi ideju na pretpostavke, postavlja neugodna pitanja o najrizičnijoj i generira test (npr. 5 razgovora s potencijalnim kupcima) na hrvatskom. Korisnik ne može dalje dok ne učita stvarne dokaze: bilješke s razgovora ili CSV iz ankete. Semafor pokazuje što je još neprovjereno. Danas ti ljudi ideju provjeravaju tako da pitaju prijatelje i ChatGPT. Kupci bi mogli biti fakulteti i studentski inkubatori koji plaćaju licencu, ili sami studenti.",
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

const TYPE_LABEL = { problem: "problem", customer: "kupac", pay: "spremnost platiti", channel: "kanal", feasibility: "izvedivost", other: "ostalo" };
const KIND_LABEL = { interviews: "Razgovori o prošlom ponašanju", preorder: "Prednarudžbe ili polog", landing: "Prijave na landing stranicu", survey: "Anketa" };
const STRENGTH_LABEL = { 4: "najjači test", 3: "jak test", 2: "slab test", 1: "najslabiji test" };
const VERDICT = { potvrdjeno: ["Potvrđeno", "green"], opovrgnuto: ["Opovrgnuto", "violet"], nejasno: ["Nejasno", "amber"] };
const STATUS = { untested: ["Neprovjereno", "red"], unclear: ["Slab ili nejasan dokaz", "amber"], proven: ["Potvrđeno dokazima", "green"], refuted: ["Opovrgnuto", "violet"] };
const BUSY = {
  assumptions: ["Rastavljam ideju na pretpostavke…", "Tražim na čemu ideja stoji ili pada, pa rangiram po riziku."],
  questions: ["Slažem roast pitanja…", "Pitanja o onome što se već dogodilo, ne o onome što bi moglo."],
  test: ["Biram najjači test koji možeš napraviti u tjedan dana…", "Kriterij prolaza zapisujemo prije testa, ne poslije."],
  evaluate: ["Čitam dokaze…", "Svaki zaključak dobiva oznaku: podatak, AI procjena ili dokaz."],
};

const fresh = () => ({
  id: null, lang: "hr", idea: "", title: "", oneLiner: "", customer: "",
  assumptions: [], current: null, rounds: {}, log: [], step: "idea", show: 3, updated: null, config: null,
});
let state = fresh();
let config = { runner: "demo", langs: [{ code: "hr", label: "Hrvatski" }] };

// ------------------------------------------------------------- boot
async function boot() {
  try {
    config = await fetch("/api/roast/config").then((r) => r.json());
  } catch { /* the UI still works for reading a saved session */ }
  const badge = $("#runner");
  badge.textContent = config.runner === "api" ? `Claude · ${config.model || ""}`.trim() : "Demo način";
  badge.className = `runner ${config.runner}`;
  badge.title = config.runner === "api" ? "Sadržaj generira Claude preko API-ja." : "Nema API ključa: sadržaj dolazi iz demo primjera. Dodaj ANTHROPIC_API_KEY u .env za pravi roast.";
  const langSel = $("#lang");
  langSel.innerHTML = (config.langs || []).map((l) => `<option value="${esc(l.code)}">${esc(l.label)}</option>`).join("");
  load();
  langSel.value = state.lang;
  renderSamples();
  bind();
  render();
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
    hideBusy();
  }
}
function showBusy(key) {
  const [t, s] = BUSY[key] || ["Radim…", ""];
  $("#busyText").textContent = t;
  $("#busySub").textContent = s;
  $("#busy").hidden = false;
}
function hideBusy() { $("#busy").hidden = true; }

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
  STEPS.forEach((s) => { const v = $(`#v-${s}`); if (v) v.hidden = s !== step; });
  const f = furthest();
  $$("#loop li").forEach((li, i) => {
    const s = li.dataset.step;
    li.classList.toggle("active", s === step);
    li.classList.toggle("done", i <= f && s !== step);
    li.classList.toggle("locked", i > f);
    li.setAttribute("aria-current", s === step ? "step" : "false");
  });
  $("#work").scrollIntoView({ block: "start", behavior: "smooth" });
  save();
}

function render() {
  renderPanel();
  const step = state.step;
  if (step === "assumptions") renderAssumptions();
  if (step === "roast") renderRoast();
  if (step === "test") renderTest();
  if (step === "locked") renderLocked();
  if (step === "light") renderLight();
  if (step === "idea") $("#ideaText").value = state.idea || "";
  go(step);
}

// ------------------------------------------------------------- step 1: idea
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
  try {
    const r = await api("assumptions", { idea, lang: state.lang }, "assumptions");
    state.title = r.title; state.oneLiner = r.oneLiner; state.customer = r.customer;
    state.assumptions = byRisk(r.assumptions).map((a) => ({ ...a, status: "untested" }));
    state.current = null; state.rounds = {}; state.log = []; state.id = null;
    renderAssumptions(); renderPanel(); go("assumptions");
  } catch (err) { toast(err.message, true); }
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
        <div class="meta"><span class="type">${esc(TYPE_LABEL[a.type] || a.type)}</span>${pill(a.status)}</div>
      </div>
      <div class="side">
        <div class="risk">
          <div class="row"><span>utjecaj</span>${dots(a.impact)}</div>
          <div class="row"><span>nesigurnost</span>${dots(a.uncertainty)}</div>
        </div>
        <button class="ghost small" type="button" data-roast="${a.id}">${a.status === "untested" ? "Roastaj ovu" : "Roastaj ponovno"}</button>
      </div>
    </li>`).join("");
  const n = nextUntested();
  $("#roastTop").disabled = !n;
  $("#roastTop").textContent = n ? (n.status === "untested" ? "Roastaj najrizičniju" : "Pojačaj najslabiji dokaz") : "Sve je provjereno";
}

async function startRound(id) {
  const a = aById(id);
  if (!a) return;
  state.current = id;
  const r = round(id);
  if (!r.questions) {
    try {
      const j = await api("questions", { idea: state.idea, assumption: a, lang: state.lang }, "questions");
      r.questions = j.questions;
      r.answers = j.questions.map((q) => ({ q: q.q, a: "" }));
    } catch (err) { return toast(err.message, true); }
  }
  renderRoast(); renderPanel(); go("roast");
}

// ------------------------------------------------------------- step 3: roast
function renderRoast() {
  const a = curA(); if (!a) return;
  const r = round(a.id);
  $("#rTitle").textContent = `Roast: ${TYPE_LABEL[a.type] || "pretpostavka"} #${byRisk(state.assumptions).indexOf(a) + 1}`;
  $("#rAssumption").textContent = a.text;
  $("#roastForm").innerHTML = (r.questions || []).map((q, i) => `
    <div class="q">
      <span class="qn">PITANJE ${i + 1}</span>
      <label>
        <span class="qt">${esc(q.q)}</span>
        <span class="qw">${esc(q.why)}</span>
        <textarea data-i="${i}" rows="3" placeholder="Što se stvarno dogodilo? Kad, tko, koliko…">${esc(r.answers[i]?.a || "")}</textarea>
      </label>
    </div>`).join("");
}

async function onRoastGo() {
  const a = curA(); if (!a) return;
  const r = round(a.id);
  $$("#roastForm textarea").forEach((t) => { r.answers[Number(t.dataset.i)].a = t.value.trim(); });
  if (!r.answers.some((x) => x.a)) return toast("Odgovori bar na jedno pitanje. „Ne znam” je valjan odgovor.", true);
  try {
    const j = await api("test", { idea: state.idea, assumption: a, answers: r.answers, lang: state.lang }, "test");
    r.known = j.known; r.test = j.test; r.result = null;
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
  $("#known").innerHTML = `
    <h3>Što tvoji odgovori stvarno pokazuju</h3>
    <ul>${(r.known || []).map((k) => `<li>${tag(k.tag)}<span>${esc(k.text)}</span></li>`).join("")}</ul>`;
  $("#testcard").innerHTML = `
    <div class="tc-head">
      <div><h3>Predloženi test</h3><h2>${esc(KIND_LABEL[t.kind] || t.kind)}</h2></div>
      <div class="kind"><span class="k">Snaga dokaza</span>${bars(t.strength)}<small>${esc(STRENGTH_LABEL[t.strength] || "")}</small></div>
    </div>
    <div class="tc-grid">
      <div class="wide"><h3>Zašto baš ovaj test</h3><p>${esc(t.why)}</p></div>
      <div><h3>Koraci</h3><ol>${(t.steps || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ol></div>
      <div>
        <h3>Koga tražiš</h3><p>${esc(t.who)}</p>
        <h3>Gdje ih možeš naći <span class="tag t-verify">provjeri, nije činjenica</span></h3>
        <ul class="where">${(t.where || []).map((w) => `<li><b>${esc(w.category)}</b><span>${esc((w.examples || []).join(" · "))}</span></li>`).join("")}</ul>
        <p class="where-note">Ovo su kategorije za traženje, ne potvrđena mjesta. Prvo provjeri postoje li i jesu li aktivna.</p>
      </div>
      <div class="wide">
        <h3>Skripta na jeziku: ${esc((config.langs || []).find((l) => l.code === state.lang)?.label || state.lang)}</h3>
        <ol class="script">${(t.script || []).map((s, i) => `<li><b>${i + 1}.</b><span>${esc(s)}</span></li>`).join("")}</ol>
        <button class="ghost small copybtn" type="button" id="copyScript">Kopiraj skriptu</button>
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
    </div>
    <details class="alts">
      <summary>Drugi testovi, rangirani po snazi</summary>
      <ul>${(t.alternatives || []).map((x) => `<li>${bars(x.strength)}<b>${esc(KIND_LABEL[x.kind] || x.kind)}</b><span>${esc(x.why)}</span></li>`).join("")}</ul>
    </details>`;
  $("#copyScript")?.addEventListener("click", () => copy((t.script || []).map((s, i) => `${i + 1}. ${s}`).join("\n"), "Skripta kopirana."));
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
  $("#lockbar .lock-text").textContent = done ? "Rezultat je upisan u dnevnik dokaza. Semafor se osvježio." : "Otključava se tek kad učitaš što su rekli ili napravili stvarni ljudi. Tvoje mišljenje i AI procjene ne otključavaju.";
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
    const j = await api("evaluate", { idea: state.idea, assumption: a, test: r.test, evidence: r.evidence, lang: state.lang }, "evaluate");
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
      <div class="act">${pill(a.status)}<button class="ghost small" type="button" data-roast="${a.id}">${a.status === "untested" ? "Roastaj" : "Novi test"}</button></div>
    </li>`;
  }).join("");
  $("#nextBtn").disabled = !n;
  $("#nextBtn").textContent = n ? (n.status === "untested" ? "Sljedeća najrizičnija" : "Pojačaj najslabiji dokaz") : "Sve pretpostavke su provjerene";
}

// ------------------------------------------------------------- side panel
function renderPanel() {
  const list = byRisk(state.assumptions);
  $("#pCount").textContent = list.length ? `${progress().proven}/${list.length} zeleno` : "";
  $("#pLights").innerHTML = list.length ? list.map((a, i) => `<li class="${STATUS[a.status][1]} ${a.id === state.current ? "now" : ""}"><i></i><span>${esc(a.text)}<small>#${i + 1} · ${esc(STATUS[a.status][0])}${a.id === state.current ? " · u obradi" : ""}</small></span></li>`).join("") : `<li class="empty">Pretpostavke se pojave nakon 2. koraka.</li>`;
  $("#pLogCount").textContent = state.log.length ? `${state.log.length} ${state.log.length === 1 ? "zapis" : "zapisa"}` : "";
  $("#pLog").innerHTML = state.log.length ? state.log.map((e) => {
    const a = aById(e.aid);
    const [vl] = VERDICT[e.verdict] || ["Nejasno"];
    return `<li><b>${esc(a?.text || "")}</b><span>${esc(e.summary)}</span><span class="m"><span>${new Date(e.at).toLocaleString("hr", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })}</span><span>${esc(KIND_LABEL[e.kind] || e.kind)}</span>${bars(e.strength)}<span>${esc(vl)}</span><span>${e.files} dat. · ${Math.round(e.chars / 1000)}k zn.</span></span></li>`;
  }).join("") : `<li class="empty">Svaki predani dokaz ostaje zapisan ovdje: tko, što, koliko jak.</li>`;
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
  if (!state.assumptions.length) { state = { ...fresh(), lang: state.lang }; render(); return; }
  if (newArmed) {
    clearTimeout(newArmed); newArmed = null;
    b.textContent = "Nova ideja";
    state = { ...fresh(), lang: state.lang };
    save(); render(); toast("Prethodna ideja ostaje u Spremljenima.");
    return;
  }
  b.textContent = "Sigurno? Klikni opet";
  newArmed = setTimeout(() => { newArmed = null; b.textContent = "Nova ideja"; }, 4000);
}

// ------------------------------------------------------------- bind
function bind() {
  $("#ideaForm").addEventListener("submit", onIdea);
  $("#samples").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; $("#ideaText").value = SAMPLES[b.dataset.i].text; $("#ideaText").focus(); });
  $("#lang").addEventListener("change", (e) => { state.lang = e.target.value; save(); });
  $("#newBtn").addEventListener("click", onNew);
  $("#savedBtn").addEventListener("click", openSaved);
  $("#savedList").addEventListener("click", (e) => { const b = e.target.closest("[data-open]"); if (b) openSession(b.dataset.open); });
  $$(".seg button").forEach((b) => b.addEventListener("click", () => { state.show = b.dataset.show === "all" ? "all" : 3; renderAssumptions(); save(); }));
  $("#alist").addEventListener("click", (e) => { const b = e.target.closest("[data-roast]"); if (b) startRound(b.dataset.roast); });
  $("#board").addEventListener("click", (e) => { const b = e.target.closest("[data-roast]"); if (b) { const r = round(b.dataset.roast); r.questions = null; r.test = null; r.result = null; r.evidence = { text: "", files: [] }; startRound(b.dataset.roast); } });
  $("#roastTop").addEventListener("click", () => { const n = nextUntested(); if (n) startRound(n.id); });
  $("#roastBack").addEventListener("click", () => { renderAssumptions(); go("assumptions"); });
  $("#roastGo").addEventListener("click", onRoastGo);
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
    if (s === "idea") { $("#ideaText").value = state.idea; go("idea"); }
    else if (s === "assumptions") { renderAssumptions(); go("assumptions"); }
    else if (s === "roast") { renderRoast(); go("roast"); }
    else if (s === "test") { renderTest(); go("test"); }
    else if (s === "locked") { renderLocked(); go("locked"); }
    else if (s === "light") { renderLight(); go("light"); }
  });
  $$("dialog").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d) d.close(); }));
}

boot();
