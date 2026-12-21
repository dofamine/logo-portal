import {
  Component,
  computed,
  DestroyRef,
  type OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { MeterGroup } from 'primeng/metergroup';
import { TasksService } from '../../../../core/services/tasks.service';
import {
  type ITaskSummary,
  taskStatusOptions,
  type TTaskStatus,
} from '../../../tasks/tasks.model';

const taskStatusColors: Record<TTaskStatus, string> = {
  new: '#fb777e',
  progress: '#60a5fa',
  done: '#4ade80',
  canceled: '#a1a1aa',
};

interface ITaskStatusMeter {
  label: string;
  color: string;
  value: number;
}

@Component({
  selector: 'app-task-summary',
  imports: [RouterLink, TranslocoPipe, MeterGroup],
  providers: [TasksService],
  templateUrl: './task-summary.component.html',
  styleUrl: './task-summary.component.css',
})
export class TaskSummaryComponent implements OnInit {
  // Summary request and meter state.
  protected readonly taskSummary = signal<ITaskSummary | null>(null);
  protected readonly taskSummaryLoadFailed = signal(false);
  protected readonly taskStatusMeters = computed(() =>
    this.getTaskStatusMeters(),
  );

  constructor(
    private readonly tasksService: TasksService,
    private readonly destroyRef: DestroyRef,
  ) {}

  ngOnInit(): void {
    this.tasksService
      .getTaskSummary()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (summary) => this.taskSummary.set(summary),
        error: () => this.taskSummaryLoadFailed.set(true),
      });
  }

  private getTaskStatusMeters(): ITaskStatusMeter[] {
    const summary = this.taskSummary();
    return taskStatusOptions.map(({ value, label }) => ({
      label,
      color: taskStatusColors[value],
      value: summary?.counts[value] ?? 0,
    }));
  }
}
