import {
  AuditLogResponseSchema,
  ErrorResponseSchema,
  RunDetailResponseSchema,
} from '@cleargate/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../../testing/test-app.js';
import { RunStateService } from './run-state.service.js';

describe('case review', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await app.resetToSeedData();
  });
  afterAll(async () => {
    await app.close();
  });

  it('ORC-01 moves through the states in the defined order', async () => {
    const run = await app.review('SYN-001', 'HUMAN_ON_EXCEPTION');

    const response = await app.request('GET', `/runs/${run.id}/audit`);
    const { events } = AuditLogResponseSchema.parse(await response.json());
    const transitions = events
      .filter((event) => event.eventType === 'STATE_CHANGED')
      .map((event) => event.result);
    expect(transitions).toEqual([
      'CREATED -> ANALYSING',
      'ANALYSING -> RECOMMENDING',
      'RECOMMENDING -> POLICY_CHECK',
      'POLICY_CHECK -> COMPLETED',
    ]);
  });

  it('ORC-02 rejects an illegal transition and leaves the state unchanged', async () => {
    const { id } = await app.review('SYN-001', 'HUMAN_ON_EXCEPTION');
    const before = await app.prisma.reviewRun.findUniqueOrThrow({ where: { id } });

    await expect(
      app.nest.get(RunStateService).transition(app.prisma, before, 'ANALYSING'),
    ).rejects.toThrow('COMPLETED to ANALYSING');

    const after = await app.prisma.reviewRun.findUniqueOrThrow({ where: { id } });
    expect(after).toEqual(before);
  });

  it('ORC-05 refers the case and names the missing analysis when an agent keeps failing', async () => {
    const run = await app.review('SYN-005', 'HUMAN_ON_EXCEPTION');

    const riskAttempts = run.trace.filter((execution) => execution.agent === 'RISK_INDICATOR');
    expect(riskAttempts.map(({ attempt, status }) => ({ attempt, status }))).toEqual([
      { attempt: 1, status: 'FAILED' },
      { attempt: 2, status: 'FAILED' },
      { attempt: 3, status: 'FAILED' },
    ]);
    expect(run.state).toBe('AWAITING_HUMAN');
    expect(run.policy?.outcome).toBe('REFER');
    expect(run.policy?.reasons).toContainEqual(
      expect.objectContaining({
        code: 'ANALYSIS_MISSING',
        message: expect.stringContaining('Risk indicator') as unknown,
      }),
    );
  });

  it('AUT-01 completes the clean case automatically in exception mode', async () => {
    const run = await app.review('SYN-001', 'HUMAN_ON_EXCEPTION');

    expect(run.state).toBe('COMPLETED');
    expect(run.decision).toMatchObject({ outcome: 'APPROVE', source: 'POLICY' });
    const actions = await app.prisma.actionExecution.findMany({ where: { runId: run.id } });
    expect(actions.map((action) => action.type)).toEqual(['OPEN_ACCOUNT']);
  });

  it('AUT-02 makes the clean case wait for a human in approval mode', async () => {
    const run = await app.review('SYN-001', 'HUMAN_APPROVAL_REQUIRED');

    expect(run.state).toBe('AWAITING_HUMAN');
    expect(run.recommendation?.outcome).toBe('APPROVE');
    expect(run.decision).toBeNull();
    expect(await app.prisma.actionExecution.count()).toBe(0);
  });

  it('AUT-03 never rejects a confirmed sanctions match without a human', async () => {
    const run = await app.review('SYN-004', 'HUMAN_ON_EXCEPTION');

    expect(run.state).toBe('AWAITING_HUMAN');
    expect(run.policy?.outcome).toBe('REJECT');
    expect(run.decision).toBeNull();
    expect(await app.prisma.actionExecution.count()).toBe(0);
  });

  it('HUM-03 accepts one of two simultaneous decisions and answers the other with 409', async () => {
    const run = await app.review('SYN-001', 'HUMAN_APPROVAL_REQUIRED');
    const decision = { outcome: 'APPROVE', reviewerName: 'Test Reviewer', reason: 'All clear' };

    const responses = await Promise.all([
      app.request('POST', `/runs/${run.id}/decision`, decision),
      app.request('POST', `/runs/${run.id}/decision`, decision),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    for (const response of responses) {
      const body: unknown = await response.json();
      if (response.ok) {
        expect(RunDetailResponseSchema.parse(body).state).toBe('COMPLETED');
      } else {
        expect(ErrorResponseSchema.parse(body).code).toBe('RUN_NOT_AWAITING_DECISION');
      }
    }
    expect(await app.prisma.decision.count({ where: { runId: run.id } })).toBe(1);
    expect(await app.prisma.actionExecution.count({ where: { runId: run.id } })).toBe(1);
  });
});
