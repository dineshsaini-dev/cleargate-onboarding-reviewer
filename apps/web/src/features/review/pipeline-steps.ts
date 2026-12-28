import type {
  AgentExecutionView,
  AgentName,
  RunDetailResponse,
  RunState,
} from '@cleargate/contracts';

export type StepStatus =
  | 'WAITING'
  | 'RUNNING'
  | 'RETRYING'
  | 'SUCCESS'
  | 'PARTIAL'
  | 'FAILED'
  | 'NOT_RUN';

export interface PipelineStep {
  status: StepStatus;
  attempts: AgentExecutionView[];
  /** Null until something has been measured. */
  durationMs: number | null;
}

export const SPECIALISTS = [
  'DOCUMENT_COMPLETENESS',
  'IDENTITY_CONSISTENCY',
  'RISK_INDICATOR',
] as const satisfies readonly AgentName[];

const STAGE_ORDER: readonly RunState[] = ['CREATED', 'ANALYSING', 'RECOMMENDING', 'POLICY_CHECK'];

/** A step without a result is still to come, active, or was never reached. */
function statusWithoutResult(runState: RunState, activeIn: RunState): StepStatus {
  if (runState === activeIn) {
    return 'RUNNING';
  }
  const position = STAGE_ORDER.indexOf(runState);
  return position !== -1 && position < STAGE_ORDER.indexOf(activeIn) ? 'WAITING' : 'NOT_RUN';
}

export function agentStep(run: RunDetailResponse, agent: AgentName): PipelineStep {
  const attempts = run.trace.filter((execution) => execution.agent === agent);
  const activeIn = agent === 'RECOMMENDATION' ? 'RECOMMENDING' : 'ANALYSING';
  const last = attempts.at(-1);
  if (last === undefined) {
    return { status: statusWithoutResult(run.state, activeIn), attempts, durationMs: null };
  }
  const mayStillRetry = last.status === 'FAILED' && run.state === activeIn;
  return {
    status: mayStillRetry ? 'RETRYING' : last.status,
    attempts,
    durationMs: attempts.reduce((total, { durationMs }) => total + durationMs, 0),
  };
}

export function policyStep(run: RunDetailResponse): PipelineStep {
  return run.policy === null
    ? { status: statusWithoutResult(run.state, 'POLICY_CHECK'), attempts: [], durationMs: null }
    : { status: 'SUCCESS', attempts: [], durationMs: run.policy.durationMs };
}

/** Agents whose analysis is missing or partial once they can no longer retry. */
export function incompleteAgents(run: RunDetailResponse): AgentName[] {
  return [...SPECIALISTS, 'RECOMMENDATION' as const].filter((agent) => {
    const { status } = agentStep(run, agent);
    return status === 'FAILED' || status === 'PARTIAL';
  });
}
