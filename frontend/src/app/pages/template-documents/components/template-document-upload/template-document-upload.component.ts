import { TranslocoPipe } from '@jsverse/transloco';
import { Component, input, output } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { DocumentFilePickerComponent } from '../../../../shared/components/document-file-picker/document-file-picker.component';
import type { ITemplateDocumentUpload } from '../../../../shared/models/template-document.model';

interface ITemplateDocumentForm {
  file: FormControl<File | null>;
  displayName: FormControl<string>;
}

@Component({
  selector: 'app-template-document-upload',
  imports: [
    TranslocoPipe,
    ButtonModule,
    DialogModule,
    DocumentFilePickerComponent,
    InputTextModule,
    MessageModule,
    ReactiveFormsModule,
  ],
  templateUrl: './template-document-upload.component.html',
  styleUrl: './template-document-upload.component.css',
})
export class TemplateDocumentUploadComponent {
  // Dialog inputs and intent.
  readonly uploadingTemplateDocument = input(false);
  readonly dismissed = output<void>();
  readonly submitted = output<ITemplateDocumentUpload>();

  // File and metadata form.
  readonly form = this.createUploadForm();

  selectTemplateDocument(files: File[]): void {
    this.form.controls.file.setValue(files[0] ?? null);
  }

  submitTemplateDocument(): void {
    if (this.uploadingTemplateDocument()) return;

    this.form.markAllAsTouched();
    const { file, displayName } = this.form.getRawValue();
    if (this.form.invalid || !file) return;

    this.submitted.emit({ file, displayName: displayName.trim() });
  }

  private createUploadForm(): FormGroup<ITemplateDocumentForm> {
    return new FormGroup({
      file: new FormControl<File | null>(null, Validators.required),
      displayName: new FormControl('', {
        nonNullable: true,
        validators: Validators.maxLength(1024),
      }),
    });
  }
}
