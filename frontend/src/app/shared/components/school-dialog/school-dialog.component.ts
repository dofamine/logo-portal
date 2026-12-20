import { TranslocoPipe } from '@jsverse/transloco';
import { Component, computed, input, output, signal } from '@angular/core';
import { DialogModule } from 'primeng/dialog';
import type { ICreateSchool, ISchool } from '../../../core/models/school.model';
import { SchoolService } from '../../../core/services/school.service';
import { errorMessage } from '../../../core/utils/error-message';
import { SchoolFormComponent } from '../school-form/school-form.component';

@Component({
  selector: 'app-school-dialog',
  imports: [TranslocoPipe, DialogModule, SchoolFormComponent],
  templateUrl: './school-dialog.component.html',
})
export class SchoolDialogComponent {
  // Dialog context and persistence events.
  readonly school = input<ISchool | null>(null);
  readonly saved = output<ISchool>();
  readonly savingChange = output<boolean>();
  readonly closed = output<void>();

  // Request and presentation state.
  readonly saving = signal(false);
  readonly error = signal('');
  readonly title = computed(() =>
    this.school() ? 'ui.editSchool' : 'ui.createSchool',
  );

  constructor(private readonly schools: SchoolService) {}

  async saveSchool(payload: ICreateSchool): Promise<void> {
    if (this.saving()) return;

    const school = this.school();
    this.saving.set(true);
    this.savingChange.emit(true);
    this.error.set('');

    try {
      const saved = school
        ? await this.schools.update(school.id, payload)
        : await this.schools.create(payload);

      this.saved.emit(saved);
      this.closed.emit();
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.saving.set(false);
      this.savingChange.emit(false);
    }
  }
}
