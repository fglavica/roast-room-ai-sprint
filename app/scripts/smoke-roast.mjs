// Smoke test for the Roast Room loop in demo mode: runs all four steps in-process and
// checks the response shapes the frontend relies on. `npm run smoke:roast`.
process.env.ROAST_RUNNER = "demo";
const roast = await import("../lib/roast.mjs");

let failed = 0;
const ok = (cond, msg) => { if (!cond) { failed++; console.error("  FAIL", msg); } else console.log("  ok  ", msg); };
const isStr = (x) => typeof x === "string" && x.length > 0;
const isInt = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;

for (const [label, idea, lang] of [
  ["showcase (Roast Room, hr)", "Roast Room: AI alat koji studentima rastavlja poslovnu ideju na pretpostavke i ne pušta ih dalje dok ne donesu dokaze od stvarnih kupaca.", "hr"],
  ["generic (en)", "A subscription box of Croatian craft beers delivered monthly to expats in Germany.", "en"],
]) {
  console.log(`\n${label}`);
  const cfg = roast.config();
  ok(cfg.runner === "demo" && Array.isArray(cfg.langs) && cfg.langs.length === 8 && cfg.langs[0].code === "hr", "config shape");

  const A = await roast.assumptions({ idea, lang });
  ok(isStr(A.title) && A.title.length <= 60 && isStr(A.oneLiner) && isStr(A.customer), "assumptions: title/oneLiner/customer");
  ok(A.assumptions.length >= 5 && A.assumptions.length <= 7, `assumptions: 5..7 (${A.assumptions.length})`);
  ok(A.assumptions.every((a, i) => a.id === `a${i + 1}` && isStr(a.text) && isStr(a.why) && isInt(a.impact, 1, 5) && isInt(a.uncertainty, 1, 5) && a.risk === a.impact * a.uncertainty), "assumptions: fields");
  ok(A.assumptions.every((a, i, arr) => i === 0 || arr[i - 1].risk >= a.risk), "assumptions: sorted by risk desc");
  ok(A.assumptions.every((a) => ["problem", "customer", "pay", "channel", "feasibility", "other"].includes(a.type)), "assumptions: types");

  const top = A.assumptions[0];
  const Q = await roast.questions({ idea, assumption: top, lang });
  ok(Q.questions.length >= 3 && Q.questions.length <= 5, `questions: 3..5 (${Q.questions.length})`);
  ok(Q.questions.every((q, i) => q.id === `q${i + 1}` && isStr(q.q) && isStr(q.why)), "questions: fields");
  ok(!Q.questions.some((q) => /\bbi li (koristio|platio)|would you (use|pay)/i.test(q.q)), "questions: no 'would you use/pay'");

  const answers = Q.questions.map((q, i) => ({ q: q.q, a: i === 0 ? "Zadnji put prošli tjedan, razgovarao sam s dvoje studenata s FER-a." : "" }));
  const T = await roast.test({ idea, assumption: top, answers, lang });
  ok(Array.isArray(T.known) && T.known.length >= 1 && T.known.every((k) => isStr(k.text) && ["podatak", "pretpostavka"].includes(k.tag)), "test: known");
  const t = T.test;
  ok(["interviews", "preorder", "landing", "survey"].includes(t.kind) && t.strength === { interviews: 4, preorder: 3, landing: 2, survey: 1 }[t.kind], "test: kind/strength");
  ok(isStr(t.title) && isStr(t.why) && isStr(t.who) && isStr(t.criterion), "test: title/why/who/criterion");
  ok(t.steps.length >= 3 && t.steps.length <= 6 && t.script.length >= 3, "test: steps 3..6, script >= 3");
  ok(t.where.length >= 1 && t.where.every((w) => isStr(w.category) && w.examples.length >= 1), "test: where categories");
  ok(isInt(t.sample, 1, 100) && isInt(t.deadlineDays, 1, 7), "test: sample/deadlineDays");
  ok(t.alternatives.length === 3 && t.alternatives.at(-1).kind === "survey" && t.alternatives.every((x, i, arr) => i === 0 || arr[i - 1].strength >= x.strength), "test: alternatives ranked, survey last");

  const base = { idea, assumption: top, test: t, lang };
  const E1 = await roast.evaluate({ ...base, evidence: { text: "Marko (FER): zadnji mjesec je platio 20 € za Notion predložak da sredi ideju. Ana: razgovarala s dva nepoznata kupca.", files: [] } });
  ok(E1.verdict === "potvrdjeno" && E1.criterionMet === true, "evaluate: paid evidence → potvrdjeno");
  ok(E1.conclusions.some((c) => c.tag === "dokaz") && E1.conclusions.some((c) => c.tag === "podatak") && E1.conclusions.some((c) => c.tag === "ai_procjena"), "evaluate: all three tags present");
  ok(E1.conclusions.every((c) => isStr(c.text) && isStr(c.source)), "evaluate: conclusion fields");
  ok(isInt(E1.strength, 1, 4) && isStr(E1.summary) && isStr(E1.caveat) && isStr(E1.nextStep), "evaluate: strength/summary/caveat/nextStep");
  const E2 = await roast.evaluate({ ...base, evidence: { text: "", files: [{ name: "odgovori.csv", text: "ime,odgovor\nIva,ne bi to nikad koristila\nPero,nema problem s tim" }] } });
  ok(E2.verdict === "opovrgnuto" && E2.criterionMet === false, "evaluate: negative CSV → opovrgnuto");
  const E3 = await roast.evaluate({ ...base, evidence: { text: "Pričao sam s troje. Svi kažu da je ideja super.", files: [] } });
  ok(E3.verdict === "nejasno", "evaluate: praise only → nejasno");
  let threw = false;
  try { await roast.evaluate({ ...base, evidence: { text: "", files: [] } }); } catch (e) { threw = e.status === 400; }
  ok(threw, "evaluate: empty evidence → 400");
}

console.log("\nsessions");
let threw = false;
try { await roast.assumptions({ idea: "kratko", lang: "hr" }); } catch (e) { threw = e.status === 400; }
ok(threw, "assumptions: short idea → 400");
const id = roast.saveSession("", { title: "Smoke test sesija š đ", idea: "x", assumptions: [{ id: "a1", verdict: "potvrdjeno" }, { id: "a2" }] });
ok(/^\d{4}-\d{2}-\d{2}-smoke-test-sesija-s-d$/.test(id), `saveSession: id ${id}`);
ok(roast.saveSession(id, { title: "Smoke test sesija š đ", assumptions: [] }) === id, "saveSession: id stable when passed");
const row = roast.listSessions().find((s) => s.id === id);
ok(row && row.title.startsWith("Smoke test") && row.total === 0, "listSessions: lists the saved session");
ok(roast.loadSession(id)?.id === id && roast.loadSession("../etc/passwd") === null, "loadSession: loads by id, rejects bad ids");
const fs = await import("node:fs"); const path = await import("node:path"); const { SESSIONS_DIR } = await import("../lib/env.mjs");
fs.rmSync(path.join(SESSIONS_DIR, id), { recursive: true, force: true });

console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
