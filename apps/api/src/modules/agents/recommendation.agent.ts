import {
  type Finding,
  type RecommendationInput,
  RecommendationInputSchema,
  type RecommendationOutput,
  RecommendationOutputSchema,
} from '@cleargate/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { AppConfig } from '../../config/app-config.js';
import { APP_CONFIG } from '../../config/config.module.js';
import { LlmProvider } from '../llm/index.js';
import { type AgentDefinition, InvalidAgentOutputError, limitsFrom } from './agent.js';
import { type CheckResult, LlmAgent } from './llm-agent.js';

const RecommendationInterpretationSchema = RecommendationOutputSchema.extend({
  missing: z.array(z.string().min(1)),
});
type RecommendationInterpretation = z.infer<typeof RecommendationInterpretationSchema>;

interface RecommendationFacts {
  findings: Finding[];
  incompleteAnalyses: string[];
}

const ANALYSIS_LABELS: Record<keyof RecommendationInput, string> = {
  documentCompleteness: 'Document completeness',
  identityConsistency: 'Identity consistency',
  riskIndicator: 'Risk indicator',
};

@Injectable()
export class RecommendationAgent extends LlmAgent<
  RecommendationInput,
  RecommendationFacts,
  RecommendationInterpretation,
  RecommendationOutput
> {
  readonly definition: AgentDefinition<RecommendationInput, RecommendationOutput>;
  protected readonly interpretationSchema = RecommendationInterpretationSchema;

  constructor(llm: LlmProvider, @Inject(APP_CONFIG) config: AppConfig) {
    super(llm);
    this.definition = {
      name: 'RECOMMENDATION',
      goal: 'Recommend what the bank should do and explain why, citing finding IDs.',
      version: '1.0.0',
      promptVersion: 'recommendation-v1',
      inputSchema: RecommendationInputSchema,
      outputSchema: RecommendationOutputSchema,
      ...limitsFrom(config),
    };
  }

  protected check(input: RecommendationInput): CheckResult<RecommendationFacts> {
    const { documentCompleteness, identityConsistency, riskIndicator } = input;
    const findings = [documentCompleteness, identityConsistency, riskIndicator].flatMap((result) =>
      result.status === 'FAILED' ? [] : result.output.findings,
    );
    const incompleteAnalyses = RecommendationInputSchema.keyof()
      .options.filter((analysis) => input[analysis].status !== 'SUCCESS')
      .map((analysis) => ANALYSIS_LABELS[analysis]);
    return { facts: { findings, incompleteAnalyses }, missing: [] };
  }

  protected merge(
    { findings }: RecommendationFacts,
    { outcome, confidence, reasons }: RecommendationInterpretation,
  ): RecommendationOutput {
    const knownIds = new Set(findings.map(({ id }) => id));
    const citesUnknownFinding = reasons.some(({ findingIds }) =>
      findingIds.some((id) => !knownIds.has(id)),
    );
    if (citesUnknownFinding) {
      throw new InvalidAgentOutputError('Reasons must cite only finding IDs from check_results.');
    }
    return { outcome, confidence, reasons };
  }
}
