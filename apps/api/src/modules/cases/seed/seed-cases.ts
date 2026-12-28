import { CaseContentSchema } from '@cleargate/contracts';
import type { Clock } from '../../../clock/clock.js';
import type { PrismaClient } from '../../../generated/prisma/client.js';
import { buildSeedCases } from './seed-data.js';

/** Safe to repeat: cases are matched by reference, and existing runs are left alone. */
export async function seedCases(prisma: PrismaClient, clock: Clock): Promise<number> {
  const seeds = buildSeedCases(clock.now());
  await prisma.$transaction(
    seeds.map(({ reference, content }) => {
      const validContent = CaseContentSchema.parse(content);
      return prisma.onboardingCase.upsert({
        where: { reference },
        create: { reference, content: validContent },
        update: { content: validContent },
      });
    }),
  );
  return seeds.length;
}
