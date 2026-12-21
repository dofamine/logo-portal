import { Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { LocalizedDatePipe } from '../../../../core/i18n/localized-date.pipe';
import type { ISchool } from '../../../../shared/models/school.model';
import { TelHrefPipe } from '../../../../shared/pipes/tel-href-pipe';

@Component({
  selector: 'app-school-preview-dialog',
  imports: [
    TranslocoPipe,
    ButtonModule,
    DialogModule,
    LocalizedDatePipe,
    TelHrefPipe,
  ],
  templateUrl: './school-preview-dialog.component.html',
  styleUrl: './school-preview-dialog.component.css',
})
export class SchoolPreviewDialogComponent {
  // School details and dismissal.
  readonly school = input.required<ISchool>();
  readonly closed = output<void>();
}
