import { CreateCaseResponseSchema, ErrorResponseSchema } from '@cleargate/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../../testing/test-app.js';
import { truncateAll } from '../../testing/test-database.js';
import { buildSeedCases } from './seed/seed-data.js';

function validCase() {
  const [seed] = buildSeedCases(new Date('2026-06-15T09:00:00Z'));
  if (seed === undefined) {
    throw new Error('Expected at least one seed case');
  }
  return structuredClone(seed.content);
}

describe('POST /api/cases', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await truncateAll(app.prisma);
  });
  afterAll(async () => {
    await app.close();
  });

  it('CASE-01 stores a valid case', async () => {
    const response = await app.request('POST', '/cases', validCase());

    expect(response.status).toBe(201);
    const created = CreateCaseResponseSchema.parse(await response.json());
    const stored = await app.prisma.onboardingCase.findUniqueOrThrow({ where: { id: created.id } });
    expect(stored.reference).toBe(created.reference);
    expect(stored.content).toEqual(validCase());
  });

  it('CASE-02 rejects a case without a date of birth and names the field', async () => {
    const { customerProfile, ...rest } = validCase();
    const { dateOfBirth: _omitted, ...profile } = customerProfile;

    const response = await app.request('POST', '/cases', { ...rest, customerProfile: profile });

    expect(response.status).toBe(400);
    const error = ErrorResponseSchema.parse(await response.json());
    expect(error.fieldErrors.map((field) => field.path)).toEqual(['customerProfile.dateOfBirth']);
    expect(await app.prisma.onboardingCase.count()).toBe(0);
  });
});
