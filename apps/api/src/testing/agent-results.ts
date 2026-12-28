import type { Finding, Outcome, PolicyInput } from '@cleargate/contracts';

export function buildFinding(overrides: Partial<Finding> = {}): Finding {
  return {
    id: 'DOC-1',
    code: 'DOCUMENT_MISSING',
    severity: 'HIGH',
    confidence: 1,
    rationale: 'Address proof is missing.',
    evidence: ['documents'],
    ...overrides,
  };
}

/** Four successful agents with no findings. */
export function buildPolicyInput(outcome: Outcome = 'APPROVE', confidence = 0.95): PolicyInput {
  return {
    documentCompleteness: { status: 'SUCCESS', output: { findings: [], missingDocuments: [] } },
    identityConsistency: {
      status: 'SUCCESS',
      output: { findings: [], matchedFields: ['fullName'], mismatchedFields: [] },
    },
    riskIndicator: { status: 'SUCCESS', output: { findings: [], riskLevel: 'LOW' } },
    recommendation: {
      status: 'SUCCESS',
      output: { outcome, confidence, reasons: [{ text: 'Summary', findingIds: [] }] },
    },
  };
}
