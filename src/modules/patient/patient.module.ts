import { PatientFileService } from './files/patient-file.service.js';
import { PatientFileController } from './files/patient-file.controller.js';
import { PatientActivityService } from './activity/patient-activity.service.js';
import { PatientActivityController } from './activity/patient-activity.controller.js';
import { PatientCareService } from './care/patient-care.service.js';
import { PatientCareController } from './care/patient-care.controller.js';
import { PatientContactService } from './contacts/patient-contact.service.js';
import { PatientContactController } from './contacts/patient-contact.controller.js';
import { Module } from '@nestjs/common';
import { PatientController } from './personal-info/patient.controller.js';
import { PatientService } from './personal-info/patient.service.js';
import { S3StorageModule } from '../../core/configs/s3/s3-storage.module.js';
import { PatientNoteController } from './notes/patient-note.controller.js';
import { PatientNoteService } from './notes/patient-note.service.js';
import { TemplateDocumentModule } from '../template-document/template-document.module.js';
import { PatientTemplateDocumentService } from './files/patient-template-document.service.js';

@Module({
  imports: [S3StorageModule, TemplateDocumentModule],
  controllers: [
    PatientNoteController,
    PatientFileController,
    PatientContactController,
    PatientCareController,
    PatientActivityController,
    PatientController,
  ],
  providers: [
    PatientNoteService,
    PatientFileService,
    PatientTemplateDocumentService,
    PatientContactService,
    PatientCareService,
    PatientActivityService,
    PatientService,
  ],
})
export class PatientModule {}
