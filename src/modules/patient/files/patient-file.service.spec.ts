import { ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import type { S3StorageService } from '../../../core/configs/s3/s3-storage.service.js';
import type { PatientFile } from '../../../generated/prisma/client.js';
import { EPatientFileType } from '../../../generated/prisma/enums.js';
import { PatientFileService } from './patient-file.service.js';

const document = {
  originalname: 'notes.pdf',
  path: '/tmp/notes.pdf',
  size: 20,
};
const contentType = 'application/pdf';
const original: PatientFile & { patientId: string } = {
  id: 'file',
  patientId: 'patient',
  objectKey: 'patient-files/patient/file',
  originalFileName: 'notes.pdf',
  contentType,
  type: EPatientFileType.personal,
  sizeBytes: 20n,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  uploadedById: 'author',
  scheduledDeletionAt: null,
  purging: false,
};

function setup(file = original) {
  let current = file;
  let inTransaction = false;
  const patientFile = {
    findFirst: vi.fn(async () => current),
    findUnique: vi.fn(async ({ where }: { where: { objectKey: string } }) =>
      where.objectKey === current.objectKey ? current : null,
    ),
    findMany: vi.fn(async (): Promise<PatientFile[]> => []),
    create: vi.fn(async ({ data }: { data: PatientFile }) => data),
    update: vi.fn(async ({ data }: { data: Partial<PatientFile> }) => {
      current = { ...current, ...data };
      return current;
    }),
    updateMany: vi.fn(async () => ({ count: 1 })),
    deleteMany: vi.fn(async () => ({ count: 1 })),
  };
  const patientFileObjectCleanup = {
    create: vi.fn(),
    upsert: vi.fn(),
    deleteMany: vi.fn(),
    findMany: vi.fn(async (): Promise<{ objectKey: string }[]> => []),
  };
  const tx = {
    $queryRaw: vi.fn(),
    patientFile,
    patientFileObjectCleanup,
  };
  const db = {
    patient: { findUnique: vi.fn(async () => ({ id: 'patient' })) },
    patientFile,
    patientFileObjectCleanup,
    $transaction: vi.fn(
      async (run: (client: typeof tx) => Promise<unknown>) => {
        inTransaction = true;
        try {
          return await run(tx);
        } finally {
          inTransaction = false;
        }
      },
    ),
  };
  const storage = {
    deleteObject: vi
      .fn<(key: string) => Promise<void>>()
      .mockResolvedValue(undefined),
    putFromDisk: vi
      .fn<
        (key: string, filePath: string, contentType: string) => Promise<void>
      >()
      .mockResolvedValue(undefined),
    createDownloadUrl: vi.fn(async () => 'signed-url'),
  };
  const service = new PatientFileService(
    db as unknown as PrismaService,
    storage as unknown as S3StorageService,
    new ConfigService({ S3_PATIENT_FILES_PREFIX: 'patient-files' }),
  );
  return {
    db,
    storage,
    service,
    current: () => current,
    inTransaction: () => inTransaction,
    upload: (type?: EPatientFileType) =>
      service.upload(
        'patient',
        'author',
        document,
        'notes.pdf',
        contentType,
        type,
      ),
    replace: () =>
      service.replace('patient', 'file', document, 'notes.pdf', contentType),
  };
}

describe('PatientFileService uploads', () => {
  it.each([
    [undefined, EPatientFileType.personal],
    [EPatientFileType.medical, EPatientFileType.medical],
  ])('creates upload metadata for type %s', async (type, expectedType) => {
    const { db, storage, upload } = setup();
    storage.putFromDisk.mockImplementationOnce(async () => {
      expect(db.patientFile.create).not.toHaveBeenCalled();
    });

    await expect(upload(type)).resolves.toMatchObject({
      originalFileName: 'notes.pdf',
      type: expectedType,
    });
    const [objectKey] = storage.putFromDisk.mock.calls[0];
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(db.patientFile.create).toHaveBeenCalledExactlyOnceWith({
      data: expect.objectContaining({
        patientId: 'patient',
        type: expectedType,
        objectKey,
        uploadedById: 'author',
      }),
    });
  });

  it('filters a patient file list by type when requested', async () => {
    const { db, service } = setup();
    await service.list('patient', EPatientFileType.medical);
    await service.list('patient');

    expect(db.patientFile.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: {
          patientId: 'patient',
          purging: false,
          type: EPatientFileType.medical,
        },
      }),
    );
    expect(db.patientFile.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: { patientId: 'patient', purging: false },
      }),
    );
  });

  it('switches the current object before deleting the previous object', async () => {
    const { current, db, inTransaction, service, storage, replace } = setup();
    storage.putFromDisk.mockImplementationOnce(async (objectKey) => {
      expect(inTransaction()).toBe(false);
      expect(objectKey).not.toBe(original.objectKey);
      expect(current().objectKey).toBe(original.objectKey);
    });
    storage.deleteObject.mockImplementationOnce(async () => {
      expect(inTransaction()).toBe(false);
      expect(current().objectKey).toBe(storage.putFromDisk.mock.calls[0][0]);
    });

    await replace();

    expect(db.patientFileObjectCleanup.create).toHaveBeenCalledExactlyOnceWith({
      data: { objectKey: original.objectKey },
    });
    expect(storage.deleteObject).toHaveBeenCalledExactlyOnceWith(
      original.objectKey,
    );
    await expect(service.download('patient', 'file')).resolves.toEqual({
      url: 'signed-url',
    });
    expect(storage.createDownloadUrl).toHaveBeenCalledExactlyOnceWith(
      current().objectKey,
      original.originalFileName,
    );
  });

  it('rejects a stale replacement and deletes only its unused object', async () => {
    const { current, db, storage, replace } = setup();
    storage.putFromDisk.mockImplementationOnce(async () => {
      await replace();
    });

    await expect(replace()).rejects.toBeInstanceOf(ConflictException);
    const [[staleKey], [winningKey]] = storage.putFromDisk.mock.calls;
    expect(current().objectKey).toBe(winningKey);
    expect(db.patientFile.update).toHaveBeenCalledTimes(1);
    expect(storage.deleteObject.mock.calls).toEqual([
      [original.objectKey],
      [staleKey],
    ]);
  });

  it('rejects replacement if deletion is scheduled while the upload is running', async () => {
    const { current, db, storage, replace } = setup();
    storage.putFromDisk.mockImplementationOnce(async () => {
      db.patientFile.findFirst.mockResolvedValueOnce({
        ...original,
        scheduledDeletionAt: new Date(),
      });
    });

    await expect(replace()).rejects.toThrow('Restore the file before editing');
    expect(db.patientFile.update).not.toHaveBeenCalled();
    expect(current().objectKey).toBe(original.objectKey);
    expect(storage.deleteObject).toHaveBeenCalledExactlyOnceWith(
      storage.putFromDisk.mock.calls[0][0],
    );
  });

  it('leaves the retired object queued for retry when S3 deletion fails', async () => {
    const { db, service, storage, replace } = setup();
    storage.deleteObject.mockRejectedValueOnce(new Error('S3 unavailable'));

    await replace();
    expect(db.patientFileObjectCleanup.deleteMany).not.toHaveBeenCalled();

    const retiredObject = { objectKey: original.objectKey };
    db.patientFileObjectCleanup.findMany.mockResolvedValueOnce([retiredObject]);
    await service.purgeDue();
    expect(storage.deleteObject.mock.calls).toEqual([
      [original.objectKey],
      [original.objectKey],
    ]);
    expect(
      db.patientFileObjectCleanup.deleteMany,
    ).toHaveBeenCalledExactlyOnceWith({
      where: retiredObject,
    });
  });

  it.each([false, true])(
    'reconciles an unsuccessful create response (committed: %s)',
    async (committed) => {
      const { db, storage, upload } = setup();
      const error = new Error('Create response was lost');
      db.patientFile.create.mockRejectedValueOnce(error);
      db.patientFile.findUnique.mockResolvedValueOnce(
        committed ? original : null,
      );

      await expect(upload()).rejects.toBe(error);
      const [objectKey] = storage.putFromDisk.mock.calls[0];
      expect(db.patientFile.findUnique).toHaveBeenCalledWith({
        where: { objectKey },
        select: { id: true },
      });
      if (committed) {
        expect(storage.deleteObject).not.toHaveBeenCalled();
      } else {
        expect(storage.deleteObject).toHaveBeenCalledExactlyOnceWith(objectKey);
      }
    },
  );
});

describe('PatientFileService deletion', () => {
  it('keeps a failed orphan for the monthly retry and continues removing other orphans', async () => {
    const { db, service, storage } = setup();
    const orphan = { ...original, patientId: null };
    const other = { ...orphan, id: 'other', objectKey: 'other/key' };
    storage.deleteObject.mockRejectedValueOnce(
      new Error('S3 temporarily unavailable'),
    );

    await service.deleteOrphanedFiles([orphan, other]);
    expect(db.patientFile.deleteMany).toHaveBeenCalledExactlyOnceWith({
      where: { id: other.id, patientId: null },
    });

    db.patientFile.findMany.mockResolvedValueOnce([orphan]);
    await service.deleteOrphanedPatientFiles();
    expect(db.patientFile.findMany).toHaveBeenCalledExactlyOnceWith({
      where: { patientId: null },
      select: { id: true, objectKey: true },
    });
    expect(storage.deleteObject).toHaveBeenLastCalledWith(orphan.objectKey);
    expect(db.patientFile.deleteMany).toHaveBeenLastCalledWith({
      where: { id: orphan.id, patientId: null },
    });
  });

  it('schedules deletion without removing the object and restores the same file', async () => {
    const { current, db, service, storage } = setup();
    const retentionMs = 30 * 24 * 60 * 60 * 1000;
    const earliestDeletion = Date.now() + retentionMs;

    await service.remove(original.patientId, original.id, 'author');
    expect(current().scheduledDeletionAt?.getTime()).toBeGreaterThanOrEqual(
      earliestDeletion,
    );
    expect(current().scheduledDeletionAt?.getTime()).toBeLessThanOrEqual(
      Date.now() + retentionMs,
    );
    expect(current().purging).toBe(false);
    await expect(
      service.restore(original.patientId, original.id),
    ).resolves.toMatchObject({ scheduledDeletionAt: null });
    expect(current().scheduledDeletionAt).toBeNull();
    expect(current().objectKey).toBe(original.objectKey);
    expect(storage.deleteObject).not.toHaveBeenCalled();
    expect(db.patientFile.deleteMany).not.toHaveBeenCalled();
  });

  it('keeps metadata when deleting the current object fails and retries the purge', async () => {
    const { current, db, service, storage } = setup({
      ...original,
      scheduledDeletionAt: new Date(),
    });
    const error = new Error('S3 temporarily unavailable');
    storage.deleteObject.mockRejectedValueOnce(error);

    await expect(
      service.remove(original.patientId, original.id, 'author'),
    ).rejects.toBe(error);
    expect(current().purging).toBe(true);
    expect(db.patientFile.deleteMany).not.toHaveBeenCalled();

    db.patientFile.findMany.mockResolvedValueOnce([current()]);
    await service.purgeDue();

    expect(storage.deleteObject.mock.calls).toEqual([
      [original.objectKey],
      [original.objectKey],
    ]);
    expect(db.patientFile.deleteMany).toHaveBeenCalledExactlyOnceWith({
      where: { id: original.id, purging: true },
    });
  });
});
