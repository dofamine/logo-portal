import { RequiredLabelDirective } from '../../../../../../../../shared/forms/required-label.directive';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  Component,
  computed,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { MessageModule } from 'primeng/message';
import { InputTextModule } from 'primeng/inputtext';
import {
  DocumentFilePickerComponent,
  type TFileUploadStatus,
} from '../../../../../../../../shared/components/document-file-picker/document-file-picker.component';
import { documentDialogTitles } from '../../config';
import type {
  TDocumentDialogPayload,
  TDocumentSubmission,
} from '../../documents.model';
import { StandardFormDirective } from '../../../../../../../../shared/forms/standard-form.directive';
import { ControlErrorPipe } from '../../../../../../../../shared/pipes/control-error.pipe';

interface IDocumentForm {
  name: FormControl<string>;
  files: FormControl<File[]>;
}

@Component({
  selector: 'app-document-dialog',
  imports: [
    TranslocoPipe,
    ReactiveFormsModule,
    StandardFormDirective,
    RequiredLabelDirective,
    ControlErrorPipe,
    ButtonModule,
    DialogModule,
    DocumentFilePickerComponent,
    MessageModule,
    InputTextModule,
  ],
  templateUrl: './document-dialog.component.html',
  styleUrl: './document-dialog.component.css',
})
export class DocumentDialogComponent implements OnInit {
  // Dialog inputs and intent.
  readonly dialogPayload = input.required<TDocumentDialogPayload>();
  readonly savingDocumentChanges = input(false);
  readonly uploadStates =
    input.required<ReadonlyMap<File, TFileUploadStatus>>();
  readonly dismissed = output<void>();
  readonly submitted = output<TDocumentSubmission>();

  // Local form and dialog presentation.
  readonly form = this.initializeDocumentForm();
  readonly uploadSelectionError = signal('');
  readonly hasUploadAttempts = computed(() => this.uploadStates().size > 0);
  readonly fileExtension = computed(() => this.getFilenameExtension());
  readonly title = computed(
    () => documentDialogTitles[this.dialogPayload().action],
  );
  private readonly files = toSignal(this.form.controls.files.valueChanges, {
    initialValue: [],
  });
  readonly pendingFiles = computed(() =>
    this.files().filter((file) => !this.uploadStates().has(file)),
  );

  ngOnInit(): void {
    const dialogPayload = this.dialogPayload();
    const controls = this.form.controls;

    if (dialogPayload.action === 'upload')
      controls.files.addValidators(Validators.required);
    if (dialogPayload.action === 'update') {
      controls.name.addValidators([
        Validators.pattern(/\S/),
        Validators.required,
        Validators.maxLength(255 - this.fileExtension().length),
      ]);
      const filename = dialogPayload.doc.originalFileName;
      controls.name.setValue(
        filename.substring(0, filename.length - this.fileExtension().length),
      );
    }

    Object.values(controls).forEach((control) =>
      control.updateValueAndValidity(),
    );
  }

  selectFiles(files: File[]): void {
    this.uploadSelectionError.set('');
    const selection = this.form.controls.files;
    selection.markAsDirty();
    selection.setValue(files);
  }

  submitDocumentAction(): void {
    if (this.savingDocumentChanges()) return;

    const { name } = this.form.getRawValue();
    const { action } = this.dialogPayload();

    switch (action) {
      case 'upload':
        return this.submitPendingFiles();
      case 'update':
        return this.submitted.emit({
          action,
          name: name.trim() + this.fileExtension(),
        });
      case 'restore':
      case 'delete':
        return this.submitted.emit({ action });
    }
  }

  retryFileUpload(file: File): void {
    if (
      this.savingDocumentChanges() ||
      this.uploadStates().get(file) !== 'failed'
    )
      return;

    this.uploadSelectionError.set('');
    this.submitFiles([file]);
  }

  private submitPendingFiles(): void {
    const files = this.pendingFiles();
    if (!files.length) {
      this.uploadSelectionError.set('ui.chooseANewFileOrRetryAFailed');
      return;
    }

    this.uploadSelectionError.set('');
    this.submitFiles(files);
  }

  private submitFiles(files: File[]): void {
    if (!files.length) return;

    this.submitted.emit({ action: 'upload', files, queue: this.files() });
  }

  private getFilenameExtension(): string {
    const dialog = this.dialogPayload();
    if (dialog.action !== 'update') return '';

    const name = dialog.doc.originalFileName;
    const dot = name.lastIndexOf('.');
    return dot > 0 ? name.slice(dot) : '';
  }

  private initializeDocumentForm(): FormGroup<IDocumentForm> {
    return new FormGroup({
      name: new FormControl('', { nonNullable: true }),
      files: new FormControl<File[]>([], { nonNullable: true }),
    });
  }
}
