import type { DecisionSource, FinalOutcome } from '@cleargate/contracts';
import { Injectable } from '@nestjs/common';
import { Clock } from '../../clock/clock.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { ActionService } from '../actions/index.js';
import { AuditService } from '../audit/index.js';
import { RunStateService } from './run-state.service.js';
import type { RunChanges, RunRef } from './runs.repository.js';

export interface FinalDecision {
  outcome: FinalOutcome;
  source: DecisionSource;
  reviewerName: string | null;
  reason: string;
}

/** Ends a run the same way for a policy decision and a human decision. */
@Injectable()
export class RunCompletionService {
  constructor(
    private readonly runState: RunStateService,
    private readonly actions: ActionService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  /** The caller's transaction makes state, decision, action and audit succeed or fail together. */
  async complete(
    tx: Prisma.TransactionClient,
    run: RunRef,
    decision: FinalDecision,
    changes: RunChanges = {},
  ): Promise<void> {
    const actor =
      decision.reviewerName === null ? 'policy-gate' : `human:${decision.reviewerName}`;
    // The state change comes first: its version check stops a second decision early.
    await this.runState.transition(tx, run, 'COMPLETED', { changes, actor });
    await tx.decision.create({
      data: { ...decision, runId: run.id, decidedAt: this.clock.now() },
    });
    await this.audit.append(tx, {
      runId: run.id,
      eventType: 'DECISION_RECORDED',
      actor,
      result: decision.outcome,
      reason: decision.reason,
    });
    await this.actions.execute(tx, run.id, decision.outcome);
  }
}
