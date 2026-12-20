import { TranslocoPipe } from '@jsverse/transloco';
import { Component, input, output } from '@angular/core';
import { BadgeModule } from 'primeng/badge';
import { ButtonModule } from 'primeng/button';
import { FileUploadModule } from 'primeng/fileupload';
import { MessageModule } from 'primeng/message';

export type TFileUploadStatus = 'uploaded' | 'failed';

@Component({
  selector: 'app-document-file-picker',
  imports: [TranslocoPipe, BadgeModule, ButtonModule, FileUploadModule, MessageModule],
  templateUrl: './document-file-picker.component.html',
  styleUrl: './document-file-picker.component.css',
})
export class DocumentFilePickerComponent {
  // Picker settings and upload progress supplied by the dialog.
  readonly accept = input.required<string>();
  readonly hint = input.required<string>();
  readonly multiple = input(false);
  readonly disabled = input(false);
  readonly invalid = input(false);
  readonly uploadStates = input<ReadonlyMap<File, TFileUploadStatus>>();

  // Selection changes and retry intent.
  readonly filesChange = output<File[]>();
  readonly retry = output<File>();

  removeFile(file: File, files: File[]): void {
    this.filesChange.emit(files.filter((queuedFile) => queuedFile !== file));
  }
}
