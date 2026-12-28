import {
  type Finding,
  type IdentityConsistencyInput,
  IdentityConsistencyInputSchema,
  type IdentityConsistencyOutput,
  IdentityConsistencyOutputSchema,
  type IdentityField,
  IdentityFieldSchema,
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

interface FieldRule {
  label: string;
  mismatchCode: string;
  normalise: (value: string) => string;
}

interface SourceValue {
  path: string;
  value: string;
}

const FIELD_RULES: Record<IdentityField, FieldRule> = {
  fullName: {
    label: 'Full name',
    mismatchCode: 'NAME_MISMATCH',
    // Letter case and spacing differ between sources without meaning a different person.
    normalise: (value) => value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' '),
  },
  dateOfBirth: {
    label: 'Date of birth',
    mismatchCode: 'DATE_OF_BIRTH_MISMATCH',
    normalise: (value) => value,
  },
  idNumber: {
    label: 'ID number',
    mismatchCode: 'ID_NUMBER_MISMATCH',
    normalise: (value) => value.toUpperCase().replaceAll('-', ''),
  },
};

function collectValues(field: IdentityField, input: IdentityConsistencyInput): SourceValue[] {
  const { customerProfile, identity, documents } = input;
  const declared =
    field === 'idNumber'
      ? []
      : [{ path: `customerProfile.${field}`, value: customerProfile[field] }];
  const fromDocuments = documents.flatMap(({ extracted }, index) => {
    const value = extracted[field];
    return value === undefined ? [] : [{ path: `documents.${index}.extracted.${field}`, value }];
  });
  return [...declared, { path: `identity.${field}`, value: identity[field] }, ...fromDocuments];
}

function hasMismatch(field: IdentityField, values: SourceValue[]): boolean {
  return new Set(values.map(({ value }) => FIELD_RULES[field].normalise(value))).size > 1;
}

function mismatchFinding(field: IdentityField, values: SourceValue[]): Finding {
  const { label, mismatchCode } = FIELD_RULES[field];
  return {
    id: `IDN-${mismatchCode}`,
    code: mismatchCode,
    severity: 'CRITICAL',
    confidence: 1,
    // The values stay out of the text, because an ID number must never appear unmasked.
    rationale: `${label} is not the same in all ${values.length} places where it appears.`,
    evidence: values.map(({ path }) => path),
  };
}

@Injectable()
export class IdentityConsistencyAgent extends LlmAgent<
  IdentityConsistencyInput,
  IdentityConsistencyOutput,
  FindingInterpretation,
  IdentityConsistencyOutput
> {
  readonly definition: AgentDefinition<IdentityConsistencyInput, IdentityConsistencyOutput>;
  protected readonly interpretationSchema = FindingInterpretationSchema;

  constructor(llm: LlmProvider, @Inject(APP_CONFIG) config: AppConfig) {
    super(llm);
    this.definition = {
      name: 'IDENTITY_CONSISTENCY',
      goal: 'Decide whether all sources describe the same person.',
      version: '1.0.0',
      promptVersion: 'identity-consistency-v1',
      inputSchema: IdentityConsistencyInputSchema,
      outputSchema: IdentityConsistencyOutputSchema,
      ...limitsFrom(config),
    };
  }

  protected check(input: IdentityConsistencyInput): CheckResult<IdentityConsistencyOutput> {
    const facts: IdentityConsistencyOutput = {
      findings: [],
      matchedFields: [],
      mismatchedFields: [],
    };
    const missing: string[] = [];
    for (const field of IdentityFieldSchema.options) {
      const values = collectValues(field, input);
      if (values.length < 2) {
        missing.push(`${FIELD_RULES[field].label} comparison: no document confirms it`);
      } else if (hasMismatch(field, values)) {
        facts.mismatchedFields.push(field);
        facts.findings.push(mismatchFinding(field, values));
      } else {
        facts.matchedFields.push(field);
      }
    }
    return { facts, missing };
  }

  protected merge(
    facts: IdentityConsistencyOutput,
    interpretation: FindingInterpretation,
  ): IdentityConsistencyOutput {
    return { ...facts, findings: mergeFindings(facts.findings, interpretation) };
  }
}
