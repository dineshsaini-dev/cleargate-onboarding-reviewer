import { z } from 'zod';

const AppConfigSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  API_PORT: z.coerce.number().int().positive().default(3000),
  AGENT_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  RUN_DEADLINE_MS: z.coerce.number().int().positive().default(60_000),
  MAX_TRANSIENT_RETRIES: z.coerce.number().int().min(0).max(2).default(2),
  RETRY_BACKOFF_MS: z.coerce.number().int().min(0).default(200),
  CONFIDENCE_THRESHOLD: z.coerce.number().min(0).max(1).default(0.8),
  ADDRESS_PROOF_MAX_AGE_DAYS: z.coerce.number().int().positive().default(90),
  LLM_PROVIDER: z.enum(['mock']).default('mock'),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;

export function parseAppConfig(env: NodeJS.ProcessEnv): AppConfig {
  const result = AppConfigSchema.safeParse(env);
  if (!result.success) {
    // Names only: the values may be secrets.
    const names = result.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Invalid configuration: ${names}. Compare your .env with .env.example.`);
  }
  return result.data;
}
