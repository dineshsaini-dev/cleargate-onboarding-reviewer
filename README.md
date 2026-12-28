# ClearGate: Multi-Agent Onboarding Case Reviewer

ClearGate reviews a synthetic bank onboarding case. Three specialist agents check the documents, the identity and the risk factors. A fourth agent recommends what to do. Plain policy code then sets the limits, and a human decides whenever the policy requires it.

All data is synthetic. The AI provider is a mock, so no API key is needed.

## Setup

You need Node.js 24 and Docker.

```sh
corepack enable
pnpm install
cp .env.example .env
docker compose up -d --wait
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open <http://localhost:5173>. The API runs on port 3000.

If port 5433 is already in use, change `POSTGRES_PORT` and the port in both database URLs in `.env` before you start Docker.

| Command | Purpose |
|---|---|
| `pnpm dev` | Start the API and the web app |
| `pnpm test` | Run all tests. Needs the database, and uses a separate `cleargate_test` database. |
| `pnpm typecheck`, `pnpm lint`, `pnpm build` | Other checks |
| `pnpm db:migrate`, `pnpm db:seed` | Apply migrations, load the sample cases. Both are safe to repeat. |

### Sample cases

The seed script loads five cases. Document dates are relative to today, so the clean case never expires.

| Case | Situation | Human approval required | Human review only on exception |
|---|---|---|---|
| SYN-001 | Clean, low risk | APPROVE, waits for a human | APPROVE, completes automatically |
| SYN-002 | Address proof missing | REFER, waits for a human | REFER, waits for a human |
| SYN-003 | Date of birth differs between sources | REFER, waits for a human | REFER, waits for a human |
| SYN-004 | Confirmed sanctions match (synthetic flag) | REJECT, waits for a human | REJECT, waits for a human |
| SYN-005 | Clean, but the risk agent fails (simulated) | 3 attempts, REFER, waits for a human | 3 attempts, REFER, waits for a human |

To try your own case, select **New case** and fill in the form or upload a JSON file. The upload tab offers a valid sample file.

## Architecture

ClearGate is a modular monolith: one NestJS application, one PostgreSQL database and one React app. Both sides share Zod schemas, so the API, the agents and the UI use the same types.

```mermaid
flowchart TB
  UI["React app"] -->|"/api"| API

  subgraph API["NestJS API"]
    CASES["cases<br/>intake, validation"]
    SUP["review<br/>supervisor, state machine"]
    subgraph AGENTS["agents (run in parallel)"]
      DOC["Document<br/>Completeness"]
      IDN["Identity<br/>Consistency"]
      RSK["Risk<br/>Indicator"]
    end
    REC["Recommendation<br/>Agent"]
    LLM["LlmProvider<br/>mock"]
    GATE["PolicyGate<br/>plain code"]
    HUMAN{"Human<br/>needed?"}
    DEC["Human decision"]
    ACT["ActionService<br/>simulated"]
  end

  CASES --> SUP
  SUP --> DOC & IDN & RSK
  DOC & IDN & RSK -->|"typed results"| REC
  REC -->|"recommendation"| GATE
  GATE --> HUMAN
  HUMAN -->|"no"| ACT
  HUMAN -->|"yes"| DEC --> ACT
  AGENTS & REC -.->|"interpret facts"| LLM
  API --> DB[("PostgreSQL")]
```

| Path | Content |
|---|---|
| `packages/contracts` | Zod schemas and types for cases, agents and the API |
| `apps/api/src/modules` | `cases`, `llm`, `agents`, `policy`, `audit`, `actions`, `review` |
| `apps/api/prisma` | Database schema and migrations |
| `apps/web` | React app |

ESLint enforces the module boundaries. The `agents` module may import only `llm`, so an agent cannot reach the database or the ActionService.

## Agent responsibilities

Each agent has a definition with a goal, versions, input and output schemas, a timeout and a retry policy.

| Agent | Question it answers | Receives only | Returns |
|---|---|---|---|
| Document Completeness | Is the evidence complete and valid? | Documents and the document policy | Findings, missing documents |
| Identity Consistency | Do all sources describe the same person? | Profile, identity, address, employment, documents | Findings, matched and mismatched fields |
| Risk Indicator | Which risk factors exist, and how severe are they? | Risk indicators, occupation, country | Findings, risk level |
| Recommendation | What should the bank do, and why? | The three typed results, never the raw case | Outcome, confidence, reasons linked to findings |

Every agent works in the same four steps:

1. Run deterministic checks. Their findings are facts.
2. Ask the LLM to interpret the facts.
3. Merge the two. The LLM can explain a fact or add a finding. It cannot remove or downgrade a fact.
4. Validate the result with Zod.

## Workflow and orchestration

The supervisor is a state machine written in code. The LLM never chooses the next step.

```mermaid
stateDiagram-v2
  [*] --> CREATED
  CREATED --> ANALYSING
  ANALYSING --> RECOMMENDING
  RECOMMENDING --> POLICY_CHECK
  POLICY_CHECK --> AWAITING_HUMAN
  POLICY_CHECK --> COMPLETED
  AWAITING_HUMAN --> COMPLETED
  CREATED --> FAILED
  ANALYSING --> FAILED
  RECOMMENDING --> FAILED
  POLICY_CHECK --> FAILED
  COMPLETED --> [*]
  FAILED --> [*]
```

- **Hand-offs:** the specialists run in parallel. Recommendation starts when all three have settled. Every hand-off is validated, and every attempt is stored.
- **Retries:** a timeout or temporary error gets up to 2 retries with increasing waits. Invalid output gets 1 retry that includes the validation error. An agent never gets more than 3 attempts.
- **Termination:** each run has a deadline. Unfinished agents are then marked as failed and the run continues to the PolicyGate.
- **Agent failure:** a failed or partial agent leads to REFER, and the reasons name the missing analysis. The FAILED state is only for system errors.
- **Restart:** a run that was interrupted by a restart becomes FAILED with a reason. A run that waits for a human is not touched.
- **Concurrency:** a version column stops two processes from changing the same run. A database index allows one open run per case.

### Autonomy modes

| Mode | Behaviour |
|---|---|
| Human approval required | Every case waits for a human. |
| Human review only on exception | Only an APPROVE completes automatically, and only if all agents succeeded, risk is LOW and confidence is at or above the threshold. REFER and REJECT always wait for a human. |

### From recommendation to action

The AI recommends, the PolicyGate limits and only the ActionService acts. The PolicyGate can keep an outcome or make it more cautious (APPROVE, then REFER, then REJECT), never the reverse. The UI shows the AI recommendation, the policy result and the final decision separately.

## Assumptions

- **The banking rules are illustrative.** In a real bank, the compliance team would own them.
- Mandatory documents are identity proof, address proof, and income or employment proof. Address proof may be at most 90 days old.
- A politically exposed person is referred for enhanced due diligence. This status alone is never a reason to reject.
- If no document shows the ID number, the identity check is partial and the case is referred.
- A document with an issue date in the future is referred, because it would otherwise pass the age limit.
- A reviewer may override the policy result with a reason. The AI recommendation, the policy result and the decision are all kept.
- Each run keeps its own copy of the case, so later changes never alter an old review.

## Completed functionality

- Create a case in a form, upload one as JSON, or select a sample case
- Four agents with typed contracts, coordinated by a supervisor
- Two autonomy modes, human decisions and simulated actions
- Retries, timeouts, a run deadline, partial results and recovery after a restart
- Execution trace, findings linked to the case data, reasons, final outcome and review history
- Append-only audit log
- UI for keyboard use and for widths from 390px to 1440px

### Requirements and tests

"Manual" means that the behaviour was checked by hand and has no automated test.

| Requirement | Where | Tests |
|---|---|---|
| Create, upload or select a case | `modules/cases`, `web/features/cases` | CASE-01, CASE-02, SEED-01. Upload: manual |
| Case information in six sections | `contracts/case.ts` | CASE-01, CASE-02 |
| Specialised agents with one responsibility each | `modules/agents` | DOC-01, IDN-01, RSK-01, REC-01 |
| Typed outputs and controlled hand-offs | `contracts/agents.ts`, `review/agent-runner.ts` | REC-01, ORC-01 |
| Supervisor and workflow state | `review/supervisor.ts`, `review/run-state-machine.ts` | ORC-01, ORC-02 |
| Defined termination conditions | `review/agent-runner.ts`, `review/startup-recovery.ts` | ORC-05. Deadline and restart: manual |
| Failure, retry and incomplete output | `review/agent-runner.ts` | ORC-05, POL-02. Timeout, invalid output: manual |
| Final recommendation with its basis | `agents/recommendation.agent.ts`, `policy/policy-gate.ts` | REC-01, POL-01, POL-02 |
| Trace, findings and outcome in the UI | `web/features/review` | UI-01 |
| Mode 1: human approval required | `policy/policy-gate.ts` | AUT-02, HUM-03 |
| Mode 2: human review only on exception | `policy/policy-gate.ts` | AUT-01, AUT-03 |
| AI recommendations separate from actions | `policy`, `actions`, ESLint boundaries | AUT-01, AUT-02, AUT-03, HUM-03 |
| Auditability | `modules/audit`, database trigger | ORC-01. Rejected changes: manual |

## Security considerations

- **Prompt injection:** case text goes to the LLM as delimited, escaped data and never as instructions. Even if the text misled the LLM, facts from the checks and the PolicyGate would still apply.
- **ID numbers:** masked in API responses, the UI and prompts, and kept out of findings, logs and system-written audit events. The response schemas reject an unmasked number.
- **Input:** Zod validates all external input, and the request body is limited to 256 KB.
- **Errors:** every error has the same shape, without a stack trace. Logs contain the run ID but no case content.
- **Audit log:** a database trigger rejects updates and deletes.
- **Reasons:** marked as internal, because telling a customer about a sanctions concern can be an offence.
- **Secrets:** `.env` is git-ignored. `.env.example` holds only local development values.

## Known limitations

- There is no login and there are no roles. The reviewer types a name, and nothing verifies it.
- Runs execute inside the API process. A restart stops them, and startup recovery assumes a single API instance.
- ID numbers are stored unmasked in the database.
- The confidence value comes from the mock provider and is not calibrated.
- Actions are simulated. Nothing is sent to another system.
- Only the mock LLM provider exists.
- Documents are described as data. There is no file upload, text recognition or authenticity check.
- One reviewer can approve a case against the policy result, including a confirmed sanctions match. The UI warns, but no second approval is needed.
- Free text, such as notes and decision reasons, is not scanned for ID numbers.
- The case list has no paging.
- Only priority 1 test cases are automated in this repository. These were checked by hand during development: CASE-03, CASE-04, SEED-02, DB-01, DB-02, DOC-02, IDN-02, RSK-02, REC-02, ORC-03, ORC-04, ORC-06 to ORC-10, POL-03, POL-04, HUM-01, HUM-02, HUM-04, SEC-01 to SEC-03, AUD-01, UI-02 to UI-04.

## Taking it to production

1. **Access:** add single sign-on and roles. Require a second approver for overrides and high-risk cases.
2. **Durable execution:** move runs to a job queue or workflow engine, so they survive restarts and can run on several instances.
3. **Real actions:** write each action to an outbox table in the same transaction as the decision. A worker then delivers it with the idempotency key. Today the decision, state change, action and audit events share one transaction, which works only because the action is simulated.
4. **Real LLM:** implement `LlmProvider` for an approved model, with data residency, cost limits and an evaluation set that runs before each prompt or model change.
5. **Data protection:** encrypt ID numbers in the database, and define retention and deletion rules.
6. **Operations:** add metrics, tracing and alerts for failure rates, referral rates and overrides.
7. **Policy ownership:** let compliance own versioned rules with their own approval process.

## Increasing autonomy safely

Autonomy should grow step by step, and only when measured results support it.

1. **Observe:** run every case in "Human approval required" and record how often reviewers disagree with the recommendation.
2. **Calibrate:** use those decisions to set the confidence threshold.
3. **Automate the clean cases:** switch on "Human review only on exception" for a small share of low-risk cases. Have humans check a random sample afterwards.
4. **Widen slowly:** add one case type at a time, each with its own limits and an agreed error rate.
5. **Keep a way back:** return to full human approval automatically if overrides or errors rise, and give staff a switch to do it at once.

Some decisions should always stay with a human: rejections, sanctions matches, politically exposed persons and cases with missing analysis.

## AI tools and personal decisions

<!-- To be written by the developer: which AI development tools were used, and which decisions were made personally. -->
