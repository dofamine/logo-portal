import type { Patient, Prisma } from '../../../generated/prisma/client.js';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import {
  EPatientStatus,
  type ETreatment,
} from '../../../generated/prisma/enums.js';
import { PatientFileService } from '../files/patient-file.service.js';
import { patientQuery } from '../patient-query.js';
import { UpdatePatientDto } from './update-patient.dto.js';
import { CreatePatientDto } from './create-patient.dto.js';
import type { ListPatientsDto } from './list-patients.dto.js';
import {
  getPatientListFilter,
  getPatientListOrder,
} from './patient-list-query.js';

const patientPageSize = 30;
const creatorSelect = {
  id: true,
  name: true,
  surname: true,
  email: true,
} as const;

const personalInfoSelect = {
  name: true,
  surname: true,
  birthday: true,
  birthPlace: true,
  residentPlace: true,
  residentAddress: true,
  livingAddress: true,
  fiscalCode: true,
  email: true,
  notes: true,
  phoneNumber: true,
  whatsappNumber: true,
  createdAt: true,
  updatedAt: true,
  status: true,
  createdBy: {
    select: {
      id: true,
      email: true,
      name: true,
      surname: true,
      birthday: true,
    },
  },
} satisfies Prisma.PatientSelect;

const previewSelect = {
  createdBy: { select: creatorSelect },
  id: true,
  name: true,
  surname: true,
  fiscalCode: true,
  email: true,
  birthday: true,
  status: true,
  createdAt: true,
  scheduledDeletionAt: true,
} satisfies Prisma.PatientSelect;

type PatientPreview = Prisma.PatientGetPayload<{
  select: typeof previewSelect;
}>;
type PatientPersonalInfo = Prisma.PatientGetPayload<{
  select: typeof personalInfoSelect;
}>;

export interface IPatientPreviewPage {
  patients: (PatientPreview & { preferred: boolean })[];
  nextCursor: string | null;
  creators?: Prisma.UserGetPayload<{ select: typeof creatorSelect }>[];
}

export type TPreferredPatient = Pick<
  Patient,
  'id' | 'name' | 'surname' | 'birthday'
> & {
  treatments: ETreatment[];
};

@Injectable()
export class PatientService {
  private readonly logger = new Logger(PatientService.name);

  constructor(
    private readonly prismaService: PrismaService,
    private readonly patientFileService: PatientFileService,
  ) {}

  createPatient(
    { birthday, ...data }: CreatePatientDto,
    userId: string,
  ): Promise<Patient> {
    return patientQuery(
      this.prismaService.patient.create({
        data: { ...data, userId, birthday: new Date(birthday) },
      }),
      'Patient',
      'Fiscal code is already in use',
    );
  }

  async getPatientsPreview(
    query: ListPatientsDto,
    userId: string,
  ): Promise<IPatientPreviewPage> {
    const patients = this.prismaService.patient.findMany({
      where: getPatientListFilter(query),
      orderBy: getPatientListOrder(query),
      take: patientPageSize + 1,
      ...(query.cursor && { cursor: { id: query.cursor }, skip: 1 }),
      select: {
        ...previewSelect,
        preferredBy: { where: { userId }, select: { userId: true } },
      },
    });
    const [rows, creators] = await Promise.all([
      patients,
      query.cursor
        ? undefined
        : this.prismaService.user.findMany({
            where: { patients: { some: {} } },
            select: creatorSelect,
          }),
    ]);

    return {
      patients: rows
        .slice(0, patientPageSize)
        .map(({ preferredBy, ...patient }) => ({
          ...patient,
          preferred: preferredBy.length > 0,
        })),
      nextCursor:
        rows.length > patientPageSize ? rows[patientPageSize - 1].id : null,
      ...(creators && { creators }),
    };
  }

  async getPreferredPatients(userId: string): Promise<TPreferredPatient[]> {
    const patients = await this.prismaService.patient.findMany({
      where: { preferredBy: { some: { userId } } },
      orderBy: getPatientListOrder({}),
      select: {
        id: true,
        name: true,
        surname: true,
        birthday: true,
        care: {
          select: {
            treatments: {
              orderBy: { id: 'asc' },
              select: { treatments: true },
            },
          },
        },
      },
    });

    return patients.map(({ care, ...patient }) => ({
      ...patient,
      treatments: [
        ...new Set(care?.treatments.flatMap((group) => group.treatments)),
      ],
    }));
  }

  async setPatientPreference(
    id: string,
    userId: string,
    preferred: boolean,
  ): Promise<void> {
    const preference = { userId, patientId: id };
    const update = preferred
      ? this.prismaService.patientPreference.createMany({
          data: preference,
          skipDuplicates: true,
        })
      : this.prismaService.patientPreference.deleteMany({ where: preference });
    await patientQuery(update, 'Patient');
  }

  getPatientPersonalInfo(id: string): Promise<PatientPersonalInfo> {
    return patientQuery(
      this.prismaService.patient.findUniqueOrThrow({
        where: { id },
        select: personalInfoSelect,
      }),
      'Patient',
    );
  }

  updatePatient(
    id: string,
    { birthday, status, ...data }: UpdatePatientDto,
  ): Promise<PatientPersonalInfo> {
    const personalInfo = { ...data, birthday: birthday && new Date(birthday) };
    const query = status
      ? this.updatePatientStatus(id, status, personalInfo)
      : this.prismaService.patient.update({
          where: { id },
          data: personalInfo,
          select: personalInfoSelect,
        });

    return patientQuery(query, 'Patient', 'Fiscal code is already in use');
  }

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

  private updatePatientStatus(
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
    await prisma.$queryRaw`SELECT capture_patient_years()`;
    await prisma.$queryRaw`SELECT id FROM patient WHERE id = ${id} FOR UPDATE`;
  }
}
