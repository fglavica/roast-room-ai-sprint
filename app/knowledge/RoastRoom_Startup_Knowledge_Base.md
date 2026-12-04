# Roast Room: Startup Knowledge Base

**What this file is:** Everything founders need to know about testing an idea, finding customers, positioning, pricing, selling and pitching. It was distilled from the BIRD Incubator 2026/27 workshop materials.
**Who it's for:** The developer building the Roast Room questionnaire. Questions are generated from this file, founders answer them, and the Roast Room scores and roasts their answers.
**Version:** 1.0 · 4 Dec 2026 · compiled by Antonio Kocijan

> **Source rule:** Every principle below is tagged with its source (see the Sources section). Nothing here is invented. When an example comes from a real cohort startup, the name has been removed and only the lesson is kept.

---

## 0. How to use this file (read first, dev)

### 0.1 Structure
The knowledge is split into **12 modules (M1–M12)**. Each module has the following parts:

1. **Core rules**: short, testable principles (IDs like `M3.R2`).
2. **Red flags**: answer patterns that should trigger a roast.
3. **Good signals**: answer patterns that show the founder gets it.
4. **Question bank**: ready-to-use questionnaire items (IDs like `Q-M3-04`).

Sections 13–16 hold the scoring rubric, the stage model, the red-flag catalogue, and the tone rules for roasts.

### 0.2 Question item schema
Every question in the bank follows this shape, so it can be parsed into JSON:

```yaml
id: Q-M5-02
module: M5
stage: [idea, validating, selling]   # which founder stages see this question
type: single | multi | text | number | scale | ordering
question: "..."
options:                              # only for single, multi, scale or ordering
  - text: "..."
    score: 0-3                        # 0 = red flag, 3 = best practice
    flag: RF-07                       # optional, links to the red-flag catalogue (section 15)
eval:                                 # only for text answers, used by the LLM grader
  good: ["...", "..."]
  bad: ["...", "..."]
roast: "..."                          # line used when the answer scores 0–1
lesson: "..."                         # the fix, shown after the roast
rule: M5.R1                           # the rule being tested
```

### 0.3 Generation guidance
- A full roast should draw **8–15 questions**. Choose them by **stage** (section 14) and pull **at least one question from each of M1, M5, M9 and M10**. Those four modules decide whether a startup lives.
- Mix question types. Multiple-choice questions catch misconceptions fast. Free-text questions such as "describe the last conversation" expose fluff.
- **Free-text grading:** the LLM grader scores 0–3 against `eval.good` and `eval.bad` and the module's red flags, then quotes the founder's own words back in the roast.
- **Never accept opinions as evidence** (rule M0.1). The grader's job is to separate *what people did* from *what people said they would do*.

### 0.4 Generating NEW questions (beyond the bank)
The question bank is a set of examples, not a limit. Any rule (`Mx.Ry`) can become a new question:
1. **Pick a rule** and turn it into something the founder must *show*, not just recognise. Prefer "Describe the last time…", "Give the number…", "Name the person…" over "Do you agree that…".
2. **Personalise** using the entry answers (stage, who pays, B2B or B2C) and earlier free-text answers. Example: "You said your customer is *[their words]*. Who signs the budget there?"
3. **Write the `eval`** from the rule text: `good` = what the rule asks for, `bad` = the module's red flags and the matching RF-xx triggers.
4. **Write the `roast` and `lesson`:** the roast mocks the specific mistake, and the lesson restates the rule in one sentence.
5. **Fill `rule:`** so every generated question stays traceable to this file. Never generate a question that no rule supports.
6. **No duplicate rules in one session** unless you're following up on a red flag (max one follow-up per flag).

---

## M0. The foundations (the ideas everything else rests on)

| ID | Rule | Source |
|---|---|---|
| M0.1 | **Evidence ladder.** Compliments and future promises ("Love it!", "I'd pay…") are weak. Specific past stories, workarounds and money people already spend are stronger. Commitments are strongest: an intro, a pilot, a deposit, a pre-order, a payment. | TTU, PRC, FLS |
| M0.2 | **Money follows pain.** People pay to remove a problem that is frequent, costly or painful. They do not pay because the tech is clever. | PRC |
| M0.3 | **The biggest competitor is the status quo:** Excel, a WhatsApp group, an intern, or doing nothing. Switching must be worth more than staying put. | PRC, CAT |
| M0.4 | **Interviews reduce uncertainty. They don't prove success.** They show behaviour, pain, workarounds and words. They can't prove people will buy, predict which features get used, or give representative percentages. | TTU |
| M0.5 | **Build mode feels like progress. Sell mode tells you if it is.** Another feature or sprint is not proof. A buyer conversation, an objection and a dated next step are. | FLS |
| M0.6 | **Every important decision must be traceable to evidence.** | SYN |
| M0.7 | **Your first price, positioning and segment are hypotheses.** Test them, learn, change them. | PRC, SYN |

---

## M1. Problem and the riskiest assumption

### Core rules
- **M1.R1** List your assumptions about the customer, the problem, current behaviour, value, and paying or switching. *(TTU)*
- **M1.R2** Rate each one on two axes: *how important if it's wrong* and *how much evidence we have*. The **riskiest assumption** is high importance with low evidence. Test that one first. *(TTU)*
- **M1.R3** Turn it into one objective: *"Understand how/why [who] [does what] so we can decide [decision]."* Then add 3–5 research questions. These are what you want to *learn*, not the questions you'll ask. *(TTU)*
- **M1.R4** Research must inform a **decision**. If no decision depends on it, don't do it. *(TTU, RP)*
- **M1.R5** Describe the problem in euros, hours or risk, not adjectives. Complete this sentence: *"Our customer will pay us because we help them solve ___, which is worth roughly € ___ to them."* *(PRC)*

### Red flags
- The founder can't name a single assumption that could kill the startup.
- The "riskiest assumption" is a technical one ("can we build it?") when the real risk is demand.
- The problem is described as "people hate X" with no story, no frequency and no cost.
- The problem statement is really a solution ("there's no app for X").

### Good signals
- A specific customer group, a specific moment, and a specific cost.
- The founder admits the evidence for their key assumption is thin ("one chat with a friend's accountant").

### Question bank
```yaml
id: Q-M1-01
module: M1
stage: [idea, validating]
type: text
question: "Write the ONE assumption that, if it's wrong, kills your startup. How much evidence do you have for it right now?"
eval:
  good: ["names a customer/demand assumption", "honest about weak evidence", "specific group + behaviour"]
  bad: ["'people need this'", "technical assumption only", "claims it's already proven by opinions/likes"]
roast: "Your riskiest assumption is 'can we build it'? Congratulations, you've de-risked the one thing nobody doubted."
lesson: "Rate assumptions by importance-if-wrong × evidence. Test the high-importance, low-evidence one first."
rule: M1.R2
```
```yaml
id: Q-M1-02
module: M1
stage: [idea, validating, selling]
type: text
question: "Finish the sentence: 'Our customer will pay us because we help them solve ___, which is worth about € ___ to them.'"
eval:
  good: ["concrete problem", "a number in euros/hours", "explains where the number comes from"]
  bad: ["no number", "describes features", "'it saves time' without how much"]
roast: "'It saves time.' So does a nap. How much time, for whom, worth how many euros?"
lesson: "Money follows pain. Quantify the pain before you even think about price."
rule: M1.R5
```
```yaml
id: Q-M1-03
module: M1
stage: [idea]
type: single
question: "Which of these is the best research objective?"
options:
  - text: "Find out if people like our app idea."
    score: 0
    flag: RF-01
  - text: "Prove that our product is needed."
    score: 0
    flag: RF-11
  - text: "Understand how small accounting firms collect client documents today, so we can decide if this pain is worth building for."
    score: 3
  - text: "Ask 100 people what features they want."
    score: 1
roast: "'Prove our product is needed' isn't research. It's a hostage situation with a survey."
lesson: "Objective = understand how/why [who] does [what] so we can decide [decision]."
rule: M1.R3
```

---

## M2. Customer: who exactly, and who pays

### Core rules
- **M2.R1** **Specific beats big.** "For everyone" means for no one. A narrow first group talks to each other, which also helps distribution (M8). *(CAT)*
- **M2.R2** Define the segment by **behaviour, not demographics**. "Arranged home care for a parent in the last 3 months" beats "adult child, 40–60". *(TTU)*
- **M2.R3** Four ICP filters: **Segment** (narrow enough to name), **Trigger** (why now: a regulation, a new hire, funding, a failed audit, a seasonal peak), **Pain** (costly, risky or frustrating today), **Access** (can you reach them *this month*?). Access is the filter founders forget. *(FLS)*
- **M2.R4** In B2B, the customer can be four people: the **User** (feels the pain), the **Champion** (pushes for you), the **Decision-maker** (says yes or no) and the **Budget owner** (signs off the money). Know all four. *(FLS)*
- **M2.R5** In B2C, the user and the payer are often different, for example a parent paying for a student app. For those startups "who pays?" is the whole game. *(FLS)*
- **M2.R6** **Pick your pond:** *Join* an existing category and win on one thing, *Niche* ("X for Y", the best default for early teams), or *Create* a new category (powerful and very expensive). *(CAT)*
- **M2.R7** Selling only to the user produces enthusiasm and a stalled deal. Always ask: *"Who else would need to be involved to make this happen?"* *(FLS)*

### Red flags
- Target = "SMEs", "students", "everyone who…", or several unrelated segments at once. One cohort startup had forests, historic towns, chemical plants and logistics at the same time: "too many ponds".
- Only demographics, no behaviour.
- The founder has never asked who signs the money.
- A great segment they have no way to reach.

### Question bank
```yaml
id: Q-M2-01
module: M2
stage: [idea, validating, selling]
type: text
question: "Describe your first customer using a BEHAVIOUR they did in the last 3–6 months (not age, job title or 'SMEs')."
eval:
  good: ["behaviour + time window", "narrow enough to name real people"]
  bad: ["demographics only", "'everyone'", "multiple unrelated segments"]
roast: "'Small and medium businesses' is 99% of all companies. You haven't picked a customer, you've described the economy."
lesson: "Write criteria as behaviours: 'did X in the last 3 months'. Narrow first group, then expand."
rule: M2.R2
```
```yaml
id: Q-M2-02
module: M2
stage: [validating, selling]
type: multi
question: "For your first deal, which of these people can you name (actual name or role at a specific company)?"
options:
  - text: "The user who feels the pain"
    score: 1
  - text: "The champion who will push internally"
    score: 1
  - text: "The decision-maker"
    score: 1
  - text: "The budget owner"
    score: 1
  - text: "None yet"
    score: 0
    flag: RF-09
roast: "You've charmed the user. Lovely. The CFO who signs the money doesn't know you exist."
lesson: "User ≠ champion ≠ decision-maker ≠ budget owner. Find all four. In B2C, find out who actually pays."
rule: M2.R4
```
```yaml
id: Q-M2-03
module: M2
stage: [idea, validating]
type: single
question: "Why would your customer act NOW rather than 'someday'?"
options:
  - text: "Because our product is better."
    score: 0
  - text: "There's a concrete trigger (new regulation, deadline, seasonal peak, new hire, failed audit, funding)."
    score: 3
  - text: "Everyone will need this eventually."
    score: 0
    flag: RF-12
  - text: "Not sure yet."
    score: 1
roast: "'Eventually' is not a sales cycle. It's a retirement plan."
lesson: "Find the trigger. A trigger turns 'interesting' into 'now'."
rule: M2.R3
```
```yaml
id: Q-M2-04
module: M2
stage: [idea, validating]
type: single
question: "Can you reach 10 people from your target segment this month?"
options:
  - text: "Yes, through my own network or warm intros."
    score: 3
  - text: "Yes, through communities or associations where they gather."
    score: 2
  - text: "Only via cold ads."
    score: 1
  - text: "No idea how."
    score: 0
    flag: RF-10
roast: "Perfect segment, zero access. It's like having the ideal date picked out and no phone number."
lesson: "Access is the forgotten filter. If you know three people in a segment, start there."
rule: M2.R3
```

---

## M3. Talking to users (customer interviews)

### Core rules
- **M3.R1** **Five rules for questions:** (1) past, not future ("Tell me about the last time…", not "Would you…?"); (2) stories and specifics (an example, a date, a number, a tool); (3) open, neutral, one at a time; (4) listen 80%, talk 20%, count to five in silence; (5) follow the evidence, because the script is a map, not a train track. *(TTU)*
- **M3.R2** **Interview the target participant, not the convenient one.** Convenient means friends, family, other founders, people who like you and say what you want to hear. Target means someone who did the thing in the last 3–6 months, barely knows you, and has a story, a workaround and a cost. *(TTU)*
- **M3.R3** **Three kinds of research.** *Exploratory* ("tell me about the last time…") comes first. *Concept testing* ("here's an idea, what's unclear?") risks polite yeses. *Usability testing* ("please try to book a visit") needs a prototype. Understand the problem before you test any solution. *(TTU)*
- **M3.R4** **Guide structure (30 min):** intro and consent (2) → context (3) → recent relevant experience (6) → current workflow (5) → problems and workarounds (5) → existing alternatives (3) → consequences (2) → decisions and priorities (2) → closing (2). **No describing your product before the closing section.** *(TTU)*
- **M3.R5** **Probe toolkit.** *Story:* "Walk me through what you did. What happened next?" *Size:* "How often? What did it cost you?" *Workarounds:* "What have you already tried?" *Meaning:* "Why was that important? What do you mean by that?" *Neutral techniques:* paraphrase, clarify, echo, sequence, contrast. *(TTU, I101)*
- **M3.R6** **Critical Incident Technique.** Ask about the *most recent* or a *critical* specific event, not "usually". Questions about usual behaviour produce an idealised workflow. *(I101)*
- **M3.R7** **Anti-patterns:** leading questions, hypotheticals, yes/no questions, double-barrelled questions, "Would you buy…?", pitching too early, defending your idea, fishing for compliments, following the script blindly, treating opinions as facts, asking users to design it, talking too much, generalising from one interview. *(TTU)*
- **M3.R8** **How many:** 10–12 interviews per round, across the priority participant group. Different kinds of participants beat more of the same. Stop when new interviews add nothing (saturation). This is not statistical proof. *(TTU, I101, RP)*
- **M3.R9** **Pilot first.** Run 1–2 pilot interviews, then fix, cut or reorder questions before the main round. *(I101, PREP)*
- **M3.R10** **Notes:** separate *SAID/DID* (evidence) from *I THINK* (interpretation) and *FOLLOW UP* (questions to test). Tags: B behaviour, P problem, W workaround, M motivation, D decision, E emotion, ! surprise, ★ important. *(TTU)*
- **M3.R11** **Roles:** one interviewer and one note-taker. Talk less than 30% of the time. Right after each interview, write the top 3 moments, surprises, questions that failed, and changes to the guide. *(TTU, PREP)*
- **M3.R12** **Ethics:** say why (learning, not selling), say how long (30–45 min), ask before recording (notes-only is fine), get consent for AI analysis, anonymise data, no disguised sales calls, a small thank-you is fine, and end with "Who else should I talk to?". A written consent form covers purpose, duration, recording, incentive, confidentiality, data deletion, the right to withdraw, AI transcription, and optional follow-up contact. *(TTU, I101, ICF)*
- **M3.R13** **Bias to manage:** confirmation bias, question-order effects (go general → specific), friendliness bias, sponsor bias, interviewer bias (verbal and non-verbal reactions), leading wording, social desirability. *(I101)*
- **M3.R14** **Weak → better rewrites:** "Would you use an app that plans meals?" → "How did you decide what to cook last week?" · "How much would you pay?" → "What do you spend on this today, in time or money?" · "Is arranging care slow and expensive?" → "What was the hardest part of arranging care last month?" *(TTU)*

### Red flags
- "Everyone I asked loved it."
- Interviewees are friends, family or fellow founders.
- The founder pitched in the first minutes.
- Survey or interview questions are hypothetical ("Would you use…", "Would you pay…").
- One interview treated as a trend, or AI "synthetic users" counted as research.

### Question bank
```yaml
id: Q-M3-01
module: M3
stage: [idea, validating]
type: number
question: "How many people from your target segment (not friends/family/co-founders) have you interviewed about the problem in the last 60 days?"
scoring: {0: 0, "1-4": 1, "5-9": 2, "10+": 3}
roast: "Zero interviews and a finished MVP. Bold strategy: build the answer, then find out what the question was."
lesson: "Do 10–12 interviews with people who did the thing in the last 3–6 months."
rule: M3.R8
```
```yaml
id: Q-M3-02
module: M3
stage: [idea, validating]
type: single
question: "Which interview question gives you the most reliable evidence?"
options:
  - text: "Would you use an app that does X?"
    score: 0
    flag: RF-02
  - text: "How much would you pay for this?"
    score: 0
    flag: RF-02
  - text: "Don't you hate it when X happens?"
    score: 0
    flag: RF-03
  - text: "Tell me about the last time X happened. Walk me through it."
    score: 3
roast: "'Would you use it?' Everyone says yes. Your mum says yes. Your mum is not a market."
lesson: "Ask about the past, not the future. Past behaviour is evidence; future promises are guesses."
rule: M3.R1
```
```yaml
id: Q-M3-03
module: M3
stage: [idea, validating]
type: text
question: "Describe your most recent customer conversation. What did they DO last time the problem happened, and what does it cost them?"
eval:
  good: ["specific event + date", "concrete workaround", "time/money number", "their words quoted"]
  bad: ["'they loved it'", "'they said they would use it'", "only opinions", "describes your pitch, not their story"]
roast: "You walked out with a compliment and no facts. That wasn't an interview, that was a fan meet-and-greet."
lesson: "Leave every conversation knowing their current process, its cost, and who owns the problem."
rule: M3.R1
```
```yaml
id: Q-M3-04
module: M3
stage: [idea, validating]
type: single
question: "When in the interview should you show or describe your product?"
options:
  - text: "At the start, so they understand the context."
    score: 0
    flag: RF-04
  - text: "Halfway, after warm-up."
    score: 1
  - text: "Only at the very end, and only if the research objective needs it."
    score: 3
  - text: "Whenever they seem bored."
    score: 0
roast: "You opened with a demo. Every answer after that was them being polite to your baby."
lesson: "No describing your product before the closing section."
rule: M3.R4
```
```yaml
id: Q-M3-05
module: M3
stage: [idea, validating]
type: multi
question: "Who did you interview? (select all)"
options:
  - text: "Friends and family"
    score: 0
    flag: RF-05
  - text: "Other founders / incubator peers"
    score: 0
    flag: RF-05
  - text: "Strangers who did the relevant thing in the last 3–6 months"
    score: 3
  - text: "Critics or people who stopped using a similar product"
    score: 2
  - text: "Nobody yet"
    score: 0
roast: "Your sample is your group chat. Of course they love it. They also loved your mixtape."
lesson: "Target participants: recent relevant experience, barely know you, have a story and a workaround."
rule: M3.R2
```
```yaml
id: Q-M3-06
module: M3
stage: [idea, validating]
type: single
question: "Roughly what share of the interview time did YOU talk?"
options:
  - text: "Under 30%"
    score: 3
  - text: "About half"
    score: 1
  - text: "Most of it, I had a lot to explain"
    score: 0
    flag: RF-04
roast: "You talked 70% of the time. You learned a lot about your own opinions."
lesson: "Listen 80%, talk 20%. Count to five before filling a silence."
rule: M3.R1
```
```yaml
id: Q-M3-07
module: M3
stage: [idea, validating]
type: single
question: "Can AI-simulated 'synthetic users' replace real interviews?"
options:
  - text: "Yes, it's faster and cheaper."
    score: 0
    flag: RF-13
  - text: "No. AI can help draft guides, role-play practice, transcribe (with consent) and organise notes, but it can't be evidence."
    score: 3
roast: "You interviewed a chatbot pretending to be a customer. It also pretended to pay you."
lesson: "AI is an assistant, not evidence. Never let it invent participants, quotes or meaning."
rule: M12.R1
```

---

## M4. Synthesis: turning interviews into decisions

### Core rules
- **M4.R1** **Five steps:** Evidence → Pattern → Learning → Assumption review → Decision and next test. *(SYN)*
- **M4.R2** **Evidence card:** one observation per card, with participant ID, situation, what they said or did, consequence and source. No interpretation and no solutions. *(SYN, WB)*
- **M4.R3** **Pattern:** related observations from *different* participants. **Count unique participants, not cards.** Keep contradictions visible, because they show where the pattern does *not* apply. *(SYN)*
- **M4.R4** **Learning statement:** "[Customer group] struggles with [problem] when [situation] because [reason]. This leads to [consequence]. They currently [workaround], but it falls short because [limitation]." Add supporting participants, contradictions and a confidence level (low, medium or high). Keep the product solution out of it. *(SYN)*
- **M4.R5** **Assumption status:** Supported / Partially supported / Challenged / Unclear. Interviews usually make an assumption **narrower and more precise** rather than prove it. Rewrite it. *(SYN)*
- **M4.R6** **Decision:** "We learned… This matters because… Therefore we will [continue / change / stop / investigate]… Main uncertainty… Next test… Evidence needed… Owner and date." **The decision should be proportionate to confidence.** If confidence is low, the decision may be to learn more rather than build. *(SYN, WB)*
- **M4.R7** **Too vague vs specific:** "Users want a better system" ✗ vs "P03 and P06 use manual reminders because they don't trust the default flow" ✓. *(WB)*
- **M4.R8** A good next test is small enough to run soon, focused on one uncertainty, clear about who's involved, and clear about **what result would change the decision**. *(WB)*
- **M4.R9** Do user research throughout: Discover → Explore → Pilot → Grow. Each stage informs a different decision. *(SYN)*

### Worked example (from the workshop, fictional startup)
A cash-flow tool for small agencies started with this assumption: "Small agency owners struggle with payment decisions when clients pay late." Three owners without finance staff manually combined bank and invoice data. One agency with a finance employee had no problem. The updated assumption became: "Owners of small agencies **without finance support** struggle most when prioritising near-term payments using fragmented information." Status: **Partially supported**. Next test: give 5 such agencies a simple prioritisation prototype and a real recent scenario, then check whether they can do it without rebuilding the spreadsheet and whether they ask to use it again.

### Question bank
```yaml
id: Q-M4-01
module: M4
stage: [validating]
type: single
question: "Five interview notes mention the same pain, but four come from the same person. How many participants support this pattern?"
options:
  - text: "5"
    score: 0
  - text: "2"
    score: 3
  - text: "4"
    score: 0
roast: "One very chatty person is not a market segment."
lesson: "Count unique participants, not cards."
rule: M4.R3
```
```yaml
id: Q-M4-02
module: M4
stage: [validating]
type: single
question: "After your interviews, what happened to your original assumption?"
options:
  - text: "Fully confirmed, exactly as we thought."
    score: 1
    flag: RF-14
  - text: "Got narrower / more precise (specific group, specific situation)."
    score: 3
  - text: "Challenged, we changed direction."
    score: 3
  - text: "Haven't reviewed it."
    score: 0
roast: "Twelve interviews and not one surprise? Either you're a prophet or you heard what you wanted."
lesson: "Interviews usually narrow an assumption. Watch for confirmation bias, and keep contradictions visible."
rule: M4.R5
```
```yaml
id: Q-M4-03
module: M4
stage: [validating, selling]
type: text
question: "State your biggest learning so far as: '[Group] struggles with [problem] when [situation] because [reason]', plus how many people support it."
eval:
  good: ["specific group", "situation", "reason", "participant count", "no product feature inside"]
  bad: ["'users want a better X'", "feature request disguised as learning", "no count"]
roast: "'Users want a better experience.' Groundbreaking. Somebody call the Nobel committee."
lesson: "A learning is specific, traceable, and free of your solution."
rule: M4.R4
```
```yaml
id: Q-M4-04
module: M4
stage: [validating, selling]
type: text
question: "What is your next test, who runs it, by when, and what result would make you change your plan?"
eval:
  good: ["small test", "owner", "date", "a pre-defined result that changes the decision"]
  bad: ["'build the full product'", "no date", "no kill/change criterion"]
roast: "Your 'next test' is launching the whole product. That's not a test, that's a coin flip with your savings."
lesson: "Smallest test that reduces the main uncertainty, plus an owner, a date, and evidence that would change the decision."
rule: M4.R8
```

---

## M5. Testing demand: commitment, not compliments

### Core rules
- **M5.R1** **Compliments are free. Commitment is evidence. Payment is proof.** *(PRC)*
- **M5.R2** **Signal ladder (weak → strong):** compliment ("sounds interesting") → **time** (a second meeting with their team) → **access** (data, a site, a real process) → **paid pilot** (budget, date, decision). A stronger signal requires the buyer to give up something real: time, access, reputation or money. *(FLS)*
- **M5.R3** Evidence of willingness to pay: discussing budgets, committing time, doing a trial or POC, a paid POC or pilot, a pre-order, a deposit, a purchase order. *(PRC)*
- **M5.R4** **"Would you pay?" always gets a yes. Ask for a deposit or a pre-order instead.** Example: Tesla took $1,000 deposits and got 325,000 reservations in week one. *(PRC)*
- **M5.R5** **Offer ladder:** problem review (30 min on their process) → focused demo (only the part that solves their pain) → small pilot (fixed scope, owner, date) → paid contract. Each step earns the next. Don't ask for a contract in the first meeting, and don't stay forever at "free demo". *(FLS)*
- **M5.R6** **Good pilot vs bad pilot.** Bad: free, unlimited, no success criteria, no buyer commitment. Good: fixed scope, clear owner, measurable outcome, decision date. **Free pilots without a decision date are where startups go to die.** If you can't charge, ask for something: a named owner, data access, or a signed one-page agreement with a decision date. *(FLS)*
- **M5.R7** **One-page pilot proposal in 4 boxes:** Problem (in their words), Scope (in, out, how long), Success (*which number* tells us it worked), Decision (what happens after, by when). Agree in advance what happens if it succeeds, or success just leads to another pilot. *(FLS)*
- **M5.R8** **Trust is built in small steps.** Big, risky deals are earned by small projects delivered well first. *(FLS)*
- **M5.R9** **Small, fixed scope with a date beats a big feature list.** Buyers don't need more options. They need a clear decision. *(FLS)*
- **M5.R10** Survey results, waitlist sign-ups and "interested" are early signals, not proof. For consumer products, the "sale" is activation and the first payment. *(FLS, TTU)*

### Red flags
- "We have 500 waitlist sign-ups, so demand is proven."
- Unlimited free pilots with no success metric or decision date.
- Success is defined as "they're happy".
- The founder has never asked anyone for money or any other commitment.

### Question bank
```yaml
id: Q-M5-01
module: M5
stage: [idea, validating, selling]
type: single
question: "What is the STRONGEST evidence of demand you have today?"
options:
  - text: "People said it's a great idea."
    score: 0
    flag: RF-01
  - text: "Survey: most respondents said they'd use/pay."
    score: 1
    flag: RF-02
  - text: "People described a recent painful event and their current workaround/spend."
    score: 2
  - text: "Someone gave time/access (second meeting with team, data, a pilot site)."
    score: 2
  - text: "Someone paid: deposit, pre-order, paid pilot, purchase order."
    score: 3
roast: "Your traction slide is a screenshot of people saying 'cool idea 🔥'. Compliments don't pay invoices."
lesson: "Climb the ladder: compliment → time → access → money. Ask for the smallest real commitment."
rule: M5.R2
```
```yaml
id: Q-M5-02
module: M5
stage: [validating, selling]
type: ordering
question: "Order these signals from weakest to strongest."
items: ["Paid pilot with a decision date", "'Sounds interesting'", "Second meeting with their team", "Access to their real data"]
correct: ["'Sounds interesting'", "Second meeting with their team", "Access to their real data", "Paid pilot with a decision date"]
roast: "You ranked 'sounds interesting' above a second meeting. Somebody hasn't been ghosted enough yet."
lesson: "Stronger signal = the buyer gives up something real."
rule: M5.R2
```
```yaml
id: Q-M5-03
module: M5
stage: [selling]
type: multi
question: "Your current/planned pilot has… (select all that apply)"
options:
  - text: "A fixed scope (what's in / out, how long)"
    score: 1
  - text: "A named owner on the buyer's side"
    score: 1
  - text: "A success number agreed in advance"
    score: 1
  - text: "A decision date and what happens if it works"
    score: 1
  - text: "It's free and open-ended"
    score: 0
    flag: RF-06              # selecting this caps the question score at 1
roast: "Free, unlimited, no end date. That's not a pilot, that's volunteering."
lesson: "A pilot is a sale with a smaller scope: scope, owner, success metric, decision date."
rule: M5.R6
```
```yaml
id: Q-M5-04
module: M5
stage: [validating, selling]
type: text
question: "What is the ONE commitment you'll ask for in the next 7 days, from whom (name), and what does it cost them?"
eval:
  good: ["named person", "concrete commitment (time/access/deposit/pilot)", "date"]
  bad: ["'feedback'", "'get some users'", "no name", "no date"]
roast: "Your big ask is 'feedback'. They'll give it. For free. Forever."
lesson: "Ask for the smallest meaningful commitment: big enough to mean something, small enough to say yes."
rule: M5.R5
```

---

## M6. Positioning: Clear (the "C" in CAT)

The **CAT model** asks three things. **C**lear: can a stranger get it in 5 seconds? **A**ttractive: do users come back without being pushed? **T**ransmissible: does it travel without you? It's a chain. If it's not Clear, nobody can repeat it, so it never travels. If it's not Attractive, every user distribution brings in leaks out again. *(CAT)*

### Core rules
- **M6.R1** **If they have to think, you lose.** *(CAT)*
- **M6.R2** **5-second test:** show your homepage or pitch line for 5 seconds, hide it, ask "What does it do, and for whom?". Whatever they say back is your *real* positioning. *(CAT)*
- **M6.R3** **Telephone test:** say your one sentence to person A, A repeats it to B, B says it aloud. Count how much survived two heads. *(CAT)*
- **M6.R4** **Positioning** is the mental space your brand occupies in the customer's mind *relative to competitors*. You need **one** point of difference (Volvo = safety, VW = German quality, BMW = performance). *(CAT)*
- **M6.R5** **Positioning statement (internal, for the team):** "For [target], [brand] is the [category] that [point of difference] so they can [end benefit] because [reason to believe]." The **tagline** is the external version, what the customer hears. *(CAT)*
- **M6.R6** **Name the real competitor:** usually Excel, WhatsApp, an intern, or doing nothing. *(CAT)*
- **M6.R7** **Empathy map** for your ICP: what they **say** out loud, what they **think** but don't say, what they **do** today to cope, what they **feel** (frustration, relief). *(CAT)*
- **M6.R8** **Lead with one outcome, not eight.** The cohort clinic's lessons: "pick one customer type and one decision", "lead with a concrete example instead of an abstract slogan", "skip the crowded pond, own one sharp promise ('never lose a customer to a missed call')", "say the outcome in euros", "name the status quo (paper and binders) and the result for the owner". *(CAT)*
- **M6.R9** **Founders talk features, buyers think outcomes.** "Our AI is advanced" → "What problem does this solve for me? Is that worth paying for?" *(PRC)*
- **M6.R10** Branding examples: Nike says "everyone is an athlete" and owns an identity. Liquid Death sells water like heavy-metal beer and owns an attitude, not a feature. IKEA turns the friction of assembly into attachment (the IKEA effect). Notion's minimal design signals trust in a noisy category. *(CAT)*

### Red flags
- The one-liner has buzzwords: AI, platform, innovative, revolutionary, all-in-one.
- The founder lists 5+ outcomes or features.
- "We have no competitors."
- The positioning statement is being used as a public tagline.

### Question bank
```yaml
id: Q-M6-01
module: M6
stage: [idea, validating, selling]
type: text
question: "Your startup in ONE sentence, as you'd say it to a stranger. (We'll check if it passes the 5-second test.)"
eval:
  good: ["who it's for", "one outcome", "plain words", "< ~20 words"]
  bad: ["buzzwords: AI/platform/innovative/revolutionary/ecosystem", "lists multiple outcomes", "describes technology not result"]
roast: "'An AI-powered platform revolutionising the ecosystem.' A stranger heard that and now believes you sell vapes."
lesson: "If they have to think, you lose. Who + one outcome, plain words. Run the 5-second test on real strangers."
rule: M6.R2
```
```yaml
id: Q-M6-02
module: M6
stage: [idea, validating, selling]
type: single
question: "Who is your biggest competitor?"
options:
  - text: "We have no competitors."
    score: 0
    flag: RF-07
  - text: "The big well-known startup in our space."
    score: 1
  - text: "What customers do today: Excel, WhatsApp, an intern, paper, or nothing."
    score: 3
roast: "'No competitors' means either no market or no research. Pick which one you'd like to explain to investors."
lesson: "Your real competitor is the status quo. Changing must be worth more than staying put."
rule: M6.R6
```
```yaml
id: Q-M6-03
module: M6
stage: [validating, selling]
type: text
question: "Fill in: For ___, ___ is the ___ that ___ so they can ___ because ___."
eval:
  good: ["narrow target", "clear category", "one point of difference", "benefit for the customer", "credible reason to believe"]
  bad: ["target = everyone", "multiple differences", "reason to believe is 'we're passionate'"]
roast: "Your 'point of difference' is 'better'. Everyone's is 'better'. What's yours?"
lesson: "One point of difference. The statement is for the team; the tagline is for the world."
rule: M6.R5
```
```yaml
id: Q-M6-04
module: M6
stage: [idea]
type: single
question: "Which pond should an early team usually choose?"
options:
  - text: "Create a new category."
    score: 1
  - text: "Niche: own a slice, 'X for Y'."
    score: 3
  - text: "Compete head-on with the category leader across everything."
    score: 0
roast: "Inventing a new category with two founders and a Figma file? Category creation is a budget line, not a vibe."
lesson: "Join (win on one thing), Niche (X for Y, best default), or Create (powerful and very expensive)."
rule: M2.R6
```

---

## M7. Retention: Attractive (the "A" in CAT)

### Core rules
- **M7.R1** **People don't do what they should. They do what's easy, prompted and rewarding.** *(CAT)*
- **M7.R2** **B = MAP (BJ Fogg):** a behaviour happens when **Motivation** (they want to), **Ability** (it's easy right now) and a **Prompt** (a reminder at the right time) meet at the same moment. *(CAT)*
- **M7.R3** **Early on, make it easier before you make them want it more.** *(CAT)*
- **M7.R4** **Three human drivers:** **Progress** ("I'm getting somewhere"), **Status** ("others see me"), **Belonging** ("I'm part of a group"). Strava does all three: tracking, kudos and leaderboards, clubs. *(CAT)*
- **M7.R5** **Defaults are powerful.** Organ donation is opt-out in Austria (99% registered) and opt-in in Germany (12%). *(CAT)*
- **M7.R6** **Endowed progress: start the bar at 20%.** 34% finished a 10-stamp card that came with 2 stamps already filled, versus 19% for a blank 8-stamp card. Same effort, more finishers. *(CAT)*
- **M7.R7** **Map the first 5 minutes.** Draw the first 5 steps a new user takes. Mark where people drop (Ability), what brings them back (Prompt), and where the first reward lands. Then remove one friction and add one progress, status or belonging element. *(CAT)*
- **M7.R8** Cohort clinic lessons: a global leaderboard demotivates the bottom 80%, so use leagues, personal bests and group-vs-group. Streaks should forgive missed days. Prefill the progress bar on long forms and use deadlines as prompts. Make repeat use the default. *(CAT)*

### Question bank
```yaml
id: Q-M7-01
module: M7
stage: [validating, selling]
type: text
question: "Describe the first 5 steps a brand-new user takes. Where do most drop off, and when do they get their first reward?"
eval:
  good: ["concrete steps", "named drop-off point", "first reward early", "a prompt that brings them back"]
  bad: ["'they sign up and use it'", "reward only after long setup", "no idea where people drop"]
roast: "First reward lands at step 9, after account creation, onboarding, a tutorial and a permissions screen. Your users left at step 2."
lesson: "Make it easier before you make them want it more. Remove one friction, add one early reward."
rule: M7.R7
```
```yaml
id: Q-M7-02
module: M7
stage: [validating, selling]
type: single
question: "Why will a user come back tomorrow without you pushing them?"
options:
  - text: "Because the product is good."
    score: 0
  - text: "A timely prompt + an easy action + a visible reward (progress, status or belonging)."
    score: 3
  - text: "We'll send lots of notifications."
    score: 1
roast: "'Because it's good' is not a retention strategy. It's a hope with a logo."
lesson: "B = MAP: motivation, ability and a prompt at the same moment. Use progress, status, belonging."
rule: M7.R2
```
```yaml
id: Q-M7-03
module: M7
stage: [validating]
type: single
question: "You're adding a leaderboard. What's the smarter design?"
options:
  - text: "One global leaderboard for everyone."
    score: 0
  - text: "Leagues/small groups, personal bests, team vs team."
    score: 3
roast: "A global leaderboard: motivating for the top 1%, a daily humiliation for the other 99%."
lesson: "Global leaderboards demotivate the bottom 80%. Use leagues and personal bests."
rule: M7.R8
```

---

## M8. Distribution: Transmissible (the "T" in CAT)

### Core rules
- **M8.R1** **Ideas spread when spreading them makes the sharer look good.** *(CAT)*
- **M8.R2** **Your line is a meme.** Polish the positioning statement, listen to how first customers describe you (they'll give you taglines), and apply the **one-breath test**: if a happy customer can't repeat your line in one breath, it won't travel. *(CAT)*
- **M8.R3** **Why people share (simplified from Berger's STEPPS):** it makes me **look good** (smart, early), it **helps** someone I care about, it made me **feel** something strong. *(CAT)*
- **M8.R4** **Borrow trust.** Where does your customer already gather, and who has their attention? Communities, newsletters, associations, events, partners. These beat cold ads at the start. *(CAT)*
- **M8.R5** **Bullseye method (Traction, Weinberg and Mares):** brainstorm all 19 channels, put your top 3 in the centre and the next 6 in the middle ring, test 3 cheaply and fast, then **commit to one and go deep until it stops working**. Redo after testing. *(CAT)*
- **M8.R6** **Loops beat funnels.** Build the next user into the product. Hotmail ended every email with "Get your free email". Calendly's booking link shows the product working to a non-user. Notion grew a community (a subreddit, tutorials, template packs, ambassadors), and the community built the funnel. Ask: **how does one user bring the next?** *(CAT)*
- **M8.R7** **Everybody is selling.** No sales, no revenue, no company. The CTO and the intern are selling too. *(CAT)*
- **M8.R8** Cohort clinic lessons: make the quote or result forwardable ("send this to a friend"), win one neighbourhood densely before going wide, turn a deadline into a free shareable check ("is my AI high-risk?"), use public data as monthly content, film work that's naturally visual, and use partners and consultants as channels. *(CAT)*

### Question bank
```yaml
id: Q-M8-01
module: M8
stage: [validating, selling]
type: text
question: "How does one user bring the next user? Describe the loop."
eval:
  good: ["mechanism built into the product or result", "sharer looks good / helps someone", "concrete example"]
  bad: ["'word of mouth'", "'viral marketing'", "'we'll run ads'"]
roast: "'Word of mouth' is not a loop. It's you hoping someone mentions you at a barbecue."
lesson: "Loops beat funnels. Build the next user into the product (Hotmail, Calendly)."
rule: M8.R6
```
```yaml
id: Q-M8-02
module: M8
stage: [idea, validating, selling]
type: single
question: "How many acquisition channels are you actively working on?"
options:
  - text: "1–3 being tested, planning to go deep on the winner"
    score: 3
  - text: "All of them: SEO, ads, TikTok, LinkedIn, events, partnerships…"
    score: 0
    flag: RF-15
  - text: "None yet"
    score: 1
roast: "Seven channels, two founders, zero depth. You're not omnichannel, you're omni-mediocre."
lesson: "Bullseye: test three cheaply, commit to one, go deep until it stops working."
rule: M8.R5
```
```yaml
id: Q-M8-03
module: M8
stage: [idea, validating]
type: text
question: "Where does your customer already gather, and who already has their attention?"
eval:
  good: ["named communities/associations/newsletters/events/partners", "plan to borrow trust"]
  bad: ["'online'", "'social media'", "cold ads only"]
roast: "'Social media' isn't a place. It's 4 billion people ignoring you at once."
lesson: "Borrow trust: communities, newsletters, associations, events, partners beat cold ads early."
rule: M8.R4
```

---

## M9. Pricing

### Core rules
**Value**
- **M9.R1** **Value is in the eye of the buyer.** Value is the gap between *the problem today* and *life with your product*. You don't decide what it's worth. Your customer does. *(PRC)*
- **M9.R2** The ways to create willingness to pay: **save time, make money, reduce costs, reduce risk, improve an experience.** *(PRC)*
- **M9.R3** **Measured vs perceived value.** Saving €1,000 a month and making €10,000 a month lead to different prices. The price depends on the value they *trust* you can bring. The HBR B2B value pyramid runs, bottom to top: table stakes → functional → ease of doing business → individual → inspirational. *(PRC)*
- **M9.R4** **Buyer's value test:** (1) What problem, for whom? (2) What does it cost the buyer today? (3) Why would they believe you're worth paying? *(PRC)*

**Setting the first price**
- **M9.R5** **Price lives between two limits.** The **floor** is your cost to serve one customer. The **ceiling** is what solving the problem is worth to them. In between is the **reference**: what they pay today for the alternative, including doing nothing. *(PRC)*
- **M9.R6** **Worked example:** a tool saves a customer €6,000/yr, costs €600/yr to serve, and the alternative costs €2,400/yr. Start at **€1,500/yr**: about a quarter of the value, well above cost, below the alternative. *(PRC)*

**Choosing a model (five ways to charge, with tiers on top of any)**

| Model | Example | Fits when | Doesn't fit when | Common mistakes |
|---|---|---|---|---|
| **Pay for access** (subscription) | Netflix €5.99–12.99/mo | Value arrives continuously, use is a habit | Value is one-off, usage varies hugely | Per-seat when value isn't per person, low price + high churn, one flat fee for very different customers |
| **Pay for use** | Infobip ≈ €0.0074/message | Usage is measurable and varies, units have clear value | Customer needs a fixed budget, value comes from having it, not using it | A unit customers don't understand, bill shock (no caps), no base fee |
| **Take a cut** | Stripe 1.5% + €0.25, Airbnb ~15.5% | You touch the money or booking and see the deal value | You can't see the transaction, deals can go around you | A rate so high users bypass you, or too low to cover support |
| **Pay for results** | Intercom ≈ €0.99 per resolved conversation | The outcome is clear, measurable, and you control it | Results depend on things you can't control, cash flow can't wait | A vague success definition leads to disputes, no base fee, underpricing the result |
| **Pay for the job** | LegalZoom ≈ €220–890 | Clear start and finish, scope definable | Scope keeps changing, the need repeats (use a subscription) | Pricing hours not value, scope creep without change fees, never raising early prices |
*(PRC)*

**Best practices**
- **M9.R7** **Learn from the market.** Learn *how* they buy and what justifies higher prices. Don't copy the price. *(PRC)*
- **M9.R8** **Package wisely:** free/starter → professional → enterprise (good, better, best). *(PRC)*
- **M9.R9** **Position by price:** *below* (market entry), *in line* (compete on USPs), *above* (premium/brand). A little lower is fine to learn, **but never below what your business needs**. *(PRC)*
- **M9.R10** **The model must support the business.** €10/mo × 1,000 customers = €10k MRR = €1,000/mo × 10 customers. Know which one you can actually sell. *(PRC)*
- **M9.R11** **Make sure you can bill for it.** You must be able to measure what you charge for, collect it automatically, and keep it working at 10× customers. Think about this before you build. *(PRC)*
- **M9.R12** **Four checkpoints:** Fits the value? Easy to buy? Profitable? Can you bill it? *(PRC)*

**Validating price**
- **M9.R13** **Four rules for early pricing:** (1) **Start with value**: price what the problem is worth, not only your cost (Intercom charges per solved conversation). (2) **Keep it simple**: if you can't say your price in one sentence, the customer can't either (Stripe). (3) **Commitment, not compliments**: ask for a deposit or pre-order (Tesla). (4) **Test, learn, improve**: don't cut the price just because one person says "expensive" (Netflix tested a cheaper plan in Malaysia). *(PRC)*
- **M9.R14** **"Too expensive"** usually means one of three things: they don't see the value yet, they're comparing with the wrong alternative, or they're not the budget owner. Ask "Expensive compared with what alternative, or what outcome?" A discount answers none of these and teaches the buyer your price is negotiable. *(FLS)*
- **M9.R15** **Pricing pitch:** "We help [customer] solve [problem]. We will charge [price] per [unit]. We believe this works because [customer value]. We will validate it by [test and commitment]." *(PRC)*

### Red flags
- Price = cost + margin, with no idea of the customer's value.
- "We'll be the cheapest" as the strategy.
- "Freemium, we'll figure out monetisation later."
- Can't state the price in one sentence.
- Discounting at the first "expensive".
- €5/mo B2C pricing with a plan that needs 1M users and no acquisition channel.

### Question bank
```yaml
id: Q-M9-01
module: M9
stage: [idea, validating, selling]
type: text
question: "Give us your three numbers per customer per year: (a) your cost to serve, (b) what they pay today for the alternative (incl. doing nothing), (c) what solving the problem is worth to them. Then your price."
eval:
  good: ["all three numbers", "price between floor and ceiling", "below or near reference with justification"]
  bad: ["price from cost only", "price above stated value", "no numbers"]
roast: "Your price is 'whatever competitors charge minus 20%'. That's not a strategy, it's a race to the bottom with a head start."
lesson: "Floor = your cost, reference = their alternative, ceiling = their value. First price usually sits in the gap."
rule: M9.R5
```
```yaml
id: Q-M9-02
module: M9
stage: [idea, validating]
type: single
question: "Your tool saves a customer €6,000/yr. It costs you €600/yr to serve. Their current alternative costs €2,400/yr. Best starting price?"
options:
  - text: "€700/yr, just above cost"
    score: 0
  - text: "€1,500/yr"
    score: 3
  - text: "€5,500/yr, close to full value"
    score: 1
  - text: "Free, then upsell later"
    score: 0
roast: "You priced at cost plus a coffee. Your customer saves €6,000 and you're scared to ask for €1,500?"
lesson: "≈ a quarter of the value, well above cost, below the alternative."
rule: M9.R6
```
```yaml
id: Q-M9-03
module: M9
stage: [idea, validating]
type: single
question: "Which pricing model fits a product whose value arrives continuously and is used as a daily habit?"
options:
  - text: "Pay for access (subscription)"
    score: 3
  - text: "Pay for the job (one-off fee)"
    score: 0
  - text: "Take a cut"
    score: 1
  - text: "Pay for results"
    score: 1
roast: "One-off fee for a daily habit. You'll be very rich exactly once."
lesson: "Match the model to how the customer gets value: access, use, cut, results, or job."
rule: M9.R7
```
```yaml
id: Q-M9-04
module: M9
stage: [selling]
type: single
question: "A prospect says 'That's too expensive.' What do you do?"
options:
  - text: "Offer a 30% discount on the spot."
    score: 0
    flag: RF-08
  - text: "Ask: 'Expensive compared with what alternative, or what outcome?'"
    score: 3
  - text: "Explain all the features again."
    score: 0
  - text: "Thank them and move on."
    score: 1
roast: "One 'too expensive' and you folded faster than a cheap lawn chair. Now every customer knows your price is a suggestion."
lesson: "Price objection = unclear value, wrong comparison, or wrong person. Ask, don't discount."
rule: M9.R14
```
```yaml
id: Q-M9-05
module: M9
stage: [idea, validating, selling]
type: text
question: "Pitch your pricing in one breath: 'We help ___ solve ___. We charge ___ per ___. It works because ___. We'll validate it by ___.'"
eval:
  good: ["price + unit in one sentence", "value-based reason", "validation = commitment/payment test"]
  bad: ["no unit", "validation = 'survey asking if they'd pay'", "multiple complicated tiers"]
roast: "Your pricing needs a whiteboard and a lawyer. If you can't say it in one sentence, the customer won't say yes to it."
lesson: "Keep it simple. Validate with a deposit or pre-order, not a 'would you pay' survey."
rule: M9.R15
```
```yaml
id: Q-M9-06
module: M9
stage: [validating, selling]
type: text
question: "How many paying customers do you need for €10k MRR at your price, and can your channel deliver that?"
eval:
  good: ["correct maths", "channel capacity considered", "realistic CAC/sales effort awareness"]
  bad: ["no maths", "'we just need 1% of the market'"]
roast: "'We just need 1% of the market.' So does every other startup that died in 2019."
lesson: "€10 × 1,000 = €1,000 × 10. Pick the model your sales motion can actually support."
rule: M9.R10
```
```yaml
id: Q-M9-07
module: M9
stage: [idea, validating]
type: single
question: "Can you measure, collect and scale billing for what you charge for?"
options:
  - text: "Yes: the unit is measurable, billing is automatic, and it works at 10× customers."
    score: 3
  - text: "We'll figure out billing after launch."
    score: 0
  - text: "Partly; some manual invoicing for now."
    score: 2
roast: "You charge per 'successful outcome' but can't measure outcomes. Enjoy arguing with every customer, monthly."
lesson: "Make sure you can bill for it: measure, collect, scale. Think about it before you build."
rule: M9.R11
```

---

## M10. Founder-led sales

### Core rules
- **M10.R1** **No conversations, no evidence, no customers.** Founder-led sales is not becoming a salesperson. It is collecting proof that a real buyer has the problem badly enough to give you time, data or money. A hired salesperson needs a playbook, and **the playbook comes from your first 20 conversations.** *(FLS)*
- **M10.R2** **Lead sources, warmest → coldest:** your network → introductions (mentors, investors, the incubator, partners) → communities (associations, events) → direct outreach. Start warm. Cold outreach works better once you know which words land. *(FLS)*
- **M10.R3** **Warm intro:** don't ask "can you introduce me to someone?" and leave the work to them. Send a **forwardable blurb**: who you help, with what, and why this person. *(FLS)*
- **M10.R4** **Names, not categories.** "Logistics companies in Zagreb" is not a target. "Marko H., ops director at X" is. Build **20 named targets** and circle the 5 warmest paths in. *(FLS)*
- **M10.R5** **Four-line message:** (1) **Context**: why this person; (2) **Problem**: what might be hard for them; (3) **Relevance**: what you do, as an outcome, in one line; (4) **Ask**: one small next step. Short enough to read on a phone. **No words like AI, platform or innovative. No deck attached.** *(FLS)*
  - Bad: "We are an innovative AI startup. Can I show you our platform?"
  - Better: "I noticed your team handles X. How do you manage Y today?"
- **M10.R6** **Discovery is not a pitch. Talk less, learn more.** 20-minute call: context (2) → current process (6) → cost of pain (5) → priority (4, "Where does this sit among things you need to fix this quarter?") → next step (3). Show the product only if they ask, and only the part that touches their problem. *(FLS)*
- **M10.R7** **Questions that reveal pain:** last time ("Walk me through it"), workaround ("How do you solve it today?"), impact ("What does it cost you in hours or euros?"), ownership ("Who cares most about fixing this?"). If they can't remember the last time it happened, the pain probably isn't big enough. *(FLS)*
- **M10.R8** **Every first meeting must produce 4 boxes:** **Problem** (specific and costly, in their words), **People** (the real decision process), **Timing** (a reason to act now), **Action** (a dated next step in *both* calendars). If you can't fill them, you need a second call. Write them after every call, and in a month you have your playbook. *(FLS)*
- **M10.R9** **"Send me an offer" is the start of discovery, not the end of the sale.** Before sending anything, ask who else will read it, who you're being compared with, what happens after they receive it, and who decides. *(FLS)*
- **M10.R10** **Objections are information. Respond with a question, never argue.** "No budget" → Is it a priority? Who owns budget for this kind of problem? · "Not now" → What would need to change for the timing to be right? · "Send me info" → Happy to. What decision will it help you make? (often a polite exit) · "We have a tool" → What does it not do well? What do you work around? *(FLS)*
- **M10.R11** **Always close the next step:** recap ("So the main issue is…") → confirm value ("If we solved that, it would mean…") → agree action → **book the date before you leave the room** ("Does Thursday at 10 work?"). A meeting that ends with "let's stay in touch" is a dead end. Founders lose more deals to vague endings than to bad pitches. *(FLS)*
- **M10.R12** **Three sales motions.** *B2B software:* champion → manager → paid pilot. *Hardware:* demo → site trial → procurement (start earlier). *Consumer:* trial → activation → payment. Talk to the first 20–50 users yourself about why they signed up, paid or didn't, and came back. *(FLS)*
- **M10.R13** **Activity vs progress.** Emails sent, demos shown and decks shared are activity. Problems validated, commitments and paid tests are progress. **Report progress.** First weekly scorecard: **20 targets → 10 personal outreach attempts → 5 discovery conversations → 1 concrete commercial test.** *(FLS)*
- **M10.R14** **Sales board (a spreadsheet is enough):** Target → Contacted → Discovery → Pilot → Won/learned, with name, company, stage, next step and date. **If a row has no next step, it's not a deal.** Review it every Friday. *(FLS)*
- **M10.R15** **7-day sprint:** Day 1 finish the 20 · Day 2 send 10 messages · Days 3–5 run the calls · Days 6–7 make one offer. Schedule it now, not "when the product is ready". Get an accountability partner who checks in on day 7. *(FLS)*
- **M10.R16** **Takeaways:** sell to learn, look for evidence, keep moving. **Stop overbuilding, overexplaining and overdiscounting.** *(FLS)*

### Question bank
```yaml
id: Q-M10-01
module: M10
stage: [validating, selling]
type: single
question: "Last week, how did your hours split between building the product and talking to buyers?"
options:
  - text: "Almost all building"
    score: 0
    flag: RF-16
  - text: "Mostly building, a few conversations"
    score: 1
  - text: "Balanced, with a conversation target I track"
    score: 3
roast: "40 hours on the product, 0 on buyers. You're building a beautiful house with no address."
lesson: "Building feels like progress. Selling tells you if it is."
rule: M0.5
```
```yaml
id: Q-M10-02
module: M10
stage: [validating, selling]
type: text
question: "Write the first outreach message you'd send to a specific target (4 lines max)."
eval:
  good: ["context about THEM", "a problem they'd recognise", "one-line outcome", "small specific ask", "no buzzwords", "phone-readable"]
  bad: ["starts with 'We are an innovative...'", "AI/platform/revolutionary", "asks for a 1h demo", "attaches deck", "about you not them"]
roast: "'We're an innovative AI startup revolutionising…' Deleted. They didn't even finish 'revolutionising'."
lesson: "Context, problem, relevance, ask. Lead with their world, not your product. Ban AI/platform/innovative."
rule: M10.R5
```
```yaml
id: Q-M10-03
module: M10
stage: [validating, selling]
type: number
question: "How many NAMED people (name + company/role) are on your target list right now?"
scoring: {0: 0, "1-9": 1, "10-19": 2, "20+": 3}
roast: "Your target list is 'logistics companies in Europe'. That's not a list, it's a Wikipedia category."
lesson: "20 named targets. Circle the 5 warmest intros."
rule: M10.R4
```
```yaml
id: Q-M10-04
module: M10
stage: [selling]
type: multi
question: "After your last sales/discovery call, could you write down… (select all)"
options:
  - text: "The problem, specific and costly, in their words"
    score: 1
  - text: "Who's in the decision process"
    score: 1
  - text: "Why they'd act now"
    score: 1
  - text: "A dated next step in both calendars"
    score: 1
roast: "The call ended with 'let's stay in touch'. Translation: goodbye forever."
lesson: "Every meeting ends with Problem, People, Timing, Action. Book the date before you leave."
rule: M10.R8
```
```yaml
id: Q-M10-05
module: M10
stage: [selling]
type: single
question: "A prospect says 'Send me some info.' Best response?"
options:
  - text: "Send the deck right away."
    score: 0
  - text: "'Happy to. What decision will it help you make?'"
    score: 3
  - text: "Send the deck and follow up in a month."
    score: 1
roast: "You sent the deck. It's now living a quiet life in a folder called 'Later'."
lesson: "'Send me info' is often a polite exit. Ask what decision it supports and who else reads it."
rule: M10.R10
```
```yaml
id: Q-M10-06
module: M10
stage: [validating, selling]
type: text
question: "Report this week's numbers: targets, outreach sent, conversations held, commercial tests made. Which of these are activity and which are progress?"
eval:
  good: ["actual numbers", "distinguishes activity vs progress", "at least one progress item"]
  bad: ["only vanity metrics (emails sent, likes)", "no numbers"]
roast: "You sent 200 emails and are calling it traction. That's not traction, that's a spam folder's KPI."
lesson: "Report progress: problems validated, commitments, paid tests. 20 → 10 → 5 → 1."
rule: M10.R13
```
```yaml
id: Q-M10-07
module: M10
stage: [validating, selling]
type: single
question: "Which sales motion matches a consumer app?"
options:
  - text: "Champion → manager → paid pilot"
    score: 1
  - text: "Demo → site trial → procurement"
    score: 0
  - text: "Trial → activation → payment"
    score: 3
roast: "You're scheduling 'procurement meetings' for a €4 consumer app. The procurement department is a teenager."
lesson: "B2B: champion→pilot. Hardware: demo→site trial→procurement. Consumer: trial→activation→payment."
rule: M10.R12
```

---

## M11. Pitching (generic deck skeleton)

*Derived from the cohort's investor pitch rehearsals and the workshops above. This is a generic structure with no startup-specific data.*

### Core rules
- **M11.R1** **Open with a human moment, not a slide of logos.** One concrete person or scene that the audience recognises, then zoom out to the data. *(PITCH)*
- **M11.R2** **Problem with your own evidence.** Use numbers from your own interviews or surveys, with the source and sample size ("n = …"). Add one real customer quote. *(PITCH, TTU)*
- **M11.R3** **Solution in ≤ 4 steps, in plain words.** Say what's built today vs what's next, honestly. *(PITCH, CAT)*
- **M11.R4** **Market sizing bottom-up:** TAM → SAM → SOM counted in **the unit that pays** (families, firms, clinics), not "people". SOM = a realistic share over 3 years × price. Treat the first country as a test market only if the product truly ports. *(PITCH)*
- **M11.R5** **Business model:** who pays, how much, how often, and what you **keep** after fees and taxes. If AI or infrastructure costs are variable, say how they're capped. *(PITCH, PRC)*
- **M11.R6** **Traction = the evidence ladder.** Show the highest rung you've reached (M5.R2) and **state openly what is not proven yet** ("not proven yet: that they pay"), plus the dated test that will prove it. Investors trust founders who know their riskiest assumption. *(PITCH, TTU)*
- **M11.R7** **Competition as a feature grid** against the **status quo and real alternatives**, with one column only you win. Never say "no competitors". *(PITCH, CAT)*
- **M11.R8** **Team:** why *you*: founder-problem fit, what you've already shipped, commitment (full-time?). *(PITCH)*
- **M11.R9** **The ask:** amount, runway (months), what it buys, and **the next milestone with a date and a number** ("by [date], [N] of [M] pilot customers pay"). *(PITCH, FLS)*
- **M11.R10** **Keep a backup slide for Q&A** and don't present it. Don't show numbers that undercut you without context, and don't mention side projects that make the team look unfocused. Rehearse to time: ~150 words per minute, so a 3-minute pitch is about 450 spoken words. *(PITCH)*
- **M11.R11** The **telephone test** applies to the pitch: could an investor repeat your one-liner to their partner tomorrow? *(CAT)*

### Question bank
```yaml
id: Q-M11-01
module: M11
stage: [validating, selling]
type: text
question: "How do you size your market? Give TAM, SAM, SOM and the unit you count in."
eval:
  good: ["bottom-up", "counts the paying unit", "SOM realistic + time-bound", "SOM × price shown"]
  bad: ["top-down 'X billion industry'", "'if we get 1%'", "counts users when another party pays"]
roast: "'It's a €400B market and we only need 1%.' Investors have heard that sentence more times than 'hello'."
lesson: "Count bottom-up in the unit that pays, and show SOM × price."
rule: M11.R4
```
```yaml
id: Q-M11-02
module: M11
stage: [validating, selling]
type: text
question: "What is NOT proven yet about your startup, and what dated test will prove or kill it?"
eval:
  good: ["names riskiest unproven assumption", "dated test", "success number"]
  bad: ["'everything is validated'", "no date", "no number"]
roast: "'Everything is validated.' Sure. And the cheque is in the mail."
lesson: "Name the unproven assumption and the dated test. Honesty about risk builds trust."
rule: M11.R6
```
```yaml
id: Q-M11-03
module: M11
stage: [selling]
type: text
question: "Your ask: how much, for how many months, spent on what, reaching which milestone by when?"
eval:
  good: ["amount", "runway", "use of funds", "dated numeric milestone"]
  bad: ["'as much as possible'", "no milestone", "milestone = 'launch'"]
roast: "Your milestone is 'grow'. Plants grow. Investors want a number and a date."
lesson: "Amount + runway + use of funds + next milestone with a date and a number."
rule: M11.R9
```

---

## M12. Using AI responsibly in customer research

- **M12.R1** **AI is an assistant, not evidence.** Use it to prepare (draft guides, list hidden assumptions, flag leading questions), to practise (role-play a participant), to transcribe (only with consent) and to organise notes without changing the wording. **Never** let it replace real conversations, invent participants, quotes or observations, count simulated interviews as research, decide what customers "really mean", or receive personal data without safeguards. *(TTU, I101)*
- **M12.R2** **Human pass first, AI pass second.** Turn AI off for the first synthesis. Then use AI as a *critical second analyst*: missed evidence, alternative clusters, contradictions, alternative explanations, next-test ideas. *(SYN, WB)*
- **M12.R3** **Reconcile:** sort each AI claim as Keep, Modify, Reject or Investigate. **Any claim not traceable to a participant ID or source passage is unsupported.** The team, not AI, chooses the action. *(SYN, WB)*
- **M12.R4** **Before uploading to AI:** remove names, emails, phones and IDs, and use labels like P01, P02. *(WB)*
- **M12.R5** Prompt rules worth reusing (also useful for the Roast Room's own LLM grader): *"Use only the material provided. Do not invent quotes, facts, participants or frequencies. Label every inference as an inference. Flag when one interview is being generalised. Do not make the final decision."* *(SYN, WB)*

---

## 13. Scoring rubric

**Per question:** 0 = red flag · 1 = weak or naive · 2 = decent · 3 = best practice (as defined in the `eval` block or the option scores).

**Per module score** = average of the answered questions, scaled 0–100.

**Overall "Survival Score"**, weighted toward what kills startups:

| Module | Weight |
|---|---|
| M1 Problem and riskiest assumption | 12% |
| M2 Customer and who pays | 12% |
| M3 Talking to users | 10% |
| M4 Synthesis and decisions | 6% |
| M5 Demand and commitment | 16% |
| M6 Positioning | 10% |
| M7 Retention | 6% |
| M8 Distribution | 8% |
| M9 Pricing | 12% |
| M10 Founder-led sales | 8% |
| (M11, M12: bonus/insight only, unweighted) | – |

If a module had no questions in the session, redistribute its weight proportionally.

**Verdict bands**
| Score | Verdict | Roast intensity |
|---|---|---|
| 0–29 | 🔥🔥🔥 "Well-done steak": building on vibes | max (still constructive) |
| 30–54 | 🔥🔥 "Medium": some evidence, big holes | medium |
| 55–79 | 🔥 "Medium-rare": solid, a few blind spots | light |
| 80–100 | 🧊 "Raw talent": evidence-driven founder | mostly praise + one stretch goal |

**The result screen always ends with:**
1. The top 3 red flags (by impact), each with its roast line and lesson.
2. **One next test** in M4.R6 format: "Next 7 days: [action] with [who], success = [number], by [date]".
3. The founder's weakest CAT letter (C, A or T).

---

## 14. Stage model (to pick questions)

| Stage | Detected by | Focus modules |
|---|---|---|
| **Idea**: no product, few or no interviews | Q: "Have you talked to 10+ target users? Do you have a working product?" | M1, M2, M3, M6, M9 (basics) |
| **Validating**: interviews and/or prototype, no revenue | interviews > 0, revenue = 0 | M3, M4, M5, M6, M7, M9 |
| **Selling**: pilots, first paying customers | any commitment or payment | M5, M8, M9, M10, M11 |

**Entry questions (always ask first):**
```yaml
id: Q-ENTRY-01
type: single
question: "Where are you right now?"
options: ["Just an idea", "Talking to users / building a prototype", "Have pilots or paying customers"]
```
```yaml
id: Q-ENTRY-02
type: single
question: "Who pays?"
options: ["Businesses (B2B)", "Consumers who also use it (B2C)", "Someone other than the user pays (e.g. parent, employer)", "Public sector", "Hardware buyers"]
# used to tailor M2/M10 questions (sales motion, payer ≠ user)
```

---

## 15. Red-flag catalogue (triggers → roast)

Use these in free-text grading. If the founder's words match a trigger, apply the flag.

| ID | Trigger (in answers) | Why it's a problem | Rule |
|---|---|---|---|
| RF-01 | "they loved it", "great idea", "everyone wants this" | compliments ≠ evidence | M0.1 |
| RF-02 | "would use", "would pay", "said they'd buy" | hypotheticals get polite yeses | M3.R1, M9.R13 |
| RF-03 | "don't you hate…", leading questions | biases answers | M3.R7 |
| RF-04 | demoing or pitching early, talking most of the time | you learn nothing new | M3.R4, M10.R6 |
| RF-05 | friends, family, other founders as interviewees | convenient ≠ target participants | M3.R2 |
| RF-06 | free, unlimited pilot, no decision date | nothing at stake, nothing moves | M5.R6 |
| RF-07 | "no competitors" | ignores the status quo | M0.3, M6.R6 |
| RF-08 | discount at the first "expensive" | teaches buyers your price is negotiable | M9.R14 |
| RF-09 | can't name the decision-maker or budget owner | deal will stall | M2.R4 |
| RF-10 | no way to reach the segment | access is the forgotten filter | M2.R3 |
| RF-11 | "prove we're right", "validate our solution" | confirmation bias | M1.R3, I101 |
| RF-12 | "eventually everyone will need it" | no trigger, no urgency | M2.R3 |
| RF-13 | synthetic or AI users as evidence | AI isn't a customer | M12.R1 |
| RF-14 | "100% confirmed", zero surprises | likely confirmation bias | M4.R5 |
| RF-15 | 5+ channels at once | no depth anywhere | M8.R5 |
| RF-16 | all time spent building, none selling | build mode ≠ progress | M0.5 |
| RF-17 | buzzwords: AI, platform, innovative, revolutionary, ecosystem, all-in-one | fails the 5-second test | M6.R2, M10.R5 |
| RF-18 | "for everyone", "all SMEs", "all students" | specific beats big | M2.R1 |
| RF-19 | "1% of a huge market" | top-down fantasy sizing | M11.R4 |
| RF-20 | "monetise later", no price | money follows pain, so price it now | M9.R13 |
| RF-21 | success = "they're happy" | needs a number | M5.R7 |
| RF-22 | "word of mouth" as the whole distribution plan | not a loop | M8.R6 |

---

## 16. Roast tone rules (for the LLM that writes roasts)

1. **Roast the idea and the habit, never the person.** No insults about intelligence, looks, age, nationality or background.
2. **Every roast is followed by the lesson.** Burn, then build.
3. **Quote the founder's own words** when possible, because it lands harder and proves you read their answer.
4. **Be specific.** "Your traction is compliments" beats "your startup is bad".
5. **One roast per red flag, max 2 sentences.** Funny, sharp, short.
6. **Never invent facts** about their startup. Roast only what they wrote (M12.R5).
7. **Praise real evidence loudly.** A founder with a paid pilot deserves applause, then one stretch goal.
8. Default language: English. Localise the roast lines if the UI language changes (keep the meaning, rewrite the joke).

---

## 17. Glossary

- **Riskiest assumption**: the belief with the highest importance-if-wrong and the least evidence.
- **ICP (ideal customer profile)**: segment + trigger + pain + access.
- **Champion**: the insider who wants the problem fixed and pushes for you.
- **Status quo**: what customers do today, including nothing.
- **Evidence card**: one traceable observation from one participant.
- **Saturation**: the point where new interviews stop adding meaningful insight.
- **CAT**: Clear, Attractive, Transmissible.
- **B = MAP**: Behaviour = Motivation + Ability + Prompt at the same moment.
- **Bullseye**: a channel-prioritisation method (test 3, commit to 1).
- **Floor / reference / ceiling**: cost to serve / price of the alternative / value to the customer.
- **MRR**: monthly recurring revenue.
- **POC / pilot**: proof of concept, a limited, ideally paid trial with success criteria and a decision date.
- **TAM / SAM / SOM**: total / serviceable / obtainable market.

---

## Sources

| Tag | Document (BIRD Incubation Program 2026/27) |
|---|---|
| TTU | *Talking to Users: From assumptions to conversations to evidence*, Dr. Josipa Bauser (Rivo Labs), 1 Oct 2026 |
| I101 | *Interview 101: Participant Guide*, Dr. Josipa Bauser, Oct 2026 |
| SYN | *Turning interviews into decisions: Interview Synthesis Workshop*, Dr. Josipa Bauser, 8 Oct 2026 |
| WB | *Interview Synthesis Workbook*, Dr. Josipa Bauser, 8 Oct 2026 |
| PREP | *Customer Interview Preparation: requirements for Workshop 2*, Oct 2026 |
| RP | *An example of a qualitative research plan with interview guide* (pet-owner study) |
| ICF | *Research Consent Form* template |
| PRC | *Pricing Strategies: how to set a price your customers will pay, and test it*, Ivan Bračić |
| CAT | *Raise a CAT: Clear, Attractive, Transmissible. Positioning and distribution for early-stage startups*, Damir Firšt, 27 Oct 2026 |
| FLS | *Founder-led sales: from conversations to your first customers*, Siniša Lukač (RAO d.o.o.) |
| PITCH | Cohort investor-pitch rehearsal decks (structure only, startup-specific data removed) |

External references cited inside those materials: BJ Fogg (B = MAP), Johnson & Goldstein 2003 (defaults), Nunes & Drèze (endowed progress), Norton, Mochon & Ariely 2012 (IKEA effect), Jonah Berger (STEPPS), Weinberg & Mares, *Traction* (Bullseye), HBR 2018 (B2B Elements of Value).
