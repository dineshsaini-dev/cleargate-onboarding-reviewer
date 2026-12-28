import type { DecisionRequest, RunMode, RunState } from '@cleargate/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isWorking } from '../lib/run-state.js';
import { api } from './client.js';

const RUN_POLL_MS = 700;
const LIST_POLL_MS = 2_000;

/** Polls only while the supervisor is working. Waiting for a human and final states stop it. */
function pollWhileWorking(state: RunState | undefined, intervalMs: number): number | false {
  return state !== undefined && isWorking(state) ? intervalMs : false;
}

export function useCases() {
  return useQuery({
    queryKey: ['cases'],
    queryFn: api.listCases,
    refetchInterval: ({ state }) =>
      state.data?.cases.some(({ latestRun }) => latestRun !== null && isWorking(latestRun.state))
        ? LIST_POLL_MS
        : false,
  });
}

export function useCase(caseId: string) {
  return useQuery({
    queryKey: ['case', caseId],
    queryFn: () => api.getCase(caseId),
    refetchInterval: ({ state }) => pollWhileWorking(state.data?.runs[0]?.state, RUN_POLL_MS),
  });
}

export function useRun(runId: string | undefined) {
  return useQuery({
    queryKey: ['run', runId],
    queryFn: () => api.getRun(runId ?? ''),
    enabled: runId !== undefined,
    refetchInterval: ({ state }) => pollWhileWorking(state.data?.state, RUN_POLL_MS),
  });
}

/** The run's last change is part of the key, so a new state loads the new events. */
export function useAuditLog(runId: string, runUpdatedAt: string) {
  return useQuery({
    queryKey: ['audit', runId, runUpdatedAt],
    queryFn: () => api.getAuditLog(runId),
  });
}

export function useCreateCase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.createCase,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cases'] }),
  });
}

export function useStartRun(caseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (mode: RunMode) => api.startRun(caseId, mode),
    // Also after an error: a 409 means another user has already started a review.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['case', caseId] }),
  });
}

export function useDecide(caseId: string, runId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: DecisionRequest) => api.decide(runId, body),
    onSuccess: (run) => {
      queryClient.setQueryData(['run', runId], run);
      return queryClient.invalidateQueries({ queryKey: ['case', caseId] });
    },
    // A 409 means another reviewer was first, so the page must show that decision.
    onError: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['run', runId] }),
        queryClient.invalidateQueries({ queryKey: ['case', caseId] }),
      ]),
  });
}
