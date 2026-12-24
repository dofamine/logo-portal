import { DecimalPipe, PercentPipe } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  type OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../../../../core/i18n/language.service';
import {
  type IActivePatientSummary,
  PatientService,
} from '../../../../core/services/patient.service';
import { TableLoadErrorComponent } from '../../../../shared/components/table-load-error/table-load-error.component';
import {
  TREATMENT_COLORS,
  TREATMENT_LABELS,
} from '../../../../shared/constants/patient-treatments';

interface IActivePatientCard {
  label: string;
  color: string | null;
  count: number;
  share: number;
}

@Component({
  selector: 'app-active-patient-summary',
  imports: [DecimalPipe, PercentPipe, TranslocoPipe, TableLoadErrorComponent],
  providers: [PatientService],
  templateUrl: './active-patient-summary.component.html',
  styleUrl: './active-patient-summary.component.css',
})
export class ActivePatientSummaryComponent implements OnInit {
  protected readonly activePatientSummaryLoadFailed = signal(false);
  protected readonly patientCards = computed(() => this.getPatientCards());
  // Counts, display values, and request state.
  private readonly activePatientSummary = signal<IActivePatientSummary | null>(
    null,
  );

  constructor(
    protected readonly languageService: LanguageService,
    private readonly patientService: PatientService,
    private readonly destroyRef: DestroyRef,
  ) {}

  ngOnInit(): void {
    this.getActivePatientSummary();
  }

  protected getActivePatientSummary(): void {
    this.activePatientSummaryLoadFailed.set(false);
    this.patientService
      .getActivePatientSummary()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (summary) => this.activePatientSummary.set(summary),
        error: () => this.activePatientSummaryLoadFailed.set(true),
      });
  }

  private getPatientCards(): IActivePatientCard[] | null {
    const summary = this.activePatientSummary();
    if (!summary) return null;

    return [
      {
        label: 'ui.totalActivePatients',
        color: null,
        count: summary.total,
        share: 1,
      },
      ...summary.treatments.map(({ treatment, count }) => ({
        label: TREATMENT_LABELS[treatment],
        color: TREATMENT_COLORS[treatment],
        count,
        share: summary.total === 0 ? 0 : count / summary.total,
      })),
    ];
  }
}
