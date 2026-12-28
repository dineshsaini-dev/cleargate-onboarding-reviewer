import { execFileSync } from 'node:child_process';
import { loadEnvFile } from '../config/load-env-file.js';
import { testDatabaseUrl } from './test-database.js';

/** Creates the test database when it is missing and applies all migrations. */
export default function setup(): void {
  loadEnvFile();
  execFileSync('prisma', ['migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: testDatabaseUrl() },
    stdio: 'pipe',
  });
}
