import { Routes } from '@angular/router';
import { unsavedChangesGuard } from '../../core/guards/unsaved-changes.guard';
import { EPatientFileType } from '@prisma-shared/enums';
import { patientResolver } from './resolvers/patient.resolver';
import {
  activityResolver,
  careResolver,
  contactsResolver,
  documentsResolver,
  notesResolver,
  patientCalendarResolver,
  patientId,
  personalInfoResolver,
} from './resolvers/patient-tab.resolvers';
import { PatientPersonalInfoService } from './services/patient-personal-info.service';
import { PatientActivityService } from './services/patient-activity.service';
import { PatientCareService } from './services/patient-care.service';
import { PatientContactsService } from './services/patient-contacts.service';
import { PatientNoteService } from './services/patient-note.service';
import { DocumentService } from './services/document.service';

const loadPatient = () =>
  import('./pages/patient/patient.component').then((m) => m.PatientComponent);

const loadPersonal = () =>
  import('./pages/patient/tabs/patient-personal/patient-personal.component').then(
    (m) => m.PatientPersonalComponent,
  );

const loadDocuments = () =>
  import('./pages/patient/tabs/patient-documents/patient-documents.component').then(
    (m) => m.PatientDocumentsComponent,
  );

const patientChanged: NonNullable<Routes[number]['runGuardsAndResolvers']> = (
  current,
  next,
) => patientId(current) !== patientId(next);

export const patientsRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./patients.page').then((m) => m.PatientsPage),
    title: 'ui.patientsLogoPortal',
  },
  {
    path: 'new',
    providers: [PatientPersonalInfoService],
    loadComponent: loadPatient,
    title: 'ui.createPatientLogoPortal',
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: loadPersonal,
        resolve: { details: personalInfoResolver },
        canDeactivate: [unsavedChangesGuard],
      },
      { path: '**', redirectTo: '/patients/new' },
    ],
  },
  {
    path: ':id',
    providers: [PatientPersonalInfoService],
    loadComponent: loadPatient,
    resolve: { patient: patientResolver },
    runGuardsAndResolvers: 'always',
    title: 'ui.patientLogoPortal',
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'personal' },
      {
        path: 'personal',
        loadComponent: loadPersonal,
        resolve: { details: personalInfoResolver },
        canDeactivate: [unsavedChangesGuard],
        runGuardsAndResolvers: patientChanged,
      },
      {
        path: 'care',
        providers: [PatientCareService],
        loadComponent: () =>
          import('./pages/patient/tabs/patient-care/patient-care.component').then(
            (m) => m.PatientCareComponent,
          ),
        resolve: { care: careResolver },
        canDeactivate: [unsavedChangesGuard],
        runGuardsAndResolvers: patientChanged,
      },
      {
        path: 'activity',
        providers: [PatientActivityService],
        loadComponent: () =>
          import('./pages/patient/tabs/patient-activity/patient-activity.component').then(
            (m) => m.PatientActivityComponent,
          ),
        resolve: { activity: activityResolver },
        canDeactivate: [unsavedChangesGuard],
        runGuardsAndResolvers: patientChanged,
      },
      {
        path: 'documents',
        pathMatch: 'full',
        redirectTo: 'personal-documents',
      },
      {
        path: 'personal-documents',
        providers: [DocumentService],
        loadComponent: loadDocuments,
        data: { documentType: EPatientFileType.personal },
        resolve: { documents: documentsResolver },
        canDeactivate: [unsavedChangesGuard],
        runGuardsAndResolvers: patientChanged,
      },
      {
        path: 'medical-documents',
        providers: [DocumentService],
        loadComponent: loadDocuments,
        data: { documentType: EPatientFileType.medical },
        resolve: { documents: documentsResolver },
        canDeactivate: [unsavedChangesGuard],
        runGuardsAndResolvers: patientChanged,
      },
      {
        path: 'contacts',
        providers: [PatientContactsService],
        loadComponent: () =>
          import('./pages/patient/tabs/patient-contacts/patient-contacts.component').then(
            (m) => m.PatientContactsComponent,
          ),
        resolve: { contacts: contactsResolver },
        canDeactivate: [unsavedChangesGuard],
        runGuardsAndResolvers: patientChanged,
      },
      {
        path: 'diary',
        providers: [PatientNoteService],
        title: 'ui.diarioClinicoLogoPortal',
        loadComponent: () =>
          import('./pages/patient/tabs/patient-diary/patient-diary.component').then(
            (m) => m.PatientDiaryComponent,
          ),
        resolve: { notes: notesResolver },
        canDeactivate: [unsavedChangesGuard],
        runGuardsAndResolvers: patientChanged,
      },
      {
        path: 'calendar',
        loadComponent: () =>
          import('./pages/patient/tabs/patient-calendar/patient-calendar.component').then(
            (m) => m.PatientCalendarComponent,
          ),
        resolve: { calendarPatient: patientCalendarResolver },
        canDeactivate: [unsavedChangesGuard],
        runGuardsAndResolvers: patientChanged,
      },
    ],
  },
];
