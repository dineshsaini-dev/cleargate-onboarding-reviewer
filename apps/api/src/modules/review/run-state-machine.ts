import type { RunState } from '@cleargate/contracts';

const TRANSITIONS: Record<RunState, readonly RunState[]> = {
  CREATED: ['ANALYSING', 'FAILED'],
  ANALYSING: ['RECOMMENDING', 'FAILED'],
  RECOMMENDING: ['POLICY_CHECK', 'FAILED'],
  POLICY_CHECK: ['AWAITING_HUMAN', 'COMPLETED', 'FAILED'],
  AWAITING_HUMAN: ['COMPLETED'],
  COMPLETED: [],
  FAILED: [],
};

/** States in which the supervisor is working. AWAITING_HUMAN is open, but nothing is running. */
export const WORKING_STATES = [
  'CREATED',
  'ANALYSING',
  'RECOMMENDING',
  'POLICY_CHECK',
] as const satisfies readonly RunState[];

export function assertTransition(from: RunState, to: RunState): void {
  if (!TRANSITIONS[from].includes(to)) {
    throw new Error(`Illegal run transition from ${from} to ${to}`);
  }
}
