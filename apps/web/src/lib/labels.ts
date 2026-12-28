import type {
  ActionType,
  AgentName,
  AuditEventView,
  DocumentType,
  MaskedCaseContent,
  RunMode,
} from '@cleargate/contracts';

export const AGENT_LABELS: Record<AgentName, string> = {
  DOCUMENT_COMPLETENESS: 'Document completeness',
  IDENTITY_CONSISTENCY: 'Identity consistency',
  RISK_INDICATOR: 'Risk indicator',
  RECOMMENDATION: 'Recommendation',
};

export const MODE_LABELS: Record<RunMode, string> = {
  HUMAN_APPROVAL_REQUIRED: 'Human approval required',
  HUMAN_ON_EXCEPTION: 'Human review only on exception',
};

export const ACTION_LABELS: Record<ActionType, string> = {
  OPEN_ACCOUNT: 'Open account',
  CLOSE_APPLICATION: 'Close application',
};

export const DOCUMENT_LABELS: Record<DocumentType, string> = {
  IDENTITY_PROOF: 'Identity proof',
  ADDRESS_PROOF: 'Address proof',
  INCOME_PROOF: 'Income proof',
  EMPLOYMENT_PROOF: 'Employment proof',
};

export const EVENT_LABELS: Record<AuditEventView['eventType'], string> = {
  RUN_CREATED: 'Review created',
  STATE_CHANGED: 'State changed',
  AGENT_ATTEMPTED: 'Agent attempt',
  POLICY_EVALUATED: 'Policy evaluated',
  DECISION_RECORDED: 'Decision recorded',
  ACTION_EXECUTED: 'Action executed',
};

export const SECTION_LABELS = {
  customerProfile: 'Customer profile',
  identity: 'Identity',
  address: 'Address',
  employment: 'Employment',
  documents: 'Documents',
  riskIndicators: 'Risk indicators',
} as const;

export const FIELD_LABELS: Record<string, string> = {
  fullName: 'Full name',
  dateOfBirth: 'Date of birth',
  nationality: 'Nationality',
  email: 'Email',
  phone: 'Phone',
  documentType: 'Document type',
  idNumber: 'ID number',
  line1: 'Address line 1',
  line2: 'Address line 2',
  city: 'City',
  postalCode: 'Postal code',
  country: 'Country',
  status: 'Status',
  occupation: 'Occupation',
  employerName: 'Employer or company',
  annualIncome: 'Annual income',
  type: 'Type',
  issueDate: 'Issue date',
  expiryDate: 'Expiry date',
  legible: 'Legible',
  politicallyExposed: 'Politically exposed person',
  sanctionsMatch: 'Sanctions match',
  adverseMedia: 'Adverse media',
  notes: 'Notes',
};

/** Names a case field path, for example `Identity: Date of birth`. */
export function describePath(path: string, content: MaskedCaseContent): string {
  const [section = '', ...rest] = path.split('.');
  const sectionLabel = Object.entries(SECTION_LABELS).find(([key]) => key === section)?.[1];
  const field = FIELD_LABELS[rest.at(-1) ?? ''];
  if (sectionLabel === undefined || field === undefined) {
    return sectionLabel ?? path;
  }
  const document = section === 'documents' ? content.documents[Number(rest[0])] : undefined;
  return `${document === undefined ? sectionLabel : DOCUMENT_LABELS[document.type]}: ${field}`;
}
