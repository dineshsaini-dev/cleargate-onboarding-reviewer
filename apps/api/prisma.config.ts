import { defineConfig } from 'prisma/config';
import { loadEnvFile } from './src/config/load-env-file.js';

loadEnvFile();

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // `prisma generate` needs no database, so a fresh clone can build without a .env file.
  datasource: { url: process.env['DATABASE_URL'] ?? '' },
});
