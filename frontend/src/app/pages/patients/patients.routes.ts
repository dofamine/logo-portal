import { Routes } from '@angular/router';
import { unsavedChangesGuard } from '../../core/guards/unsaved-changes.guard';
import { EPatientFileType } from '@prisma-shared/enums';
import { patientResolver } from '../../core/resolvers/patient.resolver';
import {
  activityResolver,
  careResolver,
  contactsResolver,
  documentsResolver,
  notesResolver,
  patientId,
  personalInfoResolver,
} from './resolvers/patient-tab.resolvers';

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
    title: 'Patients · Logo Portal',
  },
  {
    path: 'new',
    loadComponent: loadPatient,
    title: 'Create patient · Logo Portal',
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
    loadComponent: loadPatient,
    resolve: { patient: patientResolver },
    runGuardsAndResolvers: 'always',
    title: 'Patient · Logo Portal',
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
        loadComponent: loadDocuments,
        data: { documentType: EPatientFileType.personal },
        resolve: { documents: documentsResolver },
        canDeactivate: [unsavedChangesGuard],
        runGuardsAndResolvers: patientChanged,
      },
      {
        path: 'medical-documents',
        loadComponent: loadDocuments,
        data: { documentType: EPatientFileType.medical },
        resolve: { documents: documentsResolver },
        canDeactivate: [unsavedChangesGuard],
        runGuardsAndResolvers: patientChanged,
      },
      {
        path: 'contacts',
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
        title: 'Diario Clinico · Logo Portal',
        loadComponent: () =>
          import('./pages/patient/tabs/patient-diary/patient-diary.component').then(
            (m) => m.PatientDiaryComponent,
          ),
        resolve: { notes: notesResolver },
        canDeactivate: [unsavedChangesGuard],
        runGuardsAndResolvers: patientChanged,
      },
    ],
  },
];
