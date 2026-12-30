import type {
  PatientContact,
  Prisma,
} from '../../../generated/prisma/client.js';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import {
  CreatePatientContactDto,
  UpdateContactDto,
} from './create-patient-contact.dto.js';
import { patientQuery } from '../patient-query.js';

export const patientContactListSelection = {
  contacts: {
    orderBy: [{ createdAt: 'asc' as const }, { id: 'asc' as const }],
  },
};

function contactData({
  birthday,
  email,
  fiscalCode,
  ...data
}: CreatePatientContactDto): Prisma.PatientContactCreateWithoutPatientInput {
  return {
    ...data,
    birthday: new Date(birthday),
    email: email?.toLowerCase() ?? '',
    fiscalCode: fiscalCode || null,
  };
}

@Injectable()
export class PatientContactService {
  constructor(private readonly prisma: PrismaService) {}

  async list(patientId: string): Promise<PatientContact[]> {
    const patient = await patientQuery(
      this.prisma.patient.findUniqueOrThrow({
        where: { id: patientId },
        select: patientContactListSelection,
      }),
      'Patient',
    );
    return patient.contacts;
  }

  get(patientId: string, id: string): Promise<PatientContact> {
    return patientQuery(
      this.prisma.patientContact.findUniqueOrThrow({
        where: { id, patientId },
      }),
      'Contact',
    );
  }

  async create(
    patientId: string,
    payload: CreatePatientContactDto,
  ): Promise<PatientContact[]> {
    const patient = await patientQuery(
      this.prisma.patient.update({
        where: { id: patientId },
        data: { contacts: { create: contactData(payload) } },
        select: patientContactListSelection,
      }),
      'Patient',
    );
    return patient.contacts;
  }

  update(
    patientId: string,
    id: string,
    { birthday, email, fiscalCode, ...data }: UpdateContactDto,
  ): Promise<PatientContact> {
    return patientQuery(
      this.prisma.patientContact.update({
        where: { id, patientId },
        data: {
          ...data,
          birthday: birthday && new Date(birthday),
          email: email?.toLowerCase(),
          fiscalCode: fiscalCode === '' ? null : fiscalCode,
        },
      }),
      'Contact',
    );
  }

  async remove(patientId: string, id: string): Promise<PatientContact[]> {
    const patient = await patientQuery(
      this.prisma.patient.update({
        where: { id: patientId },
        data: { contacts: { delete: { id } } },
        select: patientContactListSelection,
      }),
      'Patient or contact',
    );
    return patient.contacts;
  }
}
