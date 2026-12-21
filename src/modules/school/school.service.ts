import type { School } from '../../generated/prisma/client.js';
import { Prisma } from '../../generated/prisma/client.js';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import { CreateSchoolDto } from './dto/create-school.dto.js';
import { GetSchoolsDto } from './dto/get-schools.dto.js';

@Injectable()
export class SchoolService {
  constructor(private readonly prisma: PrismaService) {}

  create(payload: CreateSchoolDto): Promise<School> {
    return this.prisma.school.create({ data: this.schoolData(payload) });
  }

  async findAll(query: GetSchoolsDto): Promise<School[]> {
    const terms = query.search?.trim().split(/\s+/).filter(Boolean) ?? [];

    return this.prisma.school.findMany({
      where: {
        AND: terms.map((term) => ({
          OR: ['name', 'email', 'phoneNumber'].map((field) => ({
            [field]: { contains: term, mode: 'insensitive' },
          })),
        })),
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  async findOne(id: string): Promise<School> {
    const school = await this.prisma.school.findUnique({ where: { id } });

    if (!school) throw new NotFoundException('School not found');

    return school;
  }

  async update(id: string, payload: CreateSchoolDto): Promise<School> {
    return this.prisma.school
      .update({
        where: { id },
        data: this.schoolData(payload),
      })
      .catch(this.handleMissingSchool);
  }

  async remove(id: string): Promise<void> {
    await this.prisma.school
      .delete({ where: { id } })
      .catch(this.handleMissingSchool);
  }

  private schoolData(
    payload: CreateSchoolDto,
  ): Omit<School, 'id' | 'createdAt'> {
    return {
      name: payload.name,
      address: payload.address,
      plesso: payload.plesso,
      email: payload.email ?? '',
      notes: payload.notes ?? '',
      phoneNumber: payload.phoneNumber || null,
    };
  }

  private handleMissingSchool(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2025'
    ) {
      throw new NotFoundException('School not found');
    }

    throw error;
  }
}
