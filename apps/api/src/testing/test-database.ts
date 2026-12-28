import { createPrismaClient } from '../database/prisma-client.js';
import type { PrismaClient } from '../generated/prisma/client.js';

const TEST_DATABASE_NAME = 'cleargate_test';

export function testDatabaseUrl(): string {
  const url = process.env['TEST_DATABASE_URL'];
  if (url === undefined || new URL(url).pathname !== `/${TEST_DATABASE_NAME}`) {
    throw new Error(`TEST_DATABASE_URL must point to the ${TEST_DATABASE_NAME} database`);
  }
  return url;
}

export function createTestPrismaClient(): PrismaClient {
  return createPrismaClient(testDatabaseUrl());
}

export async function truncateAll(prisma: PrismaClient): Promise<void> {
  const [row] = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  if (row?.name !== TEST_DATABASE_NAME) {
    throw new Error('Refusing to truncate a database that is not the test database');
  }
  // TRUNCATE, because the audit trigger blocks DELETE. CASCADE reaches every run table.
  await prisma.$executeRaw`TRUNCATE "OnboardingCase" CASCADE`;
}
