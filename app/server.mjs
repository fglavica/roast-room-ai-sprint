import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { APP_ROOT, env } from "./lib/env.mjs";
import { loadRoster, BOARD } from "./lib/seats.mjs";
import { startCouncil, getSession, subscribe, listSaved, loadSaved, MODELS } from "./lib/council.mjs";
import { usage } from "./lib/anthropic.mjs";
import * as watch from "./lib/watch.mjs";
import * as roast from "./lib/roast.mjs";
import * as council from "./lib/roast-council.mjs";
import { runnerMode, findCli, MODEL as ROAST_MODEL } from "./lib/runner.mjs";
import { cliUsage } from "./lib/claude-cli.mjs";

const PORT = Number(process.env.PORT) || 4730;
const PUBLIC = path.join(APP_ROOT, "public");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".json": "application/json", ".ttf": "font/ttf", ".txt": "text/plain; charset=utf-8" };

let running = null; // one council at a time (API runner)

// "viewer" (default): the room plays councils that /roast-room runs in Claude Code.
// "api": the room can also run councils itself on ANTHROPIC_API_KEY (COUNCIL_RUNNER=api in .env).
const RUNNER = (process.env.COUNCIL_RUNNER || env("COUNCIL_RUNNER") || "viewer").toLowerCase() === "api" ? "api" : "viewer";
watch.startWatching();

function send(res, code, body, type = "application/json") {
  res.writeHead(code, { "content-type": type, "cache-control": "no-store" });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

async function readJson(req, limit = 1e5) {
  let raw = "";
  for await (const c of req) { raw += c; if (raw.length > limit) throw Object.assign(new Error("body too large"), { status: 413 }); }
  return raw ? JSON.parse(raw) : {};
}
const ROAST_BODY = 2e6; // pasted notes and Forms CSVs

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;
  try {
    if (p === "/api/seats") {
      // portraits: which of the four mouth shapes exist for each seat (a seat with none gets a drawn bust)
      const frame = (key, sh) => ["webp", "png", "jpg"].map((x) => `${key}-${sh}.${x}`).find((f) => fs.existsSync(path.join(PUBLIC, "portraits", f)));
      const seats = loadRoster().map(({ shadow, ...s }) => ({ ...s, portraits: Object.fromEntries(["base", "open", "mid", "blink"].map((sh) => [sh, frame(s.key, sh)]).filter(([, f]) => f).map(([sh, f]) => [sh, `/portraits/${f}`])) }));
      return send(res, 200, { seats, board: BOARD, models: MODELS, runner: RUNNER, hasKey: Boolean(env("ANTHROPIC_API_KEY")) });
    }
    if (p === "/api/usage") return send(res, 200, usage);
    if (p === "/api/council" && req.method === "POST") {
      if (RUNNER !== "api") return send(res, 403, { error: "This room is a viewer. Run /roast-room in Claude Code, or set COUNCIL_RUNNER=api in .env." });
      if (running && getSession(running)?.status === "running") return send(res, 409, { error: "A council is already in session. Wait for its verdict." });
      const { prompt, mode } = await readJson(req);
      if (!prompt || prompt.trim().length < 10) return send(res, 400, { error: "Give the council a real decision (at least a sentence)." });
      const s = startCouncil(prompt.trim().slice(0, 4000), mode === "quick" ? "quick" : "full");
      running = s.id;
      return send(res, 200, { id: s.id });
    }
    if (p.startsWith("/api/stream/")) {
      const id = decodeURIComponent(p.split("/").pop());
      const s = getSession(id) || watch.getLive(id);
      if (!s) return send(res, 404, { error: "no such session" });
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
      res.write(": connected\n\n");
      const ping = setInterval(() => res.write(": ping\n\n"), 15000);
      res.on("close", () => clearInterval(ping));
      return subscribe(s, res);
    }
    if (p === "/api/sessions") {
      const all = [...listSaved(), ...watch.listLive()].sort((a, b) => (a.id < b.id ? 1 : -1));
      const apiRunning = running && getSession(running)?.status === "running" ? running : null;
      return send(res, 200, { sessions: all, running: apiRunning, live: watch.runningId() });
    }
    if (p.startsWith("/api/sessions/")) {
      const id = decodeURIComponent(p.split("/").pop());
      const x = watch.getLive(id);
      const j = loadSaved(id) || (x && { id, title: x.title, mode: x.mode, status: x.status, events: x.events });
      return j ? send(res, 200, j) : send(res, 404, { error: "not found" });
    }
    // ---- the opravd.ai loop (idea → assumptions → roast → test → evidence → traffic light)
    if (p === "/api/roast/config") {
      const bin = findCli();
      return send(res, 200, { ...roast.config(), runner: runnerMode(), model: ROAST_MODEL, cli: { available: Boolean(bin), bin: bin || null, usage: cliUsage }, board: council.boardKeys() });
    }
    // who should sit at the table for this idea
    if (p === "/api/roast/board" && req.method === "POST") {
      const { idea, lang } = await readJson(req, ROAST_BODY);
      return send(res, 200, await council.recommendBoard({ idea, lang }));
    }
    // the idea council: the board's takes on the idea, streamed to the stage
    if (p === "/api/roast/council" && req.method === "POST") {
      const { idea, lang, seats } = await readJson(req, ROAST_BODY);
      const s = council.startIdeaCouncil({ idea, lang, seats });
      return send(res, 200, { id: s.id, seats: s.board });
    }
    if (p.startsWith("/api/roast/council/")) {
      const parts = p.split("/").filter(Boolean); // api, roast, council, :id, [result]
      const s = council.getIdeaCouncil(decodeURIComponent(parts[3] || ""));
      if (!s) return send(res, 404, { error: "no such council" });
      if (parts[4] === "result") return send(res, 200, { status: s.status, result: s.result });
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
      res.write(": connected\n\n");
      const ping = setInterval(() => res.write(": ping\n\n"), 15000);
      res.on("close", () => clearInterval(ping));
      return council.subscribeIdeaCouncil(s, res);
    }
    if (p === "/api/roast/clarify" && req.method === "POST") return send(res, 200, await roast.clarify(await readJson(req, ROAST_BODY)));
    if (p === "/api/roast/assumptions" && req.method === "POST") return send(res, 200, await roast.assumptions(await readJson(req, ROAST_BODY)));
    if (p === "/api/roast/questions" && req.method === "POST") return send(res, 200, await roast.questions(await readJson(req, ROAST_BODY)));
    if (p === "/api/roast/test" && req.method === "POST") return send(res, 200, await roast.test(await readJson(req, ROAST_BODY)));
    if (p === "/api/roast/evaluate" && req.method === "POST") return send(res, 200, await roast.evaluate(await readJson(req, ROAST_BODY)));
    if (p === "/api/roast/sessions" && req.method === "GET") return send(res, 200, { sessions: roast.listSessions() });
    if (p === "/api/roast/sessions" && req.method === "POST") {
      const { id, state } = await readJson(req, ROAST_BODY);
      return send(res, 200, { id: roast.saveSession(id, state) });
    }
    if (p.startsWith("/api/roast/sessions/")) {
      const s = roast.loadSession(decodeURIComponent(p.split("/").pop()));
      return s ? send(res, 200, s) : send(res, 404, { error: "not found" });
    }
    // static
    const file = path.normalize(path.join(PUBLIC, p.endsWith("/") ? p + "index.html" : p));
    if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, "Not found", "text/plain");
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    const status = Number(e?.status) || (e instanceof SyntaxError ? 400 : 500);
    send(res, status, { error: String(e.message || e) });
  }
});

server.listen(PORT, "127.0.0.1", () => console.log(`opravd.ai on http://localhost:${PORT} (${RUNNER === "api" ? "viewer + API runner" : "viewer: run /roast-room in Claude Code"})`));
