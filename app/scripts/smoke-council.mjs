// Demo-mode checks for the idea council: board recommendation and a council with a custom seat list.
//   ROAST_RUNNER=demo node app/scripts/smoke-council.mjs
process.env.ROAST_RUNNER = process.env.ROAST_RUNNER || "demo";
const { recommendBoard, startIdeaCouncil, validSeats, boardKeys } = await import("../lib/roast-council.mjs");
const { SEATS } = await import("../lib/seats.mjs");

let failed = 0;
const ok = (cond, msg) => { console.log(`  ${cond ? "ok  " : "FAIL"} ${msg}`); if (!cond) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rosterKeys = SEATS.map((s) => s.key);
const IDEA_HR = "Roast Room: web alat za studente i mlade u Hrvatskoj koji imaju poslovnu ideju. AI rastavi ideju na pretpostavke, postavlja neugodna pitanja i generira test na hrvatskom. Studenti ili fakulteti plaćaju pretplatu od 5 € mjesečno.";
const IDEA_EN = "A consumer brand of cold-brew coffee for students in Zagreb, sold through Instagram and TikTok, with a weekly subscription. We would hire two part-time baristas and a small team to run pop-ups.";

async function collect(session, timeoutMs = 30000) {
  const t0 = Date.now();
  while (session.status === "running" && Date.now() - t0 < timeoutMs) await sleep(100);
  return session.events;
}

console.log("recommendBoard (demo heuristics)");
for (const [idea, lang, expect] of [[IDEA_HR, "hr", ["hormozi", "buffett"]], [IDEA_EN, "en", ["blakely", "garyvee", "buffett"]]]) {
  const r = await recommendBoard({ idea, lang });
  const keys = r.recommended.map((x) => x.seat);
  ok(keys.length >= 5 && keys.length <= 7, `${lang}: 5 to 7 seats (${keys.length}: ${keys.join(",")})`);
  ok(new Set(keys).size === keys.length, `${lang}: no duplicates`);
  ok(keys.every((k) => rosterKeys.includes(k)), `${lang}: every key is in the roster`);
  ok(keys.includes("buffett"), `${lang}: buffett is on the board`);
  ok(r.recommended.every((x) => typeof x.why === "string" && x.why.length > 0 && x.why.length <= 90), `${lang}: every seat has a why (<= 90 chars)`);
  ok(expect.every((k) => keys.includes(k)), `${lang}: heuristics picked ${expect.join(" + ")}`);
  ok(Array.isArray(r.all) && r.all.length === rosterKeys.length, `${lang}: all lists the whole roster (${r.all.length})`);
}

console.log("validSeats");
ok(validSeats(["graham", "hormozi", "buffett", "naval", "graham", "nobody"]).join() === rosterKeys.filter((k) => ["graham", "hormozi", "buffett", "naval"].includes(k)).join(), "dedupes, drops unknown keys, keeps roster order");
ok(validSeats(["graham", "buffett"]) === null, "fewer than 3 valid keys -> null (default board is used)");
ok(validSeats("graham,buffett,bezos") === null, "a non-array -> null");
ok(validSeats(rosterKeys).length === 9, "more than 9 keys are capped at 9");

console.log("startIdeaCouncil with a custom board");
const chosen = ["graham", "hormozi", "buffett", "naval"];
const s = startIdeaCouncil({ idea: IDEA_HR, lang: "hr", seats: ["naval", "buffett", "hormozi", "graham", "nobody"] });
const events = await collect(s);
const types = events.map((e) => e.type);
ok(s.status === "done", `council finished (${s.status}) in ${events.at(-1)?.t ?? "?"} ms`);
ok(types[0] === "phase" && types[1] === "board", "phase then board are the first events");
const boardEv = events.find((e) => e.type === "board");
ok(boardEv && boardEv.seats.join() === rosterKeys.filter((k) => chosen.includes(k)).join(), `board event lists exactly the chosen seats in roster order (${boardEv?.seats.join(",")})`);
const spoke = events.filter((e) => e.type === "seat").map((e) => e.seat);
ok(spoke.length === chosen.length && spoke.every((k) => chosen.includes(k)), `only the chosen seats speak (${spoke.join(",")})`);
ok(events.filter((e) => e.type === "seat_start").every((e) => chosen.includes(e.seat)), "seat_start only for chosen seats");
const res = events.find((e) => e.type === "assumptions");
ok(res && res.assumptions.length >= 5 && res.assumptions.length <= 7, `assumptions payload has 5 to 7 items (${res?.assumptions.length})`);
ok(res && res.assumptions.every((a) => a.seats.length && a.seats.every((k) => chosen.includes(k))), "every assumption's seats are a subset of the chosen board");
ok(res && res.assumptions.every((a) => a.quote && chosen.includes(a.quote.seat) && a.quote.text.length <= 120), "every quote comes from a chosen seat, <= 120 chars");
ok(res && res.takes.length === chosen.length, `takes has one entry per chosen seat (${res?.takes.length})`);
ok(events.every((e) => typeof e.t === "number"), "every event carries t");
ok(events.filter((e) => e.type === "chair").length >= 1, "at least one chair line with 4 seats");

console.log("startIdeaCouncil with no seats falls back to the default board");
const s2 = startIdeaCouncil({ idea: IDEA_EN, lang: "en" });
const ev2 = await collect(s2);
const b2 = ev2.find((e) => e.type === "board");
ok(b2 && b2.seats.join() === boardKeys().join(), `board = default (${b2?.seats.join(",")})`);
ok(ev2.filter((e) => e.type === "seat").length === boardKeys().length, "all default seats speak");

console.log(failed ? `\n${failed} check(s) failed` : "\nall council checks passed");
process.exit(failed ? 1 : 0);
