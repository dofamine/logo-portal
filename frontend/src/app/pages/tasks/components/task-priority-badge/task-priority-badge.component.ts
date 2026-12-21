import { Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import type { TTaskPriority } from '../../tasks.model';

@Component({
  selector: 'app-task-priority-badge',
  imports: [TranslocoPipe],
  host: { '[attr.data-priority]': 'priority()' },
  template: `{{ 'tasks.' + priority() | transloco }}`,
  styleUrl: './task-priority-badge.component.css',
})
export class TaskPriorityBadgeComponent {
  readonly priority = input.required<TTaskPriority>();
}
