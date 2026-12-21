import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import { PatientModel } from '../../../shared/models/patient.model';
import { PatientPersonalInfoService } from '../services/patient-personal-info.service';
import { NotificationService } from '../../../core/services/notification.service';
import { errorMessage } from '../../../shared/utils/error-message';

export const patientResolver: ResolveFn<PatientModel | null> = async (
  route,
): Promise<PatientModel | null | RedirectCommand> => {
  const patientService = inject(PatientPersonalInfoService);
  const router = inject(Router);
  const notificationService = inject(NotificationService);

  try {
    return await patientService.getPatient(route.paramMap.get('id')!);
  } catch (error) {
    notificationService.error(errorMessage(error));
    return new RedirectCommand(router.createUrlTree(['/patients']));
  }
};
