import 'reflect-metadata';
import { SystemClock } from './clock/clock.js';
import { parseAppConfig } from './config/app-config.js';
import { loadEnvFile } from './config/load-env-file.js';
import { createPrismaClient } from './database/prisma-client.js';
import { seedCases } from './modules/cases/index.js';

loadEnvFile();
const prisma = createPrismaClient(parseAppConfig(process.env).DATABASE_URL);
try {
  const count = await seedCases(prisma, new SystemClock());
  console.log(`Seeded ${count.toString()} synthetic cases`);
} finally {
  await prisma.$disconnect();
}
