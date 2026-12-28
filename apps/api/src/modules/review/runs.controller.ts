import {
  type AuditLogResponse,
  DecisionRequestSchema,
  type RunDetailResponse,
} from '@cleargate/contracts';
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { parseId, parseRequest } from '../../common/parse-request.js';
import { DecisionsService } from './decisions.service.js';
import { ReviewQueriesService } from './review-queries.service.js';

@Controller('runs')
export class RunsController {
  constructor(
    private readonly queries: ReviewQueriesService,
    private readonly decisions: DecisionsService,
  ) {}

  @Get(':id')
  get(@Param('id') id: string): Promise<RunDetailResponse> {
    return this.queries.getRun(parseId('Review', id));
  }

  @Post(':id/decision')
  @HttpCode(HttpStatus.OK)
  async decide(@Param('id') id: string, @Body() body: unknown): Promise<RunDetailResponse> {
    const runId = parseId('Review', id);
    await this.decisions.decide(runId, parseRequest(DecisionRequestSchema, body));
    return this.queries.getRun(runId);
  }

  @Get(':id/audit')
  audit(@Param('id') id: string): Promise<AuditLogResponse> {
    return this.queries.getAuditLog(parseId('Review', id));
  }
}
