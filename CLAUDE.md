# Roast Room (Algebra Sprint AI re-work)

Hackathon re-work of the open-source Roast Room for challenge 10, "Is My Business Idea Any Good?":
help young people in Croatia test a business idea against real people before they invest time and money.

The product is a loop, not a chat:

1. **Idea in** → 2. **Assumptions** extracted and ranked by risk (impact × uncertainty) → 3. **Roast** questions on the riskiest one (Mom Test: past behaviour, no pitching) → 4. **Test** generated in the user's language, with a pass criterion written before the test → 5. **Locked** until the user uploads real evidence (interview notes, Forms CSV) → 6. **Traffic light** of what is still untested → back to the next riskiest assumption.

Three rules from the challenge brief are product rules, not suggestions:

- **AI never counts as proof of demand.** The model extracts, asks, designs tests and tags evidence. A light turns green only when real people met the pre-registered criterion with a strong enough test.
- **Every conclusion is tagged** `podatak` (read from the evidence), `ai_procjena` (the model's inference, never a proof) or `dokaz` (from the evidence and counts toward the criterion).
- **Croatian first, never English-only.** UI copy is Croatian. Generated materials follow the `lang` the user picks.

Tone: roast assumptions, not people. Never "this will fail" or a probability of success. Plain, short sentences.

## Layout

| Path | What |
|---|---|
| `app/server.mjs` | Zero-dependency Node 20 server. Serves `app/public/` and the `/api/roast/*` routes. |
| `app/lib/roast.mjs` | The four AI steps (assumptions, questions, test, evaluate) and session save/load. `runner` is `api` with `ANTHROPIC_API_KEY`, else `demo`. |
| `app/lib/roast-demo.mjs` | Deterministic fixtures for demo mode (no key). The showcase idea is Roast Room itself. |
| `app/lib/anthropic.mjs` | Raw-HTTP Claude helper (streaming + JSON-schema output). Default model `claude-opus-5-5`, effort `medium`; override with `ROAST_MODEL` / `ROAST_EFFORT`. |
| `app/public/` | The new UI: `index.html`, `styles.css`, `app.js`. Vanilla JS, state in `localStorage` plus `sessions/<id>/roast.json` on the server. |
| `app/public/council/` | The original advisor-council room, kept reachable at `/council/`. Not part of the hackathon product. |
| `.claude/skills/roast-room/`, `.claude/agents/` | The original council skill, brains and advisor agents. Leave them alone unless the user asks. |
| `sessions/` | Saved roasts (git-ignored) and the original example councils. |

## Working on it

- Start: `npm start`, open http://localhost:4730. Demo mode works with no `.env`. For real generation copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY`.
- Smoke test the loop without a key: `npm run smoke:roast`.
- API contract lives in the JSDoc at the top of `app/lib/roast.mjs`; the frontend in `app/public/app.js` is written against it. Change both together.
- Keep it zero-dependency. No frameworks, no build step.
- Commit only when the user asks.
