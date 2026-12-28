import { Module } from '@nestjs/common';
import { LlmModule } from '../llm/index.js';
import { AgentsService } from './agents.service.js';
import { DocumentCompletenessAgent } from './document-completeness.agent.js';
import { IdentityConsistencyAgent } from './identity-consistency.agent.js';
import { RecommendationAgent } from './recommendation.agent.js';
import { RiskIndicatorAgent } from './risk-indicator.agent.js';

@Module({
  imports: [LlmModule],
  providers: [
    AgentsService,
    DocumentCompletenessAgent,
    IdentityConsistencyAgent,
    RiskIndicatorAgent,
    RecommendationAgent,
  ],
  exports: [AgentsService],
})
export class AgentsModule {}
