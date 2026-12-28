# Prompts for the AI coding tool

Prepared before the session. Use them in this order.

## 1. Check the plan

```text
Read CLAUDE.md and everything in docs. List any gap or contradiction in my decisions, then give a plan of at most 25 lines with modules, tables and state transitions. No code.
```

## 2. Build

```text
Build the complete ClearGate application now, following CLAUDE.md and docs. We have about 35 minutes, so a working core matters more than extra features.

Do these steps in order. After each step, stop and wait for me to say "continue".

1. Foundation: workspace, Docker Postgres, Zod contracts, Prisma schema and migration, idempotent seeder.

2. Backend: supervisor, 4 agents, mock LLM, PolicyGate, both autonomy modes, human decision, actions, audit and API.

3. UI: a review workspace for bank operations staff, following CLAUDE.md section 10.
Look: calm, dense and precise. CSS Modules with design tokens, IBM Plex Sans via @fontsource, lucide-react icons, TanStack Query for polling. No UI kit, gradients, emojis or large shadows. 8px spacing grid, 1px borders, 6px radius.
Tokens: background #F4F6F8, surface #FFFFFF, text #14283B, muted #566879, border #D5DDE4, primary #0B6470. Status text on background: approve #17693F on #E6F4EC, refer #8A4B00 on #FFF2DC, reject #A3211A on #FCE9E7. Always pair status colour with an icon and label.
Top bar: ClearGate wordmark, "Synthetic data" label, reviewer name.
Case list: counts from real data (waiting for human, completed, failed), search, status filter, and a table with reference, applicant, state, outcome and last updated. "New case" opens a form split into sections, with a JSON upload option.
Case detail:
- Header: applicant, reference, state, mode selector and Run review button
- Decision strip: AI recommendation, policy result, final decision
- Agent pipeline: three parallel agents, then Recommendation, then PolicyGate, each with status, duration and attempts
- Findings sorted by severity. Clicking the evidence scrolls to and highlights that field in the case data.
- Right side: decision panel when a human is needed, then case data by section
- Audit log in a separate tab
Every control must work. No fake numbers, dead links or placeholder text. Disable buttons while saving and show the result. Support keyboard use, visible focus, and widths from 390px to 1440px. First make everything work, then polish.

4. README: every section required by docs/REQUIREMENTS.md, a Mermaid diagram and a requirement-to-test table.

At the end of each step:
- Run typecheck, lint, tests and build, and fix failures
- Commit in logical parts and push
- Tell me in 3 lines what works, what I should check and what is missing

Write only the P1 tests from docs/TEST_CASES.md, before the code they cover. If something still fails after two fixes, use the simplest correct solution and record it under Known limitations. Never skip a test or relax a safety rule. Leave the AI disclosure section for me.
```

## 3. Fix a bug

```text
This is wrong: <what happened, or the full error>
Expected: <what should happen>
Find the root cause and explain it in two lines. Reproduce it with a failing test if it is a logic bug. Then make the smallest fix and run the checks again.
```

## 4. Polish the UI (attach a screenshot, 5 minutes at most)

```text
Review this screenshot as a senior product designer. List the 5 biggest problems in hierarchy, spacing, alignment and clarity. Fix only those, without changing behaviour. Run the tests again.
```

## 5. Final check

```text
Check every line of docs/REQUIREMENTS.md: PASS, PARTIAL or MISSING, with file evidence. Add no new features. Fix only broken core flows. Then clone the repository into a temporary folder and follow the README setup steps exactly. Report anything that fails. Commit and push.
```
