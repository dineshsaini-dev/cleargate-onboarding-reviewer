import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { setTimeout as delay } from 'node:timers/promises';
import type { AgentError, AgentResult, Simulation } from '@cleargate/contracts';
import { Injectable, Logger } from '@nestjs/common';
import { Clock } from '../../clock/clock.js';
import { describeError } from '../../common/describe-error.js';
import { PrismaService } from '../../database/prisma.service.js';
import { type Agent, InvalidAgentOutputError, LlmTransientError } from '../agents/index.js';
import { AuditService } from '../audit/index.js';

const MAX_ATTEMPTS = 3;

const ERROR_MESSAGES: Record<AgentError['code'], string> = {
  TIMEOUT: 'The agent did not answer in time.',
  TRANSIENT_ERROR: 'The AI provider was temporarily unavailable.',
  INVALID_OUTPUT: 'The agent returned output that failed validation.',
  DEADLINE_EXCEEDED: 'The review ran out of time before the agent finished.',
  INTERNAL_ERROR: 'The agent stopped because of an internal error.',
};

export interface AgentRunContext {
  runId: string;
  simulation: Simulation | undefined;
  /** Aborts when the whole run is out of time. */
  deadline: AbortSignal;
}

interface AttemptOutcome<Output> {
  result: AgentResult<Output>;
  validationError?: string;
}

function hashInput(input: unknown): string {
  return createHash('sha256').update(JSON.stringify(input)).digest('hex');
}

function failure(code: AgentError['code']): { status: 'FAILED'; error: AgentError } {
  return { status: 'FAILED', error: { code, message: ERROR_MESSAGES[code] } };
}

function rejectOnAbort(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    const abort = () => {
      reject(new Error('Aborted'));
    };
    if (signal.aborted) {
      abort();
    }
    signal.addEventListener('abort', abort, { once: true });
  });
}

function classifyError(
  error: unknown,
  timeout: AbortSignal,
  deadline: AbortSignal,
): AgentError['code'] {
  // Aborting makes the provider fail too, so the signals are checked before the error.
  if (deadline.aborted) {
    return 'DEADLINE_EXCEEDED';
  }
  if (timeout.aborted) {
    return 'TIMEOUT';
  }
  if (error instanceof InvalidAgentOutputError) {
    return 'INVALID_OUTPUT';
  }
  return error instanceof LlmTransientError ? 'TRANSIENT_ERROR' : 'INTERNAL_ERROR';
}

/** Runs one agent with a timeout and retries, and records every attempt. */
@Injectable()
export class AgentRunner {
  private readonly logger = new Logger(AgentRunner.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  /** Agent failures come back as FAILED results. It throws only when the database does. */
  async run<Input, Output>(
    agent: Agent<Input, Output>,
    rawInput: Input,
    context: AgentRunContext,
  ): Promise<AgentResult<Output>> {
    const { retryPolicy, inputSchema } = agent.definition;
    const input = inputSchema.parse(rawInput);
    const inputHash = hashInput(input);
    let transientRetries = 0;
    let invalidOutputRetries = 0;
    let validationError: string | undefined;

    for (let attempt = 1; ; attempt += 1) {
      const startedAt = this.clock.now();
      const startedMs = performance.now();
      const outcome = await this.attempt(agent, input, attempt, validationError, context);
      const durationMs = Math.round(performance.now() - startedMs);
      const { result } = outcome;
      await this.record(agent, context.runId, { attempt, inputHash, startedAt, durationMs, result });

      if (result.status !== 'FAILED' || attempt >= MAX_ATTEMPTS) {
        return result;
      }
      const { code } = result.error;
      if (
        (code === 'TRANSIENT_ERROR' || code === 'TIMEOUT') &&
        transientRetries < retryPolicy.maxTransientRetries
      ) {
        await this.backOff(retryPolicy.backoffMs * 2 ** transientRetries, context.deadline);
        transientRetries += 1;
      } else if (
        code === 'INVALID_OUTPUT' &&
        invalidOutputRetries < retryPolicy.maxInvalidOutputRetries
      ) {
        invalidOutputRetries += 1;
        validationError = outcome.validationError;
      } else {
        return result;
      }
    }
  }

  private async attempt<Input, Output>(
    agent: Agent<Input, Output>,
    input: Input,
    attempt: number,
    validationError: string | undefined,
    { runId, simulation, deadline }: AgentRunContext,
  ): Promise<AttemptOutcome<Output>> {
    if (deadline.aborted) {
      return { result: failure('DEADLINE_EXCEEDED') };
    }
    const timeout = AbortSignal.timeout(agent.definition.timeoutMs);
    const signal = AbortSignal.any([timeout, deadline]);
    try {
      // The race also ends the wait for a provider that ignores the abort signal.
      const result = await Promise.race([
        agent.run(input, { attempt, signal, simulation, validationError }),
        rejectOnAbort(signal),
      ]);
      return { result };
    } catch (error) {
      const code = classifyError(error, timeout, deadline);
      if (code === 'INTERNAL_ERROR') {
        this.logger.error(`Run ${runId}: ${agent.definition.name} ${describeError(error)}`);
      }
      return {
        result: failure(code),
        ...(error instanceof InvalidAgentOutputError ? { validationError: error.details } : {}),
      };
    }
  }

  private async backOff(backoffMs: number, deadline: AbortSignal): Promise<void> {
    // An abort only ends the wait early. The next attempt then reports the deadline.
    await delay(backoffMs, undefined, { signal: deadline }).catch(() => undefined);
  }

  private async record<Input, Output>(
    agent: Agent<Input, Output>,
    runId: string,
    execution: {
      attempt: number;
      inputHash: string;
      startedAt: Date;
      durationMs: number;
      result: AgentResult<Output>;
    },
  ): Promise<void> {
    const { name, version: agentVersion, promptVersion } = agent.definition;
    const { result, ...details } = execution;
    await this.prisma.$transaction(async (tx) => {
      await tx.agentExecution.create({
        data: {
          ...details,
          runId,
          agent: name,
          agentVersion,
          promptVersion,
          status: result.status,
          missing: result.status === 'PARTIAL' ? result.missing : [],
          ...(result.status === 'FAILED'
            ? { error: result.error }
            : { output: JSON.parse(JSON.stringify(result.output)) as object }),
        },
      });
      await this.audit.append(tx, {
        runId,
        eventType: 'AGENT_ATTEMPTED',
        actor: `agent:${name}`,
        agentVersion,
        promptVersion,
        inputHash: details.inputHash,
        result: `${result.status} on attempt ${details.attempt}`,
        reason:
          result.status === 'FAILED'
            ? result.error.message
            : result.status === 'PARTIAL'
              ? `Missing: ${result.missing.join('; ')}`
              : undefined,
      });
    });
  }
}
