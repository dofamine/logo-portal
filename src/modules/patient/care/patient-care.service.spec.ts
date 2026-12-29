import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import { EWeekDayIndex } from '../../../shared/week-day-index.js';
import { PatientCareDto } from './patient-care.dto.js';
import { PatientCareService } from './patient-care.service.js';

function setup() {
  const patientCare = {
    create: vi.fn().mockResolvedValue({ treatments: [] }),
    update: vi.fn().mockResolvedValue({ treatments: [] }),
    findUniqueOrThrow: vi.fn().mockResolvedValue({ treatments: [] }),
  };
  const user = { findMany: vi.fn().mockResolvedValue([]) };
  return {
    patientCare,
    user,
    service: new PatientCareService({
      patientCare,
      user,
      $transaction: (
        update: (db: { patientCare: typeof patientCare }) => unknown,
      ) => update({ patientCare }),
    } as unknown as PrismaService),
  };
}

const treatment = {
  treatment: 'logo' as const,
  frequency: [EWeekDayIndex.monday, EWeekDayIndex.sunday],
};
const treatmentData = {
  treatment: 'logo',
  frequency: ['monday', 'sunday'],
  therapists: undefined,
};

describe('PatientCareService', () => {
  it('returns the complete care record on create, get and partial update', async () => {
    const { patientCare, service } = setup();
    const care = {
      id: 'care',
      patientId: 'p',
      diagnosis: null,
      diagnosisDate: null,
      notes: null,
      treatments: [
        {
          id: 't',
          patientCareId: 'care',
          ...treatment,
          therapistIds: ['therapist-1'],
        },
      ],
    };
    const updated = { ...care, notes: 'Follow-up' };
    const storedTreatments = [
      {
        id: 't',
        patientCareId: 'care',
        ...treatmentData,
        therapists: [{ id: 'therapist-1' }],
      },
    ];
    patientCare.create.mockResolvedValue({
      ...care,
      treatments: storedTreatments,
    });
    patientCare.findUniqueOrThrow.mockResolvedValue({
      ...care,
      treatments: storedTreatments,
    });
    patientCare.update.mockResolvedValue({
      ...updated,
      treatments: storedTreatments,
    });

    await expect(
      service.create('p', { treatments: [treatment] }),
    ).resolves.toStrictEqual(care);
    await expect(service.get('p')).resolves.toStrictEqual(care);
    await expect(
      service.update('p', { notes: 'Follow-up' }),
    ).resolves.toStrictEqual(updated);
    expect(
      patientCare.update.mock.calls[0][0].include.treatments.select.therapists,
    ).toMatchObject({ select: { id: true } });
  });

  it('creates care and its treatments together and includes them on reads', async () => {
    const { patientCare, service } = setup();
    const treatments = [{ ...treatment, therapistIds: ['coordinator-1'] }];
    await service.create('p', { diagnosisDate: '2024-05-01', treatments });
    const include = patientCare.create.mock.calls[0][0].include;
    expect(patientCare.create).toHaveBeenCalledWith({
      data: {
        diagnosisDate: new Date('2024-05-01'),
        treatments: {
          create: [
            {
              ...treatmentData,
              therapists: {
                connect: [{ id: 'coordinator-1' }],
              },
            },
          ],
        },
        patient: { connect: { id: 'p' } },
      },
      include,
    });
    await service.get('p');
    expect(patientCare.findUniqueOrThrow).toHaveBeenCalledWith({
      where: { patientId: 'p' },
      include,
    });
  });

  it('looks up active users across roles and includes existing inactive assignments', async () => {
    const { user, service } = setup();

    await service.getTherapists('p');

    expect(user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { deactivatedAt: null },
            {
              assignedTreatments: { some: { patientCare: { patientId: 'p' } } },
            },
          ],
        },
        select: expect.objectContaining({ deactivatedAt: true }),
      }),
    );
  });

  it('replaces all treatments with the supplied list', async () => {
    const { patientCare, service } = setup();
    const treatments = [treatment];
    await service.update('p', { treatments });
    expect(patientCare.update.mock.calls[0][0]).toMatchObject({
      where: { patientId: 'p' },
      data: { treatments: { deleteMany: {}, create: [treatmentData] } },
    });
  });

  it('preserves treatments when omitted', async () => {
    const { patientCare, service } = setup();
    await service.update('p', { diagnosisDate: null });
    expect(patientCare.update.mock.calls[0][0].data.diagnosisDate).toBeNull();
    expect(patientCare.update.mock.calls[0][0].data.treatments).toBeUndefined();
  });

  it.each([{ treatments: null }, { treatments: [] }])(
    'clears treatments with %j',
    async ({ treatments }) => {
      const { patientCare, service } = setup();
      await service.update('p', { treatments });
      expect(patientCare.update.mock.calls[0][0].data.treatments).toEqual({
        deleteMany: {},
        create: [],
      });
    },
  );
});

describe('PatientCareDto treatment validation', () => {
  const pipe = new ValidationPipe({ whitelist: true, transform: true });

  it.each(
    [[], [0], [8], ['1'], ['monday'], [1, 1], [1.5]].map((frequency) => ({
      frequency,
    })),
  )('rejects invalid weekday selection %j', async ({ frequency }) => {
    await expect(
      pipe.transform(
        { treatments: [{ treatment: 'logo', frequency }] },
        { type: 'body', metatype: PatientCareDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('accepts a single treatment with valid numeric weekdays and no therapist IDs', async () => {
    const input = {
      treatments: [{ treatment: 'logo', frequency: [1, 6, 7] }],
    };
    await expect(
      pipe.transform(input, {
        type: 'body',
        metatype: PatientCareDto,
      }),
    ).resolves.toMatchObject(input);
  });
});
