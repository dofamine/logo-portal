import {
  Component,
  computed,
  DestroyRef,
  type OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslocoPipe } from '@jsverse/transloco';
import type {
  IProjectedWorkloadOptions,
  IProjectedWorkloadRequest,
  IProjectedWorkloadSlot,
} from '@scheduling/projected-workload.contract';
import { EWeekDayIndex } from '@shared/week-day-index';
import { ButtonModule } from 'primeng/button';
import { catchError, of, startWith, Subject, switchMap } from 'rxjs';
import { ThemeService } from '../../../../core/services/theme.service';
import { calendarCetOffsetMs } from '../../../../features/scheduling/calendar.constants';
import { WeekdaySelectorComponent } from '../../../../shared/components/weekday-selector/weekday-selector.component';
import { WorkloadGridComponent } from '../../components/workload-grid/workload-grid.component';
import type { IProjectedWorkloadItem } from '../../workload.model';
import { ProjectedSlotFormComponent } from './components/projected-slot-form/projected-slot-form.component';
import { ProjectedSlotPreviewComponent } from './components/projected-slot-preview/projected-slot-preview.component';
import { ProjectedWorkloadApiService } from './projected-workload-api.service';

// The weekly plan has only wall-clock times. The grid uses a fixed CET day as its time axis.
const projectedDayStart = new Date(-calendarCetOffsetMs);

@Component({
  selector: 'app-projected-workload-page',
  imports: [
    ButtonModule,
    TranslocoPipe,
    WeekdaySelectorComponent,
    WorkloadGridComponent,
    ProjectedSlotFormComponent,
    ProjectedSlotPreviewComponent,
  ],
  providers: [ProjectedWorkloadApiService],
  templateUrl: './projected-workload.page.html',
  styleUrl: '../../workload.page.css',
})
export class ProjectedWorkloadPage implements OnInit {
  // Weekly plan and displayed bookings.
  protected readonly dayStart = projectedDayStart;
  protected readonly selectedDay = signal(EWeekDayIndex.monday);
  protected readonly selectedDays = computed(() => [this.selectedDay()]);
  protected readonly loadingSlots = signal(true);
  protected readonly slotsLoadFailed = signal(false);
  // Preview and editor state.
  protected readonly selectedSlot = signal<IProjectedWorkloadSlot | null>(null);
  protected readonly slotBeingEdited = signal<IProjectedWorkloadSlot | null>(
    null,
  );
  protected readonly formOpen = signal(false);
  protected readonly savingSlot = signal(false);
  protected readonly slotSaveFailed = signal(false);
  protected readonly options = signal<IProjectedWorkloadOptions | null>(null);
  protected readonly loadingOptions = signal(false);
  protected readonly optionsLoadFailed = signal(false);
  private readonly slots = signal<IProjectedWorkloadSlot[]>([]);
  protected readonly items = computed(() =>
    this.slots().map((slot) => this.getGridItem(slot)),
  );
  private readonly refreshSlots = new Subject<void>();

  constructor(
    private readonly projectedWorkloadApiService: ProjectedWorkloadApiService,
    protected readonly themeService: ThemeService,
    private readonly destroyRef: DestroyRef,
  ) {}

  ngOnInit(): void {
    this.refreshSlots
      .pipe(
        startWith(undefined),
        switchMap(() => {
          this.loadingSlots.set(true);
          this.slotsLoadFailed.set(false);
          return this.projectedWorkloadApiService
            .getSlots(this.selectedDay())
            .pipe(
              catchError(() => {
                this.slotsLoadFailed.set(true);
                return of([]);
              }),
            );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((slots) => {
        this.slots.set(slots);
        this.loadingSlots.set(false);
      });
  }

  protected setDay(day: EWeekDayIndex): void {
    if (day === this.selectedDay()) return;
    this.selectedDay.set(day);
    this.selectedSlot.set(null);
    this.slots.set([]);
    this.refreshSlots.next();
  }

  protected openSlotForm(slot: IProjectedWorkloadSlot | null = null): void {
    this.selectedSlot.set(null);
    this.slotBeingEdited.set(slot);
    this.slotSaveFailed.set(false);
    this.options.set(null);
    this.formOpen.set(true);
    void this.loadOptions();
  }

  protected async loadOptions(): Promise<void> {
    if (this.loadingOptions()) return;
    this.loadingOptions.set(true);
    this.optionsLoadFailed.set(false);
    try {
      this.options.set(await this.projectedWorkloadApiService.getOptions());
    } catch {
      this.optionsLoadFailed.set(true);
    } finally {
      this.loadingOptions.set(false);
    }
  }

  protected async saveSlot(request: IProjectedWorkloadRequest): Promise<void> {
    if (this.savingSlot()) return;
    const slot = this.slotBeingEdited();
    this.savingSlot.set(true);
    this.slotSaveFailed.set(false);
    try {
      if (slot)
        await this.projectedWorkloadApiService.updateSlot(slot.id, request);
      else await this.projectedWorkloadApiService.createSlot(request);
      this.formOpen.set(false);
      this.refreshSlots.next();
    } catch {
      this.slotSaveFailed.set(true);
    } finally {
      this.savingSlot.set(false);
    }
  }

  private getGridItem(slot: IProjectedWorkloadSlot): IProjectedWorkloadItem {
    return {
      slot,
      place: slot.place,
      allDay: false,
      start: this.getProjectedInstant(slot.startTime),
      end: this.getProjectedInstant(slot.endTime),
    };
  }

  private getProjectedInstant(time: string): string {
    const [hour, minute] = time.split(':').map(Number);
    return new Date(
      this.dayStart.getTime() + (hour * 60 + minute) * 60_000,
    ).toISOString();
  }
}
