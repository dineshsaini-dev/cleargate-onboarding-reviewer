import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { RunStateService } from './run-state.service.js';
import { RunsRepository } from './runs.repository.js';

const RESTART_REASON = 'The service restarted during the review. Start a new run.';

/** Runs work in memory, so a restart loses them. Runs that wait for a human lose nothing. */
@Injectable()
export class StartupRecovery implements OnApplicationBootstrap {
  private readonly logger = new Logger(StartupRecovery.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly runs: RunsRepository,
    private readonly runState: RunStateService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    for (const run of await this.runs.findWorking()) {
      await this.prisma.$transaction((tx) =>
        this.runState.transition(tx, run, 'FAILED', {
          changes: { failureReason: RESTART_REASON },
          reason: RESTART_REASON,
        }),
      );
      this.logger.warn(`Run ${run.id} was interrupted by a restart and is now FAILED`);
    }
  }
}
