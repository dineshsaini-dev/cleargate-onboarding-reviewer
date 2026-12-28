import type {
  Finding,
  Outcome,
  PolicyInput,
  PolicyReason,
  RunMode,
} from '@cleargate/contracts';
import { Inject, Injectable } from '@nestjs/common';
import type { AppConfig } from '../../config/app-config.js';
import { APP_CONFIG } from '../../config/config.module.js';

export interface PolicyDecision {
  outcome: Outcome;
  reasons: PolicyReason[];
  requiresHuman: boolean;
}

const CAUTION: Record<Outcome, number> = { APPROVE: 0, REFER: 1, REJECT: 2 };

interface FindingRule {
  minimumOutcome: Outcome;
  message: string;
}

/** Illustrative rules. In a real bank, the compliance team owns them. */
const FINDING_RULES: Partial<Record<string, FindingRule>> = {
  DOCUMENT_MISSING: { minimumOutcome: 'REFER', message: 'A mandatory document is missing.' },
  DOCUMENT_EXPIRED: { minimumOutcome: 'REFER', message: 'A document has expired.' },
  DOCUMENT_ILLEGIBLE: { minimumOutcome: 'REFER', message: 'A document is not legible.' },
  DOCUMENT_POSTDATED: {
    minimumOutcome: 'REFER',
    message: 'A document has an issue date in the future.',
  },
  ADDRESS_PROOF_OUTDATED: { minimumOutcome: 'REFER', message: 'The address proof is too old.' },
  NAME_MISMATCH: { minimumOutcome: 'REFER', message: 'The name differs between sources.' },
  DATE_OF_BIRTH_MISMATCH: {
    minimumOutcome: 'REFER',
    message: 'The date of birth differs between sources.',
  },
  ID_NUMBER_MISMATCH: {
    minimumOutcome: 'REFER',
    message: 'The ID number differs between sources.',
  },
  PEP_STATUS: {
    minimumOutcome: 'REFER',
    message: 'A politically exposed person needs enhanced due diligence.',
  },
  SANCTIONS_POSSIBLE: {
    minimumOutcome: 'REFER',
    message: 'Compliance must review the possible sanctions match.',
  },
  SANCTIONS_CONFIRMED: {
    minimumOutcome: 'REJECT',
    message: 'The sanctions match is confirmed. A human must make the decision.',
  },
};

const OTHER_CRITICAL_RULE: FindingRule = {
  minimumOutcome: 'REFER',
  message: 'A critical finding needs a human review.',
};

const ANALYSIS_LABELS: Record<keyof PolicyInput, string> = {
  documentCompleteness: 'Document completeness',
  identityConsistency: 'Identity consistency',
  riskIndicator: 'Risk indicator',
  recommendation: 'Recommendation',
};

function findingReasons(finding: Finding): PolicyReason[] {
  const rule =
    FINDING_RULES[finding.code] ??
    (finding.severity === 'CRITICAL' ? OTHER_CRITICAL_RULE : undefined);
  return rule === undefined ? [] : [{ code: finding.code, ...rule, findingIds: [finding.id] }];
}

function missingAnalysisReasons(input: PolicyInput): PolicyReason[] {
  return (['documentCompleteness', 'identityConsistency', 'riskIndicator', 'recommendation'] as const)
    .flatMap((analysis) => {
      const result = input[analysis];
      if (result.status === 'SUCCESS') {
        return [];
      }
      const label = ANALYSIS_LABELS[analysis];
      const message =
        result.status === 'FAILED'
          ? `${label} analysis is missing because the agent failed.`
          : `${label} analysis is incomplete. Missing: ${result.missing.join('; ')}.`;
      return [{ code: 'ANALYSIS_MISSING', message, minimumOutcome: 'REFER' as const, findingIds: [] }];
    });
}

/** Sets the limits on what the AI recommends. It never makes an outcome less cautious. */
@Injectable()
export class PolicyGate {
  private readonly confidenceThreshold: number;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.confidenceThreshold = config.CONFIDENCE_THRESHOLD;
  }

  evaluate(input: PolicyInput, mode: RunMode): PolicyDecision {
    const specialists = [
      input.documentCompleteness,
      input.identityConsistency,
      input.riskIndicator,
    ];
    const findings = specialists.flatMap((result) =>
      result.status === 'FAILED' ? [] : result.output.findings,
    );
    const reasons = [
      ...this.recommendationReasons(input),
      ...missingAnalysisReasons(input),
      ...findings.flatMap(findingReasons),
      ...this.riskLevelReasons(input),
    ];
    const outcome = reasons.reduce<Outcome>(
      (current, { minimumOutcome }) =>
        CAUTION[minimumOutcome] > CAUTION[current] ? minimumOutcome : current,
      'APPROVE',
    );
    return { outcome, reasons, requiresHuman: !this.mayComplete(input, outcome, mode) };
  }

  /** The only path to completion without a human. Everything else waits. */
  private mayComplete(input: PolicyInput, outcome: Outcome, mode: RunMode): boolean {
    return (
      mode === 'HUMAN_ON_EXCEPTION' &&
      outcome === 'APPROVE' &&
      Object.values(input).every(({ status }) => status === 'SUCCESS') &&
      input.riskIndicator.status === 'SUCCESS' &&
      input.riskIndicator.output.riskLevel === 'LOW'
    );
  }

  private recommendationReasons({ recommendation }: PolicyInput): PolicyReason[] {
    if (recommendation.status === 'FAILED') {
      return [];
    }
    const { outcome, confidence } = recommendation.output;
    const reasons: PolicyReason[] = [
      {
        code: 'AI_RECOMMENDATION',
        message: `The Recommendation Agent suggested ${outcome}.`,
        minimumOutcome: outcome,
        findingIds: [],
      },
    ];
    if (confidence < this.confidenceThreshold) {
      reasons.push({
        code: 'LOW_CONFIDENCE',
        message: `Confidence ${confidence.toFixed(2)} is below the threshold of ${this.confidenceThreshold.toFixed(2)}.`,
        minimumOutcome: 'REFER',
        findingIds: [],
      });
    }
    return reasons;
  }

  private riskLevelReasons({ riskIndicator }: PolicyInput): PolicyReason[] {
    if (riskIndicator.status === 'FAILED' || riskIndicator.output.riskLevel === 'LOW') {
      return [];
    }
    return [
      {
        code: 'RISK_NOT_LOW',
        message: `Risk level is ${riskIndicator.output.riskLevel}, so the case cannot complete without a human.`,
        minimumOutcome: 'APPROVE',
        findingIds: riskIndicator.output.findings.map(({ id }) => id),
      },
    ];
  }
}
