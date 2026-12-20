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
import { ActivatedRoute } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { PanelModule } from 'primeng/panel';
import { IUnsavedChangesPage } from '../../../../../../core/guards/unsaved-changes.guard';
import {
  IPatientNote,
  IPatientNoteCursor,
  IPatientNotePage,
  ISavePatientNote,
} from '../../../../../../core/models/patient-note.model';
import { EUserRole } from '../../../../../../core/models/user.model';
import { NotificationService } from '../../../../../../core/services/notification.service';
import { PatientNoteService } from '../../../../../../core/services/patient-note.service';
import { UnsavedChangesService } from '../../../../../../core/services/unsaved-changes.service';
import { UserService } from '../../../../../../core/services/user.service';
import { errorMessage } from '../../../../../../core/utils/error-message';
import { UnsavedChangesDirective } from '../../../../../../shared/directives/unsaved-changes.directive';
import { patientId } from '../../../../resolvers/patient-tab.resolvers';
import { PatientNoteDialogComponent } from './components/patient-note-dialog.component';
import { TNoteDialog } from './patient-diary.model';
import { VirtualScrollDirective } from './virtual-scroll.directive';

@Component({
  selector: 'app-patient-diary',
  providers: [UnsavedChangesService],
  imports: [
    TranslocoPipe,
    ButtonModule,
    LocalizedDatePipe,
    PanelModule,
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
  private notesRequestId = 0;
  private noteExpansionPreference: 'default' | 'expanded' | 'collapsed' =
    'default';

  // Note dialog and mutation state.
  readonly noteDialog = signal<TNoteDialog | null>(null);
  readonly dialog = viewChild(PatientNoteDialogComponent);
  readonly savingNote = signal(false);

  constructor(
    private readonly route: ActivatedRoute,
    private readonly patientNoteService: PatientNoteService,
    private readonly userService: UserService,
    private readonly notifications: NotificationService,
    private readonly unsavedChanges: UnsavedChangesService,
    private readonly destroyRef: DestroyRef,
  ) {}

  ngOnInit(): void {
    this.route.data
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((data) =>
        this.setInitialNotes(data['notes'] as IPatientNotePage | null),
      );
  }

  get hasUnsavedChanges(): boolean {
    return !!this.dialog()?.form.dirty;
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
    this.noteExpansionPreference = 'expanded';
    this.expandedNoteIds.set(new Set(this.notes().map((note) => note.id)));
  }

  collapseAllNotes(): void {
    this.noteExpansionPreference = 'collapsed';
    this.expandedNoteIds.set(new Set());
  }

  async loadMoreNotes(retry = false): Promise<void> {
    if (this.loadingNotes() || this.savingNote()) return;

    const failed = this.notesLoadFailed();
    if (failed && !retry) return;

    const cursor = this.nextCursor();
    if (cursor || failed) await this.loadNotes(cursor);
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

  private setInitialNotes(page: IPatientNotePage | null): void {
    this.notesRequestId++;
    this.noteExpansionPreference = 'default';
    this.loadingNotes.set(false);
    this.noteDialog.set(null);
    this.setNotesPage(page);
    this.notesLoadFailed.set(!page);
  }

  private setNotesPage(page: IPatientNotePage | null, append = false): void {
    const loadedNotes = append ? this.notes() : [];
    const loadedIds = new Set(loadedNotes.map((note) => note.id));
    const newNotes = (page?.notes ?? []).filter(
      (note) => !loadedIds.has(note.id),
    );
    const expandedIds = append ? this.expandedNoteIds() : [];
    const newExpandedIds = this.getExpandedNotes(newNotes, append).map(
      (note) => note.id,
    );

    this.notes.set([...loadedNotes, ...newNotes]);
    this.expandedNoteIds.set(new Set([...expandedIds, ...newExpandedIds]));
    this.nextCursor.set(page?.nextCursor ?? null);
  }

  private getExpandedNotes(
    notes: IPatientNote[],
    append: boolean,
  ): IPatientNote[] {
    if (this.noteExpansionPreference === 'expanded') return notes;
    return !append && this.noteExpansionPreference === 'default'
      ? notes.slice(0, 5)
      : [];
  }

  private async loadNotes(cursor: IPatientNoteCursor | null): Promise<void> {
    const requestId = ++this.notesRequestId;
    this.loadingNotes.set(true);
    this.notesLoadFailed.set(false);
    try {
      const page = await this.patientNoteService.getNotes(
        patientId(this.route.snapshot),
        cursor,
      );
      if (this.isCurrentRequest(requestId)) this.setNotesPage(page, !!cursor);
    } catch {
      if (this.isCurrentRequest(requestId)) this.notesLoadFailed.set(true);
    } finally {
      if (this.isCurrentRequest(requestId)) this.loadingNotes.set(false);
    }
  }

  private isCurrentRequest(requestId: number): boolean {
    return !this.destroyRef.destroyed && requestId === this.notesRequestId;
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
      await this.loadNotes(null);
    } catch (error) {
      this.notifications.error(errorMessage(error));
    } finally {
      this.savingNote.set(false);
    }
  }
}
