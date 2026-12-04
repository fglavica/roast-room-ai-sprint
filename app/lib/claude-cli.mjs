// Headless Claude Code as a generation engine: `claude -p` with a JSON schema, billed to the
// user's Claude plan instead of an API key. One child process per call, at most four at a time.
//
//   cliJson({ model, system, prompt, schema, bin, label }) → the parsed object
//
// `system` is a string or the [{type:"text", text, cache_control}] block list that seats.mjs
// builds; it goes to a temp file passed with --system-prompt-file (replacing Claude Code's own
// system prompt, with --exclude-dynamic-system-prompt-sections and no tools, so the call stays
// small). The prompt goes on stdin. Verified on macOS with Claude Code 2.1.x: the envelope has
// `structured_output` when --json-schema is given, and `result` (text) otherwise.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const cliUsage = { calls: 0, failures: 0, costUsd: 0, ms: 0 };

// ---------- limiter: at most MAX children at once, the rest wait in order
const MAX = 4;
let active = 0;
const waiting = [];
const acquire = () => new Promise((resolve) => { if (active < MAX) { active++; resolve(); } else waiting.push(resolve); });
const release = () => { const next = waiting.shift(); if (next) next(); else active--; };

const systemText = (system) =>
  Array.isArray(system)
    ? system.map((b) => (typeof b === "string" ? b : b?.text || "")).filter(Boolean).join("\n\n")
    : String(system || "");

// The child must not think it is a nested Claude Code session. Tested both ways on this machine:
// it works with the variables present too, but stripping them is the safe default.
function childEnv() {
  const e = { ...process.env };
  for (const k of Object.keys(e)) if (k === "CLAUDECODE" || k.startsWith("CLAUDE_CODE_")) delete e[k];
  return e;
}

function runChild(bin, args, input, timeoutMs) {
  return new Promise((resolve, reject) => {
    let stdout = "", stderr = "", done = false, killed = false;
    // run from a neutral directory: no project CLAUDE.md, settings or trust dialog in the way
    const child = spawn(bin, args, { env: childEnv(), stdio: ["pipe", "pipe", "pipe"], cwd: os.tmpdir() });
    const timer = setTimeout(() => {
      killed = true;
      child.kill("SIGTERM");
      setTimeout(() => { try { child.kill("SIGKILL"); } catch { /* gone */ } }, 5000).unref();
    }, timeoutMs);
    child.stdout.on("data", (d) => { stdout += d; });
    child.stderr.on("data", (d) => { stderr += d; if (stderr.length > 20000) stderr = stderr.slice(-20000); });
    child.on("error", (e) => { if (done) return; done = true; clearTimeout(timer); reject(e); });
    child.on("close", (code) => { if (done) return; done = true; clearTimeout(timer); resolve({ stdout, stderr, code, killed }); });
    child.stdin.on("error", () => { /* child exited before reading; the close handler reports it */ });
    child.stdin.end(input);
  });
}

function parseEnvelope(stdout) {
  const text = String(stdout || "").trim();
  try { return JSON.parse(text); } catch { /* fall through */ }
  // tolerate stray lines before the envelope: take the last line that parses as an object
  const lines = text.split(/\r?\n/).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    try { const j = JSON.parse(lines[i]); if (j && typeof j === "object") return j; } catch { /* keep looking */ }
  }
  return null;
}

const stripFences = (t) => String(t || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();

/** One structured call through `claude -p`. Throws with the stderr tail on any failure. */
export async function cliJson({ model, system, prompt, schema, bin = "claude", label = "", timeoutMs = 180000 } = {}) {
  if (!schema || typeof schema !== "object") throw new Error("cliJson needs a JSON schema");
  await acquire();
  const t0 = Date.now();
  const tmp = path.join(os.tmpdir(), `roast-sys-${process.pid}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.md`);
  try {
    fs.writeFileSync(tmp, systemText(system) || "You answer only with JSON that matches the schema.", "utf8");
    const args = [
      "-p", "--output-format", "json", "--json-schema", JSON.stringify(schema),
      "--system-prompt-file", tmp, "--max-turns", "4",
      "--exclude-dynamic-system-prompt-sections", "--allowedTools", "",
    ];
    if (model) args.push("--model", model);
    const { stdout, stderr, code, killed } = await runChild(bin, args, String(prompt || ""), timeoutMs);
    const tail = (stderr || "").trim().slice(-600);
    if (killed) throw new Error(`claude -p timed out after ${Math.round(timeoutMs / 1000)}s${label ? ` (${label})` : ""}`);
    const env = parseEnvelope(stdout);
    if (!env) throw new Error(`claude -p returned no JSON (exit ${code})${label ? ` (${label})` : ""}: ${tail || String(stdout).slice(0, 300)}`);
    cliUsage.calls += 1;
    cliUsage.costUsd += Number(env.total_cost_usd) || 0;
    if (env.is_error || (env.subtype && env.subtype !== "success") || code !== 0) {
      cliUsage.failures += 1;
      throw new Error(`claude -p failed (${env.subtype || `exit ${code}`})${label ? ` (${label})` : ""}: ${tail || String(env.result || "").slice(0, 300)}`);
    }
    if (env.structured_output && typeof env.structured_output === "object") return env.structured_output;
    try { return JSON.parse(stripFences(env.result)); }
    catch { cliUsage.failures += 1; throw new Error(`claude -p answer was not JSON${label ? ` (${label})` : ""}: ${String(env.result || "").slice(0, 300)}`); }
  } finally {
    try { fs.unlinkSync(tmp); } catch { /* already gone */ }
    cliUsage.ms += Date.now() - t0;
    release();
  }
}
