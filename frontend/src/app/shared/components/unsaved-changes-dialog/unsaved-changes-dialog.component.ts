import { TranslocoPipe } from '@jsverse/transloco';
import { Component, inject } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DynamicDialogRef } from 'primeng/dynamicdialog';

@Component({
  selector: 'app-unsaved-changes-dialog',
  imports: [TranslocoPipe, ButtonModule],
  templateUrl: './unsaved-changes-dialog.component.html',
  styles: `
    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      margin-top: 24px;
    }
  `,
})
export class UnsavedChangesDialogComponent {
  readonly dialog = inject(DynamicDialogRef);
}
