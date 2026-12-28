import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/index.js';
import { AgentsModule } from '../agents/index.js';
import { AuditModule } from '../audit/index.js';
import { CasesModule } from '../cases/index.js';
import { PolicyModule } from '../policy/index.js';
import { AgentRunner } from './agent-runner.js';
import { CaseReviewsController } from './case-reviews.controller.js';
import { DecisionsService } from './decisions.service.js';
import { ReviewQueriesService } from './review-queries.service.js';
import { RunCompletionService } from './run-completion.service.js';
import { RunStateService } from './run-state.service.js';
import { RunsController } from './runs.controller.js';
import { RunsRepository } from './runs.repository.js';
import { StartupRecovery } from './startup-recovery.js';
import { Supervisor } from './supervisor.js';

@Module({
  imports: [CasesModule, AgentsModule, PolicyModule, ActionsModule, AuditModule],
  controllers: [CaseReviewsController, RunsController],
  providers: [
    Supervisor,
    AgentRunner,
    RunStateService,
    RunCompletionService,
    DecisionsService,
    ReviewQueriesService,
    RunsRepository,
    StartupRecovery,
  ],
})
export class ReviewModule {}
