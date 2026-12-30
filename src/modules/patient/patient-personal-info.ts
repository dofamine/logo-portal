import type { Prisma } from '../../generated/prisma/client.js';

export const personalInfoSelect = {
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

export type PatientPersonalInfo = Prisma.PatientGetPayload<{
  select: typeof personalInfoSelect;
}>;
