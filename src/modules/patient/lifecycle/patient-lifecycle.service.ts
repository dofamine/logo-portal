import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import type { Patient, Prisma } from '../../../generated/prisma/client.js';
import { EPatientStatus } from '../../../generated/prisma/enums.js';
import { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import { capturePatientYears } from '../patient-reporting-snapshot.js';
import { PatientFileService } from '../files/patient-file.service.js';
import { patientQuery } from '../patient-query.js';
import {
  type PatientPersonalInfo,
  personalInfoSelect,
} from '../patient-personal-info.js';

@Injectable()
export class PatientLifecycleService {
  private readonly logger = new Logger(PatientLifecycleService.name);

  constructor(
    private readonly prismaService: PrismaService,
    private readonly patientFileService: PatientFileService,
  ) {}

  async removePatient(id: string): Promise<void> {
    await this.deletePatient({ id });
  }

  @Cron('0 2 1 * *', { timeZone: 'UTC', waitForCompletion: true })
  async deleteScheduledPatients(): Promise<void> {
    const due = {
      status: EPatientStatus.deactivated,
      scheduledDeletionAt: { lte: new Date() },
    };
    const patients = await this.prismaService.patient.findMany({
      where: due,
      select: { id: true },
    });
    for (const { id } of patients) {
      await this.deleteScheduledPatient({ id, ...due });
    }
  }

  updatePatientStatus(
    id: string,
    status: EPatientStatus,
    personalInfo: Prisma.PatientUpdateInput,
  ): Promise<PatientPersonalInfo> {
    return this.prismaService.$transaction(async (prisma) => {
      await this.lockPatient(prisma, id);
      const current = await prisma.patient.findUniqueOrThrow({
        where: { id },
        select: {
          status: true,
          deactivatedAt: true,
          scheduledDeletionAt: true,
        },
      });
      const now = new Date();

      return prisma.patient.update({
        where: { id },
        data: {
          ...personalInfo,
          status,
          deactivatedAt:
            status === EPatientStatus.deactivated && current.status !== status
              ? now
              : current.deactivatedAt,
          scheduledDeletionAt: this.getPatientDeletionDate(
            status,
            current,
            now,
          ),
        },
        select: personalInfoSelect,
      });
    });
  }

  private getPatientDeletionDate(
    status: EPatientStatus,
    current: Pick<Patient, 'status' | 'scheduledDeletionAt'>,
    now: Date,
  ): Date | null {
    if (status !== EPatientStatus.deactivated) return null;
    if (current.status === status && current.scheduledDeletionAt)
      return current.scheduledDeletionAt;

    const date = new Date(now);
    const month = date.getUTCMonth();
    date.setUTCFullYear(date.getUTCFullYear() + 10);
    if (date.getUTCMonth() !== month) date.setUTCDate(0);
    return date;
  }

  private async deleteScheduledPatient(
    where: Prisma.PatientWhereUniqueInput & { id: string },
  ): Promise<void> {
    try {
      await this.deletePatient(where);
    } catch (error) {
      if (error instanceof NotFoundException) return;
      this.logger.error(
        'Failed to delete scheduled patient ' + where.id,
        error,
      );
    }
  }

  private async deletePatient(
    where: Prisma.PatientWhereUniqueInput & { id: string },
  ): Promise<void> {
    const { id } = where;
    const files = await patientQuery(
      this.prismaService.$transaction(async (prisma) => {
        await this.lockPatient(prisma, id);
        // Keep the object keys stable until the foreign key detaches the files.
        const files = await prisma.$queryRaw<
          { id: string; objectKey: string }[]
        >`
          SELECT id, object_key AS "objectKey"
          FROM patient_file WHERE "patientId" = ${id} FOR UPDATE`;
        await prisma.patient.delete({ where, select: { id: true } });
        return files;
      }),
      'Patient',
    );
    await this.patientFileService.deleteOrphanedFiles(files);
  }

  private async lockPatient(
    prisma: Prisma.TransactionClient,
    id: string,
  ): Promise<void> {
    await capturePatientYears(prisma);
    await prisma.$queryRaw`SELECT id FROM patient WHERE id = ${id} FOR UPDATE`;
  }
}
