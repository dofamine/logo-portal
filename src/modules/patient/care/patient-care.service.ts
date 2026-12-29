import type { PatientCare, Prisma } from '../../../generated/prisma/client.js';
import {
  EWeekDayIndex as DatabaseWeekDay,
  Role,
} from '../../../generated/prisma/enums.js';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import { EWeekDayIndex } from '../../../shared/week-day-index.js';
import { patientQuery } from '../patient-query.js';
import { PatientCareDto } from './patient-care.dto.js';
import type { PatientTreatmentDto } from './patient-treatment.dto.js';

const includeTreatments = {
  treatments: {
    orderBy: { id: 'asc' },
    select: {
      id: true,
      patientCareId: true,
      treatment: true,
      frequency: true,
      therapists: { select: { id: true }, orderBy: { id: 'asc' } },
    },
  },
} satisfies Prisma.PatientCareInclude;

const therapistFields = {
  id: true,
  name: true,
  surname: true,
  email: true,
} satisfies Prisma.UserSelect;

type TCareRecord = Prisma.PatientCareGetPayload<{
  include: typeof includeTreatments;
}>;
export type TTherapistOption = Prisma.UserGetPayload<{
  select: typeof therapistFields;
}>;
type TTreatmentRecord = Omit<
  TCareRecord['treatments'][number],
  'frequency' | 'therapists'
> & {
  frequency: EWeekDayIndex[];
  therapistIds: string[];
};
export type TCareWithTreatments = Omit<TCareRecord, 'treatments'> & {
  treatments: TTreatmentRecord[];
};

function getCareData({
  diagnosisDate,
  ...data
}: Omit<PatientCareDto, 'treatments'>): Pick<
  Partial<PatientCare>,
  'diagnosis' | 'diagnosisDate' | 'notes'
> {
  return {
    ...data,
    diagnosisDate:
      diagnosisDate == null ? diagnosisDate : new Date(diagnosisDate),
  };
}

function getTreatmentData({
  treatment,
  frequency,
  therapistIds = [],
}: PatientTreatmentDto): Prisma.TreatmentCreateWithoutPatientCareInput {
  return {
    treatment,
    frequency: [...frequency]
      .sort((a, b) => a - b)
      .map(
        (day) =>
          DatabaseWeekDay[EWeekDayIndex[day] as keyof typeof EWeekDayIndex],
      ),
    therapists: therapistIds.length
      ? { connect: therapistIds.map((id) => ({ id, role: Role.therapist })) }
      : undefined,
  };
}

function getCareResponse({
  treatments,
  ...care
}: TCareRecord): TCareWithTreatments {
  return {
    ...care,
    treatments: treatments.map(({ frequency, therapists, ...row }) => ({
      ...row,
      frequency: frequency.map((day) => EWeekDayIndex[day]),
      therapistIds: therapists.map(({ id }) => id),
    })),
  };
}

@Injectable()
export class PatientCareService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    patientId: string,
    { treatments, ...payload }: PatientCareDto,
  ): Promise<TCareWithTreatments> {
    const care = await patientQuery(
      this.prisma.patientCare.create({
        data: {
          ...getCareData(payload),
          treatments: treatments
            ? { create: treatments.map(getTreatmentData) }
            : undefined,
          patient: { connect: { id: patientId } },
        },
        include: includeTreatments,
      }),
      'Patient or therapist',
      'Patient already has a care record',
    );
    return getCareResponse(care);
  }

  async get(patientId: string): Promise<TCareWithTreatments> {
    const care = await patientQuery(
      this.prisma.patientCare.findUniqueOrThrow({
        where: { patientId },
        include: includeTreatments,
      }),
      'Care record',
    );
    return getCareResponse(care);
  }

  getTherapists(patientId: string): Promise<TTherapistOption[]> {
    return this.prisma.user.findMany({
      where: {
        role: Role.therapist,
        OR: [
          { deactivatedAt: null },
          { assignedTreatments: { some: { patientCare: { patientId } } } },
        ],
      },
      orderBy: [{ surname: 'asc' }, { name: 'asc' }, { id: 'asc' }],
      select: therapistFields,
    });
  }

  async update(
    patientId: string,
    { treatments, ...payload }: PatientCareDto,
  ): Promise<TCareWithTreatments> {
    const update = (db: Prisma.TransactionClient): Promise<TCareRecord> =>
      db.patientCare.update({
        where: { patientId },
        data: {
          ...getCareData(payload),
          treatments:
            treatments === undefined
              ? undefined
              : {
                  deleteMany: {},
                  create: (treatments ?? []).map(getTreatmentData),
                },
        },
        include: includeTreatments,
      });

    const care = await patientQuery(
      treatments === undefined
        ? update(this.prisma)
        : this.prisma.$transaction(update, { isolationLevel: 'Serializable' }),
      treatments?.some((row) => row.therapistIds?.length)
        ? 'Care record or therapist'
        : 'Care record',
    );
    return getCareResponse(care);
  }

  async remove(patientId: string): Promise<void> {
    await patientQuery(
      this.prisma.patientCare.delete({ where: { patientId } }),
      'Care record',
    );
  }
}
