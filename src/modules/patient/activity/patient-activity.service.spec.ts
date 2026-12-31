import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import { PatientActivityService } from './patient-activity.service.js';

const classInfo = { class: '2A', schoolYear: '2024-2025' };

function setup() {
  const patientActivity = {
    create: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    update: vi.fn(),
  };
  const prisma = {
    patientActivity,
    $transaction: vi.fn((work) => work({ patientActivity })),
  };
  return {
    patientActivity,
    service: new PatientActivityService(prisma as unknown as PrismaService),
  };
}

describe('PatientActivityService', () => {
  it('requires a school and class before creating a student activity', () => {
    const { service, patientActivity } = setup();
    expect(() =>
      service.create('p', { activity: 'student', schoolId: 's' }),
    ).toThrow(BadRequestException);
    expect(() =>
      service.create('p', { activity: 'student', classInfo }),
    ).toThrow(BadRequestException);
    expect(patientActivity.create).not.toHaveBeenCalled();
  });

  it('ignores class info when creating a non-student activity', async () => {
    const { service, patientActivity } = setup();
    await service.create('p', { activity: 'work', classInfo });
    expect(
      patientActivity.create.mock.calls[0][0].data.classInfo,
    ).toBeUndefined();
  });

  it('creates the class when an existing activity becomes student', async () => {
    const { service, patientActivity } = setup();
    patientActivity.findUniqueOrThrow.mockResolvedValue({
      activity: 'none',
      classInfo: null,
    });
    patientActivity.update.mockResolvedValue({
      activity: 'student',
      schoolId: 's',
      classInfo,
    });
    await service.update('p', {
      activity: 'student',
      schoolId: 's',
      classInfo,
    });
    expect(patientActivity.update).toHaveBeenCalledWith({
      where: { patientId: 'p' },
      include: { classInfo: true },
      data: {
        activity: 'student',
        schoolId: 's',
        classInfo: {
          create: {
            class: '2A',
            section: null,
            schoolYear: classInfo.schoolYear,
          },
        },
      },
    });
  });

  it('patches just the supplied class fields, including records without a stored school year', async () => {
    const { service, patientActivity } = setup();
    const current = {
      activity: 'student',
      schoolId: 's',
      classInfo: { ...classInfo, schoolYear: null },
    };
    patientActivity.findUniqueOrThrow.mockResolvedValue(current);
    patientActivity.update.mockResolvedValue(current);
    await service.update('p', { classInfo: { section: ' B ' } });
    expect(
      patientActivity.update.mock.calls[0][0].data.classInfo,
    ).toStrictEqual({
      update: { class: undefined, schoolYear: undefined, section: 'B' },
    });
  });

  it.each(['work', 'none'] as const)(
    'deletes the class when changing to %s',
    async (activity) => {
      const { service, patientActivity } = setup();
      patientActivity.findUniqueOrThrow.mockResolvedValue({
        activity: 'student',
        classInfo,
      });
      patientActivity.update.mockResolvedValue({ activity, classInfo: null });
      await service.update('p', { activity });
      expect(patientActivity.update.mock.calls[0][0].data.classInfo).toEqual({
        delete: true,
      });
    },
  );

  it('rejects clearing the class while the patient is still a student', async () => {
    const { service, patientActivity } = setup();
    patientActivity.findUniqueOrThrow.mockResolvedValue({
      activity: 'student',
      classInfo,
    });
    patientActivity.update.mockResolvedValue({
      activity: 'student',
      schoolId: 's',
      classInfo: null,
    });
    await expect(service.update('p', { classInfo: null })).rejects.toThrow(
      BadRequestException,
    );
  });
});
