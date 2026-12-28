import {
  type CaseDetailResponse,
  type CaseListResponse,
  StartRunRequestSchema,
  type StartRunResponse,
} from '@cleargate/contracts';
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { parseId, parseRequest } from '../../common/parse-request.js';
import { ReviewQueriesService } from './review-queries.service.js';
import { Supervisor } from './supervisor.js';

/** Serves the case endpoints that need runs, because the cases module does not know them. */
@Controller('cases')
export class CaseReviewsController {
  constructor(
    private readonly queries: ReviewQueriesService,
    private readonly supervisor: Supervisor,
  ) {}

  @Get()
  list(): Promise<CaseListResponse> {
    return this.queries.listCases();
  }

  @Get(':id')
  get(@Param('id') id: string): Promise<CaseDetailResponse> {
    return this.queries.getCase(parseId('Case', id));
  }

  @Post(':id/runs')
  @HttpCode(HttpStatus.ACCEPTED)
  startRun(@Param('id') id: string, @Body() body: unknown): Promise<StartRunResponse> {
    const { mode } = parseRequest(StartRunRequestSchema, body);
    return this.supervisor.start(parseId('Case', id), mode);
  }
}
