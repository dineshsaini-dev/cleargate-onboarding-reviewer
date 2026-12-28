import {
  type Finding,
  type RiskIndicatorInput,
  RiskIndicatorInputSchema,
  type RiskIndicatorOutput,
  RiskIndicatorOutputSchema,
  type RiskLevel,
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

/** Illustrative codes that ISO reserves for private use, so no real country is labelled. */
const HIGH_RISK_COUNTRIES = new Set(['XX', 'ZZ']);
const HIGH_RISK_OCCUPATION = /casino|gambling|arms|cash courier|crypto/i;
/** Adverse media is matched by name, so it can concern somebody else. */
const ADVERSE_MEDIA_CONFIDENCE = 0.7;

type RiskFinding = Omit<Finding, 'id' | 'confidence'> & { confidence?: number };

function detectRisks({ riskIndicators, occupation, country }: RiskIndicatorInput): RiskFinding[] {
  const risks: RiskFinding[] = [];
  if (riskIndicators.sanctionsMatch === 'CONFIRMED') {
    risks.push({
      code: 'SANCTIONS_CONFIRMED',
      severity: 'CRITICAL',
      rationale: 'The applicant is a confirmed sanctions match.',
      evidence: ['riskIndicators.sanctionsMatch'],
    });
  }
  if (riskIndicators.sanctionsMatch === 'POSSIBLE') {
    risks.push({
      code: 'SANCTIONS_POSSIBLE',
      severity: 'HIGH',
      rationale: 'The applicant is a possible sanctions match.',
      evidence: ['riskIndicators.sanctionsMatch'],
    });
  }
  if (riskIndicators.politicallyExposed) {
    risks.push({
      code: 'PEP_STATUS',
      severity: 'HIGH',
      rationale: 'The applicant is a politically exposed person.',
      evidence: ['riskIndicators.politicallyExposed'],
    });
  }
  if (riskIndicators.adverseMedia) {
    risks.push({
      code: 'ADVERSE_MEDIA',
      severity: 'MEDIUM',
      confidence: ADVERSE_MEDIA_CONFIDENCE,
      rationale: 'Adverse media reports mention the applicant.',
      evidence: ['riskIndicators.adverseMedia'],
    });
  }
  if (HIGH_RISK_OCCUPATION.test(occupation)) {
    risks.push({
      code: 'HIGH_RISK_OCCUPATION',
      severity: 'MEDIUM',
      rationale: 'The occupation belongs to a higher-risk sector.',
      evidence: ['employment.occupation'],
    });
  }
  if (HIGH_RISK_COUNTRIES.has(country)) {
    risks.push({
      code: 'HIGH_RISK_COUNTRY',
      severity: 'HIGH',
      rationale: 'The country of residence is on the higher-risk list.',
      evidence: ['address.country'],
    });
  }
  return risks;
}

function riskLevelOf(findings: Finding[]): RiskLevel {
  const severities = new Set(findings.map(({ severity }) => severity));
  if (severities.has('CRITICAL') || severities.has('HIGH')) {
    return 'HIGH';
  }
  return severities.has('MEDIUM') ? 'MEDIUM' : 'LOW';
}

@Injectable()
export class RiskIndicatorAgent extends LlmAgent<
  RiskIndicatorInput,
  RiskIndicatorOutput,
  FindingInterpretation,
  RiskIndicatorOutput
> {
  readonly definition: AgentDefinition<RiskIndicatorInput, RiskIndicatorOutput>;
  protected readonly interpretationSchema = FindingInterpretationSchema;

  constructor(llm: LlmProvider, @Inject(APP_CONFIG) config: AppConfig) {
    super(llm);
    this.definition = {
      name: 'RISK_INDICATOR',
      goal: 'Identify which risk factors exist and how severe they are.',
      version: '1.0.0',
      promptVersion: 'risk-indicator-v1',
      inputSchema: RiskIndicatorInputSchema,
      outputSchema: RiskIndicatorOutputSchema,
      ...limitsFrom(config),
    };
  }

  protected check(input: RiskIndicatorInput): CheckResult<RiskIndicatorOutput> {
    const findings = detectRisks(input).map(
      (risk): Finding => ({ confidence: 1, ...risk, id: `RSK-${risk.code}` }),
    );
    return { facts: { findings, riskLevel: riskLevelOf(findings) }, missing: [] };
  }

  protected merge(
    facts: RiskIndicatorOutput,
    interpretation: FindingInterpretation,
  ): RiskIndicatorOutput {
    const findings = mergeFindings(facts.findings, interpretation);
    // Findings are only ever added, so the level can rise but never fall.
    return { findings, riskLevel: riskLevelOf(findings) };
  }
}
