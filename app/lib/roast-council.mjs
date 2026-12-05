// The idea council: after the founder submits an idea, every seat at the table (the original
// twelve advisors, each with its brain, or whichever seats the founder picked) gives one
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
  let chairSoFar = "";
  const onTake = async (key, r) => {
    takes.push({ seat: key, text: r.text, assumption: r.assumption, evidenceWanted: r.evidenceWanted, reactsTo: r.reactsTo });
    emit(s, "seat", { seat: key, text: r.text, assumption: r.assumption, evidenceWanted: r.evidenceWanted, reactsTo: r.reactsTo });
  };
  // A discussion, not a poll: seats speak in waves (ROAST_WAVE seats at a time). The first wave
  // reads the idea cold; every later wave hears the takes so far and the Chair's one-line read of
  // the tension, and must disagree or add rather than repeat. Each seat also gets its own angle
  // brief, so the obvious assumption is named once, by whoever owns that dimension.
  const WAVE = Math.max(1, Math.min(board.length, Number(process.env.ROAST_WAVE) || 3));
  for (let i = 0; i < board.length; i += WAVE) {
    const wave = board.slice(i, i + WAVE);
    const ctx = { board, heard: takes.slice(), chair: chairSoFar };
    await Promise.allSettled(wave.map((key) => seatTake(s.idea, L, key, kb, ctx).then((r) => onTake(key, r)).catch((e) => console.error(`[idea-council] seat ${key} failed:`, e?.message || e))));
    if (takes.length && i + WAVE < board.length) {
      try { const line = await chairLine(L, takes.slice()); if (line) { chairSoFar = line; emit(s, "chair", { text: line }); } } catch { /* a missing chair line is fine */ }
    }
  }
  if (!takes.length) throw new Error(runnerMode() === "cli" ? "No seat answered. Check that `claude -p` works in a terminal (claude --version, and that you are logged in)." : "No seat answered. Check ANTHROPIC_API_KEY and the model.");

  const merged = await chairMerge(s.idea, L, takes, board);
  s.result = merged;
  emit(s, "assumptions", merged);
  finish(s, "done");
}

// ------------------------------------------------------------------ api / cli mode: one take per seat
const SEAT_SCHEMA = S.obj({
  take: S.str,
  reactsTo: S.str,
  assumption: S.obj({ text: S.str, type: TYPES, impact: S.int, uncertainty: S.int, why: S.str }),
  evidenceWanted: S.str,
});

async function seatTake(idea, L, key, kb = "", ctx = {}) {
  const seat = byKey[key];
  const others = (ctx.board || []).filter((k) => k !== key && byKey[k]).map((k) => `${byKey[k].short}: ${byKey[k].pillar}`).join("; ");
  const heard = ctx.heard || [];
  const angle = `
YOUR ANGLE
Your pillar: ${seat.pillar}. The question you never let go: ${seat.question || ""}. The dimension you grade: ${seat.dimension || seat.pillar}.
The table divides the work. The other seats own: ${others || "nothing else; you are alone"}.
Attack from your own dimension. The most obvious assumption, the one anyone at the table would name first, belongs to whoever owns that dimension; if that is not you, give it at most half a sentence and go to the assumption only your lens catches. Prefer an assumption type that matches your dimension. Two seats saying the same thing is a wasted seat.`;
  const table = heard.length ? `

<table_so_far>
${takesText(heard)}
</table_so_far>${ctx.chair ? `
<chair_so_far>${ctx.chair}</chair_so_far>` : ""}

You speak after these seats. This is a discussion, not a poll: open by disagreeing with one of them by short name, or by adding what nobody has said. Never repeat an assumption already on the table, even reworded; if yours is taken, take the next one in your dimension. Set "reactsTo" to the key of the seat you answer (one of: ${heard.map((x) => x.seat).join(", ")}), or "" if you add something new.` : `

You speak first, before the other seats. Set "reactsTo" to "".`;
  const out = await generate({
    system: systemFor(key), schema: SEAT_SCHEMA, maxTokens: 2000, label: `take:${key}`,
    prompt: `OPRAVD.AI, IDEA COUNCIL: FIRST READ

A young founder in Croatia brought an idea for a first read by the board. You hold the ${seat.short.toUpperCase()} seat (${seat.pillar}). The founder has not invested much yet; the board's job is to find the assumption to test first, not to judge the idea.${kb}

<idea>
${idea}
</idea>

${angle}${table}

Give your read in ${L.name}, first person, in your own voice and through your own lens.

- "take": at most 45 words, spoken like one line at a table. Name the single assumption in your dimension you would attack first, and why. No preamble, no greeting, no "as X I think", no source ids or citations here. When you answer another seat, use their short name in the first sentence.
- "assumption": that assumption as one testable sentence about the world (not about the product), with type (problem | customer | pay | channel | feasibility | other), impact 1 to 5 (how badly the idea breaks if it is false), uncertainty 1 to 5 (how little real evidence exists; the founder's conviction, friends' praise and AI estimates are not evidence), and "why" in one sentence.
- "evidenceWanted": one sentence on what evidence from real people would satisfy you. Prefer past behaviour or money changing hands (the evidence ladder: compliments < stories < workarounds < money already spent < commitments); never ask for a survey when a past-behaviour signal is possible.
- Roast the assumption, not the founder. Never say or imply the idea will fail or succeed, never give odds, never invent market numbers; use only numbers that appear in the idea text.
- Keep the enum values literal; translate only the prose.`,
  });
  const reactsTo = heard.some((x) => x.seat === out.reactsTo) ? String(out.reactsTo) : "";
  return {
    text: String(out.take || "").replace(/\s+/g, " ").trim().slice(0, 400),
    reactsTo,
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
  return `[${t.seat}: ${s?.short || t.seat}, ${s?.pillar || ""}${t.reactsTo ? `, answering ${byKey[t.reactsTo]?.short || t.reactsTo}` : ""}]\ntake: ${t.text}\nassumption: ${a.text} (type ${a.type}, impact ${a.impact}, uncertainty ${a.uncertainty}) — ${a.why}\nevidence wanted: ${t.evidenceWanted}`;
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
    assumptions: list, takes: takes.map((t) => ({ seat: t.seat, text: t.text, reactsTo: t.reactsTo || "" })),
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
    rimac: "Je li ambicija dovoljno velika i može li se izvesti iz Hrvatske.", cvetojevic: "Što investitor vidi osim priče: tko je već platio.",
    sumina: "Odakle prvih tisuću korisnika i koliko svaki košta.", car: "Što se može isporučiti u 30 dana i hoće li se itko vratiti.",
    bakic: "Brojke: trošak, prihod i točka pokrića prije entuzijazma.",
    burazin: "Hoće li developeri sami posegnuti za ovim i može li rasti globalno od prvog dana.", cvetic: "Tko kod kupca potpisuje, koliko traje prodaja i kako se skalira bez kaosa.",
    boban: "Zašto bi kupac zapamtio brend i vratio se umjesto da ode jeftinijem.",
    kutic: "Može li rasti u sto zemalja bez osnivača u svakoj prodaji i tko je prvi veliki kupac.", cenan: "Je li AI ovdje stvarna prednost ili omot, i što je spremno prije traženja novca.",
    ercegovic: "Kad stiže prvi profit i od čega se plaćaju računi dok ne stigne.", sabol: "Je li proizvod tako jednostavan da ga korisnici sami šire i vraćaju mu se.",
    zdralovic: "Tko ovo kupuje za pet godina i koji partner drži firmu živom do tada.", mikac: "Koliko kapitala treba do sljedeće prekretnice i pod kojim uvjetima.",
  },
  en: {
    bezos: "Who the customer is and how reversible the decision is.", graham: "Do people actually want this: past behaviour before opinions.",
    hormozi: "Who pays, how much, and for what result.", garyvee: "Where these people's attention is today, and how to reach the first twenty.",
    martell: "How many hours a week this gets, and who runs the test.", wickman: "Can the process run without you, with one number.",
    buffett: "Downside guard: how much you lose if you are wrong.", naval: "Does this build leverage and ownership, or rent out your time.",
    sanchez: "Build it, or buy something that already works.", blakely: "Will customers love the product enough to sell it for you.",
    leila: "Can the team and its leadership carry this, and who has to change.", musk: "What the real constraint is, and which steps can go.",
    rimac: "Is the ambition big enough, and can it be executed from Croatia.", cvetojevic: "What an investor sees besides the story: who has paid.",
    sumina: "Where the first thousand users come from and what each costs.", car: "What can ship in 30 days and whether anyone comes back.",
    bakic: "The numbers: cost, revenue and break-even before enthusiasm.",
    burazin: "Will developers reach for this themselves, and can it grow globally from day one.", cvetic: "Who signs at the customer, how long the sale takes, and how it scales without chaos.",
    boban: "Why a customer would remember the brand and come back instead of going cheaper.",
    kutic: "Can it grow in a hundred countries without the founder in every sale, and who is the first big customer.", cenan: "Is the AI a real edge or a wrapper, and what is ready before raising money.",
    ercegovic: "When the first profit arrives and what pays the bills until then.", sabol: "Is the product simple enough that users spread it themselves and come back.",
    zdralovic: "Who buys this in five years and which partner keeps the company alive until then.", mikac: "How much capital the next milestone really needs, and on what terms.",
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
  // the Croatian seats: numbers, product, growth, investor, ambition
  if (has(/cijen|pric|prihod|revenue|troš|cost|marž|margin|profit|financ|brojk|number|€|eur|pretplat|subscri|kredit|loan/)) add("bakic");
  if (has(/proizvod|product|softver|software|app|aplikac|platform|mvp|prototip|prototype|web|saas|alat|tool/)) add("car");
  if (has(/korisni|users|igr|game|rast|growth|akvizic|download|instal|marketing|oglas|ads|kanal|channel/)) add("sumina");
  if (has(/invest|ulag|ulož|anđe|angel|fundrais|kapital|capital|\bvc\b|dionic|udjel|equity|pitch/)) add("cvetojevic");
  if (has(/hrvat|croat|zagreb|split|rijeka|osijek|hardver|hardware|proizvodnj|manufactur|\bauto|robot|global|svijet|world|export|izvoz/)) add("rimac");
  if (has(/developer|programer|\bapi\b|\bsdk\b|open.?source|infrastruktur|infrastructure|cloud|devtool|dev tool|ai agent|agent[ia]|\bllm\b|github/)) add("burazin");
  if (has(/b2b|enterprise|poduzeć|tvrtk|korporac|\bbank|telekom|prodajn|sales|ugovor|contract|nabav|procurement|\bcrm\b|\berp\b|odjel/)) add("cvetic");
  if (has(/brend|brand|lojaln|loyal|premium|organsk|\bbio\b|\beko|retail|dućan|povrat|identitet|ambalaž|packag/)) add("boban");
  if (has(/telekom|telecom|\bsms\b|cpaas|sto zemalja|hundred countries|globaln|global|izvoz|export|skalir|scal(e|ing)/)) add("kutic");
  if (has(/\bai\b|umjetn|artificial|machine learning|strojno|\bmodel|algorit|\bllm\b|podatk|\bdata\b|fundrais|regulac|gdpr|ai act/)) add("cenan");
  if (has(/profit|marž|margin|novčan|cash|gotovin|račun|troš|cost|obrt|mali biznis|small business|freelanc|usluž|service|samozapo/)) add("ercegovic");
  if (has(/\bapp\b|aplikac|korisni|users|\bux\b|jednostav|simple|download|skinut|viral|preporu|word of mouth|b2c|potroša|consumer|mobiln|mobile/)) add("sabol");
  if (has(/\bvc\b|fond|\bfund|exit|izlaz|prodaj[au] (firm|tvrtk)|akvizic|acqui|partner|business development|amerik|america|\busa\b/)) add("zdralovic");
  if (has(/kapital|capital|runda|round|seed|series [ab]|investic|ulag|\boem\b|proizvodnj|manufactur|hardver|hardware|operativ|operations/)) add("mikac");
  const matched = new Set(keys); // seats the idea itself called for; fill-ins go first when trimming
  for (const k of ["bakic", "car", "sumina", "cvetojevic", "rimac", "burazin", "cvetic", "boban", "sabol", "ercegovic", "kutic", "cenan", "zdralovic", "mikac", "hormozi", "martell", "garyvee", "wickman"]) { if (keys.length >= 5) break; add(k); }
  // too many hits: drop the most expendable first, never the base trio
  const expendable = ["wickman", "martell", "leila", "musk", "sanchez", "naval", "mikac", "zdralovic", "cenan", "kutic", "ercegovic", "sabol", "boban", "cvetic", "burazin", "rimac", "sumina", "car", "cvetojevic", "bakic", "garyvee", "blakely", "hormozi"];
  while (keys.length > 7) {
    const drop = expendable.find((k) => keys.includes(k) && !matched.has(k)) || expendable.find((k) => keys.includes(k));
    if (!drop) break;
    keys.splice(keys.indexOf(drop), 1);
  }
  return keys.map((k) => ({ seat: k, why: whyFor(k, L) }));
}

// ------------------------------------------------------------------ demo mode: a scripted table
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pace = () => sleep(600 + Math.floor(Math.random() * 300));
const isShowcase = (idea = "") => /^\s*doka[žz]i\b|doka[žz]i\s*:|opravd\.?ai|roast ?room/i.test(idea);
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
  rimac: "Alat koji studentima kaže da izađu van i provjere ideju? Dobro, ali ambicija je mala ako ostane na jednom fakultetu. Napravite ga da radi za svakog klinca s idejom u regiji, pa vidite hoće li prvih pet uopće obaviti razgovore.",
  cvetojevic: "Kao anđeo gledam ovako: studenti nemaju novca, fakulteti imaju proračun. Pokažite mi jedan fakultet koji je platio pilot, pa ćemo razgovarati. Do tada je ovo lijep alat bez kupca.",
  sumina: "Odakle dolazi prvih tisuću studenata? Ako je odgovor „profesor će ih poslati”, to je jedan kanal koji ne skalira. Mjerite koliko ih dođe do zaključanog koraka, to je vaša retencija.",
  car: "Ovo se može isporučiti u trideset dana bez animiranih glava: forma, pet pitanja i zaključani korak. Napravite to prvo, dajte petorici studenata i gledajte hoće li se vratiti s dokazima.",
  bakic: "Brojke: koliko studenata godišnje ima ideju, koliko ih plati pet eura i koliko košta svaki razgovor s modelom? Ako trošak po studentu prelazi prihod, imate humanitarnu akciju, ne proizvod.",
  burazin: "Ovo je alat za studente, ne za developere, pa pitam drugo: radi li ista petlja za studenta u Lisabonu kao u Zagrebu? Ako je sve vezano na hrvatska pravila i jedan fakultet, nemate proizvod nego lokalni projekt.",
  cvetic: "Student neće platiti, fakultet hoće. Ali tko na fakultetu potpisuje i koliko traje ta prodaja? Ako je odgovor „dekan, za godinu dana”, trebate jedan pilot s imenom i datumom prije ikakvog skaliranja.",
  boban: "Zašto bi se student vratio nakon prvog roasta? Brend ovdje nije logo nego osjećaj da ga je netko ozbiljno uzeo. Ako nakon prve runde nema razloga za povratak, lojalnost ne postoji.",
  kutic: "Alat za studente u Hrvatskoj je malo tržište. Isti problem imaju studenti u Poljskoj i Portugalu, a fakulteti kupuju sporo. Pokažite mi jedan fakultet koji plaća i proces koji se ponavlja u drugoj zemlji bez vas.",
  cenan: "Što je ovdje AI prednost, a što bi napravio običan upitnik? Ako je model samo omot oko pet pitanja, investitor to vidi u minuti. Pokažite što model vidi u bilješkama što čovjek ne bi stigao.",
  ercegovic: "Kad ovo donosi prvi euro i tko ga plaća? Student neće, fakultet možda za godinu dana. Dok čekate, od čega živite? Napravite plaćenu radionicu ovaj mjesec i pustite alat da je podrži.",
  sabol: "Photomath je rastao jer je radio jednu stvar odlično u tri sekunde. Ovdje korisnik prolazi šest koraka i mora izaći van. Što je najmanja verzija koju bi student sam pokazao cimeru bez da ga itko tjera?",
  zdralovic: "Tko ovo kupuje za pet godina: edtech, inkubator, sveučilište? Bez tog odgovora gradite projekt, ne firmu. I koji partner vam već sutra daje pristup studentima, da ne krećete od nule?",
  mikac: "Koliko vam novca stvarno treba do prvog plaćenog pilota? Vjerojatno manje nego što mislite i više vremena. Napišite prekretnicu, iznos i tko ga daje pod kojim uvjetima, prije ijednog razgovora s investitorom.",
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
  rimac: "Pet studenata izvan vašeg fakulteta koji su sami prošli petlju do kraja.",
  cvetojevic: "Jedan fakultet ili inkubator koji je potpisao plaćeni pilot.",
  sumina: "Kanal iz kojeg je došlo prvih sto studenata i koliko ih je došlo do zaključanog koraka.",
  car: "Verzija bez animacija isporučena petorici studenata, s brojem povratnika nakon tjedan dana.",
  bakic: "Trošak po studentu (pozivi modelu) nasuprot prihodu po studentu, za prvih dvadeset.",
  burazin: "Jedan student izvan Hrvatske koji je prošao petlju bez vaše pomoći.",
  cvetic: "Ime osobe na fakultetu koja može potpisati pilot i datum prvog sastanka.",
  boban: "Pet studenata koji su se vratili na drugu pretpostavku bez podsjetnika.",
  kutic: "Jedan fakultet izvan Hrvatske koji je odgovorio na ponudu pilota s cijenom.",
  cenan: "Deset bilješki iz razgovora u kojima je model označio nešto što mentor nije vidio, potvrđeno od mentora.",
  ercegovic: "Prvi plaćeni račun, makar za radionicu od sto eura, i tko ga je platio.",
  sabol: "Pet studenata koji su sami poslali link drugom studentu, bez poticaja.",
  zdralovic: "Jedan partner s pristupom studentima koji je pristao na zajednički pilot, s datumom.",
  mikac: "Jedna stranica: prekretnica, iznos do nje i tri imena koja bi to mogla financirati.",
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
    rimac: `Je li „${s}” dovoljno veliko za deset godina života? Ako jest, bez izgovora o Hrvatskoj: prototip rukama, ovaj mjesec, pred nekim tko može platiti.`,
    cvetojevic: "Kao investitor pitam: što mi pokazujete osim priče? Jedan kupac koji je platio vrijedi više od pedeset slajdova. Dok toga nema, nemate posao nego hobi s prezentacijom.",
    sumina: `Odakle prvih tisuću korisnika za „${s}” i koliko svaki košta? Bez kanala i cijene akvizicije ne znate hoće li se ovo ikad isplatiti. Mjerite od prvog dana.`,
    car: `Što od „${s}” možete isporučiti u trideset dana, ružno ali korisno? Dajte to petorici ljudi i gledajte vraćaju li se. Ostalo je plan, a planovi ne rade.`,
    bakic: "Gdje su brojke? Koliko košta kupac, koliko donosi, kad ste na nuli? Ako se te tri brojke ne poklope na papiru, neće ni u životu. Pokažite mi račun, ne entuzijazam.",
    burazin: `Ako „${s}” ciljaš samo na Hrvatsku, već si premali. Tko je korisnik koji ovo sam uzme i proba bez prodajnog razgovora, i radi li isto u drugoj zemlji? Pokaži mi deset stranaca koji su se sami prijavili.`,
    cvetic: "Tko kod kupca potpisuje i tko plaća, jer to često nisu iste osobe? Koliko traje od prvog sastanka do ugovora? Ako ne znaš ta dva odgovora, nemaš prodajni proces, imaš nadu.",
    boban: `Zašto bi se kupac „${s}” vratio drugi i treći put? Cijena ga dovede jednom, povjerenje ga vrati. Što radiš da te zapamti, i što bi rekao prijatelju o tebi u jednoj rečenici?`,
    kutic: `Može li „${s}” rasti u sto zemalja bez tebe u svakoj prodaji? Ako svaki kupac traži sastanak s osnivačem, imaš obrt, ne platformu. Tko je prvi veliki kupac koji otvara vrata ostalima?`,
    cenan: "Što je ovdje stvarna AI prednost, a što bi napravila obična tablica? Investitor to pita u prvoj minuti. Prije novca pokaži podatke koje samo ti imaš i jedan rezultat koji model daje bolje od čovjeka.",
    ercegovic: `Kad „${s}” donosi prvi profit i od čega plaćaš račune dok ne donese? Posao koji ne zarađuje od prvih kupaca rijetko prozaradi kasnije. Naplati nešto ovaj mjesec, pa onda gradi.`,
    sabol: `Rješava li „${s}” jedan jasan problem tako jednostavno da ga korisnik sam pokaže prijatelju? Ako trebaš objašnjavati, nemaš proizvod nego ideju. Izbaci sve osim te jedne stvari i gledaj vraćaju li se.`,
    zdralovic: `Tko kupuje „${s}” za pet godina i zašto? Ako ne znaš kupca firme, ne znaš ni kako je graditi. I koji partner ti daje kupce sutra, umjesto da ih skupljaš jednog po jednog?`,
    mikac: "Koliko novca ti stvarno treba do sljedeće prekretnice, ne do kraja priče? Napiši prekretnicu, iznos i tko ga daje pod kojim uvjetima. Strateški partner koji je i kupac često vrijedi više od fonda.",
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
    rimac: `Is "${s}" big enough for ten years of your life? If so, no excuses about your country: build the prototype by hand this month and show someone who can pay.`,
    cvetojevic: "As an investor I ask: what are you showing me besides a story? One customer who paid is worth more than fifty slides. Until then you have a hobby with a deck, not a business.",
    sumina: `Where do the first thousand users of "${s}" come from, and what does each cost? Without a channel and an acquisition cost you cannot know if this ever pays. Measure from day one.`,
    car: `What part of "${s}" can you ship in thirty days, ugly but useful? Hand it to five people and watch whether they come back. The rest is a plan, and plans do not ship.`,
    bakic: "Where are the numbers? What does a customer cost, what do they bring in, when do you break even? If those three do not add up on paper, they will not add up in life. Show me the math, not the enthusiasm.",
    burazin: `If "${s}" targets only Croatia you are already too small. Who picks this up and tries it alone, without a sales call, and does it work the same in another country? Show me ten strangers who signed up by themselves.`,
    cvetic: "Who signs at the customer and who pays, because those are often different people? How long from first meeting to contract? Without those two answers you have hope, not a sales process.",
    boban: `Why would a customer of "${s}" come back a second and a third time? Price brings them once, trust brings them back. What do you do to be remembered, and what would they say about you in one sentence?`,
    kutic: `Can "${s}" grow in a hundred countries without you in every sale? If every customer wants a meeting with the founder you have a shop, not a platform. Who is the first big customer that opens doors to the rest?`,
    cenan: "What is the real AI edge here, and what would a plain spreadsheet do? An investor asks that in the first minute. Before money, show data only you have and one result the model gets better than a person.",
    ercegovic: `When does "${s}" make its first profit, and what pays the bills until then? A business that does not earn from its first customers rarely earns later. Charge for something this month, then build.`,
    sabol: `Does "${s}" solve one clear problem so simply that a user shows it to a friend unprompted? If you have to explain it, you have an idea, not a product. Cut everything but that one thing and watch who comes back.`,
    zdralovic: `Who buys "${s}" in five years, and why? If you do not know the buyer of the company you do not know how to build it. And which partner gives you customers tomorrow instead of one by one?`,
    mikac: "How much money do you really need to the next milestone, not to the end of the story? Write the milestone, the amount and who gives it on what terms. A strategic partner who is also a customer often beats a fund.",
  }),
};
const GENERIC_EVIDENCE = {
  hr: { bezos: "Pet razgovora u kojima kupac sam kaže tko bi platio i zašto.", graham: "Jedna osoba koja je prošli mjesec sama tražila rješenje i što je napravila.", hormozi: "Netko tko je platio unaprijed ili ostavio polog.", garyvee: "Objava u jednoj grupi i pet odgovora u 48 sati.", martell: "Kalendar s pet dogovorenih razgovora do petka.", wickman: "Ručno isporučena prva verzija jednom kupcu, s bilješkom koliko je trajalo.", buffett: "Nekoliko ljudi koji su za sličnu stvar već platili i koliko.", naval: "Jedna isporuka koja se dogodila bez vašeg sudjelovanja.", sanchez: "Jedan razgovor s nekim tko već zarađuje na ovom problemu.", blakely: "Kupac koji je proizvod sam preporučio drugome.", leila: "Ime osobe koja vodi prve kupce i koliko sati tjedno.", musk: "Jedno ograničenje testirano ručno ovaj tjedan, bez koda.", rimac: "Prototip napravljen rukama i jedna osoba koja ga je vidjela i htjela platiti.", cvetojevic: "Jedan kupac koji je platio, s iznosom i datumom.", sumina: "Jedan kanal s izmjerenom cijenom po korisniku, makar na deset korisnika.", car: "Verzija isporučena petorici ljudi i koliko ih se vratilo nakon tjedan dana.", bakic: "Tablica: trošak po kupcu, prihod po kupcu i mjesec kad ste na nuli.", burazin: "Deset korisnika izvan Hrvatske koji su se sami prijavili i vratili nakon tjedan dana.", cvetic: "Jedan potpisani pilot ili ponuda s imenom osobe koja odlučuje i datumom.", boban: "Pet kupaca koji su kupili drugi put bez popusta i podsjetnika.", kutic: "Jedan kupac izvan Hrvatske koji je kupio bez sastanka s osnivačem.", cenan: "Jedan rezultat modela na stvarnim podacima koji je kupac potvrdio kao bolji od ručnog.", ercegovic: "Prvi plaćeni račun i izračun marže na njemu.", sabol: "Pet korisnika koji su proizvod sami pokazali drugome i vratili se nakon tjedan dana.", zdralovic: "Jedan partner s pristupom kupcima koji je potpisao zajednički pilot.", mikac: "Jedna stranica s prekretnicom, iznosom do nje i tri imena koja bi to financirala." },
  en: { bezos: "Five conversations where the customer says who would pay and why.", graham: "One person who looked for a solution themselves last month, and what they did.", hormozi: "Someone who paid up front or left a deposit.", garyvee: "One post in one group and five replies within 48 hours.", martell: "A calendar with five conversations booked by Friday.", wickman: "The first version delivered by hand to one customer, with a note of how long it took.", buffett: "A few people who already paid for something similar, and how much.", naval: "One delivery that happened without you.", sanchez: "One conversation with someone already making money on this problem.", blakely: "A customer who recommended the product to someone else unprompted.", leila: "The name of the person who runs the first customers, and the hours a week.", musk: "One constraint tested by hand this week, without code.", rimac: "A hand-built prototype and one person who saw it and wanted to pay.", cvetojevic: "One customer who paid, with the amount and the date.", sumina: "One channel with a measured cost per user, even on ten users.", car: "A version delivered to five people and how many came back after a week.", bakic: "A table: cost per customer, revenue per customer and the month you break even.", burazin: "Ten users outside Croatia who signed up by themselves and came back after a week.", cvetic: "One signed pilot or offer with the name of the decision maker and a date.", boban: "Five customers who bought a second time without a discount or a reminder.", kutic: "One customer outside Croatia who bought without a meeting with the founder.", cenan: "One model result on real data that a customer confirmed beats the manual way.", ercegovic: "The first paid invoice and the margin calculated on it.", sabol: "Five users who showed the product to someone else themselves and came back after a week.", zdralovic: "One partner with access to customers who signed a joint pilot.", mikac: "One page with the milestone, the amount to reach it and three names that could fund it." },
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
const SEATS_BY_TYPE = { problem: ["graham", "bezos", "musk", "car", "burazin", "sabol"], customer: ["bezos", "graham", "blakely", "cvetojevic", "boban", "cvetic", "sabol"], pay: ["hormozi", "buffett", "sanchez", "bakic", "cvetojevic", "cvetic", "ercegovic", "mikac"], channel: ["garyvee", "blakely", "sumina", "boban", "kutic", "zdralovic"], feasibility: ["wickman", "martell", "leila", "musk", "car", "rimac", "burazin", "kutic", "cenan", "mikac"], other: ["buffett", "naval", "zdralovic"] };
const SHOWCASE_SEATS = [["graham", "martell"], ["hormozi", "buffett"], ["graham", "bezos"], ["bezos"], ["garyvee"], ["wickman"], ["garyvee"]]; // by rank, matching roast-demo's showcase list
const LENS_TYPE = { kutic: "feasibility", cenan: "feasibility", ercegovic: "pay", sabol: "customer", zdralovic: "other", mikac: "feasibility", burazin: "feasibility", cvetic: "pay", boban: "customer", rimac: "feasibility", cvetojevic: "pay", sumina: "channel", car: "feasibility", bakic: "pay", bezos: "customer", graham: "problem", hormozi: "pay", garyvee: "channel", martell: "feasibility", wickman: "feasibility", buffett: "pay", naval: "other", sanchez: "pay", blakely: "customer", leila: "feasibility", musk: "feasibility" };

async function runDemo(s, L, board) {
  const show = isShowcase(s.idea);
  const E = L.code === "en";
  const takes = show ? SHOWCASE_TAKES : (GENERIC_TAKES[E ? "en" : "hr"])(subject(s.idea));
  const evidence = show ? SHOWCASE_EVIDENCE : GENERIC_EVIDENCE[E ? "en" : "hr"];
  const chair = chairLinesFor(board, L, show);
  // a seat the tables do not know (one added with /newroaster) speaks from its roster question
  const say = (k) => takes[k] || (E
    ? `My question for this idea: ${byKey[k]?.question || "who already has this problem?"} Until a real conversation answers it, everything else is a guess.`
    : `Moje pitanje za ovu ideju: ${byKey[k]?.question || "tko već ima ovaj problem?"} Dok na to nemate odgovor iz stvarnog razgovora, sve ostalo je nagađanje.`);
  const base = await demo.assumptions({ idea: s.idea, lang: L.code });
  const byType = (type) => base.assumptions.find((a) => a.type === type) || base.assumptions[0];
  const played = [];
  for (const [i, key] of board.entries()) {
    emit(s, "seat_start", { seat: key });
    await pace();
    const a = byType(LENS_TYPE[key] || "other");
    const text = say(key);
    played.push({ seat: key, text });
    emit(s, "seat", { seat: key, text, assumption: { text: a.text, type: a.type, impact: a.impact, uncertainty: a.uncertainty, why: a.why }, evidenceWanted: evidence[key] || "" });
    if (i === 2 && chair[0] && board.length > 3) { await sleep(300); emit(s, "chair", { text: chair[0] }); }
    if (i === 5 && chair[1] && board.length > 6) { await sleep(300); emit(s, "chair", { text: chair[1] }); }
  }
  await sleep(500);
  const frag = (t) => (t.length <= 120 ? t : t.slice(0, 117).replace(/\s+\S*$/, "") + "…");
  const list = base.assumptions.map((a, i) => {
    const seats = (show ? SHOWCASE_SEATS[i] || SEATS_BY_TYPE[a.type] || [] : SEATS_BY_TYPE[a.type] || ["buffett"]).filter((k) => board.includes(k));
    const chosen = seats.length ? seats : [board[0]];
    return { ...a, seats: chosen, quote: { seat: chosen[0], text: frag(say(chosen[0])) } };
  });
  const result = { title: base.title, oneLiner: base.oneLiner, customer: base.customer, assumptions: list, takes: played };
  s.result = result;
  emit(s, "assumptions", result);
  finish(s, "done");
}
