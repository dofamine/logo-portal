import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import { EPatientStatus } from '../../../generated/prisma/enums.js';
import type { PatientFileService } from '../files/patient-file.service.js';
import { PatientLifecycleService } from './patient-lifecycle.service.js';

afterEach(() => vi.useRealTimers());

describe('PatientLifecycleService', () => {
  const patientFileService = {
    deleteOrphanedFiles: vi.fn(),
  } as unknown as PatientFileService;

  it('deletes the patient before trying to remove orphaned objects from S3', async () => {
    const files = [{ id: 'file', objectKey: 'key' }];
    const remove = vi.fn().mockResolvedValue({ id: 'p' });
    const prisma = {
      patient: { delete: remove },
      $queryRaw: vi
        .fn()
        .mockResolvedValueOnce([{ capture_patient_years: false }])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce(files),
    };
    const deleteOrphanedFiles = vi.fn();
    const commit = vi.fn();
    const service = new PatientLifecycleService(
      {
        $transaction: async (run: (tx: typeof prisma) => Promise<unknown>) => {
          const result = await run(prisma);
          commit();
          return result;
        },
      } as unknown as PrismaService,
      { deleteOrphanedFiles } as unknown as PatientFileService,
    );

    await expect(service.removePatient('p')).resolves.toBeUndefined();
    expect(remove).toHaveBeenCalledExactlyOnceWith({
      where: { id: 'p' },
      select: { id: true },
    });
    expect(deleteOrphanedFiles).toHaveBeenCalledExactlyOnceWith(files);
    expect(commit).toHaveBeenCalledBefore(deleteOrphanedFiles);
  });

  it('keeps deactivation dates through reactivation and starts a fresh retention term on deactivation', async () => {
    vi.useFakeTimers();
    const firstDeactivationAt = new Date('2028-02-29T12:00:00Z');
    vi.setSystemTime(firstDeactivationAt);
    const prisma = {
      $queryRaw: vi.fn(),
      patient: {
        findUniqueOrThrow: vi.fn(),
        update: vi.fn(({ data }) => data),
      },
    };
    const service = new PatientLifecycleService(
      {
        $transaction: (run: (tx: typeof prisma) => unknown) => run(prisma),
      } as unknown as PrismaService,
      patientFileService,
    );
    const status = EPatientStatus.deactivated;
    prisma.patient.findUniqueOrThrow.mockResolvedValue({
      status: EPatientStatus.active,
    });
    await expect(
      service.updatePatientStatus('p', status, {}),
    ).resolves.toMatchObject({
      deactivatedAt: firstDeactivationAt,
      scheduledDeletionAt: new Date('2038-02-28T12:00:00Z'),
    });

    const secondDeactivationAt = new Date('2030-07-12T12:00:00Z');
    vi.setSystemTime(secondDeactivationAt);
    const scheduledDeletionAt = new Date('2038-02-28T12:00:00Z');
    prisma.patient.findUniqueOrThrow.mockResolvedValue({
      status,
      deactivatedAt: firstDeactivationAt,
      scheduledDeletionAt,
    });
    await expect(
      service.updatePatientStatus('p', status, {}),
    ).resolves.toMatchObject({
      deactivatedAt: firstDeactivationAt,
      scheduledDeletionAt,
    });
    await expect(
      service.updatePatientStatus('p', EPatientStatus.active, {}),
    ).resolves.toMatchObject({
      deactivatedAt: firstDeactivationAt,
      scheduledDeletionAt: null,
    });

    prisma.patient.findUniqueOrThrow.mockResolvedValue({
      status: EPatientStatus.active,
      deactivatedAt: firstDeactivationAt,
    });
    await expect(
      service.updatePatientStatus('p', status, {}),
    ).resolves.toMatchObject({
      deactivatedAt: secondDeactivationAt,
      scheduledDeletionAt: new Date('2040-07-12T12:00:00Z'),
    });
  });
});
