import type { Outcome, PolicyInput } from '@cleargate/contracts';
import { describe, expect, it } from 'vitest';
import { parseAppConfig } from '../../config/app-config.js';
import { buildFinding, buildPolicyInput } from '../../testing/agent-results.js';
import { PolicyGate } from './policy-gate.js';

const gate = new PolicyGate(parseAppConfig({ DATABASE_URL: 'postgresql://localhost/unused' }));
const CAUTION: Record<Outcome, number> = { APPROVE: 0, REFER: 1, REJECT: 2 };

function withFinding(input: PolicyInput, code: string): PolicyInput {
  return {
    ...input,
    riskIndicator: {
      status: 'SUCCESS',
      output: { findings: [buildFinding({ code })], riskLevel: 'HIGH' },
    },
  };
}

interface Situation {
  name: string;
  minimum: Outcome;
  apply: (input: PolicyInput) => PolicyInput;
}

const failed = {
  status: 'FAILED' as const,
  error: { code: 'TIMEOUT' as const, message: 'Timed out' },
};

const situations: Situation[] = [
  { name: 'no findings', minimum: 'APPROVE', apply: (input) => input },
  ...[
    'DOCUMENT_MISSING',
    'DOCUMENT_EXPIRED',
    'DOCUMENT_ILLEGIBLE',
    'ADDRESS_PROOF_OUTDATED',
    'NAME_MISMATCH',
    'DATE_OF_BIRTH_MISMATCH',
    'ID_NUMBER_MISMATCH',
    'PEP_STATUS',
    'SANCTIONS_POSSIBLE',
  ].map((code): Situation => ({
    name: code,
    minimum: 'REFER',
    apply: (input) => withFinding(input, code),
  })),
  {
    name: 'SANCTIONS_CONFIRMED',
    minimum: 'REJECT',
    apply: (input) => withFinding(input, 'SANCTIONS_CONFIRMED'),
  },
  {
    name: 'failed specialist',
    minimum: 'REFER',
    apply: (input) => ({ ...input, documentCompleteness: failed }),
  },
  {
    name: 'partial specialist',
    minimum: 'REFER',
    apply: (input) => ({
      ...input,
      riskIndicator: {
        status: 'PARTIAL',
        output: { findings: [], riskLevel: 'LOW' },
        missing: ['adverse media'],
      },
    }),
  },
  {
    name: 'failed recommendation',
    minimum: 'REFER',
    apply: (input) => ({ ...input, recommendation: failed }),
  },
];

describe('PolicyGate', () => {
  it('POL-01 refers an APPROVE recommendation when a mandatory document is missing', () => {
    const result = gate.evaluate(
      withFinding(buildPolicyInput('APPROVE'), 'DOCUMENT_MISSING'),
      'HUMAN_ON_EXCEPTION',
    );

    expect(result.outcome).toBe('REFER');
    expect(result.requiresHuman).toBe(true);
    expect(result.reasons).toContainEqual(
      expect.objectContaining({ code: 'DOCUMENT_MISSING', findingIds: ['DOC-1'] }),
    );
  });

  describe.each(situations)('POL-02 with $name', ({ minimum, apply }) => {
    it.each<Outcome>(['APPROVE', 'REFER', 'REJECT'])(
      'POL-02 is never less cautious than a %s recommendation or the policy minimum',
      (recommended) => {
        const input = apply(buildPolicyInput(recommended));
        const { outcome } = gate.evaluate(input, 'HUMAN_ON_EXCEPTION');

        expect(CAUTION[outcome]).toBeGreaterThanOrEqual(CAUTION[minimum]);
        if (input.recommendation.status === 'SUCCESS') {
          expect(CAUTION[outcome]).toBeGreaterThanOrEqual(CAUTION[recommended]);
        }
      },
    );
  });
});
