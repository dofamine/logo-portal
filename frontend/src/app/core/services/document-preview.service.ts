import { Injectable } from '@angular/core';
import { DialogService } from 'primeng/dynamicdialog';
import {
  DocumentPreviewComponent,
  type TDocumentPreviewSource,
} from '../../shared/components/document-preview/document-preview.component';

@Injectable({ providedIn: 'root' })
export class DocumentPreviewService {
  constructor(private readonly dialogService: DialogService) {}

  canPreviewDocument(fileName: string): boolean {
    return this.getDocumentPreviewFormat(fileName) !== null;
  }

  openDocumentPreview(
    fileName: string,
    getDocumentSource: TDocumentPreviewSource,
  ): void {
    const format = this.getDocumentPreviewFormat(fileName);
    if (!format) return;

    this.dialogService.open(DocumentPreviewComponent, {
      header: fileName,
      inputValues: { fileName, format, getDocumentSource },
      modal: true,
      showHeader: true,
      closable: true,
      maximizable: true,
      closeOnEscape: true,
      autoZIndex: true,
      width: 'min(96vw, 100vh)',
      contentStyle: { display: 'flex', flexDirection: 'column' },
    });
  }

  private getDocumentPreviewFormat(fileName: string): 'pdf' | 'docx' | null {
    const name = fileName.toLowerCase();
    if (name.endsWith('.pdf')) return 'pdf';
    if (name.endsWith('.docx')) return 'docx';
    return null;
  }
}
