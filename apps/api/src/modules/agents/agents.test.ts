import type { AgentResult, CaseContent } from '@cleargate/contracts';
import { describe, expect, it } from 'vitest';
import { parseAppConfig } from '../../config/app-config.js';
import { buildFinding, buildPolicyInput } from '../../testing/agent-results.js';
import { buildSeedCases } from '../cases/index.js';
import { type LlmRequest, MockLlmProvider } from '../llm/index.js';
import type { AgentContext } from './agent.js';
import { DocumentCompletenessAgent } from './document-completeness.agent.js';
import { IdentityConsistencyAgent } from './identity-consistency.agent.js';
import { RecommendationAgent } from './recommendation.agent.js';
import { RiskIndicatorAgent } from './risk-indicator.agent.js';

const config = parseAppConfig({ DATABASE_URL: 'postgresql://localhost/unused' });
const today = new Date('2026-06-15T09:00:00Z');
const context: AgentContext = {
  attempt: 1,
  signal: new AbortController().signal,
  simulation: undefined,
  validationError: undefined,
};

function seedContent(reference: string): CaseContent {
  const seed = buildSeedCases(today).find((candidate) => candidate.reference === reference);
  if (seed === undefined) {
    throw new Error(`Unknown seed case ${reference}`);
  }
  return seed.content;
}

function outputOf<T>(result: AgentResult<T>): T {
  if (result.status !== 'SUCCESS') {
    throw new Error(`Expected SUCCESS, got ${result.status}`);
  }
  return result.output;
}

class RecordingLlmProvider extends MockLlmProvider {
  readonly requests: LlmRequest[] = [];

  override complete(request: LlmRequest): Promise<unknown> {
    this.requests.push(request);
    return super.complete(request);
  }
}

describe('specialist agents', () => {
  it('DOC-01 reports a missing address proof with its evidence path', async () => {
    const agent = new DocumentCompletenessAgent(new MockLlmProvider(), config);

    const output = outputOf(
      await agent.run(
        {
          documents: seedContent('SYN-002').documents,
          policy: {
            requiredDocuments: ['IDENTITY_PROOF', 'ADDRESS_PROOF', 'INCOME_OR_EMPLOYMENT_PROOF'],
            addressProofMaxAgeDays: 90,
            reviewDate: '2026-06-15',
          },
        },
        context,
      ),
    );

    expect(output.missingDocuments).toEqual(['ADDRESS_PROOF']);
    expect(output.findings).toEqual([
      expect.objectContaining({ code: 'DOCUMENT_MISSING', evidence: ['documents'] }),
    ]);
  });

  it('IDN-01 reports a date of birth mismatch as critical with both field paths', async () => {
    const agent = new IdentityConsistencyAgent(new MockLlmProvider(), config);
    const { customerProfile, identity, address, employment, documents } = seedContent('SYN-003');

    const output = outputOf(
      await agent.run({ customerProfile, identity, address, employment, documents }, context),
    );

    expect(output.mismatchedFields).toEqual(['dateOfBirth']);
    expect(output.findings).toHaveLength(1);
    expect(output.findings[0]).toMatchObject({
      code: 'DATE_OF_BIRTH_MISMATCH',
      severity: 'CRITICAL',
    });
    expect(output.findings[0]?.evidence).toEqual(
      expect.arrayContaining(['customerProfile.dateOfBirth', 'identity.dateOfBirth']),
    );
  });

  it('RSK-01 reports a confirmed sanctions match as critical', async () => {
    const agent = new RiskIndicatorAgent(new MockLlmProvider(), config);
    const { riskIndicators, employment, address } = seedContent('SYN-004');

    const output = outputOf(
      await agent.run(
        { riskIndicators, occupation: employment.occupation, country: address.country },
        context,
      ),
    );

    expect(output.riskLevel).toBe('HIGH');
    expect(output.findings).toEqual([
      expect.objectContaining({
        code: 'SANCTIONS_CONFIRMED',
        severity: 'CRITICAL',
        evidence: ['riskIndicators.sanctionsMatch'],
      }),
    ]);
  });
});

describe('RecommendationAgent', () => {
  it('REC-01 receives the three typed results and never the raw case', async () => {
    const llm = new RecordingLlmProvider();
    const agent = new RecommendationAgent(llm, config);
    const { recommendation: _unused, ...results } = buildPolicyInput();
    const input = {
      ...results,
      documentCompleteness: {
        status: 'SUCCESS' as const,
        output: { findings: [buildFinding()], missingDocuments: ['ADDRESS_PROOF' as const] },
      },
    };

    const output = outputOf(await agent.run(input, context));

    expect(output.outcome).toBe('REFER');
    expect(Object.keys(agent.definition.inputSchema.parse(input))).toEqual([
      'documentCompleteness',
      'identityConsistency',
      'riskIndicator',
    ]);
    expect(
      agent.definition.inputSchema.safeParse({ ...input, customerProfile: {} }).success,
    ).toBe(false);
    expect(llm.requests).toHaveLength(1);
    expect(llm.requests[0]?.prompt).not.toMatch(/customerProfile"|dateOfBirth"|idNumber"/);
  });
});
