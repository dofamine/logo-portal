import { Component } from '@angular/core';
import { TaskSummaryComponent } from './components/task-summary/task-summary.component';
import { PreferredPatientsComponent } from './components/preferred-patients/preferred-patients.component';

@Component({
  imports: [TaskSummaryComponent, PreferredPatientsComponent],
  selector: 'app-dashboard-page',
  template: `<div class="dashboard-widgets">
    <app-task-summary />
    <app-preferred-patients />
  </div>`,
  styles: `
    .dashboard-widgets {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
      align-items: start;
      gap: 1rem;
    }
  `,
})
export class DashboardPage {}
