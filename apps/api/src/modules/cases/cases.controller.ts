import { CreateCaseRequestSchema, type CreateCaseResponse } from '@cleargate/contracts';
import { Body, Controller, Post } from '@nestjs/common';
import { parseRequest } from '../../common/parse-request.js';
import { CasesService } from './cases.service.js';

@Controller('cases')
export class CasesController {
  constructor(private readonly cases: CasesService) {}

  @Post()
  create(@Body() body: unknown): Promise<CreateCaseResponse> {
    return this.cases.create(parseRequest(CreateCaseRequestSchema, body));
  }
}
