// The startup knowledge base (BIRD Incubator 2026/27, compiled for Roast Room) parsed once into
// rules, question-bank items, red flags and sections, plus the slices each generation step gets
// as system context. Every generated assumption, question and test cites rule ids from here.
import fs from "node:fs";
import path from "node:path";
import { APP_ROOT } from "./env.mjs";

export const KB_PATH = path.join(APP_ROOT, "knowledge", "RoastRoom_Startup_Knowledge_Base.md");
export const KB_HEADER = "KNOWLEDGE BASE (Roast Room, BIRD Incubator 2026/27). Cite rule ids exactly as written here.";
export const STAGES = ["idea", "validating", "selling"];
export const STAGE_MODULES = { idea: ["M1", "M2", "M3", "M6", "M9"], validating: ["M3", "M4", "M5", "M6", "M7", "M9"], selling: ["M5", "M8", "M9", "M10", "M11"] };
export const RUNGS = ["compliment", "story", "workaround", "money_spent", "commitment"];

const raw = fs.existsSync(KB_PATH) ? fs.readFileSync(KB_PATH, "utf8") : "";

// ------------------------------------------------------------------ sections
// "## M1. Problem …" → key "M1"; "## 13. Scoring rubric" → key "13"; "## 0. How to use…" → "0".
export const sections = new Map();   // key → { key, title, text }  (text includes the heading and its ### subsections)
export const subsections = new Map(); // "M1/Core rules" → text
{
  const lines = raw.split(/\r?\n/);
  let cur = null, sub = null;
  const flush = () => { if (cur) sections.set(cur.key, { ...cur, text: cur.buf.join("\n").trim() }); };
  for (const line of lines) {
    const h2 = line.match(/^## (?:(M\d{1,2})|(\d{1,2}))\.\s+(.*)$/);
    if (h2) { flush(); cur = { key: h2[1] || h2[2], title: h2[3].trim(), buf: [line] }; sub = null; continue; }
    if (/^# /.test(line) && cur) { flush(); cur = null; sub = null; continue; }
    if (!cur) continue;
    cur.buf.push(line);
    const h3 = line.match(/^### (.*)$/);
    if (h3) { sub = `${cur.key}/${h3[1].trim()}`; subsections.set(sub, ""); continue; }
    if (sub) subsections.set(sub, subsections.get(sub) + line + "\n");
  }
  flush();
}
const sec = (key) => sections.get(key)?.text || "";
const sub = (key, name) => (subsections.get(`${key}/${name}`) || "").trim();

// ------------------------------------------------------------------ rules
export const rules = new Map(); // "M3.R2" → { id, module, text }
{
  const re = /^-\s+\*\*(M\d{1,2}\.R\d{1,2})\*\*\s+(.*)$/;
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(re);
    if (m) rules.set(m[1], { id: m[1], module: m[1].split(".")[0], text: m[2].replace(/\s*\*\((?:[A-Z0-9]+(?:,\s*)?)+\)\*\s*$/, "").replace(/\*\*/g, "").trim() });
    const t = line.match(/^\|\s*(M0\.\d)\s*\|\s*(.*?)\s*\|\s*[A-Z0-9, ]+\s*\|\s*$/);
    if (t) rules.set(t[1], { id: t[1], module: "M0", text: t[2].replace(/\*\*/g, "").trim() });
  }
}
export const ruleText = (id) => rules.get(String(id || "").trim())?.text || "";
export const hasRule = (id) => rules.has(String(id || "").trim());
/** Keep only ids that exist in the KB (dedup, order kept); fall back to `fallback` when none survive. */
export const validRules = (ids, fallback = []) => {
  const out = [...new Set((Array.isArray(ids) ? ids : []).map((x) => String(x || "").trim()).filter((x) => rules.has(x)))];
  return out.length ? out : fallback.filter((x) => rules.has(x));
};
export const moduleOf = (ruleId) => (String(ruleId || "").match(/^(M\d{1,2})\./) || [])[1] || null;

// ------------------------------------------------------------------ question bank
const unq = (s) => String(s ?? "").trim().replace(/^["']|["']$/g, "").trim();
const parseInlineList = (s) => {
  const t = String(s || "").trim();
  if (!t.startsWith("[")) return [];
  const body = t.slice(1, t.lastIndexOf("]"));
  const out = []; let cur = "", q = null;
  for (const ch of body) {
    if (q) { if (ch === q) q = null; else cur += ch; continue; }
    if (ch === '"' || ch === "'") { q = ch; continue; }
    if (ch === ",") { if (cur.trim()) out.push(cur.trim()); cur = ""; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
};
function parseYamlItem(block) {
  const item = { options: [], eval: { good: [], bad: [] }, stage: [] };
  let ctx = null, opt = null;
  for (const rawLine of block.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+#.*$/, "");
    if (!line.trim()) continue;
    const indent = line.match(/^\s*/)[0].length;
    const t = line.trim();
    if (indent === 0) {
      const m = t.match(/^([a-zA-Z_]+):\s*(.*)$/);
      if (!m) continue;
      const [, k, v] = m;
      ctx = k; opt = null;
      if (k === "stage" || k === "items" || k === "correct") item[k] = parseInlineList(v).map(unq);
      else if (k === "options" || k === "eval") { if (v) item.options = parseInlineList(v).map((x) => ({ text: unq(x), score: null, flag: null })); }
      else item[k] = unq(v);
      continue;
    }
    if (ctx === "eval") {
      const m = t.match(/^(good|bad):\s*(.*)$/);
      if (m) item.eval[m[1]] = parseInlineList(m[2]).map(unq);
      continue;
    }
    if (ctx === "options") {
      const start = t.match(/^-\s+text:\s*(.*)$/);
      if (start) { opt = { text: unq(start[1]), score: null, flag: null }; item.options.push(opt); continue; }
      const kv = t.match(/^([a-z]+):\s*(.*)$/);
      if (kv && opt) { if (kv[1] === "score") opt.score = Number(kv[2]); else if (kv[1] === "flag") opt.flag = unq(kv[2]); }
    }
  }
  return item;
}
export const questions = []; // bank items in file order
{
  const re = /```yaml\n([\s\S]*?)```/g;
  let m;
  while ((m = re.exec(raw))) {
    const it = parseYamlItem(m[1]);
    if (it.id && it.question && /^Q-/.test(it.id)) questions.push(it);
  }
}
export const questionById = (id) => questions.find((q) => q.id === id) || null;
export const questionsFor = (module) => questions.filter((q) => q.module === module);

/** Bank items that fit a stage and a module list: round-robin across modules so no module dominates. */
export function pickQuestions({ stage = "idea", modules = [], n = 8, types = null } = {}) {
  const mods = modules.length ? modules : STAGE_MODULES[stage] || STAGE_MODULES.idea;
  const pools = mods.map((mod) => questions.filter((q) => q.module === mod && (!q.stage.length || q.stage.includes(stage)) && (!types || types.includes(q.type))));
  const out = [];
  for (let i = 0; out.length < n && pools.some((p) => p.length > i); i++) for (const p of pools) if (p[i] && out.length < n) out.push(p[i]);
  return out;
}

// ------------------------------------------------------------------ red flags, tone, stage model, rubric
export const redFlags = []; // { id, trigger, why, rule }
{
  const re = /^\|\s*(RF-\d{2})\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*$/;
  for (const line of sec("15").split(/\r?\n/)) { const m = line.match(re); if (m) redFlags.push({ id: m[1], trigger: m[2], why: m[3], rule: m[4] }); }
}
export const flagIds = () => redFlags.map((f) => f.id);
export const validFlags = (ids) => [...new Set((Array.isArray(ids) ? ids : []).map((x) => String(x || "").trim().toUpperCase()).filter((x) => redFlags.some((f) => f.id === x)))];
export const tone = sec("16");
export const stageModel = sec("14");
export const rubric = sec("13");
export const foundations = sec("M0");
export const generationGuide = [sub("0", "0.3 Generation guidance"), sub("0", "0.4 Generating NEW questions (beyond the bank)")].filter(Boolean).join("\n\n");

// ------------------------------------------------------------------ stage and payer detection (heuristics, hr + en)
export function detectStage(idea = "") {
  const t = String(idea).toLowerCase();
  const selling = /plaćaju nam|platili su nam|platio nam|prv[ia] (kupci|kupac) (su|je)|prihod|revenue|paying customers|customers pay|\bmrr\b|pilot (s|sa|kod|with)|pretplatnik[ae]? (već|ima)|već (prodaj|naplać)|first paying|we charge|sold \d|prodali smo/;
  const validating = /razgovar[ao]+ (sam|smo) s|intervju|interview|prototip|prototype|anket|survey|testiral|probali smo|we tested|talked to \d|spoke to \d|\d+ (razgovor|korisnik|korisnika|users|interviews)|landing|waitlist|lista čekanja/;
  if (selling.test(t)) return "selling";
  if (validating.test(t)) return "validating";
  return "idea";
}
export function detectPayer(idea = "") {
  const t = String(idea).toLowerCase();
  if (/roditelj|poslodav|parent|employer|fakultet(i|a|ima)? (pla|kup|licenc)|škol[ae] pla|sponzor|netko drugi pla|someone else pays|company pays for/.test(t)) return "third_party";
  if (/\bgrad\b|općin|ministarstv|javn[aiou]|municipal|government|public sector|državn/.test(t)) return "public";
  if (/uređaj|hardver|hardware|device|senzor|sensor|3d print/.test(t)) return "hardware";
  if (/tvrtk|poduze|firm[aeiu]|kafić|restoran|vlasnic|obrt|b2b|business(es)?\b|compan(y|ies)|agencij|salon|ordinacij|teretan[ae] pla|licenc/.test(t)) return "b2b";
  if (/student|učenik|korisnici plaćaju|pretplat|consumer|potrošač|ljudi plaćaju|b2c|kupci su (ljudi|pojedinci)|individuals|people pay/.test(t)) return "b2c";
  return "unknown";
}

// ------------------------------------------------------------------ system-prompt slices
const cap = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…");
const coreRules = (mod) => sub(mod, "Core rules");
const redFlagsOf = (mod) => sub(mod, "Red flags");
const goodSignals = (mod) => sub(mod, "Good signals");
const block = (title, body) => (body ? `\n\n### ${title}\n${body.trim()}` : "");
const itemsBlock = (items) => items.map((q) => `- ${q.id} (rule ${q.rule || "?"}, ${q.type}): ${q.question}${q.eval.good.length ? `\n  good: ${q.eval.good.join("; ")}` : ""}${q.eval.bad.length ? `\n  bad: ${q.eval.bad.join("; ")}` : ""}${q.roast ? `\n  roast: ${q.roast}` : ""}${q.lesson ? `\n  lesson: ${q.lesson}` : ""}`).join("\n");

/** The knowledge each step gets as system context. */
export function kbContext(kind, { stage = "idea" } = {}) {
  stage = STAGES.includes(stage) ? stage : "idea";
  let out = KB_HEADER;
  if (kind === "takes") {
    out += block("M0. Foundations", foundations.replace(/^## .*\n/, ""));
    out += block("M1. Core rules", coreRules("M1"));
    out += block("16. Roast tone rules", tone.replace(/^## .*\n/, ""));
    return cap(out, 3000);
  }
  if (kind === "assumptions") {
    out += block("M0. Foundations", foundations.replace(/^## .*\n/, ""));
    for (const m of ["M1", "M2", "M5", "M9", "M8"]) { out += block(`${m}. Core rules`, coreRules(m)); out += block(`${m}. Red flags`, redFlagsOf(m)); out += block(`${m}. Good signals`, goodSignals(m)); }
    out += block("14. Stage model", stageModel.replace(/^## .*\n/, "")) + `\n\nDetected founder stage for this idea: ${stage}. Focus modules: ${STAGE_MODULES[stage].join(", ")}.`;
    out += block("16. Roast tone rules", tone.replace(/^## .*\n/, ""));
    return cap(out, 30000);
  }
  if (kind === "questions") {
    out += block("0. How questions are generated", generationGuide);
    out += block("M0. Foundations", foundations.replace(/^## .*\n/, ""));
    for (const m of ["M1", "M2", "M3", "M5", "M9", "M10"]) { out += block(`${m}. Core rules`, coreRules(m)); out += block(`${m}. Red flags`, redFlagsOf(m)); }
    const picked = pickQuestions({ stage, modules: ["M1", "M5", "M9", "M10", "M2", "M3"], n: 12 });
    out += block(`Question bank examples for stage "${stage}"`, itemsBlock(picked));
    out += block("15. Red-flag catalogue", sec("15").replace(/^## .*\n/, ""));
    out += block("16. Roast tone rules", tone.replace(/^## .*\n/, ""));
    return cap(out, 40000);
  }
  if (kind === "test") {
    out += block("M0. Foundations", foundations.replace(/^## .*\n/, ""));
    for (const m of ["M3", "M4", "M5"]) out += block(`${m}. Core rules`, coreRules(m));
    out += block("M5. Red flags", redFlagsOf("M5"));
    out += block("Question bank examples (M3, M5)", itemsBlock(pickQuestions({ stage, modules: ["M3", "M5"], n: 6 })));
    out += block("13. Scoring rubric", rubric.replace(/^## .*\n/, ""));
    out += block("15. Red-flag catalogue", sec("15").replace(/^## .*\n/, ""));
    out += block("16. Roast tone rules", tone.replace(/^## .*\n/, ""));
    return cap(out, 30000);
  }
  if (kind === "evaluate") {
    out += block("M0. Foundations", foundations.replace(/^## .*\n/, ""));
    for (const m of ["M4", "M5"]) out += block(`${m}. Core rules`, coreRules(m));
    out += block("M12. Using AI responsibly", sec("M12").replace(/^## .*\n/, ""));
    out += block("13. Scoring rubric", rubric.replace(/^## .*\n/, ""));
    out += block("15. Red-flag catalogue", sec("15").replace(/^## .*\n/, ""));
    out += block("16. Roast tone rules", tone.replace(/^## .*\n/, ""));
    return cap(out, 30000);
  }
  return cap(out + block("M0. Foundations", foundations), 30000);
}

export const summary = () => ({ rules: rules.size, questions: questions.length, redFlags: redFlags.length, sections: [...sections.keys()] });
