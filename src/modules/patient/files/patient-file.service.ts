import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { extname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import { S3StorageService } from '../../../core/configs/s3/s3-storage.service.js';
import { EPatientFileType } from '../../../generated/prisma/enums.js';
import type { PatientFile, Prisma } from '../../../generated/prisma/client.js';
import type { IUploadedDocument } from '../../../shared/documents/document-upload.interceptor.js';

export type PatientFileMetadata = Omit<
  PatientFile,
  'objectKey' | 'purging' | 'sizeBytes'
> & {
  sizeBytes: number;
};

export type PatientFileListItem = PatientFileMetadata & {
  resourceUrl: string;
  createdBy: string | null;
  creatorEmail: string | null;
};

export type PatientFileDownload = { url: string };
export type PatientFileRemoval =
  PatientFileMetadata | { permanentlyDeleted: true };

function metadata({
  objectKey: _key,
  purging: _purging,
  sizeBytes,
  ...file
}: PatientFile): PatientFileMetadata {
  return { ...file, sizeBytes: Number(sizeBytes) };
}

const FILE_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

type UploadTarget =
  | {
      id: string;
      patientId: string;
      uploadedById: string;
      type: EPatientFileType;
    }
  | { id: string; patientId: string; existing: PatientFile };
type UploadData = Pick<
  Prisma.PatientFileUncheckedCreateInput,
  'objectKey' | 'originalFileName' | 'contentType' | 'sizeBytes'
>;
type FileObject = Pick<PatientFile, 'id' | 'objectKey'>;

@Injectable()
export class PatientFileService {
  private readonly logger = new Logger(PatientFileService.name);
  private readonly filePrefix: string;

  constructor(
    private readonly db: PrismaService,
    private readonly storage: S3StorageService,
    config: ConfigService,
  ) {
    this.filePrefix =
      config
        .get<string>('S3_PATIENT_FILES_PREFIX')
        ?.trim()
        .replace(/^\/+|\/+$/g, '') || 'patient-files';
  }

  async list(
    patientId: string,
    type?: EPatientFileType,
  ): Promise<PatientFileListItem[]> {
    await this.requirePatient(patientId);
    const files = await this.db.patientFile.findMany({
      where: { patientId, purging: false, ...(type && { type }) },
      include: {
        uploadedBy: { select: { name: true, surname: true, email: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    return files.map(({ uploadedBy, ...file }) => ({
      ...metadata(file),
      resourceUrl: `/api/patients/${encodeURIComponent(patientId)}/files/${encodeURIComponent(file.id)}`,
      createdBy:
        uploadedBy && [uploadedBy.name, uploadedBy.surname].join(' ').trim(),
      creatorEmail: uploadedBy?.email ?? null,
    }));
  }

  async download(patientId: string, id: string): Promise<PatientFileDownload> {
    const file = await this.find(patientId, id);
    return {
      url: await this.storage.createDownloadUrl(
        file.objectKey,
        file.originalFileName,
      ),
    };
  }

  async upload(
    patientId: string,
    actorId: string,
    file: IUploadedDocument,
    name: string,
    contentType: string,
    type: EPatientFileType = EPatientFileType.personal,
  ): Promise<PatientFileMetadata> {
    await this.requirePatient(patientId);
    return this.saveUpload(
      { id: randomUUID(), patientId, type, uploadedById: actorId },
      file,
      name,
      contentType,
    );
  }

  async replace(
    patientId: string,
    id: string,
    file: IUploadedDocument,
    name: string,
    contentType: string,
  ): Promise<PatientFileMetadata> {
    const existing = await this.find(patientId, id);
    this.requireEditable(existing);
    return this.saveUpload(
      { id, patientId, existing },
      file,
      name,
      contentType,
    );
  }

  async rename(
    patientId: string,
    id: string,
    name: string,
  ): Promise<PatientFileMetadata> {
    return this.db.$transaction(async (tx) => {
      const file = await this.lockFile(tx, patientId, id);
      this.requireEditable(file);
      if (extname(file.originalFileName) !== extname(name)) {
        throw new BadRequestException('The file extension cannot be changed');
      }
      if (file.originalFileName === name) return metadata(file);
      return metadata(
        await tx.patientFile.update({
          where: { id },
          data: { originalFileName: name },
        }),
      );
    });
  }

  async restore(patientId: string, id: string): Promise<PatientFileMetadata> {
    return this.db.$transaction(async (tx) => {
      const file = await this.lockFile(tx, patientId, id);
      if (!file.scheduledDeletionAt) return metadata(file);
      return metadata(
        await tx.patientFile.update({
          where: { id },
          data: { scheduledDeletionAt: null },
        }),
      );
    });
  }

  async remove(
    patientId: string,
    id: string,
    actorId: string,
  ): Promise<PatientFileRemoval> {
    const file = await this.db.$transaction(async (tx) => {
      const file = await this.lockFile(tx, patientId, id);
      return tx.patientFile.update({
        where: { id },
        data: file.scheduledDeletionAt
          ? { purging: true }
          : { scheduledDeletionAt: new Date(Date.now() + FILE_RETENTION_MS) },
      });
    });
    if (!file.purging) return metadata(file);
    this.logger.log({
      action: 'permanentDeletionRequested',
      fileId: id,
      actorId,
    });
    await this.purge(file);
    return { permanentlyDeleted: true };
  }

  @Cron('0 3 * * *', { timeZone: 'UTC', waitForCompletion: true })
  async purgeDue(): Promise<void> {
    const cutoff = new Date();
    const due = {
      patientId: { not: null },
      OR: [{ purging: true }, { scheduledDeletionAt: { lte: cutoff } }],
    };
    const files = await this.db.patientFile.findMany({
      where: due,
      select: { id: true, objectKey: true },
    });
    for (const file of files) {
      try {
        const claim = await this.db.patientFile.updateMany({
          where: { id: file.id, ...due },
          data: { purging: true },
        });
        if (claim.count) await this.purge(file);
      } catch (error) {
        this.logger.error('Failed to purge patient file ' + file.id, error);
      }
    }
    await this.deleteUnusedObjects();
  }

  @Cron('0 4 1 * *', { timeZone: 'UTC', waitForCompletion: true })
  async deleteOrphanedPatientFiles(): Promise<void> {
    const files = await this.db.patientFile.findMany({
      where: { patientId: null },
      select: { id: true, objectKey: true },
    });
    await this.deleteOrphanedFiles(files);
  }

  async deleteOrphanedFiles(files: FileObject[]): Promise<void> {
    for (const file of files) {
      try {
        await this.purge(file, { patientId: null });
      } catch (error) {
        this.logger.error(
          'Failed to delete orphaned patient file ' + file.id,
          error,
        );
      }
    }
  }

  private async requirePatient(patientId: string): Promise<void> {
    const patient = await this.db.patient.findUnique({
      where: { id: patientId },
      select: { id: true },
    });

    if (!patient) throw new NotFoundException('Patient not found');
  }

  private async find(patientId: string, id: string): Promise<PatientFile> {
    const file = await this.db.patientFile.findFirst({
      where: { patientId, id, purging: false },
    });
    if (!file) throw new NotFoundException('File not found');
    return file;
  }

  // Serialize edits, restores and deletion claims across server instances.
  private async lockFile(
    tx: Prisma.TransactionClient,
    patientId: string,
    id: string,
  ): Promise<PatientFile> {
    await tx.$queryRaw`SELECT id FROM patient_file WHERE id = ${id} AND "patientId" = ${patientId} FOR UPDATE`;
    const file = await tx.patientFile.findFirst({ where: { id, patientId } });
    if (!file || file.purging) throw new NotFoundException('File not found');
    return file;
  }

  private requireEditable(file: PatientFile): void {
    if (file.scheduledDeletionAt)
      throw new ConflictException('Restore the file before editing');
  }

  private async saveUpload(
    target: UploadTarget,
    file: IUploadedDocument,
    name: string,
    contentType: string,
  ): Promise<PatientFileMetadata> {
    const { id, patientId } = target;
    const fileKey = `${this.filePrefix}/${patientId}/${id}`;
    const objectKey =
      'existing' in target ? `${fileKey}/${randomUUID()}` : fileKey;
    const data: UploadData = {
      objectKey,
      originalFileName: name,
      contentType,
      sizeBytes: BigInt(file.size),
    };

    let saved: PatientFile;
    try {
      await this.storage.putFromDisk(objectKey, file.path, contentType);
      saved =
        'existing' in target
          ? await this.saveReplacement(patientId, target.existing, data)
          : await this.db.patientFile.create({ data: { ...target, ...data } });
    } catch (error) {
      await this.reconcileUpload(objectKey);
      throw error;
    }

    if ('existing' in target)
      await this.deleteUnusedObject(target.existing.objectKey);
    return metadata(saved);
  }

  private saveReplacement(
    patientId: string,
    existing: PatientFile,
    data: UploadData,
  ): Promise<PatientFile> {
    const { id, objectKey } = existing;
    return this.db.$transaction(async (tx) => {
      const current = await this.lockFile(tx, patientId, id);
      this.requireEditable(current);
      if (current.objectKey !== objectKey) {
        throw new ConflictException(
          'The file was replaced while the upload was in progress',
        );
      }

      const saved = await tx.patientFile.update({ where: { id }, data });
      await tx.patientFileObjectCleanup.create({ data: { objectKey } });
      return saved;
    });
  }

  private async reconcileUpload(objectKey: string): Promise<void> {
    try {
      // A failed response can follow a successful commit.
      const current = await this.db.patientFile.findUnique({
        where: { objectKey },
        select: { id: true },
      });
      if (current) return;

      await this.db.patientFileObjectCleanup.upsert({
        where: { objectKey },
        create: { objectKey },
        update: {},
      });
      await this.deleteUnusedObject(objectKey);
    } catch (error) {
      this.logger.error('Failed to reconcile uploaded patient file', error);
    }
  }

  private async deleteUnusedObjects(): Promise<void> {
    const objects = await this.db.patientFileObjectCleanup.findMany();
    for (const { objectKey } of objects) {
      await this.deleteUnusedObject(objectKey);
    }
  }

  private async deleteUnusedObject(objectKey: string): Promise<void> {
    try {
      await this.storage.deleteObject(objectKey);
      await this.db.patientFileObjectCleanup.deleteMany({
        where: { objectKey },
      });
    } catch (error) {
      this.logger.error('Failed to delete unused patient file object', error);
    }
  }

  private async purge(
    file: FileObject,
    where: Prisma.PatientFileWhereInput = { purging: true },
  ): Promise<void> {
    await this.storage.deleteObject(file.objectKey);
    await this.db.patientFile.deleteMany({
      where: { id: file.id, ...where },
    });
  }
}
