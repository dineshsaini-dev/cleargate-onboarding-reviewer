import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Resolves to the repository root from both `src/config` and `dist/config`. */
const ENV_FILE = fileURLToPath(new URL('../../../../.env', import.meta.url));

/** Variables that are already set win over the file. */
export function loadEnvFile(): void {
  if (existsSync(ENV_FILE)) {
    process.loadEnvFile(ENV_FILE);
  }
}
