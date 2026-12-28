import { z } from 'zod';
import {
  AddressSchema,
  CustomerProfileSchema,
  DocumentSchema,
  EmploymentSchema,
  IdentitySchema,
  RiskIndicatorsSchema,
} from './case.js';
import { OutcomeSchema, RiskLevelSchema, SeveritySchema } from './enums.js';

const RATIONALE_MAX = 1000;

export const ConfidenceSchema = z.number().min(0).max(1);

/** Dot path into the case content, for example `documents.0.expiryDate`. */
export const CaseFieldPathSchema = z
  .string()
  .regex(
    /^(customerProfile|identity|address|employment|documents|riskIndicators)(\.[A-Za-z0-9]+)*$/,
    'Must be a path to a case field',
  );

export const FindingSchema = z.strictObject({
  id: z.string().min(1),
  code: z.string().regex(/^[A-Z][A-Z0-9_]*$/),
  severity: SeveritySchema,
  confidence: ConfidenceSchema,
  rationale: z.string().min(1).max(RATIONALE_MAX),
  evidence: z.array(CaseFieldPathSchema).min(1),
});
export type Finding = z.infer<typeof FindingSchema>;

export const DocumentRequirementSchema = z.enum([
  'IDENTITY_PROOF',
  'ADDRESS_PROOF',
  'INCOME_OR_EMPLOYMENT_PROOF',
]);
export type DocumentRequirement = z.infer<typeof DocumentRequirementSchema>;

export const DocumentCompletenessInputSchema = z.strictObject({
  documents: z.array(DocumentSchema),
  policy: z.strictObject({
    requiredDocuments: z.array(DocumentRequirementSchema).min(1),
    addressProofMaxAgeDays: z.number().int().positive(),
    reviewDate: z.iso.date(),
  }),
});
export type DocumentCompletenessInput = z.infer<typeof DocumentCompletenessInputSchema>;

export const DocumentCompletenessOutputSchema = z.strictObject({
  findings: z.array(FindingSchema),
  missingDocuments: z.array(DocumentRequirementSchema),
});
export type DocumentCompletenessOutput = z.infer<typeof DocumentCompletenessOutputSchema>;

export const IdentityConsistencyInputSchema = z.strictObject({
  customerProfile: CustomerProfileSchema,
  identity: IdentitySchema,
  address: AddressSchema,
  employment: EmploymentSchema,
  documents: z.array(DocumentSchema),
});
export type IdentityConsistencyInput = z.infer<typeof IdentityConsistencyInputSchema>;

export const IdentityFieldSchema = z.enum(['fullName', 'dateOfBirth', 'idNumber']);
export type IdentityField = z.infer<typeof IdentityFieldSchema>;

export const IdentityConsistencyOutputSchema = z.strictObject({
  findings: z.array(FindingSchema),
  matchedFields: z.array(IdentityFieldSchema),
  mismatchedFields: z.array(IdentityFieldSchema),
});
export type IdentityConsistencyOutput = z.infer<typeof IdentityConsistencyOutputSchema>;

export const RiskIndicatorInputSchema = z.strictObject({
  riskIndicators: RiskIndicatorsSchema,
  occupation: EmploymentSchema.shape.occupation,
  country: AddressSchema.shape.country,
});
export type RiskIndicatorInput = z.infer<typeof RiskIndicatorInputSchema>;

export const RiskIndicatorOutputSchema = z.strictObject({
  findings: z.array(FindingSchema),
  riskLevel: RiskLevelSchema,
});
export type RiskIndicatorOutput = z.infer<typeof RiskIndicatorOutputSchema>;

export const AgentErrorSchema = z.strictObject({
  code: z.enum(['TIMEOUT', 'TRANSIENT_ERROR', 'INVALID_OUTPUT', 'DEADLINE_EXCEEDED', 'INTERNAL_ERROR']),
  /** Safe to show to staff. Never contains case data or a stack trace. */
  message: z.string().min(1),
});
export type AgentError = z.infer<typeof AgentErrorSchema>;

function agentResultSchema<T extends z.ZodType>(output: T) {
  return z.discriminatedUnion('status', [
    z.strictObject({ status: z.literal('SUCCESS'), output }),
    z.strictObject({
      status: z.literal('PARTIAL'),
      output,
      missing: z.array(z.string().min(1)).min(1),
    }),
    z.strictObject({ status: z.literal('FAILED'), error: AgentErrorSchema }),
  ]);
}

export type AgentResult<T> =
  | { status: 'SUCCESS'; output: T }
  | { status: 'PARTIAL'; output: T; missing: string[] }
  | { status: 'FAILED'; error: AgentError };

/** The only thing the Recommendation Agent sees. It never receives the raw case. */
export const RecommendationInputSchema = z.strictObject({
  documentCompleteness: agentResultSchema(DocumentCompletenessOutputSchema),
  identityConsistency: agentResultSchema(IdentityConsistencyOutputSchema),
  riskIndicator: agentResultSchema(RiskIndicatorOutputSchema),
});
export type RecommendationInput = z.infer<typeof RecommendationInputSchema>;

export const RecommendationOutputSchema = z.strictObject({
  outcome: OutcomeSchema,
  confidence: ConfidenceSchema,
  reasons: z
    .array(
      z.strictObject({
        text: z.string().min(1).max(RATIONALE_MAX),
        findingIds: z.array(z.string().min(1)),
      }),
    )
    .min(1),
});
export type RecommendationOutput = z.infer<typeof RecommendationOutputSchema>;

export const RecommendationResultSchema = agentResultSchema(RecommendationOutputSchema);

/** What the PolicyGate works on: the typed results of all four agents. */
export const PolicyInputSchema = RecommendationInputSchema.extend({
  recommendation: RecommendationResultSchema,
});
export type PolicyInput = z.infer<typeof PolicyInputSchema>;

export const PolicyReasonSchema = z.strictObject({
  code: z.string().min(1),
  message: z.string().min(1),
  minimumOutcome: OutcomeSchema,
  findingIds: z.array(z.string()),
});
export type PolicyReason = z.infer<typeof PolicyReasonSchema>;
