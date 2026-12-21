import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedDatePipe } from '../../core/i18n/localized-date.pipe';
import { Component, computed, type OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { EUserRole } from '../../shared/models/user.model';
import { NotificationService } from '../../core/services/notification.service';
import { UserService } from '../../core/services/user.service';
import { errorMessage } from '../../shared/utils/error-message';
import { DocumentPreviewService } from '../../core/services/document-preview.service';
import { TableLoadErrorComponent } from '../../shared/components/table-load-error/table-load-error.component';
import { DocumentSizePipe } from '../../shared/pipes/document-size.pipe';
import { TemplateDocumentUploadComponent } from './components/template-document-upload/template-document-upload.component';
import type {
  ITemplateDocument,
  ITemplateDocumentUpload,
} from '../../shared/models/template-document.model';
import { TemplateDocumentService } from '../../core/services/template-document.service';

@Component({
  imports: [
    TranslocoPipe,
    ButtonModule,
    LocalizedDatePipe,
    DialogModule,
    DocumentSizePipe,
    InputTextModule,
    ReactiveFormsModule,
    TableLoadErrorComponent,
    TableModule,
    TemplateDocumentUploadComponent,
  ],
  providers: [TemplateDocumentService],
  templateUrl: './template-documents.page.html',
  styleUrl: './template-documents.page.css',
})
export class TemplateDocumentsPage implements OnInit {
  readonly loadingTemplateDocuments = signal(true);
  readonly templateDocumentsLoadFailed = signal(false);
  readonly search = new FormControl('', { nonNullable: true });
  // Administrative actions and dialogs.
  readonly canManageTemplateDocuments = computed(
    () => this.userService.currentUser()?.role === EUserRole.admin,
  );
  readonly uploadDialogVisible = signal(false);
  readonly selectedTemplateDocument = signal<ITemplateDocument | null>(null);
  readonly uploadingTemplateDocument = signal(false);
  readonly deletingTemplateDocument = signal(false);
  // Document records and table presentation.
  private readonly templateDocuments = signal<ITemplateDocument[]>([]);
  readonly templateDocumentRows = computed(() =>
    this.templateDocuments().map((document) => ({
      ...document,
      canPreview: this.documentPreviewService.canPreviewDocument(
        document.originalFileName,
      ),
      downloadUrl: this.templateDocumentService.getTemplateDocumentDownloadUrl(
        document.id,
      ),
      uploader: document.uploadedBy
        ? [document.uploadedBy.name, document.uploadedBy.surname]
            .join(' ')
            .trim() || document.uploadedBy.email
        : null,
    })),
  );

  constructor(
    private readonly templateDocumentService: TemplateDocumentService,
    private readonly userService: UserService,
    private readonly notificationService: NotificationService,
    private readonly documentPreviewService: DocumentPreviewService,
  ) {}

  ngOnInit(): void {
    void this.loadTemplateDocuments();
  }

  previewTemplateDocument(document: ITemplateDocument): void {
    this.documentPreviewService.openDocumentPreview(
      document.originalFileName,
      () =>
        this.templateDocumentService.getTemplateDocumentDownloadUrl(
          document.id,
        ),
    );
  }

  async loadTemplateDocuments(): Promise<void> {
    this.loadingTemplateDocuments.set(true);
    this.templateDocumentsLoadFailed.set(false);

    try {
      this.templateDocuments.set(
        await this.templateDocumentService.getTemplateDocuments(),
      );
    } catch {
      this.templateDocuments.set([]);
      this.templateDocumentsLoadFailed.set(true);
    } finally {
      this.loadingTemplateDocuments.set(false);
    }
  }

  async uploadTemplateDocument(upload: ITemplateDocumentUpload): Promise<void> {
    if (!this.canManageTemplateDocuments() || this.uploadingTemplateDocument())
      return;

    this.uploadingTemplateDocument.set(true);
    try {
      await this.templateDocumentService.uploadTemplateDocument(upload);
      this.uploadDialogVisible.set(false);
      this.notificationService.success('ui.templateDocumentUploaded');
      await this.loadTemplateDocuments();
    } catch (error) {
      this.notificationService.error(errorMessage(error));
    } finally {
      this.uploadingTemplateDocument.set(false);
    }
  }

  async deleteTemplateDocument(): Promise<void> {
    const document = this.selectedTemplateDocument();
    if (
      !document ||
      !this.canManageTemplateDocuments() ||
      this.deletingTemplateDocument()
    ) {
      return;
    }

    this.deletingTemplateDocument.set(true);
    try {
      await this.templateDocumentService.deleteTemplateDocument(document.id);
      this.selectedTemplateDocument.set(null);
      this.notificationService.success('ui.templateDocumentDeleted');
      await this.loadTemplateDocuments();
    } catch (error) {
      this.notificationService.error(errorMessage(error));
    } finally {
      this.deletingTemplateDocument.set(false);
    }
  }
}
