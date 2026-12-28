import { randomUUID } from 'node:crypto';
import type { CreateCaseRequest, CreateCaseResponse } from '@cleargate/contracts';
import { Injectable } from '@nestjs/common';
import { Clock } from '../../clock/clock.js';
import { conflictError, notFoundError, validationError } from '../../common/app-error.js';
import { type CaseRecord, CasesRepository } from './cases.repository.js';

const GENERATED_REFERENCE_LENGTH = 8;

function generateReference(): string {
  return `CASE-${randomUUID().slice(0, GENERATED_REFERENCE_LENGTH).toUpperCase()}`;
}

@Injectable()
export class CasesService {
  constructor(
    private readonly repository: CasesRepository,
    private readonly clock: Clock,
  ) {}

  async create({ reference, ...content }: CreateCaseRequest): Promise<CreateCaseResponse> {
    this.assertBornInThePast(content.customerProfile.dateOfBirth);
    const created = await this.repository.create(reference ?? generateReference(), content);
    if (created === null) {
      throw conflictError('REFERENCE_TAKEN', 'A case with this reference already exists.');
    }
    return { id: created.id, reference: created.reference };
  }

  async getById(id: string): Promise<CaseRecord> {
    const record = await this.repository.findById(id);
    if (record === null) {
      throw notFoundError('Case');
    }
    return record;
  }

  list(): Promise<CaseRecord[]> {
    return this.repository.findAll();
  }

  private assertBornInThePast(dateOfBirth: string): void {
    if (Date.parse(dateOfBirth) >= this.clock.now().getTime()) {
      throw validationError([
        { path: 'customerProfile.dateOfBirth', message: 'Date of birth must be in the past' },
      ]);
    }
  }
}
