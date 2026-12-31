import {
  Component,
  computed,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../../../../core/i18n/language.service';
import { ThemeService } from '../../../../core/services/theme.service';
import { calendarRefreshIntervalMs } from '../../../../features/scheduling/calendar.constants';
import { getCalendarItemKey } from '../../../../features/scheduling/calendar.model';
import {
  getWorkloadColumns,
  getWorkloadHours,
  getWorkloadTimePosition,
  getWorkloadWindow,
} from '../../workload-grid';
import type { TWorkloadGridItem } from '../../workload.model';
import { WorkloadEventCardComponent } from '../workload-event-card/workload-event-card.component';

@Component({
  selector: 'app-workload-grid',
  imports: [TranslocoPipe, WorkloadEventCardComponent],
  templateUrl: './workload-grid.component.html',
  styleUrl: './workload-grid.component.css',
})
export class WorkloadGridComponent<T extends TWorkloadGridItem> {
  // Grid inputs and selection.
  readonly items = input.required<readonly T[]>();
  readonly dayStart = input.required<Date>();
  readonly label = input.required<string>();
  readonly loading = input(false);
  readonly currentTime = input<number | null>(null);
  readonly opened = output<T>();
  protected readonly currentTimePosition = computed(() =>
    this.getCurrentTimePosition(),
  );
  protected readonly locale = computed(() => this.languageService.language());
  protected readonly gridColumns = computed(() =>
    this.columns()
      .map(({ lanes }) => `minmax(${9 * lanes}rem, 1fr)`)
      .join(' '),
  );
  protected readonly showAllDay = computed(() =>
    this.columns().some(({ allDay }) => allDay.length),
  );
  // Grid layout and labels.
  private readonly timeWindow = computed(() =>
    getWorkloadWindow(this.dayStart(), this.items()),
  );
  protected readonly columns = computed(() =>
    getWorkloadColumns(this.items(), this.timeWindow()),
  );
  protected readonly hours = computed(() => {
    const { firstHour, lastHour } = this.timeWindow();
    return getWorkloadHours(firstHour, lastHour);
  });
  // Scroll targets.
  private readonly gridScroll =
    viewChild.required<ElementRef<HTMLElement>>('gridScroll');
  private readonly scheduleHeader =
    viewChild.required<ElementRef<HTMLElement>>('scheduleHeader');
  private readonly timedGrid =
    viewChild.required<ElementRef<HTMLElement>>('timedGrid');

  constructor(
    private readonly languageService: LanguageService,
    protected readonly themeService: ThemeService,
  ) {}

  getCurrentHourScrollTop(): number | null {
    const now = this.currentTime();
    const { start, end } = this.timeWindow();
    if (now === null || now < start || now >= end) return null;

    const timedGrid = this.timedGrid().nativeElement;
    const header = this.scheduleHeader().nativeElement;
    const hourCount = this.hours().length - 1;
    const hour = Math.floor((now - start) / ((end - start) / hourCount));
    return (
      timedGrid.offsetTop -
      header.offsetHeight +
      (timedGrid.clientHeight * hour) / hourCount
    );
  }

  setScrollTop(top: number): void {
    this.gridScroll().nativeElement.scrollTop = top;
  }

  protected getTimePosition(time: number): number {
    const { start, end } = this.timeWindow();
    return getWorkloadTimePosition(time, start, end);
  }

  protected eventKey(item: T, index: number): string {
    return 'slot' in item ? item.slot.id : getCalendarItemKey(item, index);
  }

  private getCurrentTimePosition(): number | null {
    const now = this.currentTime();
    if (now === null) return null;

    const time =
      Math.floor(now / calendarRefreshIntervalMs) * calendarRefreshIntervalMs;
    const { start, end } = this.timeWindow();
    return time >= start && time < end ? this.getTimePosition(time) : null;
  }
}
