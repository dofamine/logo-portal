import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../src/core/configs/prisma/prisma.service.js';
import {
  ECalendarRepeat,
  ECalendarResponse,
  EPatientStatus,
} from '../src/generated/prisma/enums.js';
import { CalendarEventWriterService } from '../src/modules/calendar/calendar-event-writer.service.js';
import { CalendarService } from '../src/modules/calendar/calendar.service.js';
import { CalendarEventDto } from '../src/modules/calendar/dto/calendar-event.dto.js';
import type { PatientFileService } from '../src/modules/patient/files/patient-file.service.js';
import { PatientLifecycleService } from '../src/modules/patient/lifecycle/patient-lifecycle.service.js';
import { PatientService } from '../src/modules/patient/personal-info/patient.service.js';
import { PatientStatisticsService } from '../src/modules/patient/statistics/patient-statistics.service.js';

const testDatabaseUrl = process.env['PORTAL_TEST_DATABASE_URL'];
if (!testDatabaseUrl)
  throw new Error(
    'Set PORTAL_TEST_DATABASE_URL to a dedicated, migrated PostgreSQL test database',
  );

const prisma = new PrismaService(
  new ConfigService({ POSTGRESS_DB_URL: testDatabaseUrl }),
);
const writer = new CalendarEventWriterService(prisma);
const calendar = new CalendarService(prisma);
const statistics = new PatientStatisticsService(prisma);
const deleteOrphanedFiles = vi.fn<PatientFileService['deleteOrphanedFiles']>();
const lifecycle = new PatientLifecycleService(prisma, {
  deleteOrphanedFiles,
} as unknown as PatientFileService);
const patients = new PatientService(prisma, lifecycle);

let organizerId: string;
let guestId: string;

beforeAll(async () => {
  await prisma.$connect();
  const [organizer, guest] = await Promise.all([createUser(), createUser()]);
  organizerId = organizer.id;
  guestId = guest.id;
});

afterAll(async () => {
  try {
    if (organizerId)
      await prisma.patient.deleteMany({ where: { userId: organizerId } });
    const fixtureIds = [organizerId, guestId].filter(Boolean);
    if (fixtureIds.length)
      await prisma.user.deleteMany({ where: { id: { in: fixtureIds } } });
  } finally {
    await prisma.$disconnect();
  }
});

function createUser(): Promise<{ id: string }> {
  return prisma.user.create({
    data: {
      email: `${randomUUID()}@test.invalid`,
      password: 'unused integration fixture',
    },
    select: { id: true },
  });
}

function createPatient(status: EPatientStatus): Promise<{ id: string }> {
  return prisma.patient.create({
    data: {
      name: 'Test',
      surname: 'Patient',
      birthday: new Date('2000-01-01'),
      birthPlace: 'Rome',
      residentAddress: 'Test address',
      livingAddress: 'Test address',
      fiscalCode: randomUUID(),
      status,
      userId: organizerId,
    },
    select: { id: true },
  });
}

it('moves one recurring occurrence and keeps the remaining series and its confirmed invitation', async () => {
  const title = randomUUID();
  await writer.createEvent(
    Object.assign(new CalendarEventDto(), {
      title,
      start: '2027-01-05T08:00:00Z',
      end: '2027-01-05T09:00:00Z',
      repeat: ECalendarRepeat.daily,
      guestIds: [guestId],
    }),
    organizerId,
  );
  const series = await prisma.calendarEvent.findFirstOrThrow({
    where: { organizerId, title },
  });
  await calendar.updateGuestResponse(series.id, guestId, {
    status: ECalendarResponse.confirmed,
  });

  await writer.updateTiming(
    series.id,
    { scope: 'occurrence', index: 1 },
    {
      start: '2027-01-06T10:00:00Z',
      end: '2027-01-06T11:00:00Z',
      allDay: false,
    },
    organizerId,
  );

  const items = await calendar.getOccurrences(
    {
      start: '2027-01-05T00:00:00Z',
      end: '2027-01-08T00:00:00Z',
    },
    organizerId,
  );
  expect(
    items.sort((left, right) => left.start.getTime() - right.start.getTime()),
  ).toEqual([
    expect.objectContaining({
      id: series.id,
      index: 0,
      guests: [expect.objectContaining({ status: 'confirmed' })],
    }),
    expect.objectContaining({
      seriesId: series.id,
      index: 1,
      start: new Date('2027-01-06T10:00:00Z'),
      guests: [expect.objectContaining({ status: 'pending' })],
    }),
    expect.objectContaining({ id: series.id, index: 2 }),
  ]);
});

it('cancels retention on reactivation and detaches files after scheduled deletion', async () => {
  const patient = await createPatient(EPatientStatus.active);
  const file = await prisma.patientFile.create({
    data: {
      patientId: patient.id,
      objectKey: randomUUID(),
      originalFileName: 'file.pdf',
      contentType: 'application/pdf',
      sizeBytes: 1,
    },
  });
  try {
    await patients.updatePatient(patient.id, {
      status: EPatientStatus.deactivated,
    });
    expect(
      (
        await prisma.patient.findUniqueOrThrow({ where: patient })
      ).scheduledDeletionAt!.getTime(),
    ).toBeGreaterThan(Date.now());
    await patients.updatePatient(patient.id, { status: EPatientStatus.active });
    expect(
      (await prisma.patient.findUniqueOrThrow({ where: patient }))
        .scheduledDeletionAt,
    ).toBeNull();

    await patients.updatePatient(patient.id, {
      status: EPatientStatus.deactivated,
    });
    await prisma.patient.update({
      where: patient,
      data: { scheduledDeletionAt: new Date(0) },
    });
    let fileOwnerAtCleanup: string | null | undefined;
    deleteOrphanedFiles.mockImplementationOnce(async () => {
      const detachedFile = await prisma.patientFile.findUniqueOrThrow({
        where: { id: file.id },
      });
      fileOwnerAtCleanup = detachedFile.patientId;
    });
    await lifecycle.deleteScheduledPatients();
    expect(await prisma.patient.findUnique({ where: patient })).toBeNull();
    expect(fileOwnerAtCleanup).toBeNull();
    expect(deleteOrphanedFiles).toHaveBeenCalledWith([
      { id: file.id, objectKey: file.objectKey },
    ]);
  } finally {
    await prisma.patientFile.deleteMany({ where: { id: file.id } });
  }
});

it('reflects status changes in the current reporting year and preserves historical snapshots', async () => {
  const firstYear = (await statistics.getActivePatientHistory())[0].year;
  const snapshotDate = new Date(Date.UTC(firstYear - 1, 11, 31));
  await prisma.patientActivitySnapshot.create({
    data: { snapshotDate, total: 17, treatments: { logo: 5 } },
  });
  try {
    const before = await statistics.getActivePatientHistory();
    expect(before[0]).toEqual({
      year: firstYear - 1,
      total: 17,
      treatments: { logo: 5 },
    });

    const patient = await createPatient(EPatientStatus.active);
    const after = await statistics.getActivePatientHistory();
    expect(after.slice(0, -1)).toEqual(before.slice(0, -1));
    expect(after.at(-1)?.total).toBe((before.at(-1)?.total ?? 0) + 1);

    await patients.updatePatient(patient.id, {
      status: EPatientStatus.deactivated,
    });
    expect(await statistics.getActivePatientHistory()).toEqual(before);
  } finally {
    await prisma.patientActivitySnapshot.delete({ where: { snapshotDate } });
  }
});
