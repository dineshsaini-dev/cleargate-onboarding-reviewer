import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import {
  type RunDetailResponse,
  RunDetailResponseSchema,
  type RunMode,
  StartRunResponseSchema,
} from '@cleargate/contracts';
import { AppModule } from '../app.module.js';
import { Clock } from '../clock/clock.js';
import { type AppConfig, parseAppConfig } from '../config/app-config.js';
import { APP_CONFIG } from '../config/config.module.js';
import { configureHttp } from '../common/configure-http.js';
import { PrismaService } from '../database/prisma.service.js';
import { seedCases } from '../modules/cases/index.js';
import { FixedClock } from './fixed-clock.js';
import { testDatabaseUrl, truncateAll } from './test-database.js';

const POLL_INTERVAL_MS = 10;
const RUN_WAIT_MS = 5_000;
const SETTLED_STATES = new Set(['AWAITING_HUMAN', 'COMPLETED', 'FAILED']);

export interface TestApp {
  nest: NestExpressApplication;
  prisma: PrismaService;
  request(method: 'GET' | 'POST', path: string, body?: unknown): Promise<Response>;
  /** Clears the database and loads the five synthetic cases. */
  resetToSeedData(): Promise<void>;
  /** Starts a run over HTTP and waits until it stops working. */
  review(caseReference: string, mode: RunMode): Promise<RunDetailResponse>;
  close(): Promise<void>;
}

export async function createTestApp(overrides: Partial<AppConfig> = {}): Promise<TestApp> {
  const config: AppConfig = {
    ...parseAppConfig({ DATABASE_URL: testDatabaseUrl() }),
    RETRY_BACKOFF_MS: 0,
    ...overrides,
  };
  const clock = new FixedClock(new Date('2026-06-15T09:00:00Z'));
  const testingModule = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(APP_CONFIG)
    .useValue(config)
    .overrideProvider(Clock)
    .useValue(clock)
    .compile();

  const nest = testingModule.createNestApplication<NestExpressApplication>();
  configureHttp(nest);
  await nest.listen(0, '127.0.0.1');
  const baseUrl = await nest.getUrl();
  const prisma = nest.get(PrismaService);

  const request: TestApp['request'] = (method, path, body) =>
    fetch(`${baseUrl}/api${path}`, {
      method,
      ...(body === undefined
        ? {}
        : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });

  async function waitUntilSettled(runId: string): Promise<RunDetailResponse> {
    const giveUpAt = Date.now() + RUN_WAIT_MS;
    while (Date.now() < giveUpAt) {
      const response = await request('GET', `/runs/${runId}`);
      const run = RunDetailResponseSchema.parse(await response.json());
      if (SETTLED_STATES.has(run.state)) {
        return run;
      }
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    }
    throw new Error(`Run ${runId} did not settle in time`);
  }

  return {
    nest,
    prisma,
    request,
    async resetToSeedData() {
      await truncateAll(prisma);
      await seedCases(prisma, clock);
    },
    async review(reference, mode) {
      const { id } = await prisma.onboardingCase.findUniqueOrThrow({ where: { reference } });
      const response = await request('POST', `/cases/${id}/runs`, { mode });
      return waitUntilSettled(StartRunResponseSchema.parse(await response.json()).id);
    },
    close: () => nest.close(),
  };
}
