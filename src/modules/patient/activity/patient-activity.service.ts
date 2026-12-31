import type { Prisma } from '../../../generated/prisma/client.js';
import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import { EActivity } from '../../../generated/prisma/enums.js';
import { patientQuery } from '../patient-query.js';
import {
  CreateActivityDto,
  UpdateActivityDto,
} from './patient-activity.dto.js';
import { PatientClassDto, UpdateClassDto } from './patient-class.dto.js';

type ActivityWithClass = Prisma.PatientActivityGetPayload<{
  include: { classInfo: true };
}>;

function classData({
  class: name,
  schoolYear,
  section,
}: PatientClassDto): Prisma.ClassInfoCreateWithoutPatientActivityInput {
  return {
    class: name.trim(),
    schoolYear,
    section: section?.trim() || null,
  };
}

@Injectable()
export class PatientActivityService {
  constructor(private readonly prisma: PrismaService) {}

  create(
    patientId: string,
    { classInfo, ...activity }: CreateActivityDto,
  ): Promise<ActivityWithClass> {
    this.validateStudent(activity.activity, activity.schoolId, classInfo);
    return patientQuery(
      this.prisma.patientActivity.create({
        data: {
          activity: activity.activity,
          profession: activity.profession,
          patient: { connect: { id: patientId } },
          school: activity.schoolId
            ? { connect: { id: activity.schoolId } }
            : undefined,
          classInfo:
            activity.activity === EActivity.student && classInfo
              ? { create: classData(classInfo) }
              : undefined,
        },
        include: { classInfo: true },
      }),
      'Patient or school',
      'Patient already has an activity record',
    );
  }

  get(patientId: string): Promise<ActivityWithClass> {
    return patientQuery(
      this.prisma.patientActivity.findUniqueOrThrow({
        where: { patientId },
        include: { classInfo: true },
      }),
      'Activity',
    );
  }

  update(
    patientId: string,
    { classInfo, ...changes }: UpdateActivityDto,
  ): Promise<ActivityWithClass> {
    return patientQuery(
      this.prisma.$transaction(
        async (tx) => {
          const current = await tx.patientActivity.findUniqueOrThrow({
            where: { patientId },
            select: {
              activity: true,
              classInfo: { select: { patientActivityId: true } },
            },
          });
          const activityType = changes.activity ?? current.activity;
          const classChange = this.getClassChange(
            activityType === EActivity.student ? classInfo : null,
            current.classInfo !== null,
          );

          const activity = await tx.patientActivity.update({
            where: { patientId },
            data: { ...changes, classInfo: classChange },
            include: { classInfo: true },
          });
          this.validateStudent(
            activity.activity,
            activity.schoolId,
            activity.classInfo,
          );
          return activity;
        },
        { isolationLevel: 'Serializable' },
      ),
      'Activity',
    );
  }

  async remove(patientId: string): Promise<void> {
    await patientQuery(
      this.prisma.patientActivity.delete({ where: { patientId } }),
      'Activity',
    );
  }

  private getClassChange(
    info: UpdateClassDto | null | undefined,
    exists: boolean,
  ): Prisma.ClassInfoUpdateOneWithoutPatientActivityNestedInput | undefined {
    if (info === undefined) return undefined;
    if (info === null) return exists ? { delete: true } : undefined;
    if (exists) {
      return {
        update: {
          class: info.class?.trim(),
          schoolYear: info.schoolYear,
          section:
            info.section === undefined
              ? undefined
              : info.section?.trim() || null,
        },
      };
    }
    if (info.class === undefined || info.schoolYear === undefined) {
      throw new BadRequestException(
        'A new class requires a class name and school year.',
      );
    }
    return {
      create: classData({
        ...info,
        class: info.class,
        schoolYear: info.schoolYear,
      }),
    };
  }

  private validateStudent(
    activity: EActivity | undefined,
    schoolId: string | null | undefined,
    classInfo: Pick<PatientClassDto, 'class'> | null | undefined,
  ): void {
    if (
      activity === EActivity.student &&
      (!schoolId || !classInfo?.class.trim())
    ) {
      throw new BadRequestException('Students require a school and class.');
    }
  }
}
