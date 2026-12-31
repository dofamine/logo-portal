import { Injectable, signal } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { UnsavedChangesService } from '../../../../core/services/unsaved-changes.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { errorMessage } from '../../../../shared/utils/error-message';

@Injectable()
export class PatientFormService {
  readonly saving = signal(false);

  constructor(
    private readonly unsavedChanges: UnsavedChangesService,
    private readonly notifications: NotificationService,
  ) {}

  canLeave(form: AbstractControl, busy = false): boolean | Promise<boolean> {
    return this.unsavedChanges.canLeave(form.dirty, this.saving() || busy);
  }

  async save<T>(
    form: AbstractControl,
    persist: () => Promise<T>,
    apply: (result: T) => void,
    message = 'ui.patientChangesSaved',
  ): Promise<T | undefined> {
    if (this.saving()) return undefined;

    if (!form.valid) {
      form.markAllAsTouched();
      return undefined;
    }

    this.saving.set(true);
    try {
      const result = await persist();
      apply(result);
      form.markAsPristine();
      this.notifications.success(message);
      return result;
    } catch (error) {
      this.notifications.error(errorMessage(error));
      return undefined;
    } finally {
      this.saving.set(false);
    }
  }
}
