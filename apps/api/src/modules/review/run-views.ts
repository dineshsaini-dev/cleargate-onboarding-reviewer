import {
  type ActionView,
  type AgentExecutionView,
  AgentErrorSchema,
  CaseContentSchema,
  type DecisionView,
  FinalOutcomeSchema,
  FindingSchema,
  PolicyReasonSchema,
  type RecommendationOutput,
  RecommendationOutputSchema,
  type RunDetailResponse,
  type RunSummary,
} from '@cleargate/contracts';
import { z } from 'zod';
import { maskCaseContent } from '../../common/mask-id-numbers.js';
import type { RunWithDecision, RunWithDetails } from './runs.repository.js';

const SpecialistOutputSchema = z.object({ findings: z.array(FindingSchema) });

type Execution = RunWithDetails['executions'][number];

function parseRecommendation(value: unknown): RecommendationOutput | null {
  return RecommendationOutputSchema.nullable().parse(value);
}

export function toRunSummary(run: RunWithDecision): RunSummary {
  return {
    id: run.id,
    mode: run.mode,
    state: run.state,
    recommendedOutcome: parseRecommendation(run.recommendation)?.outcome ?? null,
    policyOutcome: run.policyOutcome,
    finalOutcome: FinalOutcomeSchema.nullable().parse(run.decision?.outcome ?? null),
    createdAt: run.createdAt.toISOString(),
    updatedAt: run.updatedAt.toISOString(),
  };
}

function toExecutionView(execution: Execution): AgentExecutionView {
  return {
    agent: execution.agent,
    attempt: execution.attempt,
    status: execution.status,
    missing: execution.missing,
    error: AgentErrorSchema.nullable().parse(execution.error),
    agentVersion: execution.agentVersion,
    promptVersion: execution.promptVersion,
    inputHash: execution.inputHash,
    durationMs: execution.durationMs,
    startedAt: execution.startedAt.toISOString(),
  };
}

function findingsOf({ agent, output }: Execution): RunDetailResponse['findings'] {
  if (agent === 'RECOMMENDATION' || output === null) {
    return [];
  }
  return SpecialistOutputSchema.parse(output).findings.map((finding) => ({ ...finding, agent }));
}

function toDecisionView(run: RunWithDetails): DecisionView | null {
  const { decision } = run;
  return decision === null
    ? null
    : {
        outcome: FinalOutcomeSchema.parse(decision.outcome),
        source: decision.source,
        reviewerName: decision.reviewerName,
        reason: decision.reason,
        decidedAt: decision.decidedAt.toISOString(),
      };
}

export function toRunDetail(run: RunWithDetails, action: ActionView | null): RunDetailResponse {
  return {
    id: run.id,
    caseId: run.caseId,
    mode: run.mode,
    state: run.state,
    caseSnapshot: maskCaseContent(CaseContentSchema.parse(run.caseSnapshot)),
    trace: run.executions.map(toExecutionView),
    findings: run.executions.flatMap(findingsOf),
    recommendation: parseRecommendation(run.recommendation),
    policy:
      run.policyOutcome === null
        ? null
        : {
            outcome: run.policyOutcome,
            reasons: z.array(PolicyReasonSchema).parse(run.policyReasons),
            durationMs: run.policyDurationMs ?? 0,
          },
    reasonsVisibility: 'INTERNAL_NOT_FOR_CUSTOMER',
    decision: toDecisionView(run),
    action,
    failureReason: run.failureReason,
    createdAt: run.createdAt.toISOString(),
    updatedAt: run.updatedAt.toISOString(),
  };
}
