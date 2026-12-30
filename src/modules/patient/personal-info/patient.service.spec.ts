import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import type { PatientLifecycleService } from '../lifecycle/patient-lifecycle.service.js';
import { PatientService } from './patient.service.js';

describe('PatientService', () => {
  const patientLifecycleService = {} as PatientLifecycleService;

  it('associates a new patient with the session user and stores a date', async () => {
    const payload = {
      name: 'Test',
      surname: 'Patient',
      birthPlace: 'Rome',
      birthday: '2000-01-01',
      residentPlace: 'Milan',
      residentAddress: 'A',
      livingAddress: 'B',
      fiscalCode: 'ABC',
    };
    const create = vi.fn().mockResolvedValue({ id: 'p' });
    const service = new PatientService(
      { patient: { create } } as unknown as PrismaService,
      patientLifecycleService,
    );
    await expect(service.createPatient(payload, 'u')).resolves.toEqual({
      id: 'p',
    });
    expect(create).toHaveBeenCalledWith({
      data: { ...payload, userId: 'u', birthday: new Date(payload.birthday) },
    });
  });

  it('uses the same personal-info selection for a read and a partial update', async () => {
    const patient = { findUniqueOrThrow: vi.fn(), update: vi.fn() };
    const service = new PatientService(
      { patient } as unknown as PrismaService,
      patientLifecycleService,
    );
    await service.getPatientPersonalInfo('p');
    await service.updatePatient('p', { residentPlace: 'Rome' });
    const select = patient.findUniqueOrThrow.mock.calls[0][0].select;
    expect(select).toMatchObject({
      name: true,
      surname: true,
      fiscalCode: true,
      residentPlace: true,
    });
    expect(select).not.toHaveProperty('contacts');
    expect(patient.update).toHaveBeenCalledWith({
      where: { id: 'p' },
      data: { residentPlace: 'Rome', birthday: undefined },
      select,
    });
  });
});
