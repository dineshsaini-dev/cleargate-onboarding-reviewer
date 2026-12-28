import { z } from 'zod';
import {
  AgentErrorSchema,
  FindingSchema,
  PolicyReasonSchema,
  RecommendationOutputSchema,
} from './agents.js';
import { CaseContentSchema, CaseReferenceSchema, MaskedCaseContentSchema } from './case.js';
import {
  ActionTypeSchema,
  AgentNameSchema,
  AgentStatusSchema,
  DecisionSourceSchema,
  FinalOutcomeSchema,
  OutcomeSchema,
  RunModeSchema,
  RunStateSchema,
} from './enums.js';

const REVIEWER_NAME_MAX = 120;
const REASON_MAX = 1000;

/** The server generates a reference when none is given. */
export const CreateCaseRequestSchema = CaseContentSchema.extend({
  reference: CaseReferenceSchema.optional(),
});
export type CreateCaseRequest = z.infer<typeof CreateCaseRequestSchema>;

export const CreateCaseResponseSchema = z.strictObject({
  id: z.uuid(),
  reference: CaseReferenceSchema,
});
export type CreateCaseResponse = z.infer<typeof CreateCaseResponseSchema>;

export const RunSummarySchema = z.strictObject({
  id: z.uuid(),
  mode: RunModeSchema,
  state: RunStateSchema,
  recommendedOutcome: OutcomeSchema.nullable(),
  policyOutcome: OutcomeSchema.nullable(),
  finalOutcome: FinalOutcomeSchema.nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type RunSummary = z.infer<typeof RunSummarySchema>;

export const CaseListItemSchema = z.strictObject({
  id: z.uuid(),
  reference: CaseReferenceSchema,
  applicantName: z.string(),
  latestRun: RunSummarySchema.nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type CaseListItem = z.infer<typeof CaseListItemSchema>;

export const CaseListResponseSchema = z.strictObject({ cases: z.array(CaseListItemSchema) });
export type CaseListResponse = z.infer<typeof CaseListResponseSchema>;

export const CaseDetailResponseSchema = z.strictObject({
  id: z.uuid(),
  reference: CaseReferenceSchema,
  content: MaskedCaseContentSchema,
  runs: z.array(RunSummarySchema),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type CaseDetailResponse = z.infer<typeof CaseDetailResponseSchema>;

export const StartRunRequestSchema = z.strictObject({ mode: RunModeSchema });
export type StartRunRequest = z.infer<typeof StartRunRequestSchema>;

export const StartRunResponseSchema = z.strictObject({ id: z.uuid(), state: RunStateSchema });
export type StartRunResponse = z.infer<typeof StartRunResponseSchema>;

export const AgentExecutionViewSchema = z.strictObject({
  agent: AgentNameSchema,
  attempt: z.number().int().positive(),
  status: AgentStatusSchema,
  missing: z.array(z.string()),
  error: AgentErrorSchema.nullable(),
  agentVersion: z.string(),
  promptVersion: z.string(),
  inputHash: z.string(),
  durationMs: z.number().int().nonnegative(),
  startedAt: z.iso.datetime(),
});
export type AgentExecutionView = z.infer<typeof AgentExecutionViewSchema>;

export const DecisionViewSchema = z.strictObject({
  outcome: FinalOutcomeSchema,
  source: DecisionSourceSchema,
  reviewerName: z.string().nullable(),
  reason: z.string(),
  decidedAt: z.iso.datetime(),
});
export type DecisionView = z.infer<typeof DecisionViewSchema>;

export const ActionViewSchema = z.strictObject({
  type: ActionTypeSchema,
  simulated: z.literal(true),
  executedAt: z.iso.datetime(),
});
export type ActionView = z.infer<typeof ActionViewSchema>;

export const RunDetailResponseSchema = z.strictObject({
  id: z.uuid(),
  caseId: z.uuid(),
  mode: RunModeSchema,
  state: RunStateSchema,
  /** The case as it was when the run started. */
  caseSnapshot: MaskedCaseContentSchema,
  trace: z.array(AgentExecutionViewSchema),
  findings: z.array(FindingSchema.extend({ agent: AgentNameSchema })),
  recommendation: RecommendationOutputSchema.nullable(),
  policy: z
    .strictObject({
      outcome: OutcomeSchema,
      reasons: z.array(PolicyReasonSchema),
      durationMs: z.number().int().nonnegative(),
    })
    .nullable(),
  /** Reasons can reveal a sanctions concern, so they must not reach the customer. */
  reasonsVisibility: z.literal('INTERNAL_NOT_FOR_CUSTOMER'),
  decision: DecisionViewSchema.nullable(),
  action: ActionViewSchema.nullable(),
  failureReason: z.string().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type RunDetailResponse = z.infer<typeof RunDetailResponseSchema>;

export const DecisionRequestSchema = z.strictObject({
  outcome: FinalOutcomeSchema,
  reviewerName: z.string().trim().min(1, 'This field is required').max(REVIEWER_NAME_MAX),
  reason: z.string().trim().min(1, 'This field is required').max(REASON_MAX),
});
export type DecisionRequest = z.infer<typeof DecisionRequestSchema>;

export const AuditEventTypeSchema = z.enum([
  'RUN_CREATED',
  'STATE_CHANGED',
  'AGENT_ATTEMPTED',
  'POLICY_EVALUATED',
  'DECISION_RECORDED',
  'ACTION_EXECUTED',
]);
export type AuditEventType = z.infer<typeof AuditEventTypeSchema>;

export const AuditEventViewSchema = z.strictObject({
  id: z.uuid(),
  eventType: AuditEventTypeSchema,
  actor: z.string(),
  agentVersion: z.string().nullable(),
  promptVersion: z.string().nullable(),
  inputHash: z.string().nullable(),
  result: z.string().nullable(),
  reason: z.string().nullable(),
  occurredAt: z.iso.datetime(),
});
export type AuditEventView = z.infer<typeof AuditEventViewSchema>;

export const AuditLogResponseSchema = z.strictObject({ events: z.array(AuditEventViewSchema) });
export type AuditLogResponse = z.infer<typeof AuditLogResponseSchema>;

export const ErrorResponseSchema = z.strictObject({
  code: z.string(),
  message: z.string(),
  fieldErrors: z.array(z.strictObject({ path: z.string(), message: z.string() })),
});
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
