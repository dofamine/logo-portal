import { TranslocoPipe } from '@jsverse/transloco';
import { Component, input, output, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';

@Component({
  selector: 'app-school-actions',
  imports: [TranslocoPipe, ButtonModule, DialogModule],
  templateUrl: './school-actions.component.html',
  styleUrls: [
    '../../../../shared/styles/user-dialog.css',
    './school-actions.component.css',
  ],
})
export class SchoolActionsComponent {
  // School identity and row actions.
  readonly name = input.required<string>();
  readonly disabled = input(false);
  readonly editSchool = output<void>();
  readonly removeSchool = output<void>();

  // Removal confirmation.
  readonly confirming = signal(false);

  confirmRemoval(): void {
    this.confirming.set(false);

    if (!this.disabled()) this.removeSchool.emit();
  }
}
