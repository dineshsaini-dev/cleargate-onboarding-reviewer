import { type CaseContent, CaseContentSchema } from '@cleargate/contracts';
import { Injectable } from '@nestjs/common';
import { isUniqueViolation } from '../../database/is-unique-violation.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { OnboardingCase } from '../../generated/prisma/client.js';

export interface CaseRecord {
  id: string;
  reference: string;
  content: CaseContent;
  createdAt: Date;
  updatedAt: Date;
}

function toRecord(row: OnboardingCase): CaseRecord {
  return { ...row, content: CaseContentSchema.parse(row.content) };
}

@Injectable()
export class CasesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Returns null when the reference is already taken. */
  async create(reference: string, content: CaseContent): Promise<CaseRecord | null> {
    try {
      return toRecord(await this.prisma.onboardingCase.create({ data: { reference, content } }));
    } catch (error) {
      if (isUniqueViolation(error)) {
        return null;
      }
      throw error;
    }
  }

  async findById(id: string): Promise<CaseRecord | null> {
    const row = await this.prisma.onboardingCase.findUnique({ where: { id } });
    return row === null ? null : toRecord(row);
  }

  async findAll(): Promise<CaseRecord[]> {
    const rows = await this.prisma.onboardingCase.findMany({ orderBy: { reference: 'asc' } });
    return rows.map(toRecord);
  }
}
