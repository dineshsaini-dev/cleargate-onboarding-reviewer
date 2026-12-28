import type {
  AuditLogResponse,
  CaseDetailResponse,
  CaseListResponse,
  RunDetailResponse,
} from '@cleargate/contracts';
import { Injectable } from '@nestjs/common';
import { notFoundError } from '../../common/app-error.js';
import { maskCaseContent } from '../../common/mask-id-numbers.js';
import { ActionService } from '../actions/index.js';
import { AuditService } from '../audit/index.js';
import { CasesService } from '../cases/index.js';
import { toRunDetail, toRunSummary } from './run-views.js';
import { RunsRepository } from './runs.repository.js';

@Injectable()
export class ReviewQueriesService {
  constructor(
    private readonly cases: CasesService,
    private readonly runs: RunsRepository,
    private readonly actions: ActionService,
    private readonly audit: AuditService,
  ) {}

  async listCases(): Promise<CaseListResponse> {
    const [cases, latestRuns] = await Promise.all([
      this.cases.list(),
      this.runs.findLatestPerCase(),
    ]);
    const runByCase = new Map(latestRuns.map((run) => [run.caseId, run]));
    return {
      cases: cases.map((record) => {
        const run = runByCase.get(record.id);
        const updatedAt =
          run !== undefined && run.updatedAt > record.updatedAt ? run.updatedAt : record.updatedAt;
        return {
          id: record.id,
          reference: record.reference,
          applicantName: record.content.customerProfile.fullName,
          latestRun: run === undefined ? null : toRunSummary(run),
          createdAt: record.createdAt.toISOString(),
          updatedAt: updatedAt.toISOString(),
        };
      }),
    };
  }

  async getCase(id: string): Promise<CaseDetailResponse> {
    const record = await this.cases.getById(id);
    const runs = await this.runs.findByCase(id);
    return {
      id: record.id,
      reference: record.reference,
      content: maskCaseContent(record.content),
      runs: runs.map(toRunSummary),
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  async getRun(id: string): Promise<RunDetailResponse> {
    const run = await this.runs.findDetails(id);
    if (run === null) {
      throw notFoundError('Review');
    }
    return toRunDetail(run, await this.actions.findForRun(id));
  }

  async getAuditLog(runId: string): Promise<AuditLogResponse> {
    if ((await this.runs.findRef(runId)) === null) {
      throw notFoundError('Review');
    }
    return { events: await this.audit.listForRun(runId) };
  }
}
