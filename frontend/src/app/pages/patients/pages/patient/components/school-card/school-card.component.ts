import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedDatePipe } from '../../../../../../core/i18n/localized-date.pipe';
import { Component, input, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { ISchool } from '../../../../../../shared/models/school.model';
import { TelHrefPipe } from '../../../../../../shared/pipes/tel-href-pipe';

@Component({
  selector: 'app-school-card',
  imports: [TranslocoPipe, ButtonModule, LocalizedDatePipe, TelHrefPipe],
  templateUrl: './school-card.component.html',
  styleUrls: [
    '../../../../../../shared/styles/detail-card.css',
    './school-card.component.css',
    '../../../../../../shared/styles/school-name.css',
  ],
})
export class SchoolCardComponent {
  readonly school = input.required<ISchool>();
  readonly removable = input(false);
  readonly disabled = input(false);
  readonly editSchool = output<void>();
  readonly removed = output<void>();
}
