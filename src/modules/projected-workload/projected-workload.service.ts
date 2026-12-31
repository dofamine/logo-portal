import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import {
  calendarPersonFields,
  calendarUserFields,
  getCalendarUser,
} from '../calendar/calendar-event.js';
import type {
  IProjectedWorkloadOptions,
  IProjectedWorkloadRequest,
  IProjectedWorkloadSlot,
} from '../../shared/scheduling/projected-workload.contract.js';
import type { EWeekDayIndex } from '../../shared/week-day-index.js';

const personOrder = [
  { surname: 'asc' },
  { name: 'asc' },
  { id: 'asc' },
] satisfies Prisma.UserOrderByWithRelationInput[];

const slotPeople = {
  therapist: { select: calendarUserFields },
  patients: {
    select: { patient: { select: calendarPersonFields } },
    orderBy: personOrder.map((order) => ({ patient: order })),
  },
} satisfies Prisma.ProjectedWorkloadSlotInclude;

@Injectable()
export class ProjectedWorkloadService {
  constructor(private readonly prismaService: PrismaService) {}

  async getSlots(weekday: EWeekDayIndex): Promise<IProjectedWorkloadSlot[]> {
    const slots = await this.prismaService.projectedWorkloadSlot.findMany({
      where: { weekday },
      include: slotPeople,
      orderBy: [{ startTime: 'asc' }, { id: 'asc' }],
    });
    return slots.map(
      ({ therapistId: _therapistId, therapist, patients, ...slot }) => ({
        ...slot,
        place: slot.place as IProjectedWorkloadSlot['place'],
        therapist: getCalendarUser(therapist),
        patients: patients.map(({ patient }) => patient),
      }),
    );
  }

  async getOptions(): Promise<IProjectedWorkloadOptions> {
    const [patients, users] = await Promise.all([
      this.prismaService.patient.findMany({
        select: calendarPersonFields,
        orderBy: personOrder,
      }),
      this.prismaService.user.findMany({
        select: calendarUserFields,
        orderBy: personOrder,
      }),
    ]);
    return { patients, therapists: users.map(getCalendarUser) };
  }

  async createSlot(request: IProjectedWorkloadRequest): Promise<void> {
    const { patientIds, ...slot } = this.getValidatedSlot(request);
    await this.prismaService.projectedWorkloadSlot
      .create({
        data: {
          ...slot,
          patients: {
            createMany: {
              data: patientIds.map((patientId) => ({ patientId })),
            },
          },
        },
      })
      .catch((error: unknown) => this.handleSlotError(error));
  }

  async updateSlot(
    id: string,
    request: IProjectedWorkloadRequest,
  ): Promise<void> {
    const { patientIds, ...slot } = this.getValidatedSlot(request);
    await this.prismaService.projectedWorkloadSlot
      .update({
        where: { id },
        data: {
          ...slot,
          patients: {
            deleteMany: {},
            createMany: {
              data: patientIds.map((patientId) => ({ patientId })),
            },
          },
        },
      })
      .catch((error: unknown) => this.handleSlotError(error));
  }

  private getValidatedSlot(
    request: IProjectedWorkloadRequest,
  ): Required<IProjectedWorkloadRequest> {
    if (request.endTime <= request.startTime) {
      throw new BadRequestException('End time must be after start time');
    }
    return { ...request, description: request.description ?? '' };
  }

  private handleSlotError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025')
        throw new NotFoundException('Projected slot not found');
      if (error.code === 'P2003')
        throw new BadRequestException(
          'Selected patient or therapist not found',
        );
    }
    throw error;
  }
}
