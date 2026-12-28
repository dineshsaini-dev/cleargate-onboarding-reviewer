import type { CaseContent, RunMode, RunState } from '@cleargate/contracts';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { WORKING_STATES } from './run-state-machine.js';

/** What is needed to change a run safely: its state, and the version it was read at. */
export interface RunRef {
  id: string;
  state: RunState;
  version: number;
}

const RUN_REF = { id: true, state: true, version: true } as const;
const WITH_DECISION = { decision: true } as const;
const WITH_DETAILS = {
  decision: true,
  executions: { orderBy: [{ startedAt: 'asc' }, { agent: 'asc' }, { attempt: 'asc' }] },
} as const satisfies Prisma.ReviewRunInclude;

export type RunWithDecision = Prisma.ReviewRunGetPayload<{ include: typeof WITH_DECISION }>;
export type RunWithDetails = Prisma.ReviewRunGetPayload<{ include: typeof WITH_DETAILS }>;
export type RunChanges = Pick<
  Prisma.ReviewRunUpdateManyMutationInput,
  'recommendation' | 'policyOutcome' | 'policyReasons' | 'policyDurationMs' | 'failureReason'
>;

@Injectable()
export class RunsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(
    tx: Prisma.TransactionClient,
    run: { caseId: string; mode: RunMode; caseSnapshot: CaseContent },
  ): Promise<RunRef> {
    return tx.reviewRun.create({ data: run, select: RUN_REF });
  }

  /** Returns false when another process changed the run after it was read. */
  async updateState(
    tx: Prisma.TransactionClient,
    run: RunRef,
    state: RunState,
    changes: RunChanges,
  ): Promise<boolean> {
    const { count } = await tx.reviewRun.updateMany({
      where: { id: run.id, state: run.state, version: run.version },
      data: { ...changes, state, version: { increment: 1 } },
    });
    return count === 1;
  }

  findRef(id: string): Promise<RunRef | null> {
    return this.prisma.reviewRun.findUnique({ where: { id }, select: RUN_REF });
  }

  findWorking(): Promise<RunRef[]> {
    return this.prisma.reviewRun.findMany({
      where: { state: { in: [...WORKING_STATES] } },
      select: RUN_REF,
    });
  }

  findDetails(id: string): Promise<RunWithDetails | null> {
    return this.prisma.reviewRun.findUnique({ where: { id }, include: WITH_DETAILS });
  }

  findByCase(caseId: string): Promise<RunWithDecision[]> {
    return this.prisma.reviewRun.findMany({
      where: { caseId },
      orderBy: { createdAt: 'desc' },
      include: WITH_DECISION,
    });
  }

  findLatestPerCase(): Promise<RunWithDecision[]> {
    return this.prisma.reviewRun.findMany({
      distinct: ['caseId'],
      orderBy: [{ caseId: 'asc' }, { createdAt: 'desc' }],
      include: WITH_DECISION,
    });
  }
}
