import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../../generated/prisma/client.js';

async function createAdministrator(
  prisma: PrismaClient,
  email: string,
): Promise<boolean> {
  const existingUser = await prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: { id: true },
  });
  if (existingUser) return false;

  const { count } = await prisma.user.createMany({
    data: { email, name: 'Local Admin', password: '', role: 'admin' },
    skipDuplicates: true,
  });
  return count === 1;
}

async function runSeed(): Promise<void> {
  const email = 'pryatko.oleg@gmail.com';

  const connectionString = process.env.POSTGRESS_DB_URL;
  if (!connectionString) throw new Error('POSTGRESS_DB_URL is required');

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const created = await createAdministrator(prisma, email);

    console.log(
      created
        ? 'Administrator seed: created'
        : 'Administrator seed: email already exists',
    );
  } finally {
    await prisma.$disconnect();
  }
}

try {
  await runSeed();
} catch {
  console.error(
    'Administrator seed failed. Check that migrations ran and the configured credentials are valid.',
  );
  process.exitCode = 1;
}
// docker compose --env-file .env.compose up -d --build
