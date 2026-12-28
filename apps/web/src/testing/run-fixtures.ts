import type {
  AgentExecutionView,
  CaseDetailResponse,
  MaskedCaseContent,
  RunDetailResponse,
} from '@cleargate/contracts';

const CASE_ID = '3f0c2a52-6a53-4d0a-9d0e-0a4a5f6f1c01';
const RUN_ID = '8d6c1f7e-2b1f-4c39-8a55-6a1a9f6b2c02';
const CREATED_AT = '2026-06-15T09:00:00.000Z';
const FINISHED_AT = '2026-06-15T09:05:00.000Z';

const content: MaskedCaseContent = {
  customerProfile: {
    fullName: 'Clara Nowak',
    dateOfBirth: '1988-04-13',
    nationality: 'GB',
    email: 'clara.nowak@example.com',
    phone: '+44 20 7946 0100',
  },
  identity: {
    documentType: 'PASSPORT',
    idNumber: '****0003',
    fullName: 'Clara Nowak',
    dateOfBirth: '1988-03-14',
  },
  address: { line1: '14 Sample Street', city: 'London', postalCode: 'ZZ1 1ZZ', country: 'GB' },
  employment: { status: 'EMPLOYED', occupation: 'Software engineer', annualIncome: 52_000 },
  documents: [
    { type: 'ADDRESS_PROOF', issueDate: '2026-05-16', legible: true, extracted: {} },
  ],
  riskIndicators: { politicallyExposed: false, sanctionsMatch: 'NONE', adverseMedia: false },
};

const execution: Omit<AgentExecutionView, 'agent'> = {
  attempt: 1,
  status: 'SUCCESS',
  missing: [],
  error: null,
  agentVersion: '1.0.0',
  promptVersion: 'prompt-v1',
  inputHash: 'abc123',
  durationMs: 42,
  startedAt: CREATED_AT,
};

export const finishedRun: RunDetailResponse = {
  id: RUN_ID,
  caseId: CASE_ID,
  mode: 'HUMAN_ON_EXCEPTION',
  state: 'COMPLETED',
  caseSnapshot: content,
  trace: [
    { ...execution, agent: 'DOCUMENT_COMPLETENESS' },
    { ...execution, agent: 'IDENTITY_CONSISTENCY' },
    {
      ...execution,
      agent: 'RISK_INDICATOR',
      status: 'FAILED',
      error: { code: 'TIMEOUT', message: 'The agent did not answer in time.' },
    },
    { ...execution, agent: 'RISK_INDICATOR', attempt: 2 },
    { ...execution, agent: 'RECOMMENDATION' },
  ],
  findings: [
    {
      id: 'IDN-DATE_OF_BIRTH_MISMATCH',
      code: 'DATE_OF_BIRTH_MISMATCH',
      severity: 'CRITICAL',
      confidence: 1,
      rationale: 'Date of birth is not the same in all 2 places where it appears.',
      evidence: ['customerProfile.dateOfBirth', 'identity.dateOfBirth'],
      agent: 'IDENTITY_CONSISTENCY',
    },
  ],
  recommendation: {
    outcome: 'REFER',
    confidence: 0.95,
    reasons: [
      { text: 'The dates of birth do not match.', findingIds: ['IDN-DATE_OF_BIRTH_MISMATCH'] },
    ],
  },
  policy: {
    outcome: 'REFER',
    reasons: [
      {
        code: 'DATE_OF_BIRTH_MISMATCH',
        message: 'The date of birth differs between sources.',
        minimumOutcome: 'REFER',
        findingIds: ['IDN-DATE_OF_BIRTH_MISMATCH'],
      },
    ],
    durationMs: 1,
  },
  reasonsVisibility: 'INTERNAL_NOT_FOR_CUSTOMER',
  decision: {
    outcome: 'REJECT',
    source: 'HUMAN',
    reviewerName: 'Priya Example',
    reason: 'The applicant could not explain the difference.',
    decidedAt: FINISHED_AT,
  },
  action: { type: 'CLOSE_APPLICATION', simulated: true, executedAt: FINISHED_AT },
  failureReason: null,
  createdAt: CREATED_AT,
  updatedAt: FINISHED_AT,
};

export const reviewedCase: CaseDetailResponse = {
  id: CASE_ID,
  reference: 'SYN-003',
  content,
  runs: [
    {
      id: RUN_ID,
      mode: 'HUMAN_ON_EXCEPTION',
      state: 'COMPLETED',
      recommendedOutcome: 'REFER',
      policyOutcome: 'REFER',
      finalOutcome: 'REJECT',
      createdAt: CREATED_AT,
      updatedAt: FINISHED_AT,
    },
  ],
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
};
