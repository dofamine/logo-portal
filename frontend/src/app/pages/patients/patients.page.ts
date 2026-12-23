import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedDatePipe } from '../../core/i18n/localized-date.pipe';
import { LocalizedLabelsPipe } from '../../core/i18n/localized-labels.pipe';
import {
  Component,
  computed,
  DestroyRef,
  OnInit,
  signal,
  type Signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TableLoadErrorComponent } from '../../shared/components/table-load-error/table-load-error.component';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { MultiselectActionsComponent } from '../../shared/components/multiselect-actions/multiselect-actions.component';
import { Table, TableModule } from 'primeng/table';
import { IPatientPreview } from '../../shared/models/patient.model';
import { PatientService } from './services/patient.service';
import { NotificationService } from '../../core/services/notification.service';
import { errorMessage } from '../../shared/utils/error-message';
import { PATIENT_STATUS_OPTIONS, PATIENT_STATUS_SEVERITY } from './config';
import { getPatientAgeInMonths } from './patient-age';
import { PatientAgePipe } from './patient-age.pipe';
import { PatientActionsMenuComponent } from './components/patient-actions-menu/patient-actions-menu.component';
import type { TPatientAction } from './components/patient-actions-menu/config';
import { ClipboardModule } from '@angular/cdk/clipboard';
import { TagModule } from 'primeng/tag';
import { EPatientStatus } from '@prisma-shared/enums';

@Component({
  providers: [PatientService],
  selector: 'app-patients-page',
  imports: [
    TranslocoPipe,
    LocalizedDatePipe,
    LocalizedLabelsPipe,
    PatientAgePipe,
    RouterLink,
    ReactiveFormsModule,
    ButtonModule,
    TableLoadErrorComponent,
    InputTextModule,
    MultiSelectModule,
    MultiselectActionsComponent,
    TableModule,
    ClipboardModule,
    TagModule,
    PatientActionsMenuComponent,
  ],
  templateUrl: './patients.page.html',
  styleUrl: './patients.page.css',
})
export class PatientsPage implements OnInit {
  // Table data and filters.
  readonly data = signal<IPatientPreview[]>([]);
  readonly filtersForm: FormGroup<IPatientFiltersForm>;
  readonly statuses = PATIENT_STATUS_OPTIONS;
  readonly creatorOptions = computed(() => this.getCreatorOptions());
  readonly tablePatients = computed(() => this.getTablePatients());
  // Request state.
  readonly saving = signal(false);
  private readonly selectedPatientStatuses: Signal<EPatientStatus[]>;
  private readonly selectedCreatorIds: Signal<string[]>;
  private readonly loadState = signal<'idle' | 'loading' | 'loaded' | 'error'>(
    'idle',
  );
  readonly isDataLoading = computed(() => this.loadState() === 'loading');
  readonly isDataLoadingFailed = computed(() => this.loadState() === 'error');

  constructor(
    private readonly patients: PatientService,
    private readonly notifications: NotificationService,
    private readonly formBuilder: NonNullableFormBuilder,
    private readonly destroyRef: DestroyRef,
  ) {
    this.filtersForm = this.initializePatientFilters();
    const { status, creatorIds } = this.filtersForm.controls;
    this.selectedPatientStatuses = toSignal(status.valueChanges, {
      initialValue: status.value,
    });
    this.selectedCreatorIds = toSignal(creatorIds.valueChanges, {
      initialValue: creatorIds.value,
    });
  }

  ngOnInit(): void {
    void this.getPatients();
  }

  async getPatients(): Promise<void> {
    if (this.destroyRef.destroyed || this.isDataLoading()) return;
    this.loadState.set('loading');

    try {
      const patients = await this.patients.getPatients();
      if (this.destroyRef.destroyed) return;

      this.data.set(patients);
      this.loadState.set('loaded');
    } catch (error) {
      if (this.destroyRef.destroyed) return;

      this.loadState.set('error');
      this.notifications.error(errorMessage(error));
    }
  }

  async onAction(
    patient: IPatientPreview,
    action: TPatientAction,
  ): Promise<void> {
    if (this.saving() || this.isDataLoading()) return;

    this.saving.set(true);

    try {
      switch (action) {
        case 'deletePatient':
          await this.patients.deletePatient(patient.id);
          break;
        case 'activate':
          await this.patients.setPatientStatus(
            patient.id,
            EPatientStatus.active,
          );
          break;
        case 'deactivate':
          await this.patients.setPatientStatus(
            patient.id,
            EPatientStatus.deactivated,
          );
          break;
      }

      await this.getPatients();
    } catch (error) {
      this.notifications.error(errorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  onFiscalCodeCopied(copied: boolean): void {
    if (copied) {
      this.notifications.success('ui.fiscalCodeCopied');
    } else {
      this.notifications.info('ui.selectTheFiscalCodeAndCopyItManually');
    }
  }

  protected clearFilters(table: Table): void {
    this.filtersForm.reset();
    table.clear();
  }

  private getTablePatients(): IDataRow[] {
    const statuses = this.selectedPatientStatuses() ?? [];
    const creatorIds = this.selectedCreatorIds() ?? [];
    const today = new Date();
    const patients = this.data().filter(
      (patient) =>
        (!statuses.length || statuses.includes(patient.status)) &&
        (!creatorIds.length ||
          creatorIds.includes(patient.createdBy?.id ?? '')),
    );
    return patients.map((patient) => ({
      ...patient,
      ageInMonths: getPatientAgeInMonths(patient.birthday, today),
      creatorName: this.getCreatorName(patient.createdBy),
      statusSeverity: PATIENT_STATUS_SEVERITY[patient.status],
      displayName: `${patient.surname} ${patient.name}`.trim(),
    }));
  }

  private getCreatorOptions(): ICreatorOption[] {
    const options = new Map<string, ICreatorOption>();
    for (const { createdBy } of this.data()) {
      if (!createdBy?.id || options.has(createdBy.id)) continue;

      const name = this.getCreatorName(createdBy);
      const label =
        name === createdBy.email ? name : `${name} (${createdBy.email})`;
      options.set(createdBy.id, { label, value: createdBy.id });
    }

    return [...options.values()].sort((first, second) =>
      first.label.localeCompare(second.label),
    );
  }

  private getCreatorName(creator: IPatientPreview['createdBy']): string {
    if (!creator) return '';

    return [creator.name, creator.surname].join(' ').trim() || creator.email;
  }

  private initializePatientFilters(): FormGroup<IPatientFiltersForm> {
    return this.formBuilder.group({
      search: '',
      creatorIds: this.formBuilder.control<string[]>([]),
      status: this.formBuilder.control<EPatientStatus[]>([
        EPatientStatus.active,
        EPatientStatus.pending,
      ]),
    });
  }
}

interface IPatientFiltersForm {
  search: FormControl<string>;
  status: FormControl<EPatientStatus[]>;
  creatorIds: FormControl<string[]>;
}

interface ICreatorOption {
  label: string;
  value: string;
}

interface IDataRow extends IPatientPreview {
  ageInMonths: number | null;
  creatorName: string;
  statusSeverity: (typeof PATIENT_STATUS_SEVERITY)[EPatientStatus];
  displayName: string;
}
