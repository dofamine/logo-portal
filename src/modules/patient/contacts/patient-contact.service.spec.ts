import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import {
  CreatePatientContactDto,
  UpdateContactDto,
} from './create-patient-contact.dto.js';
import { PatientContactService } from './patient-contact.service.js';

describe('PatientContactService', () => {
  it.each([
    { email: 'TEST@example.org', storedEmail: 'test@example.org' },
    { email: '', storedEmail: '' },
    { email: undefined, storedEmail: '' },
  ])(
    'normalizes new contact data with email $email',
    async ({ email, storedEmail }) => {
      const payload = {
        name: 'Test',
        surname: 'Contact',
        ...(email === undefined ? {} : { email }),
        fiscalCode: '',
        birthday: '1980-01-01',
        birthPlace: 'Rome',
        residentPlace: 'Milan',
        livingAddress: 'Via Roma 1',
        phoneNumber: '12345678',
        profession: 'teacher',
        relation: 'parent',
      };
      const contacts = [{ id: 'c' }];
      const update = vi.fn().mockResolvedValue({ contacts });
      const service = new PatientContactService({
        patient: { update },
      } as unknown as PrismaService);
      const dto = plainToInstance(CreatePatientContactDto, payload);
      expect(await validate(dto)).toEqual([]);
      await expect(service.create('p', dto)).resolves.toEqual(contacts);
      expect(update.mock.calls[0][0]).toMatchObject({
        where: { id: 'p' },
        data: {
          contacts: {
            create: {
              ...payload,
              email: storedEmail,
              fiscalCode: null,
              birthday: new Date(payload.birthday),
            },
          },
        },
      });
    },
  );

  it('clears an email when an update provides a blank value', async () => {
    const update = vi.fn();
    const service = new PatientContactService({
      patientContact: { update },
    } as unknown as PrismaService);
    const dto = plainToInstance(UpdateContactDto, { email: '  ' });

    expect(await validate(dto)).toEqual([]);
    await service.update('p', 'c', dto);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ email: '' }) }),
    );
    expect(
      await validate(plainToInstance(UpdateContactDto, { email: 'invalid' })),
    ).toEqual([expect.objectContaining({ property: 'email' })]);
  });

  it('scopes contact lookup, update and deletion to the given patient', async () => {
    const patientContact = { findUniqueOrThrow: vi.fn(), update: vi.fn() };
    const patient = { update: vi.fn().mockResolvedValue({ contacts: [] }) };
    const service = new PatientContactService({
      patient,
      patientContact,
    } as unknown as PrismaService);
    const where = { id: 'c', patientId: 'p' };
    await service.get('p', 'c');
    expect(patientContact.findUniqueOrThrow).toHaveBeenCalledWith({ where });
    await service.update('p', 'c', {
      residentPlace: 'Rome',
      livingAddress: 'Via Roma 2',
    });
    expect(patientContact.update.mock.calls[0][0]).toMatchObject({
      where,
      data: { residentPlace: 'Rome', livingAddress: 'Via Roma 2' },
    });
    await expect(service.remove('p', 'c')).resolves.toEqual([]);
    expect(patient.update.mock.calls[0][0]).toMatchObject({
      where: { id: 'p' },
      data: { contacts: { delete: { id: 'c' } } },
    });
  });
});
