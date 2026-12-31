import { Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { EWeekDayIndex } from '@shared/week-day-index';
import { ChipModule } from 'primeng/chip';

@Component({
  selector: 'app-weekday-selector',
  imports: [ChipModule, TranslocoPipe],
  templateUrl: './weekday-selector.component.html',
  styleUrl: './weekday-selector.component.css',
})
export class WeekdaySelectorComponent {
  // Selection and labelling.
  readonly selectedDays = input.required<readonly EWeekDayIndex[]>();
  readonly disabled = input(false);
  readonly label = input<string | null>(null);
  readonly labelledBy = input<string | null>(null);
  readonly daySelected = output<EWeekDayIndex>();
  protected readonly weekDays = Object.values(EWeekDayIndex).filter(
    (value) => typeof value === 'number',
  );
}
