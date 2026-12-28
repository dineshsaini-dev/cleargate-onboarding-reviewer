import { Injectable } from '@nestjs/common';
import { DocumentCompletenessAgent } from './document-completeness.agent.js';
import { IdentityConsistencyAgent } from './identity-consistency.agent.js';
import { RecommendationAgent } from './recommendation.agent.js';
import { RiskIndicatorAgent } from './risk-indicator.agent.js';

/** Gives the supervisor access to the agents. The agents do not know each other. */
@Injectable()
export class AgentsService {
  constructor(
    readonly documentCompleteness: DocumentCompletenessAgent,
    readonly identityConsistency: IdentityConsistencyAgent,
    readonly riskIndicator: RiskIndicatorAgent,
    readonly recommendation: RecommendationAgent,
  ) {}
}
