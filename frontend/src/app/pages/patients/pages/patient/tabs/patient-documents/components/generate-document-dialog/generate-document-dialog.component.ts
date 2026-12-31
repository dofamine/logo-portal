import { FieldErrorDirective } from '../../../../../../../../shared/forms/field-error.directive';
import { LocalizedMessagePipe } from '../../../../../../../../core/i18n/localized-message.pipe';
import { TranslocoPipe } from '@jsverse/transloco';
import { Component, input, type OnInit, output, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { DocumentService } from '../../../../../../services/document.service';
import { errorMessage } from '../../../../../../../../shared/utils/error-message';
import { TableLoadErrorComponent } from '../../../../../../../../shared/components/table-load-error/table-load-error.component';
import { DocumentPreviewService } from '../../../../../../../../core/services/document-preview.service';
import { startDownload } from '../../../../../../../../shared/utils/start-download';
import type { ITemplateDocument } from '../../../../../../../../shared/models/template-document.model';
import { TemplateDocumentService } from '../../../../../../../../core/services/template-document.service';
import { StandardFormDirective } from '../../../../../../../../shared/forms/standard-form.directive';
import { RequiredLabelDirective } from '../../../../../../../../shared/forms/required-label.directive';

interface ITemplateDocumentOption {
  document: ITemplateDocument;
  label: string;
  disabled: boolean;
}

interface IDocumentGenerationForm {
  template: FormControl<ITemplateDocumentOption | null>;
}

@Component({
  selector: 'app-generate-document-dialog',
  imports: [
    LocalizedMessagePipe,
    TranslocoPipe,
    ButtonModule,
    DialogModule,
    ReactiveFormsModule,
    FieldErrorDirective,
    StandardFormDirective,
    RequiredLabelDirective,
    SelectModule,
    TableLoadErrorComponent,
  ],
  providers: [TemplateDocumentService],
  templateUrl: './generate-document-dialog.component.html',
  styles: ['label { margin-bottom: 9px; }'],
})
export class GenerateDocumentDialogComponent implements OnInit {
  readonly patientId = input.required<string>();
  readonly dismissed = output<void>();

  // Template selection and loading state.
  readonly templateDocuments = signal<ITemplateDocumentOption[]>([]);
  readonly form = this.createGenerationForm();
  readonly selectedTemplateDocument = this.form.controls.template;
  readonly loadingTemplateDocuments = signal(true);
  readonly templateDocumentsLoadFailed = signal(false);

  // Generation state.
  readonly generatingDocument = signal(false);
  readonly generationError = signal('');

  constructor(
    private readonly templateDocumentService: TemplateDocumentService,
    private readonly documentService: DocumentService,
    private readonly documentPreviewService: DocumentPreviewService,
  ) {}

  ngOnInit(): void {
    void this.loadTemplateDocuments();
  }

  async loadTemplateDocuments(): Promise<void> {
    this.loadingTemplateDocuments.set(true);
    this.templateDocumentsLoadFailed.set(false);
    try {
      const documents =
        await this.templateDocumentService.getTemplateDocuments();
      this.templateDocuments.set(
        documents.map((document) => {
          const disabled = !document.originalFileName
            .toLowerCase()
            .endsWith('.docx');
          const name = document.displayName ?? document.originalFileName;
          return {
            document,
            disabled,
            label: disabled ? name + ' (requires DOCX)' : name,
          };
        }),
      );
    } catch {
      this.templateDocumentsLoadFailed.set(true);
    } finally {
      this.loadingTemplateDocuments.set(false);
    }
  }

  async generateDocument(): Promise<void> {
    const selected = this.selectedTemplateDocument.value;
    if (!selected || selected.disabled || this.generatingDocument()) return;

    this.generatingDocument.set(true);
    this.generationError.set('');
    try {
      const file = await this.documentService.generateDocument(
        this.patientId(),
        selected.document.id,
      );
      this.downloadDocument(file, selected.document.originalFileName);
      this.dismissed.emit();
    } catch (error) {
      this.generationError.set(errorMessage(error));
    } finally {
      this.generatingDocument.set(false);
    }
  }

  previewGeneratedDocument(): void {
    const selected = this.selectedTemplateDocument.value;
    if (!selected || selected.disabled || this.generatingDocument()) return;

    const patientId = this.patientId();
    this.documentPreviewService.openDocumentPreview(
      selected.document.originalFileName,
      () =>
        this.documentService.generateDocument(patientId, selected.document.id),
    );
  }

  private createGenerationForm(): FormGroup<IDocumentGenerationForm> {
    return new FormGroup({
      template: new FormControl<ITemplateDocumentOption | null>(
        null,
        Validators.required,
      ),
    });
  }

  private downloadDocument(file: Blob, fileName: string): void {
    const url = URL.createObjectURL(file);
    try {
      startDownload(url, fileName);
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }
}
