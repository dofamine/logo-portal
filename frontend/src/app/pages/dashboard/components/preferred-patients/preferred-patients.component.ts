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
import { LanguageService } from '../../../../core/i18n/language.service';
import {
  PatientService,
  type TPreferredPatient,
} from '../../../../core/services/patient.service';
import { TableLoadErrorComponent } from '../../../../shared/components/table-load-error/table-load-error.component';
import { TREATMENT_LABELS } from '../../../../shared/constants/patient-treatments';
import { getPatientAgeInMonths } from '../../../patients/patient-age';
import { PatientAgePipe } from '../../../patients/patient-age.pipe';

type TPreferredPatientRow = TPreferredPatient & {
  ageInMonths: number | null;
  treatmentNames: string;
};

@Component({
  selector: 'app-preferred-patients',
  imports: [RouterLink, TranslocoPipe, PatientAgePipe, TableLoadErrorComponent],
  providers: [PatientService],
  templateUrl: './preferred-patients.component.html',
  styleUrl: './preferred-patients.component.css',
})
export class PreferredPatientsComponent implements OnInit {
  // Preferred patient list and request state.
  protected readonly preferredPatientsLoadFailed = signal(false);
  protected readonly patientRows = computed(() => this.getPatientRows());
  private readonly preferredPatients = signal<TPreferredPatient[] | null>(null);

  constructor(
    private readonly patientService: PatientService,
    private readonly languageService: LanguageService,
    private readonly destroyRef: DestroyRef,
  ) {}

  ngOnInit(): void {
    this.getPreferredPatients();
  }

  protected getPreferredPatients(): void {
    this.preferredPatientsLoadFailed.set(false);
    this.patientService
      .getPreferredPatients()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (patients) => this.preferredPatients.set(patients),
        error: () => this.preferredPatientsLoadFailed.set(true),
      });
  }

  private getPatientRows(): TPreferredPatientRow[] | null {
    const today = new Date();
    return (
      this.preferredPatients()?.map((patient) => ({
        ...patient,
        ageInMonths: getPatientAgeInMonths(
          patient.birthday?.slice(0, 10),
          today,
        ),
        treatmentNames: patient.treatments
          .map((treatment) =>
            this.languageService.translate(TREATMENT_LABELS[treatment]),
          )
          .join(', '),
      })) ?? null
    );
  }
}
