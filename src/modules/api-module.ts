import { Module } from '@nestjs/common';
import { RouterModule } from '@nestjs/core';
import { UserModule } from './user/user.module.js';
import { AdminModule } from './admin/admin.module.js';
import { PatientModule } from './patient/patient.module.js';
import { SchoolModule } from './school/school.module.js';
import { TemplateDocumentModule } from './template-document/template-document.module.js';
import { TaskModule } from './task/task.module.js';
import { CalendarModule } from './calendar/calendar.module.js';

import { ProjectedWorkloadModule } from './projected-workload/projected-workload.module.js';

const apiModules = [
  UserModule,
  AdminModule,
  PatientModule,
  SchoolModule,
  TemplateDocumentModule,
  TaskModule,
  CalendarModule,
  ProjectedWorkloadModule,
];

@Module({
  imports: [
    ...apiModules,
    RouterModule.register([
      { path: 'api', module: ApiModule, children: apiModules },
    ]),
  ],
})
export class ApiModule {}
