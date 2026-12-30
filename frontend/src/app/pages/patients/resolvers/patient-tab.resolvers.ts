import { catchError, of } from 'rxjs';
import type { EPatientFileType } from '@prisma-shared/enums';
import type { IDocument } from '../../../shared/models/document.model';
import { DocumentService } from '../services/document.service';
import { inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  RedirectCommand,
  ResolveFn,
  Router,
} from '@angular/router';
import {
  IPatientActivity,
  PatientActivityService,
} from '../services/patient-activity.service';
import {
  IPatientCare,
  PatientCareService,
} from '../services/patient-care.service';
import { PatientContactsService } from '../services/patient-contacts.service';
import { IPatientContact } from '../../../shared/models/contact.model';
import { PatientModel } from '../../../shared/models/patient.model';
import { NotificationService } from '../../../core/services/notification.service';
import { errorMessage } from '../../../shared/utils/error-message';
import { IPatientNotePage } from '../../../shared/models/patient-note.model';
import { PatientNoteService } from '../services/patient-note.service';

function resolveTab<T>(request: Promise<T>): Promise<T | RedirectCommand> {
  const router = inject(Router);
  const notifications = inject(NotificationService);

  return request.catch((error) => {
    notifications.error(errorMessage(error));
    return new RedirectCommand(router.createUrlTree(['/patients']));
  });
}

export function patientId(route: ActivatedRouteSnapshot): string {
  return route.parent?.paramMap.get('id') ?? '';
}

export interface IPatientPersonalInfoRouteData {
  id: string;
  isNew: boolean;
  patient: PatientModel | null;
}

export const personalInfoResolver: ResolveFn<IPatientPersonalInfoRouteData> = (
  route,
) => {
  const id = patientId(route);

  return {
    id,
    isNew: !id,
    patient:
      (route.parent?.data['patient'] as PatientModel | undefined) ?? null,
  };
};

export const activityResolver: ResolveFn<IPatientActivity | null> = (route) =>
  resolveTab(inject(PatientActivityService).get(patientId(route)));

export const patientCalendarResolver: ResolveFn<PatientModel | null> = (
  route,
) => (route.parent?.data['patient'] as PatientModel | undefined) ?? null;

export const careResolver: ResolveFn<IPatientCare | null> = (route) =>
  resolveTab(inject(PatientCareService).get(patientId(route)));

export const contactsResolver: ResolveFn<IPatientContact[]> = (route) =>
  resolveTab(inject(PatientContactsService).get(patientId(route)));

export const documentsResolver: ResolveFn<IDocument[] | null> = (route) =>
  inject(DocumentService)
    .getDocuments(
      patientId(route),
      route.data['documentType'] as EPatientFileType,
    )
    .catch(() => null);

export const notesResolver: ResolveFn<IPatientNotePage | null> = (route) =>
  inject(PatientNoteService)
    .getNotes(patientId(route))
    .pipe(catchError(() => of(null)));
