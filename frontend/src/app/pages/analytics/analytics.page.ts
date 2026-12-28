import { Component } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ActivePatientSummaryComponent } from './components/active-patient-summary/active-patient-summary.component';
import { PatientYearChartComponent } from './components/patient-year-chart/patient-year-chart.component';

@Component({
  selector: 'app-analytics-page',
  imports: [
    TranslocoPipe,
    ActivePatientSummaryComponent,
    PatientYearChartComponent,
  ],
  templateUrl: './analytics.page.html',
  styleUrl: './analytics.page.css',
})
export class AnalyticsPage {
  // Patient history charts in display order.
  protected readonly patientYearCharts = [
    'active',
    'created',
    'deactivated',
  ] as const;
}
