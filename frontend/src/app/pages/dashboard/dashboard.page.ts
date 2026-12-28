import { Component } from '@angular/core';
import { TaskSummaryComponent } from './components/task-summary/task-summary.component';
import { PreferredPatientsComponent } from './components/preferred-patients/preferred-patients.component';
import { CalendarAgendaComponent } from './components/calendar-agenda/calendar-agenda.component';

@Component({
  imports: [
    CalendarAgendaComponent,
    TaskSummaryComponent,
    PreferredPatientsComponent,
  ],
  selector: 'app-dashboard-page',
  template: `
    <div class="dashboard-column">
      <app-task-summary />
      <app-preferred-patients />
    </div>
    <div class="dashboard-column">
      @defer (on immediate) {
        <app-calendar-agenda />
      }
    </div>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      align-items: start;
      gap: 1rem;
    }

    .dashboard-column {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 1rem;
      min-inline-size: 0;
    }

    @media (min-width: 56rem) {
      :host {
        grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
      }
    }
  `,
})
export class DashboardPage {}
