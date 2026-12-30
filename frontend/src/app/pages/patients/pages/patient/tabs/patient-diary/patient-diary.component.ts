import { getUniquePageItems } from '../../../../../../shared/utils/unique-page-items';
import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedDatePipe } from '../../../../../../core/i18n/localized-date.pipe';
import {
  Component,
  DestroyRef,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { PanelModule } from 'primeng/panel';
import {
  catchError,
  EMPTY,
  finalize,
  map,
  type Observable,
  of,
  Subject,
  switchMap,
  timer,
} from 'rxjs';
import { IUnsavedChangesPage } from '../../../../../../core/guards/unsaved-changes.guard';
import {
  IPatientNote,
  IPatientNoteCursor,
  IPatientNotePage,
  IPatientNoteQuery,
  ISavePatientNote,
  TPatientNoteSort,
} from '../../../../../../shared/models/patient-note.model';
import { EUserRole } from '../../../../../../shared/models/user.model';
import { NotificationService } from '../../../../../../core/services/notification.service';
import { PatientNoteService } from '../../../../services/patient-note.service';
import { UnsavedChangesService } from '../../../../../../core/services/unsaved-changes.service';
import { UserService } from '../../../../../../core/services/user.service';
import { errorMessage } from '../../../../../../shared/utils/error-message';
import { SortButtonComponent } from '../../../../../../shared/components/sort-button/sort-button.component';
import { UnsavedChangesDirective } from '../../../../../../shared/directives/unsaved-changes.directive';
import { patientId } from '../../../../resolvers/patient-tab.resolvers';
import { PatientNoteDialogComponent } from './components/patient-note-dialog/patient-note-dialog.component';
import { TNoteDialog } from './patient-diary.model';
import { VirtualScrollDirective } from './virtual-scroll.directive';

interface INoteFilters {
  search: FormControl<string>;
  sort: FormControl<TPatientNoteSort>;
}

interface INotesRequest {
  cursor: IPatientNoteCursor | null;
  search: boolean;
}

interface ILoadedNotesPage {
  page: IPatientNotePage;
  append: boolean;
}

const defaultNoteQuery: IPatientNoteQuery = { search: '', sort: 'desc' };

@Component({
  selector: 'app-patient-diary',
  providers: [UnsavedChangesService],
  imports: [
    TranslocoPipe,
    ButtonModule,
    SortButtonComponent,
    InputTextModule,
    LocalizedDatePipe,
    PanelModule,
    ReactiveFormsModule,
    PatientNoteDialogComponent,
    UnsavedChangesDirective,
    VirtualScrollDirective,
  ],
  templateUrl: './patient-diary.component.html',
  styleUrls: ['../patient-tab.css', './patient-diary.component.css'],
})
export class PatientDiaryComponent implements OnInit, IUnsavedChangesPage {
  // Notes, pagination, and expanded panels.
  readonly notes = signal<IPatientNote[]>([]);
  readonly nextCursor = signal<IPatientNoteCursor | null>(null);
  readonly expandedNoteIds = signal<ReadonlySet<string>>(new Set());
  readonly loadingNotes = signal(false);
  readonly notesLoadFailed = signal(false);
  // Search and date sort.
  readonly noteFilters = this.createNoteFilters();
  readonly noteQuery = signal(defaultNoteQuery);
  // Note dialog and mutation state.
  readonly noteDialog = signal<TNoteDialog | null>(null);
  readonly dialog = viewChild(PatientNoteDialogComponent);
  readonly savingNote = signal(false);
  private readonly notesRequests = new Subject<INotesRequest | null>();
  private expandNewNotes = false;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly patientNoteService: PatientNoteService,
    private readonly userService: UserService,
    private readonly notifications: NotificationService,
    private readonly unsavedChanges: UnsavedChangesService,
    private readonly destroyRef: DestroyRef,
  ) {}

  get hasUnsavedChanges(): boolean {
    return !!this.dialog()?.form.dirty;
  }

  ngOnInit(): void {
    this.notesRequests
      .pipe(
        switchMap((request) => (request ? this.getNotesPage(request) : EMPTY)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ page, append }) => this.setNotesPage(page, append));

    this.route.data
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((data) =>
        this.setInitialNotes(data['notes'] as IPatientNotePage | null),
      );
    this.observeNoteFilters();
  }

  canLeave(): boolean | Promise<boolean> {
    return this.unsavedChanges.canLeave(
      this.hasUnsavedChanges,
      this.savingNote(),
    );
  }

  canManageNote(note: IPatientNote): boolean {
    const user = this.userService.currentUser();
    return (
      !!user && (user.role === EUserRole.admin || user.id === note.createdById)
    );
  }

  setNoteCollapsed(noteId: string, collapsed: boolean | undefined): void {
    this.expandedNoteIds.update((openNotes) => {
      const next = new Set(openNotes);
      if (collapsed) next.delete(noteId);
      else next.add(noteId);
      return next;
    });
  }

  expandAllNotes(): void {
    this.expandNewNotes = true;
    this.expandedNoteIds.set(new Set(this.notes().map((note) => note.id)));
  }

  collapseAllNotes(): void {
    this.expandNewNotes = false;
    this.expandedNoteIds.set(new Set());
  }

  loadMoreNotes(retry = false): void {
    if (this.loadingNotes() || this.savingNote()) return;

    const failed = this.notesLoadFailed();
    if (failed && !retry) return;

    const cursor = this.nextCursor();
    if (cursor || failed) this.notesRequests.next({ cursor, search: false });
  }

  async saveNote(payload: ISavePatientNote): Promise<void> {
    const dialog = this.noteDialog();
    if (!dialog || dialog.mode === 'delete') return;

    const id = patientId(this.route.snapshot);
    if (dialog.mode === 'create') {
      await this.saveNoteChange(
        () => this.patientNoteService.createNote(id, payload),
        'ui.noteCreated',
      );
    } else if (this.canManageNote(dialog.note)) {
      await this.saveNoteChange(
        () => this.patientNoteService.updateNote(id, dialog.note.id, payload),
        'ui.noteUpdated',
      );
    }
  }

  async deleteNote(): Promise<void> {
    const dialog = this.noteDialog();
    if (dialog?.mode !== 'delete' || !this.canManageNote(dialog.note)) return;

    const id = patientId(this.route.snapshot);
    await this.saveNoteChange(
      () => this.patientNoteService.deleteNote(id, dialog.note.id),
      'ui.noteDeleted',
    );
  }

  protected toggleNoteSort(): void {
    const sort = this.noteFilters.controls.sort;
    sort.setValue(sort.value === 'desc' ? 'asc' : 'desc');
  }

  private setInitialNotes(page: IPatientNotePage | null): void {
    this.notesRequests.next(null);
    this.expandNewNotes = false;
    this.noteFilters.reset(defaultNoteQuery, { emitEvent: false });
    this.noteQuery.set(defaultNoteQuery);
    this.loadingNotes.set(false);
    this.noteDialog.set(null);
    this.setNotesPage(page);
    this.notesLoadFailed.set(!page);
  }

  private createNoteFilters(): FormGroup<INoteFilters> {
    return new FormGroup<INoteFilters>({
      search: new FormControl(defaultNoteQuery.search, { nonNullable: true }),
      sort: new FormControl(defaultNoteQuery.sort, { nonNullable: true }),
    });
  }

  private observeNoteFilters(): void {
    const { search, sort } = this.noteFilters.controls;
    search.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.updateNoteQuery(true));
    sort.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.updateNoteQuery(false));
  }

  private updateNoteQuery(debounceSearch: boolean): void {
    const { search, sort } = this.noteFilters.getRawValue();
    const term = search.trim();
    const previous = this.noteQuery();
    if (term === previous.search && sort === previous.sort) return;

    this.noteQuery.set({ search: term, sort });
    this.setNotesPage(null);
    this.notesRequests.next({ cursor: null, search: debounceSearch });
  }

  private setNotesPage(page: IPatientNotePage | null, append = false): void {
    const loadedNotes = append ? this.notes() : [];
    const newNotes = getUniquePageItems(loadedNotes, page?.notes ?? []);
    const expandedIds = append ? this.expandedNoteIds() : [];
    const newExpandedIds = this.expandNewNotes
      ? newNotes.map((note) => note.id)
      : [];

    this.notes.set([...loadedNotes, ...newNotes]);
    this.expandedNoteIds.set(new Set([...expandedIds, ...newExpandedIds]));
    this.nextCursor.set(page?.nextCursor ?? null);
  }

  private getNotesPage({
    cursor,
    search,
  }: INotesRequest): Observable<ILoadedNotesPage> {
    this.loadingNotes.set(true);
    this.notesLoadFailed.set(false);
    const id = patientId(this.route.snapshot);
    const query = this.noteQuery();

    return (search ? timer(300) : of(0)).pipe(
      switchMap(() => this.patientNoteService.getNotes(id, cursor, query)),
      map((page) => ({ page, append: cursor !== null })),
      catchError(() => {
        this.notesLoadFailed.set(true);
        return EMPTY;
      }),
      finalize(() => this.loadingNotes.set(false)),
    );
  }

  private async saveNoteChange(
    request: () => Promise<unknown>,
    message: string,
  ): Promise<void> {
    if (this.savingNote()) return;

    this.savingNote.set(true);
    try {
      await request();
      this.noteDialog.set(null);
      this.notifications.success(message);
      this.setNotesPage(null);
      this.notesRequests.next({ cursor: null, search: false });
    } catch (error) {
      this.notifications.error(errorMessage(error));
    } finally {
      this.savingNote.set(false);
    }
  }
}
