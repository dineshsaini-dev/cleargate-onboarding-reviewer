import { performance } from 'node:perf_hooks';
import type {
  CaseContent,
  PolicyInput,
  RecommendationInput,
  RunMode,
  StartRunResponse,
} from '@cleargate/contracts';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { Clock } from '../../clock/clock.js';
import { conflictError } from '../../common/app-error.js';
import { describeError } from '../../common/describe-error.js';
import type { AppConfig } from '../../config/app-config.js';
import { APP_CONFIG } from '../../config/config.module.js';
import { isUniqueViolation } from '../../database/is-unique-violation.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AgentsService } from '../agents/index.js';
import { AuditService } from '../audit/index.js';
import { CasesService } from '../cases/index.js';
import { PolicyGate } from '../policy/index.js';
import { type AgentRunContext, AgentRunner } from './agent-runner.js';
import { RunCompletionService } from './run-completion.service.js';
import { WORKING_STATES } from './run-state-machine.js';
import { RunStateService, SUPERVISOR_ACTOR } from './run-state.service.js';
import { type RunRef, RunsRepository } from './runs.repository.js';

const REQUIRED_DOCUMENTS = [
  'IDENTITY_PROOF',
  'ADDRESS_PROOF',
  'INCOME_OR_EMPLOYMENT_PROOF',
] as const;

const SYSTEM_FAILURE_REASON = 'A system error stopped the review. Start a new run.';
const AUTOMATIC_APPROVAL_REASON =
  'All agents succeeded, risk is low, confidence is high enough and no policy rule applies.';

/** Waits for every promise, so no agent is still writing when the run moves on or fails. */
async function settleAll<T extends readonly unknown[]>(promises: {
  [K in keyof T]: Promise<T[K]>;
}): Promise<T> {
  await Promise.allSettled(promises);
  return Promise.all(promises);
}

/** Deterministic workflow. The LLM never chooses the next step. */
@Injectable()
export class Supervisor {
  private readonly logger = new Logger(Supervisor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cases: CasesService,
    private readonly agents: AgentsService,
    private readonly runner: AgentRunner,
    private readonly policyGate: PolicyGate,
    private readonly runs: RunsRepository,
    private readonly runState: RunStateService,
    private readonly completion: RunCompletionService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** Answers as soon as the run exists. The review continues in the background. */
  async start(caseId: string, mode: RunMode): Promise<StartRunResponse> {
    const { content } = await this.cases.getById(caseId);
    const run = await this.createRun(caseId, mode, content);
    void this.execute(run, mode, content);
    return { id: run.id, state: run.state };
  }

  private async createRun(
    caseId: string,
    mode: RunMode,
    caseSnapshot: CaseContent,
  ): Promise<RunRef> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const run = await this.runs.create(tx, { caseId, mode, caseSnapshot });
        await this.audit.append(tx, {
          runId: run.id,
          eventType: 'RUN_CREATED',
          actor: SUPERVISOR_ACTOR,
          result: mode,
        });
        return run;
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw conflictError(
          'RUN_ALREADY_OPEN',
          'This case already has an open review. Finish it before starting a new one.',
        );
      }
      throw error;
    }
  }

  /** Never rejects, because nothing awaits it. */
  private async execute(run: RunRef, mode: RunMode, content: CaseContent): Promise<void> {
    try {
      await this.review(run, mode, content);
    } catch (error) {
      this.logger.error(`Run ${run.id} failed: ${describeError(error)}`);
      await this.fail(run.id).catch((failError: unknown) => {
        // Startup recovery closes the run if the database is unavailable now.
        this.logger.error(`Run ${run.id} could not be closed: ${describeError(failError)}`);
      });
    }
  }

  private async review(created: RunRef, mode: RunMode, content: CaseContent): Promise<void> {
    const context: AgentRunContext = {
      runId: created.id,
      simulation: content.simulation,
      deadline: AbortSignal.timeout(this.config.RUN_DEADLINE_MS),
    };
    const analysing = await this.moveTo(created, 'ANALYSING');
    const results = await this.runSpecialists(content, context);

    const recommending = await this.moveTo(analysing, 'RECOMMENDING');
    const recommendation = await this.runner.run(this.agents.recommendation, results, context);

    const checking = await this.prisma.$transaction((tx) =>
      this.runState.transition(tx, recommending, 'POLICY_CHECK', {
        changes: recommendation.status === 'FAILED' ? {} : { recommendation: recommendation.output },
      }),
    );
    await this.applyPolicy(checking, mode, { ...results, recommendation });
  }

  private async runSpecialists(
    content: CaseContent,
    context: AgentRunContext,
  ): Promise<RecommendationInput> {
    const { customerProfile, identity, address, employment, documents, riskIndicators } = content;
    const [documentCompleteness, identityConsistency, riskIndicator] = await settleAll([
      this.runner.run(
        this.agents.documentCompleteness,
        {
          documents,
          policy: {
            requiredDocuments: [...REQUIRED_DOCUMENTS],
            addressProofMaxAgeDays: this.config.ADDRESS_PROOF_MAX_AGE_DAYS,
            reviewDate: this.clock.now().toISOString().slice(0, 10),
          },
        },
        context,
      ),
      this.runner.run(
        this.agents.identityConsistency,
        { customerProfile, identity, address, employment, documents },
        context,
      ),
      this.runner.run(
        this.agents.riskIndicator,
        { riskIndicators, occupation: employment.occupation, country: address.country },
        context,
      ),
    ]);
    return { documentCompleteness, identityConsistency, riskIndicator };
  }

  private async applyPolicy(run: RunRef, mode: RunMode, input: PolicyInput): Promise<void> {
    const startedMs = performance.now();
    const { outcome, reasons, requiresHuman } = this.policyGate.evaluate(input, mode);
    const changes = {
      policyOutcome: outcome,
      policyReasons: reasons,
      policyDurationMs: Math.round(performance.now() - startedMs),
    };
    await this.prisma.$transaction(async (tx) => {
      await this.audit.append(tx, {
        runId: run.id,
        eventType: 'POLICY_EVALUATED',
        actor: 'policy-gate',
        result: outcome,
        reason: reasons.map(({ code }) => code).join(', '),
      });
      if (requiresHuman || outcome !== 'APPROVE') {
        await this.runState.transition(tx, run, 'AWAITING_HUMAN', { changes });
        return;
      }
      const decision = {
        outcome,
        source: 'POLICY' as const,
        reviewerName: null,
        reason: AUTOMATIC_APPROVAL_REASON,
      };
      await this.completion.complete(tx, run, decision, changes);
    });
    this.logger.log(`Run ${run.id}: policy outcome ${outcome}`);
  }

  private moveTo(run: RunRef, state: 'ANALYSING' | 'RECOMMENDING'): Promise<RunRef> {
    return this.prisma.$transaction((tx) => this.runState.transition(tx, run, state));
  }

  private async fail(runId: string): Promise<void> {
    const run = await this.runs.findRef(runId);
    if (run === null || !WORKING_STATES.some((state) => state === run.state)) {
      return;
    }
    await this.prisma.$transaction((tx) =>
      this.runState.transition(tx, run, 'FAILED', {
        changes: { failureReason: SYSTEM_FAILURE_REASON },
        reason: SYSTEM_FAILURE_REASON,
      }),
    );
  }
}
