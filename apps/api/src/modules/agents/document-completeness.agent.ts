import {
  type CaseDocument,
  type DocumentCompletenessInput,
  DocumentCompletenessInputSchema,
  type DocumentCompletenessOutput,
  DocumentCompletenessOutputSchema,
  type DocumentRequirement,
  type DocumentType,
  type Finding,
} from '@cleargate/contracts';
import { Inject, Injectable } from '@nestjs/common';
import type { AppConfig } from '../../config/app-config.js';
import { APP_CONFIG } from '../../config/config.module.js';
import { LlmProvider } from '../llm/index.js';
import { type AgentDefinition, limitsFrom } from './agent.js';
import {
  type FindingInterpretation,
  FindingInterpretationSchema,
  mergeFindings,
} from './finding-interpretation.js';
import { type CheckResult, LlmAgent } from './llm-agent.js';

const MS_PER_DAY = 86_400_000;

const ACCEPTED_TYPES: Record<DocumentRequirement, DocumentType[]> = {
  IDENTITY_PROOF: ['IDENTITY_PROOF'],
  ADDRESS_PROOF: ['ADDRESS_PROOF'],
  INCOME_OR_EMPLOYMENT_PROOF: ['INCOME_PROOF', 'EMPLOYMENT_PROOF'],
};

const REQUIREMENT_LABELS: Record<DocumentRequirement, string> = {
  IDENTITY_PROOF: 'Identity proof',
  ADDRESS_PROOF: 'Address proof',
  INCOME_OR_EMPLOYMENT_PROOF: 'Income or employment proof',
};

const TYPE_LABELS: Record<DocumentType, string> = {
  IDENTITY_PROOF: 'Identity proof',
  ADDRESS_PROOF: 'Address proof',
  INCOME_PROOF: 'Income proof',
  EMPLOYMENT_PROOF: 'Employment proof',
};

function ageInDays(issueDate: string, reviewDate: string): number {
  return (Date.parse(reviewDate) - Date.parse(issueDate)) / MS_PER_DAY;
}

function documentFinding(
  code: string,
  index: number,
  field: keyof CaseDocument,
  rationale: string,
): Finding {
  return {
    id: `DOC-${code}-${index}`,
    code,
    severity: 'HIGH',
    confidence: 1,
    rationale,
    evidence: [`documents.${index}.${field}`],
  };
}

function checkDocument(
  document: CaseDocument,
  index: number,
  policy: DocumentCompletenessInput['policy'],
): Finding[] {
  const label = TYPE_LABELS[document.type];
  const { issueDate, expiryDate, legible } = document;
  const findings: Finding[] = [];
  // Dates are ISO strings, so comparing them as text compares them in time.
  if (expiryDate !== undefined && expiryDate < policy.reviewDate) {
    const rationale = `${label} expired on ${expiryDate}.`;
    findings.push(documentFinding('DOCUMENT_EXPIRED', index, 'expiryDate', rationale));
  }
  if (!legible) {
    const rationale = `${label} is not legible.`;
    findings.push(documentFinding('DOCUMENT_ILLEGIBLE', index, 'legible', rationale));
  }
  if (issueDate > policy.reviewDate) {
    // Without this check, a future date would slip past the age limit below.
    const rationale = `${label} has an issue date in the future (${issueDate}).`;
    findings.push(documentFinding('DOCUMENT_POSTDATED', index, 'issueDate', rationale));
  }
  if (
    document.type === 'ADDRESS_PROOF' &&
    ageInDays(issueDate, policy.reviewDate) > policy.addressProofMaxAgeDays
  ) {
    const rationale = `${label} was issued on ${issueDate}, more than ${policy.addressProofMaxAgeDays} days before the review.`;
    findings.push(documentFinding('ADDRESS_PROOF_OUTDATED', index, 'issueDate', rationale));
  }
  return findings;
}

@Injectable()
export class DocumentCompletenessAgent extends LlmAgent<
  DocumentCompletenessInput,
  DocumentCompletenessOutput,
  FindingInterpretation,
  DocumentCompletenessOutput
> {
  readonly definition: AgentDefinition<DocumentCompletenessInput, DocumentCompletenessOutput>;
  protected readonly interpretationSchema = FindingInterpretationSchema;

  constructor(llm: LlmProvider, @Inject(APP_CONFIG) config: AppConfig) {
    super(llm);
    this.definition = {
      name: 'DOCUMENT_COMPLETENESS',
      goal: 'Decide whether the supporting evidence is complete and valid.',
      version: '1.0.0',
      promptVersion: 'document-completeness-v1',
      inputSchema: DocumentCompletenessInputSchema,
      outputSchema: DocumentCompletenessOutputSchema,
      ...limitsFrom(config),
    };
  }

  protected check({
    documents,
    policy,
  }: DocumentCompletenessInput): CheckResult<DocumentCompletenessOutput> {
    const missingDocuments = policy.requiredDocuments.filter(
      (requirement) => !documents.some(({ type }) => ACCEPTED_TYPES[requirement].includes(type)),
    );
    const missingFindings = missingDocuments.map(
      (requirement): Finding => ({
        id: `DOC-DOCUMENT_MISSING-${requirement}`,
        code: 'DOCUMENT_MISSING',
        severity: 'HIGH',
        confidence: 1,
        rationale: `${REQUIREMENT_LABELS[requirement]} is mandatory and was not provided.`,
        evidence: ['documents'],
      }),
    );
    const findings = [
      ...missingFindings,
      ...documents.flatMap((document, index) => checkDocument(document, index, policy)),
    ];
    return { facts: { findings, missingDocuments }, missing: [] };
  }

  protected merge(
    facts: DocumentCompletenessOutput,
    interpretation: FindingInterpretation,
  ): DocumentCompletenessOutput {
    return { ...facts, findings: mergeFindings(facts.findings, interpretation) };
  }
}
