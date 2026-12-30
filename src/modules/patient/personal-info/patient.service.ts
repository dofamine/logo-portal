import type { Patient, Prisma } from '../../../generated/prisma/client.js';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import type { ETreatment } from '../../../generated/prisma/enums.js';
import { PatientLifecycleService } from '../lifecycle/patient-lifecycle.service.js';
import {
  type PatientPersonalInfo,
  personalInfoSelect,
} from '../patient-personal-info.js';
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
  constructor(
    private readonly prismaService: PrismaService,
    private readonly patientLifecycleService: PatientLifecycleService,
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
              select: { treatment: true },
            },
          },
        },
      },
    });

    return patients.map(({ care, ...patient }) => ({
      ...patient,
      treatments: [
        ...new Set(care?.treatments.map(({ treatment }) => treatment)),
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
      ? this.patientLifecycleService.updatePatientStatus(
          id,
          status,
          personalInfo,
        )
      : this.prismaService.patient.update({
          where: { id },
          data: personalInfo,
          select: personalInfoSelect,
        });

    return patientQuery(query, 'Patient', 'Fiscal code is already in use');
  }

  removePatient(id: string): Promise<void> {
    return this.patientLifecycleService.removePatient(id);
  }
}
