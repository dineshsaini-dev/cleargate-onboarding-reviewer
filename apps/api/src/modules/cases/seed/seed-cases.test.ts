import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { FixedClock } from '../../../testing/fixed-clock.js';
import { createTestPrismaClient, truncateAll } from '../../../testing/test-database.js';
import { seedCases } from './seed-cases.js';

const prisma = createTestPrismaClient();
const clock = new FixedClock(new Date('2026-06-15T09:00:00Z'));

describe('seedCases', () => {
  beforeEach(async () => {
    await truncateAll(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('SEED-01 keeps exactly 5 seeded cases when it runs twice', async () => {
    await seedCases(prisma, clock);
    await seedCases(prisma, clock);

    const cases = await prisma.onboardingCase.findMany({ orderBy: { reference: 'asc' } });
    expect(cases.map((row) => row.reference)).toEqual([
      'SYN-001',
      'SYN-002',
      'SYN-003',
      'SYN-004',
      'SYN-005',
    ]);
    expect(await prisma.reviewRun.count()).toBe(0);
  });
});
