import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedDatePipe } from '../../core/i18n/localized-date.pipe';
import { LocalizedLabelsPipe } from '../../core/i18n/localized-labels.pipe';
import {
  Component,
  computed,
  DestroyRef,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  catchError,
  EMPTY,
  finalize,
  merge,
  type Observable,
  of,
  Subject,
  switchMap,
  timer,
} from 'rxjs';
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
import { InfiniteScrollDirective } from '../../shared/directives/infinite-scroll.directive';
import { TableModule } from 'primeng/table';
import type { SortMeta } from 'primeng/api';
import { IPatientPreview } from '../../shared/models/patient.model';
import {
  type IPatientListPage,
  type IPatientListQuery,
  PatientService,
} from '../../core/services/patient.service';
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
    InfiniteScrollDirective,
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
  readonly sort = signal<SortMeta>({ field: 'displayName', order: 1 });
  readonly creatorOptions = computed(() => this.getCreatorOptions());
  readonly tablePatients = computed(() => this.getTablePatients());
  readonly nextCursor = signal<string | null>(null);
  readonly isDataLoading = signal(false);

  // Request state.
  readonly saving = signal(false);
  readonly isDataLoadingFailed = signal(false);
  readonly loadingMore = signal(false);
  readonly loadMoreFailed = signal(false);
  private readonly creators = signal<NonNullable<IPatientListPage['creators']>>(
    [],
  );
  private readonly viewport = viewChild(InfiniteScrollDirective);
  private readonly pageRequests = new Subject<TPatientPageRequest>();

  constructor(
    private readonly patients: PatientService,
    private readonly notifications: NotificationService,
    private readonly formBuilder: NonNullableFormBuilder,
    private readonly destroyRef: DestroyRef,
  ) {
    this.filtersForm = this.initializePatientFilters();
  }

  ngOnInit(): void {
    this.pageRequests
      .pipe(
        switchMap((request) => this.getPatientPage(request)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((page) => this.setPatientPage(page));

    const { search, status, creatorIds } = this.filtersForm.controls;
    search.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.pageRequests.next('search'));
    merge(status.valueChanges, creatorIds.valueChanges)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.getPatients());
    this.getPatients();
  }

  getPatients(): void {
    this.pageRequests.next('first');
  }

  loadMorePatients(): void {
    if (
      !this.nextCursor() ||
      this.loadingMore() ||
      this.isDataLoading() ||
      this.saving()
    )
      return;
    this.pageRequests.next('next');
  }

  async onAction(
    patient: IPatientPreview,
    action: TPatientAction,
  ): Promise<void> {
    if (this.saving() || this.isDataLoading() || this.loadingMore()) return;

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

      this.getPatients();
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

  protected async setPatientPreference(
    patient: IPatientPreview,
  ): Promise<void> {
    if (this.saving() || this.isDataLoading() || this.loadingMore()) return;

    const preferred = !patient.preferred;
    this.saving.set(true);
    try {
      await this.patients.setPatientPreference(patient.id, preferred);
      if (this.isDataLoading()) {
        this.getPatients();
      } else {
        this.data.update((patients) =>
          patients.map((row) =>
            row.id === patient.id ? { ...row, preferred } : row,
          ),
        );
      }
    } catch (error) {
      this.notifications.error(errorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected sortPatients(sort: SortMeta): void {
    const current = this.sort();
    if (sort.field === current.field && sort.order === current.order) return;

    this.sort.set(sort);
    this.getPatients();
  }

  protected getPatientRowKey(_index: number, patient: IPatientPreview): string {
    return patient.id;
  }

  protected clearFilters(): void {
    this.filtersForm.reset(undefined, { emitEvent: false });
    this.sort.set({ field: 'displayName', order: 1 });
    this.getPatients();
  }

  private getPatientPage(
    request: TPatientPageRequest,
  ): Observable<IPatientListPage> {
    const next = request === 'next';
    const cursor = next ? this.nextCursor() : null;
    if (!next) {
      this.data.set([]);
      this.nextCursor.set(null);
      this.viewport()?.reset();
    }

    const loading = next ? this.loadingMore : this.isDataLoading;
    loading.set(true);
    this.isDataLoadingFailed.set(false);
    this.loadMoreFailed.set(false);

    return (request === 'search' ? timer(250) : of(0)).pipe(
      switchMap(() =>
        this.patients.getPatients(this.getPatientQuery(), cursor),
      ),
      catchError((error: unknown) => {
        (next ? this.loadMoreFailed : this.isDataLoadingFailed).set(true);
        this.notifications.error(errorMessage(error));
        return EMPTY;
      }),
      finalize(() => loading.set(false)),
    );
  }

  private setPatientPage(page: IPatientListPage): void {
    this.data.update((patients) => {
      const loadedIds = new Set(patients.map(({ id }) => id));
      return [
        ...patients,
        ...page.patients.filter(({ id }) => !loadedIds.has(id)),
      ];
    });
    this.nextCursor.set(page.nextCursor);
    if (page.creators) this.creators.set(page.creators);
  }

  private getPatientQuery(): IPatientListQuery {
    const { search, status, creatorIds } = this.filtersForm.getRawValue();
    const sort = this.sort();
    return {
      search: search.trim(),
      statuses: status ?? [],
      creatorIds: creatorIds ?? [],
      sortField: sort.field,
      sortOrder: sort.order === -1 ? 'desc' : 'asc',
    };
  }

  private getTablePatients(): IDataRow[] {
    const today = new Date();
    return this.data().map((patient) => ({
      ...patient,
      ageInMonths: getPatientAgeInMonths(patient.birthday, today),
      creatorName: this.getCreatorName(patient.createdBy),
      statusSeverity: PATIENT_STATUS_SEVERITY[patient.status],
      displayName: `${patient.surname} ${patient.name}`.trim(),
    }));
  }

  private getCreatorOptions(): ICreatorOption[] {
    return this.creators()
      .map((creator) => {
        const name = this.getCreatorName(creator);
        const label =
          name === creator.email ? name : `${name} (${creator.email})`;
        return { label, value: creator.id };
      })
      .sort((first, second) => first.label.localeCompare(second.label));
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

type TPatientPageRequest = 'first' | 'next' | 'search';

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
