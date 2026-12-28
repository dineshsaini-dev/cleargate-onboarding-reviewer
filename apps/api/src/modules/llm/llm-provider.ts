import type { AgentName, Simulation } from '@cleargate/contracts';

export interface LlmRequest {
  agent: AgentName;
  /** Trusted instructions. Case data never goes here. */
  instructions: string;
  /** Delimited data sections, see prompt-sections.ts. */
  prompt: string;
  attempt: number;
  /** Read only by the mock provider. */
  simulation: Simulation | undefined;
  signal: AbortSignal;
}

export abstract class LlmProvider {
  /** Returns unvalidated output. The calling agent must validate it. */
  abstract complete(request: LlmRequest): Promise<unknown>;
}

/** A failure that may disappear on retry, such as a rate limit or a dropped connection. */
export class LlmTransientError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LlmTransientError';
  }
}
