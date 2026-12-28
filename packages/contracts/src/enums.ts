import { z } from 'zod';

// These values match the PostgreSQL enums exactly.
export const RunStateSchema = z.enum([
  'CREATED',
  'ANALYSING',
  'RECOMMENDING',
  'POLICY_CHECK',
  'AWAITING_HUMAN',
  'COMPLETED',
  'FAILED',
]);
export type RunState = z.infer<typeof RunStateSchema>;

export const RunModeSchema = z.enum(['HUMAN_APPROVAL_REQUIRED', 'HUMAN_ON_EXCEPTION']);
export type RunMode = z.infer<typeof RunModeSchema>;

export const OutcomeSchema = z.enum(['APPROVE', 'REFER', 'REJECT']);
export type Outcome = z.infer<typeof OutcomeSchema>;

/** REFER is a recommendation, never a final decision. */
export const FinalOutcomeSchema = OutcomeSchema.extract(['APPROVE', 'REJECT']);
export type FinalOutcome = z.infer<typeof FinalOutcomeSchema>;

export const AgentNameSchema = z.enum([
  'DOCUMENT_COMPLETENESS',
  'IDENTITY_CONSISTENCY',
  'RISK_INDICATOR',
  'RECOMMENDATION',
]);
export type AgentName = z.infer<typeof AgentNameSchema>;

export const AgentStatusSchema = z.enum(['SUCCESS', 'PARTIAL', 'FAILED']);
export type AgentStatus = z.infer<typeof AgentStatusSchema>;

export const DecisionSourceSchema = z.enum(['POLICY', 'HUMAN']);
export type DecisionSource = z.infer<typeof DecisionSourceSchema>;

export const ActionTypeSchema = z.enum(['OPEN_ACCOUNT', 'CLOSE_APPLICATION']);
export type ActionType = z.infer<typeof ActionTypeSchema>;

export const SeveritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
export type Severity = z.infer<typeof SeveritySchema>;

export const RiskLevelSchema = z.enum(['LOW', 'MEDIUM', 'HIGH']);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;
