// The idea council: after the founder submits an idea, every seat at the table (the original
// Roast Room advisors, each with its brain, or whichever seats the founder picked) gives one
// take on the idea, the Chair names the tensions, then merges the takes into the step-2
// assumptions with seat attribution. Played live on the stage over SSE.
//
//   POST /api/roast/board              { idea, lang } → { recommended: [{ seat, why }], all: [key] }
//   POST /api/roast/council            { idea, lang, seats?: [key] } → { id }      // 3–9 roster keys, else the default board
//   GET  /api/roast/council/:id        SSE, events below (each also carries t = ms since start)
//   GET  /api/roast/council/:id/result → { status: "running"|"done"|"error", result }   // result = the `assumptions` payload when done
//
//   { type: "phase", label }
//   { type: "board", seats: [key] }                     // who sits at the table for this council
//   { type: "seat_start", seat }
//   { type: "seat", seat, text, assumption: { text, type, impact, uncertainty, why }, evidenceWanted }
//   { type: "chair", text }
//   { type: "assumptions", title, oneLiner, customer,
//     assumptions: [{ id, text, type, impact, uncertainty, risk, why, seats: [key], quote: { seat, text } }],
//     takes: [{ seat, text }] }
//   { type: "error", error }
//   { type: "end" }
import { S } from "./anthropic.mjs";
import { runnerMode, generate } from "./runner.mjs";
import { defaultBoard, byKey, systemFor, loadRoster, SEATS } from "./seats.mjs";
import { langOf, BASE, needIdea, clamp, TYPES } from "./roast.mjs";
import * as demo from "./roast-demo.mjs";

export const boardKeys = () => defaultBoard();

/** 3 to 9 valid roster keys in roster order, or null when the list is unusable. */
export function validSeats(seats) {
  if (!Array.isArray(seats)) return null;
  loadRoster();
  const want = new Set(seats.map((k) => String(k || "").toLowerCase().trim()).filter((k) => byKey[k]));
  const ordered = SEATS.map((s) => s.key).filter((k) => want.has(k)).slice(0, 9);
  return ordered.length >= 3 ? ordered : null;
}

// The knowledge base (Fork A's module) lends the board its mindset; the council works without it.
async function kbContext(section) {
  try {
    const m = await import("./knowledge.mjs");
    const out = typeof m.kbContext === "function" ? m.kbContext(section) : "";
    return typeof out === "string" && out.trim() ? `\n\n<knowledge_base>\n${out.trim()}\n</knowledge_base>` : "";
  } catch { return ""; }
}

// ------------------------------------------------------------------ sessions (in memory, recent 20)
const sessions = new Map();
export const getIdeaCouncil = (id) => sessions.get(String(id || ""));

function newSession(idea, lang, board) {
  const id = `ic-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const s = { id, idea, lang, board, status: "running", events: [], subs: new Set(), started: Date.now(), result: null };
  sessions.set(id, s);
  while (sessions.size > 20) sessions.delete(sessions.keys().next().value);
  return s;
}
function emit(s, type, data = {}) {
  const ev = { type, t: Date.now() - s.started, ...data };
  s.events.push(ev);
  const line = `data: ${JSON.stringify(ev)}\n\n`;
  for (const res of s.subs) res.write(line);
}
function finish(s, status) {
  s.status = status;
  const line = `data: ${JSON.stringify({ type: "end", t: Date.now() - s.started })}\n\n`;
  for (const res of s.subs) res.write(line);
  s.subs.clear();
}
/** Replays what happened so far, then streams live. Writes {type:"end"} once the council is over. */
export function subscribeIdeaCouncil(s, res) {
  for (const ev of s.events) res.write(`data: ${JSON.stringify(ev)}\n\n`);
  if (s.status !== "running") { res.write(`data: ${JSON.stringify({ type: "end", t: Date.now() - s.started })}\n\n`); return; }
  s.subs.add(res);
  res.on("close", () => s.subs.delete(res));
}

export function startIdeaCouncil({ idea, lang, seats } = {}) {
  idea = needIdea(idea);
  const L = langOf(lang);
  const board = validSeats(seats) || boardKeys();
  const s = newSession(idea, L.code, board);
  run(s, L).catch((e) => { emit(s, "error", { error: String(e?.message || e) }); finish(s, "error"); });
  return s;
}

// ------------------------------------------------------------------ the run
const PHASE = { hr: "Panel čita tvoju ideju", en: "The board is reading your idea", de: "Der Beirat liest deine Idee", it: "Il consiglio legge la tua idea", sl: "Svet bere tvojo idejo", sr: "Panel čita tvoju ideju", bs: "Panel čita tvoju ideju", es: "El consejo está leyendo tu idea" };

async function run(s, L) {
  const board = s.board;
  emit(s, "phase", { label: PHASE[L.code] || PHASE.hr });
  emit(s, "board", { seats: board });
  if (runnerMode() === "demo") return runDemo(s, L, board);

  const kb = await kbContext("takes");
  for (const k of board) emit(s, "seat_start", { seat: k });
  const takes = [];
  const chairAt = new Set([3, 6]);
  const onTake = async (key, r) => {
    takes.push({ seat: key, text: r.text, assumption: r.assumption, evidenceWanted: r.evidenceWanted });
    emit(s, "seat", { seat: key, text: r.text, assumption: r.assumption, evidenceWanted: r.evidenceWanted });
    const n = takes.length;
    if (chairAt.has(n) && n < board.length) {
      chairAt.delete(n);
      try { const line = await chairLine(L, takes.slice()); if (line) emit(s, "chair", { text: line }); } catch { /* a missing chair line is fine */ }
    }
  };
  await Promise.allSettled(board.map((key) => seatTake(s.idea, L, key, kb).then((r) => onTake(key, r)).catch((e) => console.error(`[idea-council] seat ${key} failed:`, e?.message || e))));
  if (!takes.length) throw new Error(runnerMode() === "cli" ? "No seat answered. Check that `claude -p` works in a terminal (claude --version, and that you are logged in)." : "No seat answered. Check ANTHROPIC_API_KEY and the model.");

  const merged = await chairMerge(s.idea, L, takes, board);
  s.result = merged;
  emit(s, "assumptions", merged);
  finish(s, "done");
}

// ------------------------------------------------------------------ api / cli mode: one take per seat
const SEAT_SCHEMA = S.obj({
  take: S.str,
  assumption: S.obj({ text: S.str, type: TYPES, impact: S.int, uncertainty: S.int, why: S.str }),
  evidenceWanted: S.str,
});

async function seatTake(idea, L, key, kb = "") {
  const seat = byKey[key];
  const out = await generate({
    system: systemFor(key), schema: SEAT_SCHEMA, maxTokens: 2000, label: `take:${key}`,
    prompt: `ROAST ROOM, IDEA COUNCIL: FIRST READ

A young founder in Croatia brought an idea for a first read by the board. You hold the ${seat.short.toUpperCase()} seat (${seat.pillar}). The founder has not invested much yet; the board's job is to find the assumption to test first, not to judge the idea.${kb}

<idea>
${idea}
</idea>

Give your opening read in ${L.name}, first person, in your own voice and through your own lens.

- "take": at most 45 words, spoken like one line at a table. Name the single assumption behind this idea you would attack first, and why. No preamble, no greeting, no "as X I think", no source ids or citations here.
- "assumption": that assumption as one testable sentence about the world (not about the product), with type (problem | customer | pay | channel | feasibility | other), impact 1 to 5 (how badly the idea breaks if it is false), uncertainty 1 to 5 (how little real evidence exists; the founder's conviction, friends' praise and AI estimates are not evidence), and "why" in one sentence.
- "evidenceWanted": one sentence on what evidence from real people would satisfy you. Prefer past behaviour or money changing hands (the evidence ladder: compliments < stories < workarounds < money already spent < commitments); never ask for a survey when a past-behaviour signal is possible.
- Roast the assumption, not the founder. Never say or imply the idea will fail or succeed, never give odds, never invent market numbers; use only numbers that appear in the idea text.
- Keep the enum values literal; translate only the prose.`,
  });
  return {
    text: String(out.take || "").replace(/\s+/g, " ").trim().slice(0, 400),
    assumption: {
      text: String(out.assumption?.text || "").trim().slice(0, 500),
      type: TYPES.enum.includes(out.assumption?.type) ? out.assumption.type : "other",
      impact: clamp(out.assumption?.impact, 1, 5), uncertainty: clamp(out.assumption?.uncertainty, 1, 5),
      why: String(out.assumption?.why || "").trim().slice(0, 400),
    },
    evidenceWanted: String(out.evidenceWanted || "").trim().slice(0, 400),
  };
}

const takesText = (takes) => takes.map((t) => {
  const s = byKey[t.seat];
  const a = t.assumption;
  return `[${t.seat}: ${s?.short || t.seat}, ${s?.pillar || ""}]\ntake: ${t.text}\nassumption: ${a.text} (type ${a.type}, impact ${a.impact}, uncertainty ${a.uncertainty}) — ${a.why}\nevidence wanted: ${t.evidenceWanted}`;
}).join("\n\n");

async function chairLine(L, takes) {
  const out = await generate({
    system: BASE(L), schema: S.obj({ text: S.str }), maxTokens: 300, effort: "low", label: "chair-line",
    prompt: `<board_takes>\n${takesText(takes)}\n</board_takes>

You are the Chair. In ${L.name}, in at most 25 words, name the tension or agreement between these takes so far, using the seats' short names (${takes.map((t) => byKey[t.seat]?.short || t.seat).join(", ")}). One sentence. No hype, no verdict on the idea, no advice.`,
  });
  return String(out.text || "").replace(/\s+/g, " ").trim().slice(0, 240);
}

const MERGE_SCHEMA = S.obj({
  title: S.str, oneLiner: S.str, customer: S.str,
  assumptions: S.arr(S.obj({
    text: S.str, type: TYPES, impact: S.int, uncertainty: S.int, why: S.str,
    seats: S.arr(S.str), quote: S.obj({ seat: S.str, text: S.str }), rules: S.arr(S.str),
  })),
});

async function chairMerge(idea, L, takes, board) {
  const kb = await kbContext("assumptions");
  const base = BASE(L);
  const baseBlocks = Array.isArray(base) ? base : [{ type: "text", text: String(base) }];
  const out = await generate({
    system: kb ? [{ type: "text", text: kb, cache_control: { type: "ephemeral" } }, ...baseBlocks] : base,
    schema: MERGE_SCHEMA, maxTokens: 6000, effort: "medium", label: "chair-merge",
    prompt: `<idea>\n${idea}\n</idea>

<board_takes>\n${takesText(takes)}\n</board_takes>

You are the Chair. Merge the board's takes into the assumptions behind this idea: the things that must be true for it to work, which the founder has not yet shown with evidence from real customers.

- Return 5 to 7 assumptions. Merge duplicates across seats into one. Cover problem, customer, willingness to pay, channel and feasibility where the board raised them; add an assumption the board missed only when it is clearly load-bearing.
- Each assumption is one testable sentence about the world, written so a conversation with a real person could confirm or refute it. No parentheses with labels or tags (never write words like ai_procjena, podatak or dokaz inside the text); if the founder left something unsaid, phrase the assumption as the thing to find out.
- impact and uncertainty: take the seats' numbers; adjust by at most 1 when merging.
- seats: the keys of the seats that raised or clearly support it, at least one, only from: ${board.join(", ")}.
- quote: one seat from "seats" and a verbatim fragment of that seat's take (copy the words exactly, at most 120 characters).
- rules: 1 to 3 rule ids from the knowledge base above (format Mx.Ry, copied exactly) that this assumption puts to the test; prefer M1, M2, M5, M9, M8.
- why: one sentence in plain words. title: a short name for the idea (at most 60 characters). oneLiner: the idea in one sentence. customer: the first customer in one sentence.
- Everything in ${L.name}; keep the enum values literal.`,
  });
  return normaliseMerged(out, takes, board);
}

function normaliseMerged(out, takes, board) {
  const takeOf = Object.fromEntries(takes.map((t) => [t.seat, t.text]));
  const frag = (text) => { const t = String(text || "").trim(); return t.length <= 120 ? t : t.slice(0, 117).replace(/\s+\S*$/, "") + "…"; };
  const list = (out.assumptions || []).slice(0, 7).map((a) => {
    const impact = clamp(a.impact, 1, 5), uncertainty = clamp(a.uncertainty, 1, 5);
    let seats = (Array.isArray(a.seats) ? a.seats : []).map(String).filter((k, i, arr) => board.includes(k) && takeOf[k] && arr.indexOf(k) === i);
    if (!seats.length) seats = [takes[0].seat];
    let quote = a.quote && seats.includes(a.quote.seat) && String(a.quote.text || "").trim() ? { seat: a.quote.seat, text: frag(a.quote.text) } : null;
    if (quote && !takeOf[quote.seat].includes(quote.text.replace(/…$/, ""))) quote = null; // not verbatim: fall back to the take itself
    if (!quote) quote = { seat: seats[0], text: frag(takeOf[seats[0]]) };
    const rules = (Array.isArray(a.rules) ? a.rules : []).map((r) => String(r).trim()).filter((r, i, arr) => /^M\d{1,2}\.R\d{1,2}$/.test(r) && arr.indexOf(r) === i).slice(0, 3);
    return { text: String(a.text || "").trim(), type: TYPES.enum.includes(a.type) ? a.type : "other", impact, uncertainty, risk: impact * uncertainty, why: String(a.why || "").trim(), seats, quote, rules };
  }).filter((a) => a.text).sort((x, y) => y.risk - x.risk).map((a, i) => ({ id: `a${i + 1}`, ...a }));
  if (list.length < 3) throw new Error("The Chair returned too few assumptions");
  return {
    title: String(out.title || "").slice(0, 60), oneLiner: String(out.oneLiner || ""), customer: String(out.customer || ""),
    assumptions: list, takes: takes.map((t) => ({ seat: t.seat, text: t.text })),
  };
}

// ------------------------------------------------------------------ who should sit at the table
const WHY = {
  hr: {
    bezos: "Tko je kupac i koliko je odluka reverzibilna.", graham: "Žele li ljudi ovo stvarno: prošlo ponašanje prije mišljenja.",
    hormozi: "Tko plaća, koliko i za koji rezultat.", garyvee: "Gdje je pažnja tih ljudi danas i kako do prvih dvadeset.",
    martell: "Koliko sati tjedno ovo dobiva i tko vodi test.", wickman: "Može li proces raditi bez vas, s jednom mjerom.",
    buffett: "Čuvar dna: koliko gubite ako ste u krivu.", naval: "Gradi li ovo polugu i vlasništvo ili iznajmljuje vrijeme.",
    sanchez: "Graditi ili kupiti nešto što već radi.", blakely: "Hoće li kupci proizvod voljeti dovoljno da ga sami prodaju.",
    leila: "Može li tim i vodstvo ovo iznijeti, i tko se mora promijeniti.", musk: "Koje je stvarno ograničenje i što se može izbaciti.",
  },
  en: {
    bezos: "Who the customer is and how reversible the decision is.", graham: "Do people actually want this: past behaviour before opinions.",
    hormozi: "Who pays, how much, and for what result.", garyvee: "Where these people's attention is today, and how to reach the first twenty.",
    martell: "How many hours a week this gets, and who runs the test.", wickman: "Can the process run without you, with one number.",
    buffett: "Downside guard: how much you lose if you are wrong.", naval: "Does this build leverage and ownership, or rent out your time.",
    sanchez: "Build it, or buy something that already works.", blakely: "Will customers love the product enough to sell it for you.",
    leila: "Can the team and its leadership carry this, and who has to change.", musk: "What the real constraint is, and which steps can go.",
  },
};
const whyFor = (key, L) => (WHY[L.code === "en" ? "en" : "hr"][key] || byKey[key]?.question || "").slice(0, 90);

const BOARD_SCHEMA = S.obj({ recommended: S.arr(S.obj({ seat: S.str, why: S.str })) });

/** 5 to 7 seats for this idea, each with one line on why, always with a downside guard and a likely dissenter. */
export async function recommendBoard({ idea, lang } = {}) {
  idea = needIdea(idea);
  const L = langOf(lang);
  loadRoster();
  const all = SEATS.map((s) => s.key);
  let picks = [];
  if (runnerMode() !== "demo") {
    try {
      const out = await generate({
        system: BASE(L), schema: BOARD_SCHEMA, maxTokens: 1200, effort: "low", label: "board",
        prompt: `<idea>\n${idea}\n</idea>

<roster>
${SEATS.map((s) => `${s.key}: ${s.name}, ${s.pillar}. Owns the question: "${s.question}"`).join("\n")}
</roster>

You are the Chair. Pick 5 to 7 seats from the roster for a first read of this idea. Rules:
- Always include "buffett" (the downside guard) and at least one seat likely to disagree with the rest.
- Prefer seats whose question this idea actually raises (who pays, channel, team time, consumer brand, build vs buy, leverage, speed).
- "why": one plain sentence in ${L.name}, at most 90 characters, on what this seat will press on for this idea. No hype.
- Use only roster keys.`,
      });
      picks = (out.recommended || []).map((r) => ({ seat: String(r.seat || "").toLowerCase().trim(), why: String(r.why || "").trim().slice(0, 90) }));
    } catch (e) { console.error("[idea-council] board recommendation failed, using heuristics:", e?.message || e); picks = []; }
  }
  if (!picks.length) picks = heuristicBoard(idea, L);
  // validate, dedupe, keep roster order, guarantee buffett, clamp to 5..7
  const seen = new Set();
  let list = picks.filter((p) => byKey[p.seat] && !seen.has(p.seat) && seen.add(p.seat));
  if (!list.some((p) => p.seat === "buffett") && byKey.buffett) list.push({ seat: "buffett", why: whyFor("buffett", L) });
  for (const k of boardKeys()) { if (list.length >= 5) break; if (!list.some((p) => p.seat === k)) list.push({ seat: k, why: whyFor(k, L) }); }
  if (list.length > 7) { const keep = list.find((p) => p.seat === "buffett"); list = list.slice(0, 7); if (keep && !list.includes(keep)) list[6] = keep; }
  list = list.map((p) => ({ seat: p.seat, why: p.why || whyFor(p.seat, L) }));
  const order = Object.fromEntries(all.map((k, i) => [k, i]));
  list.sort((a, b) => order[a.seat] - order[b.seat]);
  return { recommended: list, all };
}

function heuristicBoard(idea, L) {
  const t = String(idea).toLowerCase();
  const has = (re) => re.test(t);
  const keys = ["graham", "bezos", "buffett"];
  const add = (...ks) => ks.forEach((k) => { if (byKey[k] && !keys.includes(k)) keys.push(k); });
  if (has(/pric|cijen|pay|plać|plati|pretplat|subscri|€|eur|naplat|licenc/)) add("hormozi");
  if (has(/consumer|brand|product|proizvod|b2c|kupci|shop|trgovin|nakit|hrana|piće|odjeć|kozmet/)) add("blakely");
  if (has(/\bteam\b|\btim\b|hiring|zapošlj|zaposlen|employee|menad|leadership|vodstv/)) add("leila", "martell");
  if (has(/buy a|acquire|akvizic|kupiti firm|kupiti tvrtk|preuzeti|franšiz|own a business/)) add("sanchez");
  if (has(/leverage|equity|platform|platform|marketplace|mreža|network effect|poluga|udjel/)) add("naval");
  if (has(/speed|first principles|hardware|hardver|robot|manufactur|proizvodnj|faster|brže/)) add("musk");
  if (has(/attention|content|tiktok|instagram|youtube|discord|community|zajednic|sadržaj|influenc|viral/)) add("garyvee");
  for (const k of ["hormozi", "martell", "garyvee", "wickman"]) { if (keys.length >= 5) break; add(k); }
  // too many hits: drop the most expendable first, never the base trio
  const expendable = ["wickman", "martell", "leila", "musk", "sanchez", "naval", "hormozi", "garyvee", "blakely"];
  while (keys.length > 7) {
    const drop = expendable.find((k) => keys.includes(k));
    if (!drop) break;
    keys.splice(keys.indexOf(drop), 1);
  }
  return keys.map((k) => ({ seat: k, why: whyFor(k, L) }));
}

// ------------------------------------------------------------------ demo mode: a scripted table
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pace = () => sleep(600 + Math.floor(Math.random() * 300));
const isShowcase = (idea = "") => /roast ?room/i.test(idea);
const subject = (idea = "") => String(idea).replace(/\s+/g, " ").trim().slice(0, 70).replace(/[.,;:]+$/, "");

const SHOWCASE_TAKES = {
  bezos: "Prije nego što išta gradite: tko je kupac, student ili fakultet? To su dva različita proizvoda. I koliko je ovo reverzibilno? Ako prvih pet studenata ne donese dokaze, što ste naučili i što mijenjate?",
  graham: "Pitanje je žele li studenti ovo ili samo kažu da žele. Ako pet studenata ne obavi pet razgovora kad im alat to zada, nemate proizvod nego još jedan chatbot. To bih testirao prvi.",
  hormozi: "Tko plaća i za što? Student neće platiti pet eura da mu netko kaže da je u krivu. Fakultet možda hoće, ako mu to smanji broj mrtvih projekata. Ponuda mora biti jasna prije koda.",
  garyvee: "Gdje su ti ljudi danas? U studentskim Discordima, u grupama na Instagramu, na TikToku. Ako tamo nitko ne priča o provjeri ideja, nemate pažnju, imate alat koji nitko ne vidi.",
  martell: "Vaše vrijeme je ograničenje. Petlja ima pet koraka i zaključan korak koji ovisi o tuđem ponašanju. Tko od vas tjedno zove studente da ih provede kroz test? Ako nitko, petlja se neće zatvarati.",
  wickman: "Može li ovaj proces raditi bez vas u sobi? Svaki korak treba jasnog vlasnika i jednu mjeru: koliko ideja uđe, koliko dođe do dokaza. Bez tog brojača ne znate radi li stroj.",
  buffett: "Trajni razlog da netko plaća: štedi li im ovo novac ili ih čuva od gubitka? Ako student ništa ne uloži, ništa ne gubi i ništa ne plaća. Gledajte na dno, ne na vrh.",
  naval: "Gradi li ovo nešto što posjedujete dok spavate, ili iznajmljujete sate mentorstva kroz sučelje? Ako svaki test traži vaš poziv, to je posao, ne poluga.",
  sanchez: "Netko već prodaje provjeru ideja fakultetima: radionice, natječaji, inkubatori. Zašto ne kupiti ili partnerirati s tim programom umjesto graditi još jedan alat od nule?",
  blakely: "Hoće li student koji prođe petlju to sam ispričati cimeru? Ako proizvod ne izaziva priču, nema rasta bez plaćenog oglasa. Prvo napravite da ga jedan student voli.",
  leila: "Tko u timu vodi studente kad odustanu na zaključanom koraku? To je posao s ljudima, ne s kodom. Ako nitko ne želi tu ulogu, petlja puca na petom koraku.",
  musk: "Koje je stvarno ograničenje: alat ili volja studenata da izađu van? Ako je volja, izbacite pola koraka i testirajte samo zaključani korak, ručno, ovaj tjedan.",
};
const SHOWCASE_EVIDENCE = {
  bezos: "Pet studenata koji nakon razgovora kažu tko bi platio: oni ili fakultet, i zašto.",
  graham: "Pet studenata koji u roku od tjedan dana stvarno obave zadane razgovore i donesu bilješke.",
  hormozi: "Jedan fakultet ili inkubator koji potpiše pilot s cijenom, ili student koji plati unaprijed.",
  garyvee: "Objava u studentskoj grupi na koju se u 48 sati javi pet ljudi s idejom.",
  martell: "Kalendar za sljedeća dva tjedna s imenom osobe koja vodi studente kroz test.",
  wickman: "Tablica s brojem ideja koje su ušle i brojem koje su došle do predanih dokaza, vođena tjedan dana.",
  buffett: "Netko tko je već platio za provjeru ideje: mentor, tečaj, natječaj, i koliko.",
  naval: "Jedan test koji je student završio bez ijednog vašeg poziva.",
  sanchez: "Razgovor s jednim postojećim programom o partnerstvu umjesto gradnje.",
  blakely: "Student koji je sam preporučio alat drugom studentu, bez poticaja.",
  leila: "Ime osobe u timu koja vodi studente kroz zaključani korak i koliko sati tjedno.",
  musk: "Pet studenata provedenih kroz zaključani korak ručno, bez alata, ovaj tjedan.",
};
const GENERIC_TAKES = {
  hr: (s) => ({
    bezos: `Prvo pitanje: tko je točno kupac za „${s}” i je li ovo odluka koju možete povući? Ako prvih pet razgovora pokaže drugog kupca, mijenjate li proizvod ili kupca?`,
    graham: "Žele li ljudi ovo ili samo kažu da žele? Pokažite mi nekoga tko je problem već pokušao riješiti sam, prošli mjesec. Bez toga je sve ostalo ukras.",
    hormozi: "Tko plaća, koliko i za koji rezultat? Ako ponudu ne možete reći u jednoj rečenici s cijenom, nemate posao nego hobi. Prvo ponuda, onda proizvod.",
    garyvee: "Gdje su ti ljudi kad ne razmišljaju o vašem proizvodu? Grupe, Discord, TikTok, tržnica. Ako ne znate gdje im je pažnja, ne znate ni kako do prvih dvadeset.",
    martell: "Koliko sati tjedno ovo stvarno dobiva od vas? Prvi test traži pet razgovora, ne pet dana koda. Ako sati idu u gradnju, pretpostavke ostaju neprovjerene.",
    wickman: "Može li najjednostavnija verzija raditi ručno, s jednim vlasnikom i jednom mjerom tjedno? Ako proces ovisi o jednoj osobi koja sve drži u glavi, ne skalira.",
    buffett: "Koji je trajni razlog da netko ovo plaća i što se događa kad se prvi val oduševljenja ohladi? Gledam na dno: koliko možete izgubiti ako ste u krivu?",
    naval: "Gradite li nešto što radi dok spavate, ili iznajmljujete svoje sate kroz drugo sučelje? Ako svaka isporuka traži vas, to je posao, ne poluga.",
    sanchez: "Netko već zarađuje na ovom problemu, dosadno i profitabilno. Zašto ne kupiti ili partnerirati s tim umjesto graditi od nule?",
    blakely: "Hoće li prvi kupac ovo sam ispričati prijatelju? Ako proizvod ne izaziva priču, rast ćete samo plaćenim oglasima. Prvo neka ga jedan čovjek voli.",
    leila: "Tko u timu radi posao koji nitko ne želi: zvati, pratiti, popravljati? Ako je odgovor „svi”, nitko. Proces pada na ljudima, ne na ideji.",
    musk: "Koje je stvarno ograničenje ovdje? Vjerojatno nije tehnologija. Izbacite pola koraka i testirajte samo to jedno, ručno, ovaj tjedan.",
  }),
  en: (s) => ({
    bezos: `First question: who exactly is the customer for "${s}", and is this a decision you can walk back? If the first five conversations point to a different customer, do you change the product or the customer?`,
    graham: "Do people want this, or do they say they want it? Show me someone who tried to solve the problem themselves last month. Without that, everything else is decoration.",
    hormozi: "Who pays, how much, and for what result? If you cannot say the offer in one sentence with a price, you have a hobby, not a business. Offer first, product second.",
    garyvee: "Where are these people when they are not thinking about your product? Groups, Discord, TikTok, the market. If you do not know where their attention is, you do not know how to reach the first twenty.",
    martell: "How many hours a week does this actually get from you? The first test needs five conversations, not five days of code. If the hours go into building, the assumptions stay untested.",
    wickman: "Can the simplest version run by hand, with one owner and one number a week? If the process lives in one person's head, it does not scale.",
    buffett: "What is the durable reason anyone pays for this, and what happens when the first wave of excitement cools? I look at the downside: how much can you lose if you are wrong?",
    naval: "Are you building something that works while you sleep, or renting your hours through a different interface? If every delivery needs you, it is a job, not leverage.",
    sanchez: "Someone already makes money on this problem, boring and profitable. Why not buy or partner with that instead of building from zero?",
    blakely: "Will the first customer tell a friend about this on their own? If the product does not start a story, you only grow with paid ads. Make one person love it first.",
    leila: "Who on the team does the work nobody wants: calling, following up, fixing? If the answer is everyone, it is no one. Processes fail on people, not ideas.",
    musk: "What is the real constraint here? Probably not the technology. Cut half the steps and test that one thing by hand this week.",
  }),
};
const GENERIC_EVIDENCE = {
  hr: { bezos: "Pet razgovora u kojima kupac sam kaže tko bi platio i zašto.", graham: "Jedna osoba koja je prošli mjesec sama tražila rješenje i što je napravila.", hormozi: "Netko tko je platio unaprijed ili ostavio polog.", garyvee: "Objava u jednoj grupi i pet odgovora u 48 sati.", martell: "Kalendar s pet dogovorenih razgovora do petka.", wickman: "Ručno isporučena prva verzija jednom kupcu, s bilješkom koliko je trajalo.", buffett: "Nekoliko ljudi koji su za sličnu stvar već platili i koliko.", naval: "Jedna isporuka koja se dogodila bez vašeg sudjelovanja.", sanchez: "Jedan razgovor s nekim tko već zarađuje na ovom problemu.", blakely: "Kupac koji je proizvod sam preporučio drugome.", leila: "Ime osobe koja vodi prve kupce i koliko sati tjedno.", musk: "Jedno ograničenje testirano ručno ovaj tjedan, bez koda." },
  en: { bezos: "Five conversations where the customer says who would pay and why.", graham: "One person who looked for a solution themselves last month, and what they did.", hormozi: "Someone who paid up front or left a deposit.", garyvee: "One post in one group and five replies within 48 hours.", martell: "A calendar with five conversations booked by Friday.", wickman: "The first version delivered by hand to one customer, with a note of how long it took.", buffett: "A few people who already paid for something similar, and how much.", naval: "One delivery that happened without you.", sanchez: "One conversation with someone already making money on this problem.", blakely: "A customer who recommended the product to someone else unprompted.", leila: "The name of the person who runs the first customers, and the hours a week.", musk: "One constraint tested by hand this week, without code." },
};
const CHAIR_LINES = {
  showcase: ["Graham i Hormozi otvaraju isto pitanje s dvije strane: hoće li studenti išta napraviti, i tko to plaća.", "Gary V i Martell gledaju kanal i vrijeme tima, Wickman traži mjeru. Buffett zatvara s rizikom."],
};
const DEFAULT_BOARD_KEYS = ["bezos", "graham", "hormozi", "garyvee", "martell", "wickman", "buffett"];
const names = (keys) => keys.map((k) => byKey[k]?.short || k);
function chairLinesFor(board, L, show) {
  if (show && board.join() === DEFAULT_BOARD_KEYS.join()) return CHAIR_LINES.showcase;
  const n = names(board);
  const E = L.code === "en";
  const first = n.slice(0, 3), second = n.slice(3, 6);
  const l1 = first.length >= 2
    ? (E ? `${first.slice(0, -1).join(", ")} and ${first.at(-1)} circle the same thing: proof that someone already has the problem, before anything gets built.` : `${first.slice(0, -1).join(", ")} i ${first.at(-1)} kruže oko istog: dokaz da netko već ima problem, prije nego što se išta gradi.`)
    : "";
  const l2 = second.length >= 2
    ? (E ? `${second.slice(0, -1).join(", ")} and ${second.at(-1)} look at the channel, the team and the downside. Different angles, same test.` : `${second.slice(0, -1).join(", ")} i ${second.at(-1)} gledaju kanal, tim i rizik. Različiti kutovi, isti test.`)
    : "";
  return [l1, l2];
}
// which seats stand behind an assumption of a given type, in demo mode
const SEATS_BY_TYPE = { problem: ["graham", "bezos", "musk"], customer: ["bezos", "graham", "blakely"], pay: ["hormozi", "buffett", "sanchez"], channel: ["garyvee", "blakely"], feasibility: ["wickman", "martell", "leila", "musk"], other: ["buffett", "naval"] };
const SHOWCASE_SEATS = [["graham", "martell"], ["hormozi", "buffett"], ["graham", "bezos"], ["bezos"], ["garyvee"], ["wickman"], ["garyvee"]]; // by rank, matching roast-demo's showcase list
const LENS_TYPE = { bezos: "customer", graham: "problem", hormozi: "pay", garyvee: "channel", martell: "feasibility", wickman: "feasibility", buffett: "pay", naval: "other", sanchez: "pay", blakely: "customer", leila: "feasibility", musk: "feasibility" };

async function runDemo(s, L, board) {
  const show = isShowcase(s.idea);
  const E = L.code === "en";
  const takes = show ? SHOWCASE_TAKES : (GENERIC_TAKES[E ? "en" : "hr"])(subject(s.idea));
  const evidence = show ? SHOWCASE_EVIDENCE : GENERIC_EVIDENCE[E ? "en" : "hr"];
  const chair = chairLinesFor(board, L, show);
  const base = await demo.assumptions({ idea: s.idea, lang: L.code });
  const byType = (type) => base.assumptions.find((a) => a.type === type) || base.assumptions[0];
  const played = [];
  for (const [i, key] of board.entries()) {
    emit(s, "seat_start", { seat: key });
    await pace();
    const a = byType(LENS_TYPE[key] || "other");
    const text = takes[key] || takes.graham;
    played.push({ seat: key, text });
    emit(s, "seat", { seat: key, text, assumption: { text: a.text, type: a.type, impact: a.impact, uncertainty: a.uncertainty, why: a.why }, evidenceWanted: evidence[key] || "" });
    if (i === 2 && chair[0] && board.length > 3) { await sleep(300); emit(s, "chair", { text: chair[0] }); }
    if (i === 5 && chair[1] && board.length > 6) { await sleep(300); emit(s, "chair", { text: chair[1] }); }
  }
  await sleep(500);
  const frag = (t) => (t.length <= 120 ? t : t.slice(0, 117).replace(/\s+\S*$/, "") + "…");
  const list = base.assumptions.map((a, i) => {
    const seats = (show ? SHOWCASE_SEATS[i] || SEATS_BY_TYPE[a.type] || [] : SEATS_BY_TYPE[a.type] || ["buffett"]).filter((k) => board.includes(k) && takes[k]);
    const chosen = seats.length ? seats : [board[0]];
    return { ...a, seats: chosen, quote: { seat: chosen[0], text: frag(takes[chosen[0]]) } };
  });
  const result = { title: base.title, oneLiner: base.oneLiner, customer: base.customer, assumptions: list, takes: played };
  s.result = result;
  emit(s, "assumptions", result);
  finish(s, "done");
}
