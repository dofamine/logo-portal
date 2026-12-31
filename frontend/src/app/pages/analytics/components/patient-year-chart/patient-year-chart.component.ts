import {
  Component,
  computed,
  DestroyRef,
  input,
  type OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ETreatment } from '@prisma-shared/enums';
import { TranslocoPipe } from '@jsverse/transloco';
import { AgCharts } from 'ag-charts-angular';
import {
  type AgBarSeriesOptions,
  type AgCartesianChartOptions,
  BarSeriesModule,
  CategoryAxisModule,
  ModuleRegistry,
  NumberAxisModule,
} from 'ag-charts-community';
import { LanguageService } from '../../../../core/i18n/language.service';
import {
  type IPatientYear,
  PatientService,
  type TPatientYearHistoryKind,
} from '../../../../core/services/patient.service';
import { ThemeService } from '../../../../core/services/theme.service';
import { PORTAL_PRIMARY_COLORS } from '../../../../core/theme/logo-portal.preset';
import { TableLoadErrorComponent } from '../../../../shared/components/table-load-error/table-load-error.component';
import { TREATMENT_OPTIONS } from '../../../../shared/constants/patient-treatments';

ModuleRegistry.registerModules([
  BarSeriesModule,
  CategoryAxisModule,
  NumberAxisModule,
]);

const patientYearChartLabels = {
  active: {
    title: 'ui.activePatientHistory',
    total: 'ui.totalActivePatients',
    description: 'ui.activePatientHistoryCurrent',
  },
  created: {
    title: 'ui.createdPatientHistory',
    total: 'ui.totalCreatedPatients',
    description: null,
  },
  deactivated: {
    title: 'ui.deactivatedPatientHistory',
    total: 'ui.totalDeactivatedPatients',
    description: null,
  },
} as const;

type TPatientHistoryDatum = IPatientYear['treatments'] & {
  year: string;
  total: number;
};

@Component({
  selector: 'app-patient-year-chart',
  imports: [AgCharts, TranslocoPipe, TableLoadErrorComponent],
  providers: [PatientService],
  templateUrl: './patient-year-chart.component.html',
  styleUrl: './patient-year-chart.component.css',
})
export class PatientYearChartComponent implements OnInit {
  // Dataset selection and chart labels.
  readonly kind = input.required<TPatientYearHistoryKind>();
  protected readonly labels = computed(
    () => patientYearChartLabels[this.kind()],
  );

  // History request and chart controls.
  protected readonly patientHistory = signal<IPatientYear[] | null>(null);
  protected readonly patientHistoryLoadFailed = signal(false);
  protected readonly selectedTreatments = signal<ReadonlySet<ETreatment>>(
    new Set([ETreatment.tuttoraggio]),
  );
  protected readonly treatmentOptions = TREATMENT_OPTIONS;
  protected readonly chartOptions = computed(() => this.getChartOptions());

  constructor(
    private readonly patientService: PatientService,
    private readonly languageService: LanguageService,
    private readonly themeService: ThemeService,
    private readonly destroyRef: DestroyRef,
  ) {}

  ngOnInit(): void {
    this.getPatientHistory();
  }

  protected getPatientHistory(): void {
    this.patientHistoryLoadFailed.set(false);
    this.patientService
      .getPatientYearHistory(this.kind())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (history) => this.patientHistory.set(history),
        error: () => this.patientHistoryLoadFailed.set(true),
      });
  }

  protected setTreatmentVisibility(treatment: ETreatment, show: boolean): void {
    const selected = new Set(this.selectedTreatments());
    if (show) selected.add(treatment);
    else selected.delete(treatment);
    this.selectedTreatments.set(selected);
  }

  private getChartOptions(): AgCartesianChartOptions<TPatientHistoryDatum> {
    const dark = this.themeService.dark();
    const totalColor = PORTAL_PRIMARY_COLORS[dark ? 'dark' : 'light'];
    const numberFormatter = new Intl.NumberFormat(
      this.languageService.locale(),
    );

    return {
      ariaLabel: this.languageService.translate(this.labels().title),
      theme: dark ? 'ag-default-dark' : 'ag-default',
      background: { visible: false },
      loadGoogleFonts: false,
      legend: { enabled: false },
      padding: { left: 0, right: 4, top: 8, bottom: 0 },
      data: this.getChartData(),
      axes: {
        x: { type: 'category', position: 'bottom' },
        y: {
          type: 'number',
          position: 'left',
          min: 0,
          label: {
            formatter: ({ value }) =>
              Number.isInteger(Number(value))
                ? numberFormatter.format(Number(value))
                : '',
          },
        },
      },
      series: this.getChartSeries(totalColor),
    };
  }

  private getChartData(): TPatientHistoryDatum[] {
    return (this.patientHistory() ?? []).map(({ year, total, treatments }) => ({
      ...treatments,
      year: String(year),
      total,
    }));
  }

  private getChartSeries(
    totalColor: string,
  ): AgBarSeriesOptions<TPatientHistoryDatum>[] {
    const selected = this.selectedTreatments();
    const series = [
      {
        value: 'total' as const,
        label: this.labels().total,
        color: totalColor,
      },
      ...this.treatmentOptions.filter(({ value }) => selected.has(value)),
    ];
    return series.map(({ value, label, color }) => ({
      type: 'bar',
      xKey: 'year',
      yKey: value,
      yName: this.languageService.translate(label),
      fill: color,
      widthRatio: 0.7,
    }));
  }
}
