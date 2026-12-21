import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedDatePipe } from '../../core/i18n/localized-date.pipe';
import { Component, computed, DestroyRef, OnInit, signal } from '@angular/core';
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
import { SelectModule } from 'primeng/select';
import { Table, TableModule } from 'primeng/table';
import { IPatientPreview } from '../../shared/models/patient.model';
import { PatientService } from './services/patient.service';
import { NotificationService } from '../../core/services/notification.service';
import { errorMessage } from '../../shared/utils/error-message';
import { PATIENT_STATUS_SEVERITY } from './config';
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
    RouterLink,
    ReactiveFormsModule,
    ButtonModule,
    TableLoadErrorComponent,
    InputTextModule,
    SelectModule,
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
  readonly statusFilter = new FormControl<EPatientStatus | null>(null);
  readonly filtersForm: FormGroup<IPatientFiltersForm>;
  readonly tablePatients = computed(() => this.getTablePatients());

  // Request state.
  readonly saving = signal(false);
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
    this.statusFilter.reset();
    table.clear();
  }

  private getTablePatients(): IDataRow[] {
    return this.data().map((patient) => ({
      ...patient,
      creatorName: [patient.createdBy?.name, patient.createdBy?.surname]
        .join(' ')
        .trim(),
      statusSeverity: PATIENT_STATUS_SEVERITY[patient.status],
      displayName: `${patient.surname} ${patient.name}`.trim(),
    }));
  }

  private initializePatientFilters(): FormGroup<IPatientFiltersForm> {
    return this.formBuilder.group({
      search: '',
    });
  }
}

interface IPatientFiltersForm {
  search: FormControl<string>;
}

interface IDataRow extends IPatientPreview {
  creatorName: string;
  statusSeverity: (typeof PATIENT_STATUS_SEVERITY)[EPatientStatus];
  displayName: string;
}
