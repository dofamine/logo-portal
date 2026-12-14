import type { IUnsavedChangesPage } from '../../../../../../core/guards/unsaved-changes.guard';
import { DatePipe } from '@angular/common';
import { Component, computed, OnInit, signal } from '@angular/core';
import { DocumentSizePipe } from '../../../../../../shared/pipes/document-size.pipe';
import { ActivatedRoute } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import type { MenuItem } from 'primeng/api';
import { TableLoadErrorComponent } from '../../../../../../shared/components/table-load-error/table-load-error.component';
import { DocumentPreviewService } from '../../../../../../shared/components/document-preview/document-preview.service';
import type { TFileUploadStatus } from '../../../../../../shared/components/document-file-picker/document-file-picker.component';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import type { IDocument } from '../../../../../../core/models/document.model';
import { DocumentService } from '../../../../../../core/services/document.service';
import { NotificationService } from '../../../../../../core/services/notification.service';
import { errorMessage } from '../../../../../../core/utils/error-message';
import { RowActionsMenuComponent } from '../../../../../../shared/components/row-actions-menu/row-actions-menu.component';
import { DocumentDialogComponent } from './components/document-dialog.component';
import { GenerateDocumentDialogComponent } from './components/generate-document-dialog.component';
import { DocumentVersionsComponent } from './components/document-versions/document-versions.component';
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
    DatePipe,
    DocumentSizePipe,
    ReactiveFormsModule,
    ButtonModule,
    TableLoadErrorComponent,
    InputTextModule,
    TableModule,
    RowActionsMenuComponent,
    DocumentDialogComponent,
    GenerateDocumentDialogComponent,
    DocumentVersionsComponent,
  ],
  templateUrl: './patient-documents.component.html',
  styleUrl: './patient-documents.component.css',
})
export class PatientDocumentsComponent implements OnInit, IUnsavedChangesPage {
  readonly documentColumns = documentColumns;
  readonly filenameSearch = new FormControl('', { nonNullable: true });
  // Dialog and request state.
  readonly dialogData = signal<TDocumentDialogPayload | null>(null);
  readonly generateDocumentDialogVisible = signal(false);
  readonly loadingDocuments = signal(false);
  readonly documentsLoadFailed = signal(false);
  readonly savingDocumentChanges = signal(false);
  readonly uploadStates = signal(new Map<File, TFileUploadStatus>());
  // Document selected for version history.
  readonly selectedDocument = signal<IDocument | null>(null);
  // Table records, menu items and filters.
  private readonly documents = signal<IDocument[]>([]);
  readonly documentRows = computed(() =>
    this.documents().map((doc) => ({
      ...doc,
      menu: this.getDocumentMenuItems(doc),
    })),
  );

  constructor(
    private readonly documentService: DocumentService,
    private readonly activatedRoute: ActivatedRoute,
    private readonly notificationService: NotificationService,
    private readonly documentPreviewService: DocumentPreviewService,
  ) {}

  get patientId(): string {
    return this.activatedRoute.parent!.snapshot.paramMap.get('id')!;
  }

  ngOnInit(): void {
    const documents = this.activatedRoute.snapshot.data['documents'] as
      IDocument[] | null;
    this.documents.set(documents ?? []);
    this.documentsLoadFailed.set(documents === null);
  }

  canLeave(): boolean {
    return !this.savingDocumentChanges();
  }

  async loadDocuments(): Promise<void> {
    const patientId = this.patientId;
    this.loadingDocuments.set(true);
    this.documentsLoadFailed.set(false);

    try {
      const documents = await this.documentService.getDocuments(patientId);
      if (patientId === this.patientId) this.documents.set(documents);
    } catch (error) {
      this.documentsLoadFailed.set(true);
      this.notificationService.error(errorMessage(error));
    } finally {
      this.loadingDocuments.set(false);
    }
  }

  closeDocumentDialog(): void {
    this.dialogData.set(null);
    this.uploadStates.set(new Map());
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

  private async downloadDocument(doc: IDocument): Promise<void> {
    try {
      const { url } = await this.documentService.getDocumentDownloadUrl(doc);
      startDownload(url, doc.originalFileName);
    } catch (error) {
      this.notificationService.error(errorMessage(error));
    }
  }

  private previewDocument(doc: IDocument): void {
    this.documentPreviewService.openDocumentPreview(doc.originalFileName, async () =>
      (await this.documentService.getDocumentDownloadUrl(doc)).url,
    );
  }

  private async uploadDocuments(
    patientId: string,
    { files, queue }: Extract<TDocumentSubmission, { action: 'upload' }>,
  ): Promise<void> {
    let uploaded = 0;

    for (const file of files) {
      if (
        await this.saveDocumentFile(file, () =>
          this.documentService.uploadDocument(patientId, file),
        )
      ) {
        uploaded++;
      }
    }

    if (uploaded) {
      this.notificationService.success(
        `Uploaded ${uploaded} of ${files.length} documents.`,
      );
      if (queue.every((file) => this.uploadStates().get(file) === 'uploaded')) {
        this.closeDocumentDialog();
      }

      await this.loadDocuments();
    }
  }

  private async saveDocumentFile(
    file: File,
    send: () => Promise<void>,
  ): Promise<boolean> {
    try {
      await send();
      this.setFileUploadStatus(file, 'uploaded');
      return true;
    } catch (error) {
      this.setFileUploadStatus(file, 'failed');
      this.notificationService.error(
        `Could not upload "${file.name}". ${errorMessage(error)}`,
      );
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
      case 'replace':
        if (
          await this.saveDocumentFile(event.file, () =>
            this.documentService.replaceDocumentContent(doc, event.file),
          )
        ) {
          this.closeDocumentDialog();
          await this.loadDocuments();
        }
        return;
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

  private getDocumentMenuItems(doc: IDocument): MenuItem[] {
    const actions: TDocumentAction[] = doc.scheduledDeletionAt
      ? ['restore', 'delete']
      : ['update', 'replace', 'delete'];

    const dialogItems = actions.map((action) => ({
      label: documentDialogTitles[action],
      icon: documentActionIcons[action],
      command: () => this.dialogData.set({ action, doc }),
    }));

    const menuItems: MenuItem[] = [
      {
        label: 'Download',
        icon: 'pi pi-download',
        command: () => void this.downloadDocument(doc),
      },
      ...dialogItems,
    ];
    if (this.documentPreviewService.canPreviewDocument(doc.originalFileName)) {
      menuItems.unshift({
        label: 'Preview',
        icon: 'pi pi-eye',
        command: () => this.previewDocument(doc),
      });
    }
    return menuItems;
  }
}
