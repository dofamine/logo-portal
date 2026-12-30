import { Component } from '@angular/core';
import { ActivePatientSummaryComponent } from './components/active-patient-summary/active-patient-summary.component';
import { PatientYearChartComponent } from './components/patient-year-chart/patient-year-chart.component';

@Component({
  selector: 'app-analytics-page',
  imports: [ActivePatientSummaryComponent, PatientYearChartComponent],
  templateUrl: './analytics.page.html',
  styleUrl: './analytics.page.css',
})
export class AnalyticsPage {
  // Patient lifecycle charts in display order.
  protected readonly patientChangeCharts = ['created', 'deactivated'] as const;
}
