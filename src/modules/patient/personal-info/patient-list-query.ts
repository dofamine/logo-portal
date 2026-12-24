import type { Prisma } from '../../../generated/prisma/client.js';
import type { ListPatientsDto } from './list-patients.dto.js';

export function getPatientListFilter(
  query: ListPatientsDto,
): Prisma.PatientWhereInput {
  const terms = query.search?.trim().split(/\s+/).filter(Boolean) ?? [];
  return {
    ...(query.statuses?.length && { status: { in: query.statuses } }),
    ...(query.creatorIds?.length && { userId: { in: query.creatorIds } }),
    AND: terms.map((term) => {
      const text = {
        contains: term.replace(/[\\%_]/g, '\\$&'),
        mode: 'insensitive',
      } as const;
      return {
        OR: [
          { name: text },
          { surname: text },
          { fiscalCode: text },
          { email: text },
        ],
      };
    }),
  };
}

export function getPatientListOrder(
  query: ListPatientsDto,
): Prisma.PatientOrderByWithRelationInput[] {
  const order = query.sortOrder ?? 'asc';
  const sortField = query.sortField ?? 'displayName';
  switch (sortField) {
    case 'displayName':
      return [{ surname: order }, { name: order }, { id: order }];
    case 'ageInMonths':
      return [{ birthday: order === 'asc' ? 'desc' : 'asc' }, { id: order }];
    default:
      return [{ [sortField]: order }, { id: order }];
  }
}
