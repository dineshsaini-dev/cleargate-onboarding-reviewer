import type { AgentName, AgentResult, Simulation } from '@cleargate/contracts';
import type { z } from 'zod';
import type { AppConfig } from '../../config/app-config.js';

const INVALID_OUTPUT_RETRIES = 1;

export interface RetryPolicy {
  maxTransientRetries: number;
  maxInvalidOutputRetries: number;
  backoffMs: number;
}

export interface AgentDefinition<Input, Output> {
  name: AgentName;
  goal: string;
  version: string;
  promptVersion: string;
  inputSchema: z.ZodType<Input>;
  outputSchema: z.ZodType<Output>;
  timeoutMs: number;
  retryPolicy: RetryPolicy;
}

export interface AgentContext {
  attempt: number;
  signal: AbortSignal;
  /** Passed on to the LLM provider without being read. */
  simulation: Simulation | undefined;
  /** Why the previous attempt was rejected, so the model can correct itself. */
  validationError: string | undefined;
}

export interface Agent<Input, Output> {
  readonly definition: AgentDefinition<Input, Output>;
  run(input: Input, context: AgentContext): Promise<AgentResult<Output>>;
}

export class InvalidAgentOutputError extends Error {
  constructor(readonly details: string) {
    super('Agent output failed validation');
    this.name = 'InvalidAgentOutputError';
  }
}

export function limitsFrom(config: AppConfig): { timeoutMs: number; retryPolicy: RetryPolicy } {
  return {
    timeoutMs: config.AGENT_TIMEOUT_MS,
    retryPolicy: {
      maxTransientRetries: config.MAX_TRANSIENT_RETRIES,
      maxInvalidOutputRetries: INVALID_OUTPUT_RETRIES,
      backoffMs: config.RETRY_BACKOFF_MS,
    },
  };
}
