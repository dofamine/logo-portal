import type { Prisma } from '../../generated/prisma/client.js';

// The SQL function takes the reporting lock before patient rows are locked.
export async function capturePatientYears(
  prisma: Prisma.TransactionClient,
): Promise<void> {
  await prisma.$queryRaw`SELECT capture_patient_years()`;
}
