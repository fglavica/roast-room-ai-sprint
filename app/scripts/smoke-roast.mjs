// Smoke test for the opravd.ai loop in demo mode: runs all four steps in-process and
// checks the response shapes the frontend relies on. `npm run smoke:roast`.
process.env.ROAST_RUNNER = "demo";
const roast = await import("../lib/roast.mjs");
const council = await import("../lib/roast-council.mjs");

let failed = 0;
const ok = (cond, msg) => { if (!cond) { failed++; console.error("  FAIL", msg); } else console.log("  ok  ", msg); };
const isStr = (x) => typeof x === "string" && x.length > 0;
const isInt = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;

{
  const thin = await roast.clarify({ idea: "Aplikacija za rezervaciju termina kod frizera.", lang: "hr" });
  console.log("\nthin idea (hr)");
  ok(thin.questions.length === 3, `clarify: a thin idea gets 3 questions (${thin.questions.length})`);
  ok(thin.questions.every((q) => q.options.length >= 3), "clarify: every question has answer chips");
}

for (const [label, idea, lang] of [
  ["showcase (opravd.ai, hr)", "opravd.ai: AI alat koji studentima rastavlja poslovnu ideju na pretpostavke i ne pušta ih dalje dok ne donesu dokaze od stvarnih kupaca.", "hr"],
  ["generic (en)", "A subscription box of Croatian craft beers delivered monthly to expats in Germany.", "en"],
]) {
  console.log(`\n${label}`);
  const cfg = roast.config();
  ok(cfg.runner === "demo" && Array.isArray(cfg.langs) && cfg.langs.length === 8 && cfg.langs[0].code === "hr", "config shape");

  const C = await roast.clarify({ idea, lang });
  ok(Array.isArray(C.questions) && C.questions.length <= 3, `clarify: 0..3 questions (${C.questions.length})`);
  ok(C.questions.every((q, i) => q.id === `c${i + 1}` && isStr(q.q) && q.q.length <= 140 && ["customer", "today", "pay", "done", "trigger", "other"].includes(q.field) && Array.isArray(q.options) && (q.options.length === 0 || (q.options.length >= 2 && q.options.length <= 4))), "clarify: fields, one field each, 0 or 2..4 options");
  ok(new Set(C.questions.map((q) => q.field)).size === C.questions.length, "clarify: no two questions on one field");
  ok(!C.questions.some((q) => /\bbi li|would you/i.test(q.q)), "clarify: no 'would you'");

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
  ok(Q.questions.every((q) => Array.isArray(q.options) && q.options.length >= 3 && q.options.length <= 4), "questions: 3..4 answer options each");
  ok(Q.questions.every((q) => q.seat === null || council.boardKeys().includes(q.seat)) && Q.questions.some((q) => q.seat), "questions: seat attribution from the board");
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
  ok((t.proposedBy === null || council.boardKeys().includes(t.proposedBy)) && typeof t.boardNote === "string" && t.boardNote.length <= 160 && t.boardNote.length > 0, "test: proposedBy + boardNote");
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

console.log("\nidea council (demo, streamed)");
{
  const board = council.boardKeys();
  ok(board.length >= 3 && board.length <= 9 && board.every((k) => typeof k === "string"), `boardKeys: ${board.join(",")}`);
  const collect = (s) => new Promise((resolve) => {
    const events = [];
    const res = { write(line) { for (const l of String(line).split("\n")) if (l.startsWith("data: ")) { const ev = JSON.parse(l.slice(6)); events.push(ev); if (ev.type === "end") resolve(events); } }, on() {} };
    council.subscribeIdeaCouncil(s, res);
  });
  const SEAT_KEYS = ["type", "t", "seat", "text", "assumption", "evidenceWanted"];
  for (const [label, idea, lang] of [["showcase", "opravd.ai: AI alat koji studentima rastavlja poslovnu ideju na pretpostavke i ne pušta ih dalje dok ne donesu dokaze od stvarnih kupaca.", "hr"], ["generic en", "A subscription box of Croatian craft beers delivered monthly to expats in Germany.", "en"]]) {
    const s = council.startIdeaCouncil({ idea, lang });
    ok(isStr(s.id) && s.status === "running" && council.getIdeaCouncil(s.id) === s, `${label}: session started`);
    const events = await collect(s);
    const seats = events.filter((e) => e.type === "seat");
    ok(events[0]?.type === "phase" && isStr(events[0].label), `${label}: phase first`);
    ok(events.filter((e) => e.type === "seat_start").length === board.length, `${label}: one seat_start per board seat`);
    ok(seats.length === board.length && seats.map((e) => e.seat).sort().join() === [...board].sort().join(), `${label}: seat events, one per board seat`);
    ok(seats.every((e) => Object.keys(e).sort().join() === SEAT_KEYS.slice().sort().join() && isStr(e.text) && isStr(e.evidenceWanted) && isStr(e.assumption.text) && isInt(e.assumption.impact, 1, 5) && isInt(e.assumption.uncertainty, 1, 5) && isStr(e.assumption.why) && ["problem", "customer", "pay", "channel", "feasibility", "other"].includes(e.assumption.type)), `${label}: seat event shape`);
    ok(seats.every((e) => e.text.split(/\s+/).length <= 50), `${label}: takes are short`);
    ok(events.filter((e) => e.type === "chair").length >= 1 && events.filter((e) => e.type === "chair").every((e) => isStr(e.text)), `${label}: chair line(s)`);
    const A = events.find((e) => e.type === "assumptions");
    ok(A && isStr(A.title) && isStr(A.oneLiner) && isStr(A.customer), `${label}: assumptions event`);
    ok(A && A.assumptions.length >= 5 && A.assumptions.length <= 7, `${label}: 5..7 assumptions (${A?.assumptions.length})`);
    ok(A && A.assumptions.every((a, i) => a.id === `a${i + 1}` && isStr(a.text) && a.risk === a.impact * a.uncertainty && Array.isArray(a.seats) && a.seats.length >= 1 && a.seats.every((k) => board.includes(k)) && a.quote && a.seats.includes(a.quote.seat) && isStr(a.quote.text) && a.quote.text.length <= 120), `${label}: seats + quote per assumption`);
    ok(A && A.takes.length === board.length && A.takes.every((t) => board.includes(t.seat) && isStr(t.text)), `${label}: takes in the final payload`);
    ok(events.every((e) => Number.isInteger(e.t) && e.t >= 0), `${label}: every event carries t`);
    ok(events.at(-1).type === "end" && s.status === "done" && s.result?.title === A.title && s.result.assumptions.length === A.assumptions.length, `${label}: end + result stored`);
    const late = await collect(s); // a late subscriber gets the replay and an end
    ok(late.filter((e) => e.type === "seat").length === board.length && late.at(-1).type === "end", `${label}: replay for a late subscriber`);
    const Q = await roast.questions({ idea, assumption: A.assumptions[0], lang, council: { takes: A.takes }, board });
    ok(Q.questions.every((q) => q.seat === null || board.includes(q.seat)), `${label}: questions accept council/board`);
  }
  let threw = false;
  try { council.startIdeaCouncil({ idea: "kratko", lang: "hr" }); } catch (e) { threw = e.status === 400; }
  ok(threw, "council: short idea → 400");
  ok(council.getIdeaCouncil("nope") === undefined, "council: unknown id → undefined");
}

console.log("\nknowledge-base driven generation (demo, procedural)");
{
  const K = await import("../lib/knowledge.mjs");
  ok(K.rules.size >= 100 && K.questions.length >= 40 && K.redFlags.length === 22, `knowledge: ${K.rules.size} rules, ${K.questions.length} bank items, ${K.redFlags.length} red flags`);
  ok(["assumptions", "questions", "test", "evaluate", "takes"].every((k) => K.kbContext(k).startsWith("KNOWLEDGE BASE (opravd.ai")), "knowledge: every context slice carries the header");
  ok(K.kbContext("takes").length <= 3000 && K.kbContext("questions").length <= 40000 && ["assumptions", "test", "evaluate"].every((k) => K.kbContext(k).length <= 30000), "knowledge: context sizes within caps");
  const ruleOk = (ids) => Array.isArray(ids) && ids.length >= 1 && ids.length <= 5 && ids.every((id) => K.hasRule(id));
  const RUNGS = ["story", "workaround", "money_spent", "commitment"];
  const IDEAS = [
    ["showcase", "opravd.ai: AI alat koji studentima rastavlja poslovnu ideju na pretpostavke i ne pušta ih dalje dok ne donesu dokaze od stvarnih kupaca.", "hr"],
    ["cimer", "Studenti u Zagrebu koji žive u podstanarstvu teško nalaze cimera kojem vjeruju. Danas pitaju po Facebook grupama i Njuškalu, bez ikakve provjere. Napravio bih aplikaciju gdje se ljudi verificiraju preko fakultetskog maila i ocjenjuju kao cimeri. Zaradu vidim u naplati 5 € za verificirani profil.", "hr"],
    ["rucak", "Studenti koji nemaju X-icu ili žive daleko od menze jedu loše i skupo. Mame i bake iz kvarta kuhaju viškove. Platforma koja spaja kuharice iz susjedstva i studente za dostavu ručka po 4 €, s pretplatom na tjedan.", "hr"],
  ];
  const results = {};
  for (const [label, idea, lang] of IDEAS) {
    const A = await roast.assumptions({ idea, lang });
    ok(["idea", "validating", "selling"].includes(A.stage) && isStr(A.payer), `${label}: stage (${A.stage}) and payer (${A.payer})`);
    ok(A.assumptions.every((a) => ruleOk(a.rules) && a.rules.length <= 3 && /^M\d{1,2}$/.test(a.module)), `${label}: every assumption cites 1..3 existing rules and a module`);
    const top = A.assumptions[0];
    const Q = await roast.questions({ idea, assumption: top, lang });
    ok(Q.questions.length >= 4 && Q.questions.length <= 6, `${label}: 4..6 questions (${Q.questions.length})`);
    ok(Q.questions.every((q) => K.hasRule(q.rule) && /^M\d{1,2}$/.test(q.module) && isStr(q.roast) && q.roast.length <= 160 && isStr(q.lesson) && Array.isArray(q.eval.good) && q.eval.good.length >= 1 && Array.isArray(q.eval.bad) && q.eval.bad.length >= 1), `${label}: questions carry rule, module, roast, lesson, eval`);
    ok(new Set(Q.questions.map((q) => q.rule)).size === Q.questions.length, `${label}: no duplicate rules among questions`);
    const mods = new Set(Q.questions.map((q) => q.module));
    if (label !== "showcase") ok(mods.has("M1") && mods.has("M5") && mods.has("M9"), `${label}: M1, M5 and M9 covered (${[...mods].join(",")})`);
    const answers = Q.questions.map((q, i) => ({ ...q, a: i === 0 ? "Prošli tjedan sam s Markom s FER-a i Ivom s EFZG-a razgovarao 20 minuta; Iva je u studenom platila 15 € za oglas." : i === 1 ? "Svi prijatelji kažu da je ideja super i da bi koristili." : "" }));
    const T = await roast.test({ idea, assumption: top, answers, lang });
    ok(Array.isArray(T.graded) && T.graded.length === answers.length && T.graded.every((g, i) => g.id === answers[i].id && isInt(g.score, 0, 3) && isStr(g.read) && K.hasRule(g.rule) && Array.isArray(g.flags)), `${label}: graded has one entry per answer with score 0..3, read, rule, flags`);
    ok(T.graded[0].score >= 2 && T.graded[0].roast === "" && T.graded[1].score <= 1 && isStr(T.graded[1].roast) && isStr(T.graded[1].lesson) && T.graded[2].score === 0, `${label}: evidence scores high, compliments low with a roast + lesson, empty is 0`);
    ok(T.graded[1].flags.includes("RF-01") || T.graded[1].flags.includes("RF-02") || T.graded[1].flags.includes("RF-05"), `${label}: red flags detected on the compliment answer (${T.graded[1].flags.join(",")})`);
    ok(typeof T.overall.score === "number" && T.overall.score >= 0 && T.overall.score <= 3 && isStr(T.overall.summary) && T.overall.summary.length <= 200 && Array.isArray(T.overall.flags), `${label}: overall score/summary/flags`);
    ok(ruleOk(T.test.rules) && RUNGS.includes(T.test.evidenceRung) && T.test.kind !== "survey", `${label}: test cites rules, has evidenceRung (${T.test.evidenceRung}), never a survey`);
    const E = await roast.evaluate({ idea, assumption: top, test: T.test, lang, evidence: { text: "Marko (FER): zadnji mjesec je platio 20 € za Notion predložak. Ana: razgovarala s dva nepoznata kupca i dogovorila termin.", files: [] } });
    ok(["compliment", "story", "workaround", "money_spent", "commitment"].includes(E.rung) && Array.isArray(E.flags) && ruleOk(E.rules), `${label}: evaluate returns rung (${E.rung}), flags, rules`);
    results[label] = { A, Q };
  }
  const texts = (r) => r.A.assumptions.map((a) => a.text).join("|");
  const qs = (r) => r.Q.questions.map((q) => q.q).join("|");
  ok(texts(results.cimer) !== texts(results.rucak) && results.cimer.A.assumptions.some((a) => /cimer|podstanar/i.test(a.text)) && results.rucak.A.assumptions.some((a) => /menz|ručak|jedu|X-icu/i.test(a.text)), "two ideas → two different assumption sets, each quoting its own idea");
  ok(qs(results.cimer) !== qs(results.rucak), "two ideas → two different question sets");
  ok(results.cimer.A.title !== results.rucak.A.title && results.cimer.A.customer !== results.rucak.A.customer, "two ideas → different title and customer");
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
