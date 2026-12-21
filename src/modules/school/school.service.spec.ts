import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import { SchoolService } from './school.service.js';
import { CreateSchoolDto } from './dto/create-school.dto.js';
import { GetSchoolsDto } from './dto/get-schools.dto.js';
import { UpdateActivityDto } from '../patient/activity/patient-activity.dto.js';

const payload = {
  name: 'Central School',
  phoneNumber: '39-1234567890',
  email: 'office@example.com',
  notes: '',
  address: 'School street 42',
  plesso: 'Main campus',
};

describe('SchoolService', () => {
  const prisma = {
    school: { create: vi.fn(), findMany: vi.fn(), findUnique: vi.fn() },
  };
  let service: SchoolService;
  beforeEach(() => {
    vi.resetAllMocks();
    service = new SchoolService(prisma as unknown as PrismaService);
  });

  it('creates a school with its contact details', async () => {
    await service.create(payload);
    expect(prisma.school.create).toHaveBeenCalledWith({
      data: payload,
    });
  });

  it('also creates a standalone school with optional fields empty', async () => {
    await service.create({
      name: payload.name,
      phoneNumber: payload.phoneNumber,
      address: payload.address,
      plesso: payload.plesso,
    });
    expect(prisma.school.create).toHaveBeenCalledWith({
      data: { ...payload, email: '' },
    });
  });

  it('searches all terms across name, email and phone', async () => {
    prisma.school.findMany.mockResolvedValue([
      { id: 'a' },
      { id: 'b' },
      { id: 'c' },
    ]);
    const schools = await service.findAll({ search: 'Central 42' });
    expect(schools).toEqual([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
    const query = prisma.school.findMany.mock.calls[0][0];
    expect(query.orderBy).toEqual([{ name: 'asc' }, { id: 'asc' }]);
    expect(query.where.AND[1].OR).toEqual([
      { name: { contains: '42', mode: 'insensitive' } },
      { email: { contains: '42', mode: 'insensitive' } },
      { phoneNumber: { contains: '42', mode: 'insensitive' } },
    ]);
    expect(query.where.AND[0].OR).toHaveLength(3);
  });

  it('searches long phone numbers as text', async () => {
    prisma.school.findMany.mockResolvedValue([]);
    await service.findAll({ search: '391234567890' });
    expect(
      prisma.school.findMany.mock.calls[0][0].where.AND[0].OR,
    ).toContainEqual({
      phoneNumber: { contains: '391234567890', mode: 'insensitive' },
    });
  });

  it('returns an empty list when there are no schools', async () => {
    prisma.school.findMany.mockResolvedValue([]);
    expect(await service.findAll({})).toEqual([]);
  });

  it('returns 404 for a missing school', async () => {
    prisma.school.findUnique.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('loads school details by ID', async () => {
    const school = { id: 'school-a', ...payload };
    prisma.school.findUnique.mockResolvedValue(school);

    expect(await service.findOne(school.id)).toEqual(school);
    expect(prisma.school.findUnique).toHaveBeenCalledWith({ where: { id: school.id } });
  });
});

describe('School API validation', () => {
  it('normalizes school name and email', async () => {
    const dto = plainToInstance(CreateSchoolDto, {
      ...payload,
      name: ' Central School ',
      email: ' OFFICE@EXAMPLE.COM ',
    });
    expect(await validate(dto)).toEqual([]);
    expect(dto.name).toBe('Central School');
    expect(dto.email).toBe('office@example.com');
  });

  it.each([
    { name: ' ' },
    { phoneNumber: 'bad' },
    { email: 'bad' },
    { notes: 'x'.repeat(5001) },
  ])('rejects invalid school data %j', async (invalid) => {
    expect(
      (
        await validate(
          plainToInstance(CreateSchoolDto, { ...payload, ...invalid }),
        )
      ).length,
    ).toBeGreaterThan(0);
  });

  it('allows empty or omitted email', async () => {
    for (const email of ['', undefined])
      expect(
        await validate(plainToInstance(CreateSchoolDto, { ...payload, email })),
      ).toEqual([]);
  });

  it('bounds school search length', async () => {
    const query = plainToInstance(GetSchoolsDto, { search: 'x'.repeat(201) });
    expect(await validate(query)).toHaveLength(1);
  });

  it('allows an activity patch to omit, set, or clear the school', async () => {
    for (const schoolId of ['', 42])
      expect(
        (await validate(plainToInstance(UpdateActivityDto, { schoolId })))
          .length,
      ).toBeGreaterThan(0);
    for (const schoolId of ['school-a', null, undefined])
      expect(
        await validate(plainToInstance(UpdateActivityDto, { schoolId })),
      ).toEqual([]);
  });
});
