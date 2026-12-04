// One place that decides how generation runs and performs a structured call.
//   api  : ANTHROPIC_API_KEY set → raw-HTTP Messages API (anthropic.mjs)
//   cli  : no key, but the `claude` CLI is installed → headless Claude Code (claude-cli.mjs), billed to the user's plan
//   demo : neither → scripted / procedural fixtures (roast-demo.mjs)
// ROAST_RUNNER=api|cli|demo forces a mode (falls back to demo when that mode is unavailable).
import { execSync } from "node:child_process";
import { env } from "./env.mjs";
import * as ai from "./anthropic.mjs";

export const MODEL = process.env.ROAST_MODEL || env("ROAST_MODEL") || "claude-opus-5-5";
export const EFFORT = process.env.ROAST_EFFORT || env("ROAST_EFFORT") || "medium";

let cliBin = null;
export function findCli() {
  if (cliBin !== null) return cliBin;
  const want = process.env.CLAUDE_BIN || env("CLAUDE_BIN") || "claude";
  try { cliBin = execSync(`command -v ${JSON.stringify(want)}`, { stdio: ["ignore", "pipe", "ignore"], shell: "/bin/sh" }).toString().trim() || ""; } catch { cliBin = ""; }
  return cliBin;
}

export function runnerMode() {
  const forced = (process.env.ROAST_RUNNER || env("ROAST_RUNNER") || "").toLowerCase();
  if (forced === "demo") return "demo";
  if (forced === "api") return env("ANTHROPIC_API_KEY") ? "api" : "demo";
  if (forced === "cli") return findCli() ? "cli" : "demo";
  if (env("ANTHROPIC_API_KEY")) return "api";
  if (findCli()) return "cli";
  return "demo";
}

/**
 * One structured call. `system` is a string or the [{type:"text", text, cache_control}] block list
 * that seats.mjs builds; `schema` is a strict JSON schema; the parsed object comes back.
 * Throws in demo mode: callers must branch on runnerMode() first.
 */
export async function generate({ system, prompt, schema, effort = EFFORT, maxTokens = 4000, label = "" }) {
  const mode = runnerMode();
  if (mode === "api") return ai.json({ model: MODEL, system, prompt, schema, maxTokens, effort });
  if (mode === "cli") {
    const { cliJson } = await import("./claude-cli.mjs");
    return cliJson({ model: MODEL, system, prompt, schema, maxTokens, effort, bin: findCli(), label });
  }
  throw new Error(`generate(${label || "?"}) called in demo mode`);
}
