import type { DecisionRequest } from '@cleargate/contracts';
import { Injectable } from '@nestjs/common';
import { conflictError, notFoundError } from '../../common/app-error.js';
import { PrismaService } from '../../database/prisma.service.js';
import { RunCompletionService } from './run-completion.service.js';
import { RunChangedError } from './run-state.service.js';
import { RunsRepository } from './runs.repository.js';

function notAwaitingDecision(): Error {
  return conflictError(
    'RUN_NOT_AWAITING_DECISION',
    'This review is not waiting for a decision. It may already have been decided.',
  );
}

@Injectable()
export class DecisionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly runs: RunsRepository,
    private readonly completion: RunCompletionService,
  ) {}

  async decide(runId: string, request: DecisionRequest): Promise<void> {
    const run = await this.runs.findRef(runId);
    if (run === null) {
      throw notFoundError('Review');
    }
    if (run.state !== 'AWAITING_HUMAN') {
      throw notAwaitingDecision();
    }
    try {
      await this.prisma.$transaction((tx) =>
        this.completion.complete(tx, run, { ...request, source: 'HUMAN' }),
      );
    } catch (error) {
      // Another reviewer decided between the read above and this write.
      throw error instanceof RunChangedError ? notAwaitingDecision() : error;
    }
  }
}
