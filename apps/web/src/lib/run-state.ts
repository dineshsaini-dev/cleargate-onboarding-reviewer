import type { RunState } from '@cleargate/contracts';

const WORKING_STATES: ReadonlySet<RunState> = new Set([
  'CREATED',
  'ANALYSING',
  'RECOMMENDING',
  'POLICY_CHECK',
]);

export function isWorking(state: RunState): boolean {
  return WORKING_STATES.has(state);
}

/** The API allows one open run per case. */
export function isOpen(state: RunState): boolean {
  return isWorking(state) || state === 'AWAITING_HUMAN';
}
