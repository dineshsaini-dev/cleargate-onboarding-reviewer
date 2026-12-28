import type { RunState } from '@cleargate/contracts';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/index.js';
import { assertTransition } from './run-state-machine.js';
import { type RunChanges, type RunRef, RunsRepository } from './runs.repository.js';

export const SUPERVISOR_ACTOR = 'supervisor';

export class RunChangedError extends Error {
  constructor(runId: string) {
    super(`Run ${runId} was changed by another process`);
    this.name = 'RunChangedError';
  }
}

interface TransitionOptions {
  changes?: RunChanges;
  actor?: string;
  reason?: string;
}

@Injectable()
export class RunStateService {
  constructor(
    private readonly runs: RunsRepository,
    private readonly audit: AuditService,
  ) {}

  /** The only way to change a run's state. Call it inside a transaction. */
  async transition(
    tx: Prisma.TransactionClient,
    run: RunRef,
    to: RunState,
    { changes = {}, actor = SUPERVISOR_ACTOR, reason }: TransitionOptions = {},
  ): Promise<RunRef> {
    assertTransition(run.state, to);
    if (!(await this.runs.updateState(tx, run, to, changes))) {
      throw new RunChangedError(run.id);
    }
    await this.audit.append(tx, {
      runId: run.id,
      eventType: 'STATE_CHANGED',
      actor,
      result: `${run.state} -> ${to}`,
      reason,
    });
    return { id: run.id, state: to, version: run.version + 1 };
  }
}
