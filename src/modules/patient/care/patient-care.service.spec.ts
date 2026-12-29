import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import { PatientCareService } from './patient-care.service.js';

function setup() {
  const patientCare = {
    create: vi.fn(),
    update: vi.fn(),
    findUniqueOrThrow: vi.fn(),
  };
  return {
    patientCare,
    service: new PatientCareService({
      patientCare,
      $transaction: (
        update: (db: { patientCare: typeof patientCare }) => unknown,
      ) => update({ patientCare }),
    } as unknown as PrismaService),
  };
}

describe('PatientCareService', () => {
  it('returns the complete care record on create, get and partial update', async () => {
    const { patientCare, service } = setup();
    const entry = { treatments: ['logo' as const], timesPerMonth: 4 };
    const care = {
      id: 'care',
      patientId: 'p',
      diagnosis: null,
      diagnosisDate: null,
      notes: null,
      treatments: [{ id: 't', patientCareId: 'care', ...entry }],
    };
    const updated = { ...care, notes: 'Follow-up' };
    patientCare.create.mockResolvedValue(care);
    patientCare.findUniqueOrThrow.mockResolvedValue(care);
    patientCare.update.mockResolvedValue(updated);

    await expect(
      service.create('p', { treatments: [entry] }),
    ).resolves.toStrictEqual(care);
    await expect(service.get('p')).resolves.toStrictEqual(care);
    await expect(
      service.update('p', { notes: 'Follow-up' }),
    ).resolves.toStrictEqual(updated);
    expect(patientCare.update.mock.calls[0][0].include).toEqual({
      treatments: { orderBy: { id: 'asc' } },
    });
  });

  it('creates care and its treatments together and includes them on reads', async () => {
    const { patientCare, service } = setup();
    const treatments = [{ treatments: ['logo' as const], timesPerMonth: 4 }];
    await service.create('p', { diagnosisDate: '2024-05-01', treatments });
    const include = { treatments: { orderBy: { id: 'asc' } } };
    expect(patientCare.create).toHaveBeenCalledWith({
      data: {
        diagnosisDate: new Date('2024-05-01'),
        treatments: { create: treatments },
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

  it('replaces all treatments with the supplied list', async () => {
    const { patientCare, service } = setup();
    const treatments = [{ treatments: ['logo' as const], timesPerMonth: 20 }];
    await service.update('p', { treatments });
    expect(patientCare.update.mock.calls[0][0]).toMatchObject({
      where: { patientId: 'p' },
      data: { treatments: { deleteMany: {}, create: treatments } },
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
