import type { ActionType, ActionView, FinalOutcome } from '@cleargate/contracts';
import { Injectable } from '@nestjs/common';
import { Clock } from '../../clock/clock.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/index.js';

const ACTION_FOR_OUTCOME: Record<FinalOutcome, ActionType> = {
  APPROVE: 'OPEN_ACCOUNT',
  REJECT: 'CLOSE_APPLICATION',
};

/** The only place that acts on a decision. Actions are simulated. */
@Injectable()
export class ActionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  /** Repeating a call with the same decision does nothing. */
  async execute(tx: Prisma.TransactionClient, runId: string, outcome: FinalOutcome): Promise<void> {
    const type = ACTION_FOR_OUTCOME[outcome];
    const idempotencyKey = `${runId}:${type}`;
    const { count } = await tx.actionExecution.createMany({
      data: [{ runId, type, idempotencyKey, executedAt: this.clock.now() }],
      skipDuplicates: true,
    });
    if (count === 0) {
      return;
    }
    await this.audit.append(tx, {
      runId,
      eventType: 'ACTION_EXECUTED',
      actor: 'action-service',
      result: type,
      reason: 'Simulated action',
    });
  }

  async findForRun(runId: string): Promise<ActionView | null> {
    const action = await this.prisma.actionExecution.findUnique({ where: { runId } });
    return action === null
      ? null
      : { type: action.type, simulated: true, executedAt: action.executedAt.toISOString() };
  }
}
