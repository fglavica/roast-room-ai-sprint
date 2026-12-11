# opravd.ai (Algebra Sprint AI re-work)

opravd.ai: hackathon re-work of the open-source Roast Room for challenge 10, "Is My Business Idea Any Good?":
help young people in Croatia test a business idea against real people before they invest time and money.

The product is a loop, not a chat:

1. **Idea in** → 1⅓. **Up to three questions before the panel** (`POST /api/roast/clarify`: who exactly, what they do today, who pays, what has been done; asked only about what the text leaves out; the founder's own answers are appended to the idea as the brief every later step reads, never a rewrite) → 1½. **Pick the board** (the Chair recommends 5 to 7 advisors for this idea, the user adjusts, 3 to 9) → the **panel discusses the idea live** on the stage → 2. **Assumptions** extracted and ranked by risk (impact × uncertainty) → 3. **Roast** questions on the riskiest one (Mom Test: past behaviour, no pitching) → 4. **Test** generated in the user's language, with a pass criterion written before the test → 5. **Locked** until the user uploads real evidence (interview notes, Forms CSV) → 6. **Traffic light** of what is still untested → back to the next riskiest assumption.

Three rules from the challenge brief are product rules, not suggestions:

- **AI never counts as proof of demand.** The model extracts, asks, designs tests and tags evidence. A light turns green only when real people met the pre-registered criterion with a strong enough test.
- **Every conclusion is tagged** `podatak` (read from the evidence), `ai_procjena` (the model's inference, never a proof) or `dokaz` (from the evidence and counts toward the criterion).
- **Everything is generated from the idea, in the knowledge base's mindset.** Steps 2 to 4 are never templates: assumptions quote the founder's words and cite `Mx.Ry` rules, roast questions follow §0.4 of the knowledge base ("describe the last time…"), answers are graded 0 to 3 with a roast line and a lesson, the test targets a rung of the evidence ladder (M0.1). Demo mode is procedural from the same file, not canned.
- **Croatian first, never English-only.** UI copy is Croatian. Generated materials follow the `lang` the user picks.
- **The product is called „opravd.ai”** (as in „opravdaj”; rebranded on 2026-12-05 from „Dokaži”, whose naming gates are moot). Tagline „AI nije dokaz. Kupac je.” (title slide, app header). The lock-step submit button is „Pokaži kupca”. Logos live in `app/public/brand/`: `opravdai-wordmark*.png` (the text logo, transparent background, the main logo in the header) and `opravdai-mark-*.png` (the square lock mark: favicon, apple-touch icon, the lock step). The whole UI sits on the logo's dark `#0a0c11` with neutral panels, no coloured tints. Internal identifiers keep their names: the `roast-room` skill and brains, `/api/roast/*`, `roast*.mjs`, the knowledge-base file, and the original council at `/council/`.

Tone: roast assumptions, not people. Never "this will fail" or a probability of success. Plain, short sentences.

## Layout

| Path | What |
|---|---|
| `app/server.mjs` | Zero-dependency Node 20 server. Serves `app/public/` and the `/api/roast/*` routes. |
| `app/lib/roast.mjs` | The pre-panel `clarify` step plus the four AI steps (assumptions, questions, test, evaluate) and session save/load. `runner` is `api` with `ANTHROPIC_API_KEY`, else `demo`. |
| `app/lib/roast-demo.mjs` | Deterministic fixtures for demo mode (no key). The showcase idea is opravd.ai itself. |
| `app/lib/roast-council.mjs` | The idea council: every seat on the default board (the original advisors, with their brains) gives one take on the idea over SSE (`POST /api/roast/council`, `GET /api/roast/council/:id`), the Chair merges them into the step-2 assumptions with `seats` and a `quote` each. Seats speak in waves of `ROAST_WAVE` (default 3): each seat gets an angle brief (its pillar, question, dimension, and what the other seats own) and every wave after the first hears the takes so far plus the Chair's line, and must disagree or add, never repeat (`reactsTo` on each take). Demo mode is scripted. |
| The fourteen Croatian seats | `rimac`, `cvetojevic`, `sumina`, `car`, `bakic`, `burazin`, `cvetic`, `boban`, `kutic`, `cenan`, `ercegovic`, `sabol`, `zdralovic`, `mikac`: built with `/newroaster` (quick depth, Croatian-first captions via `FETCH_LANGS=hr,en`), brains and agents written in Croatian, roster `pillar`/`question` in Croatian so the board picker needs no `SEAT_HR` entry. Portraits via `sh build/portrait-seat.sh <slug> <key>` (needs `KIE_AI_API_KEY`). Each has a `shadow` list in `roster.json`: foreign seats whose `_hot.md` and `principles.md` are inlined into its system prompt as silent backing (never named to the user; `/api/seats` strips the field). |
| Putting our own people on the board | Add a seat to `.claude/skills/roast-room/roster.json`, an agent in `.claude/agents/council-<key>.md` (optional brain folder under `.claude/skills/roast-room/brains/<slug>/`), and portraits `app/public/portraits/<key>-{base,open,mid,blink}.webp`. `/newroaster <name>` automates all of it; then put the key in `roster.json` → `default`. |
| `app/knowledge/RoastRoom_Startup_Knowledge_Base.md` | The mindset. 12 modules of rules (`M3.R2`), red flags (`RF-07`), question banks (`Q-M5-02`), scoring rubric, stage model, roast tone rules. Every generated assumption, question and test cites rule ids from here. `app/lib/knowledge.mjs` parses it and builds per-step prompt contexts. |
| `app/lib/runner.mjs` | Decides how generation runs: `api` (ANTHROPIC_API_KEY), `cli` (no key, but `claude` is installed: headless Claude Code on the user's plan, via `app/lib/claude-cli.mjs`), else `demo` (procedural from the knowledge base). `ROAST_RUNNER` forces one. Every structured call goes through `generate()`. |
| `app/lib/anthropic.mjs` | Raw-HTTP Claude helper (streaming + JSON-schema output). Default model `claude-opus-5-5`, effort `medium`; override with `ROAST_MODEL` / `ROAST_EFFORT`. |
| `app/public/` | The new UI: `index.html`, `styles.css`, `app.js`. Vanilla JS, state in `localStorage` plus `sessions/<id>/roast.json` on the server. `office.js` is the homepage: the default board mills around a drawn office and chats until „Spreman sam podijeliti svoju ideju”, then lines up and listens while the founder types. `stage.js` is the table where the panel discusses the idea. The side panel (takes, semafor, dnevnik) only renders once it has content. While a step is generated, the busy overlay rotates recap cards of what the room has already said (the assumption on the table, who raised it, the founder's answers, the criterion, takes, the dnevnik); the first steps, with nothing to recap, show only the flame. |
| `app/public/council/` | The original advisor-council room, kept reachable at `/council/`. Not part of the hackathon product. |
| `.claude/skills/roast-room/`, `.claude/agents/` | The original council skill, brains and advisor agents. Leave them alone unless the user asks. |
| `sessions/` | Saved roasts (git-ignored) and the original example councils. |

## Working on it

- Start: `npm start`, open http://localhost:4730. Demo mode works with no `.env`. For real generation copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY`.
- Smoke test the loop without a key: `npm run smoke:roast`.
- API contract lives in the JSDoc at the top of `app/lib/roast.mjs`; the frontend in `app/public/app.js` is written against it. Change both together.
- Keep it zero-dependency. No frameworks, no build step.
- Commit only when the user asks.
