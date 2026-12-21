import { Component } from '@angular/core';
import { TaskSummaryComponent } from './components/task-summary/task-summary.component';

@Component({
  imports: [TaskSummaryComponent],
  selector: 'app-dashboard-page',
  template: `<section aria-labelledby="dashboard-title">
    <app-task-summary />
  </section>`,
})
export class DashboardPage {}
