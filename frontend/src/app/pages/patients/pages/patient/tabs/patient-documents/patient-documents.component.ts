import { TranslocoPipe } from '@jsverse/transloco';
import type { IUnsavedChangesPage } from '../../../../../../core/guards/unsaved-changes.guard';
import { LocalizedDatePipe } from '../../../../../../core/i18n/localized-date.pipe';
import { LanguageService } from '../../../../../../core/i18n/language.service';
import { Component, computed, DestroyRef, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DocumentSizePipe } from '../../../../../../shared/pipes/document-size.pipe';
import { ActivatedRoute } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TableLoadErrorComponent } from '../../../../../../shared/components/table-load-error/table-load-error.component';
import { DocumentPreviewService } from '../../../../../../core/services/document-preview.service';
import type { TFileUploadStatus } from '../../../../../../shared/components/document-file-picker/document-file-picker.component';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { EPatientFileType } from '@prisma-shared/enums';
import type { IDocument } from '../../../../../../shared/models/document.model';
import { DocumentService } from '../../../../services/document.service';
import { NotificationService } from '../../../../../../core/services/notification.service';
import { errorMessage } from '../../../../../../shared/utils/error-message';
import { DocumentDialogComponent } from './components/document-dialog/document-dialog.component';
import { GenerateDocumentDialogComponent } from './components/generate-document-dialog/generate-document-dialog.component';
import { startDownload } from '../../../../../../shared/utils/start-download';
import {
  documentActionIcons,
  documentColumns,
  documentDialogTitles,
} from './config';
import type {
  TDocumentAction,
  TDocumentDialogPayload,
  TDocumentSubmission,
} from './documents.model';

@Component({
  selector: 'app-patient-documents',
  imports: [
    TranslocoPipe,
    LocalizedDatePipe,
    DocumentSizePipe,
    ReactiveFormsModule,
    ButtonModule,
    TableLoadErrorComponent,
    InputTextModule,
    TableModule,
    DocumentDialogComponent,
    GenerateDocumentDialogComponent,
  ],
  templateUrl: './patient-documents.component.html',
  styleUrl: './patient-documents.component.css',
})
export class PatientDocumentsComponent implements OnInit, IUnsavedChangesPage {
  // Tab configuration and search.
  readonly canGenerateDocument: boolean;
  readonly documentColumns = documentColumns;
  readonly filenameSearch = new FormControl('', { nonNullable: true });
  // Dialog and request state.
  readonly dialogData = signal<TDocumentDialogPayload | null>(null);
  readonly generateDocumentDialogVisible = signal(false);
  readonly loadingDocuments = signal(false);
  readonly documentsLoadFailed = signal(false);
  readonly savingDocumentChanges = signal(false);
  readonly uploadStates = signal(new Map<File, TFileUploadStatus>());
  readonly documentActionsDisabled = computed(
    () =>
      this.savingDocumentChanges() ||
      this.loadingDocuments() ||
      this.documentsLoadFailed(),
  );
  private readonly documentType: EPatientFileType;
  // Table records and available row actions.
  private readonly documents = signal<IDocument[]>([]);
  readonly documentRows = computed(() =>
    this.documents().map((doc) => ({
      ...doc,
      canPreview: this.documentPreviewService.canPreviewDocument(
        doc.originalFileName,
      ),
      actions: this.getDocumentActions(doc),
    })),
  );

  constructor(
    private readonly documentService: DocumentService,
    private readonly activatedRoute: ActivatedRoute,
    private readonly notificationService: NotificationService,
    private readonly languageService: LanguageService,
    private readonly documentPreviewService: DocumentPreviewService,
    private readonly destroyRef: DestroyRef,
  ) {
    this.documentType = activatedRoute.snapshot.data[
      'documentType'
    ] as EPatientFileType;
    this.canGenerateDocument = this.documentType === EPatientFileType.personal;
  }

  get patientId(): string {
    return this.activatedRoute.parent!.snapshot.paramMap.get('id')!;
  }

  ngOnInit(): void {
    this.activatedRoute.data
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((data) => {
        const documents = data['documents'] as IDocument[] | null;
        this.documents.set(documents ?? []);
        this.documentsLoadFailed.set(documents === null);
        this.loadingDocuments.set(false);
        this.closeDocumentDialog();
        this.generateDocumentDialogVisible.set(false);
      });
  }

  canLeave(): boolean {
    return !this.savingDocumentChanges();
  }

  async loadDocuments(): Promise<void> {
    const patientId = this.patientId;
    this.loadingDocuments.set(true);
    this.documentsLoadFailed.set(false);

    try {
      const documents = await this.documentService.getDocuments(
        patientId,
        this.documentType,
      );
      if (patientId === this.patientId) this.documents.set(documents);
    } catch (error) {
      if (patientId !== this.patientId) return;
      this.documentsLoadFailed.set(true);
      this.notificationService.error(errorMessage(error));
    } finally {
      if (patientId === this.patientId) this.loadingDocuments.set(false);
    }
  }

  closeDocumentDialog(): void {
    this.dialogData.set(null);
    this.uploadStates.set(new Map());
  }

  previewDocument(doc: IDocument): void {
    this.documentPreviewService.openDocumentPreview(
      doc.originalFileName,
      async () => (await this.documentService.getDocumentDownloadUrl(doc)).url,
    );
  }

  async submitDocumentAction(event: TDocumentSubmission): Promise<void> {
    const dialog = this.dialogData();
    if (!dialog || this.savingDocumentChanges()) return;
    this.savingDocumentChanges.set(true);

    try {
      if (event.action === 'upload') {
        await this.uploadDocuments(this.patientId, event);
      } else if (dialog.action !== 'upload') {
        await this.changeDocument(dialog.doc, event);
      }
    } catch (error) {
      this.notificationService.error(errorMessage(error));
    } finally {
      this.savingDocumentChanges.set(false);
    }
  }

  async downloadDocument(doc: IDocument): Promise<void> {
    try {
      const { url } = await this.documentService.getDocumentDownloadUrl(doc);
      startDownload(url, doc.originalFileName);
    } catch (error) {
      this.notificationService.error(errorMessage(error));
    }
  }

  private async uploadDocuments(
    patientId: string,
    { files, queue }: Extract<TDocumentSubmission, { action: 'upload' }>,
  ): Promise<void> {
    let uploaded = 0;

    for (const file of files) {
      if (await this.uploadDocumentFile(patientId, file)) {
        uploaded++;
      }
    }

    if (uploaded) {
      this.notificationService.success('ui.uploadedUploadedOfTotalDocuments', {
        uploaded,
        total: files.length,
      });
      if (queue.every((file) => this.uploadStates().get(file) === 'uploaded')) {
        this.closeDocumentDialog();
      }

      await this.loadDocuments();
    }
  }

  private async uploadDocumentFile(
    patientId: string,
    file: File,
  ): Promise<boolean> {
    try {
      await this.documentService.uploadDocument(
        patientId,
        file,
        this.documentType,
      );
      this.setFileUploadStatus(file, 'uploaded');
      return true;
    } catch (error) {
      this.setFileUploadStatus(file, 'failed');
      this.notificationService.error('ui.couldNotUploadFilenameError', {
        filename: file.name,
        error: this.languageService.translate(errorMessage(error)),
      });
      return false;
    }
  }

  private setFileUploadStatus(file: File, state: TFileUploadStatus): void {
    this.uploadStates.update((states) => new Map(states).set(file, state));
  }

  private async changeDocument(
    doc: IDocument,
    event: Exclude<TDocumentSubmission, { action: 'upload' }>,
  ): Promise<void> {
    switch (event.action) {
      case 'update':
        await this.documentService.renameDocument(doc, event.name);
        break;
      case 'restore':
        await this.documentService.restoreDocument(doc);
        break;
      case 'delete':
        await this.documentService.deleteDocument(doc);
        break;
    }

    this.closeDocumentDialog();
    await this.loadDocuments();
  }

  private getDocumentActions(
    doc: IDocument,
  ): { action: TDocumentAction; icon: string; title: string }[] {
    const actions: TDocumentAction[] = doc.scheduledDeletionAt
      ? ['restore', 'delete']
      : ['update', 'delete'];

    return actions.map((action) => ({
      action,
      icon: documentActionIcons[action],
      title: documentDialogTitles[action],
    }));
  }
}
