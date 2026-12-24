import { Component } from '@angular/core';
import { TaskSummaryComponent } from './components/task-summary/task-summary.component';
import { PreferredPatientsComponent } from './components/preferred-patients/preferred-patients.component';
import { ActivePatientSummaryComponent } from './components/active-patient-summary/active-patient-summary.component';
import { PatientYearChartComponent } from './components/patient-year-chart/patient-year-chart.component';

@Component({
  imports: [
    ActivePatientSummaryComponent,
    PatientYearChartComponent,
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
      <app-active-patient-summary />
      @for (kind of patientYearCharts; track kind) {
        @defer (on viewport) {
          <app-patient-year-chart [kind]="kind" />
        } @placeholder {
          <div class="history-placeholder"></div>
        }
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

    .history-placeholder {
      min-block-size: 6rem;
    }
  `,
})
export class DashboardPage {
  // Chart order in the statistics column.
  protected readonly patientYearCharts = [
    'active',
    'created',
    'deactivated',
  ] as const;
}
