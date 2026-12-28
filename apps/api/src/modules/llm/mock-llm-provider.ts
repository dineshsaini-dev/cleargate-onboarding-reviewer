import { type Finding, FindingSchema, type Outcome, type Simulation } from '@cleargate/contracts';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { LlmProvider, type LlmRequest, LlmTransientError } from './llm-provider.js';
import { readSection } from './prompt-sections.js';

const CLEAN_CASE_CONFIDENCE = 0.95;
const INCOMPLETE_ANALYSIS_CONFIDENCE = 0.5;

const CheckResultsSchema = z.object({
  findings: z.array(FindingSchema),
  incompleteAnalyses: z.array(z.string()).default([]),
});

const EXPLANATIONS: Partial<Record<string, string>> = {
  DOCUMENT_MISSING: 'Without it, this part of the application cannot be verified.',
  DOCUMENT_EXPIRED: 'An expired document is not valid evidence.',
  DOCUMENT_ILLEGIBLE: 'The content cannot be relied on until a clear copy is provided.',
  ADDRESS_PROOF_OUTDATED: 'The applicant may have moved since it was issued.',
  NAME_MISMATCH: 'This can be a typing error or a sign that two people are involved.',
  DATE_OF_BIRTH_MISMATCH: 'This can be a typing error or a sign of a false identity.',
  ID_NUMBER_MISMATCH: 'The identity document may belong to another person.',
  PEP_STATUS: 'This calls for enhanced due diligence and is not a reason to reject.',
  SANCTIONS_POSSIBLE: 'Compliance must confirm or clear the match.',
  SANCTIONS_CONFIRMED: 'The bank must not open an account for a sanctioned person.',
};
const DEFAULT_EXPLANATION = 'A reviewer should consider this together with the other findings.';

function recommendedOutcome(findings: Finding[], incompleteAnalyses: string[]): Outcome {
  if (findings.some((finding) => finding.code === 'SANCTIONS_CONFIRMED')) {
    return 'REJECT';
  }
  const isSerious = findings.some(({ severity }) => severity === 'HIGH' || severity === 'CRITICAL');
  return isSerious || incompleteAnalyses.length > 0 ? 'REFER' : 'APPROVE';
}

function interpretFindings(findings: Finding[]) {
  return {
    explanations: findings.map(({ id, code }) => ({
      findingId: id,
      explanation: EXPLANATIONS[code] ?? DEFAULT_EXPLANATION,
    })),
    additionalFindings: [],
    missing: [],
  };
}

function recommend(findings: Finding[], incompleteAnalyses: string[]) {
  const reasons = [
    ...findings.map(({ id, rationale }) => ({ text: rationale, findingIds: [id] })),
    ...incompleteAnalyses.map((analysis) => ({
      text: `${analysis} analysis is incomplete, so the case cannot be fully assessed.`,
      findingIds: [],
    })),
  ];
  const lowestFindingConfidence = Math.min(1, ...findings.map(({ confidence }) => confidence));
  return {
    outcome: recommendedOutcome(findings, incompleteAnalyses),
    confidence:
      incompleteAnalyses.length > 0
        ? INCOMPLETE_ANALYSIS_CONFIDENCE
        : CLEAN_CASE_CONFIDENCE * lowestFindingConfidence,
    reasons:
      reasons.length > 0
        ? reasons
        : [{ text: 'Every check passed and no risk factor was found.', findingIds: [] }],
    missing: [],
  };
}

function waitForAbort(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    const abort = () => {
      reject(new LlmTransientError('The simulated provider never answered'));
    };
    if (signal.aborted) {
      abort();
    }
    signal.addEventListener('abort', abort, { once: true });
  });
}

/** Derives its answer from the prompt, like a real model, so any new case works. */
@Injectable()
export class MockLlmProvider extends LlmProvider {
  async complete(request: LlmRequest): Promise<unknown> {
    const answer = this.answer(request);
    const simulation = this.activeSimulation(request);
    switch (simulation?.behaviour) {
      case undefined:
        return answer;
      case 'TRANSIENT_ERROR':
        throw new LlmTransientError('Simulated provider outage');
      case 'TIMEOUT':
        return waitForAbort(request.signal);
      case 'INVALID_OUTPUT':
        return { unexpected: 'simulated invalid output' };
      case 'PARTIAL_OUTPUT':
        return { ...answer, missing: ['Interpretation of the results (simulated)'] };
    }
  }

  private activeSimulation({ agent, attempt, simulation }: LlmRequest): Simulation | undefined {
    const applies =
      simulation?.agent === agent && attempt <= (simulation.failingAttempts ?? Infinity);
    return applies ? simulation : undefined;
  }

  private answer({ agent, prompt }: LlmRequest) {
    const results = CheckResultsSchema.parse(readSection(prompt, 'check_results'));
    return agent === 'RECOMMENDATION'
      ? recommend(results.findings, results.incompleteAnalyses)
      : interpretFindings(results.findings);
  }
}
