import { TranslocoPipe } from '@jsverse/transloco';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, input, OnInit, signal } from '@angular/core';
import {
  DomSanitizer,
  type SafeHtml,
  type SafeResourceUrl,
} from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { DynamicDialogRef } from 'primeng/dynamicdialog';
import { firstValueFrom } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

export type TDocumentPreviewSource = () => string | Promise<string | Blob>;

@Component({
  imports: [TranslocoPipe, ButtonModule],
  templateUrl: './document-preview.component.html',
  styles: [
    ':host { display: flex; flex: 1; flex-direction: column; min-height: 0; }',
    'iframe { border: 0; width: 100%; height: 72dvh; display: block; }',
    ':host-context(.p-dialog-maximized) iframe { flex: 1; min-height: 0; }',
    '.preview-actions { display: flex; flex-shrink: 0; justify-content: flex-end; gap: .5rem; margin-top: 1rem; }',
  ],
})
export class DocumentPreviewComponent implements OnInit {
  // File and format selected by the caller.
  readonly fileName = input.required<string>();
  readonly format = input.required<'pdf' | 'docx'>();
  readonly getDocumentSource = input.required<TDocumentPreviewSource>();

  // Viewer content and download state.
  readonly downloadUrl = signal<string | null>(null);
  readonly pdfUrl = signal<SafeResourceUrl | null>(null);
  readonly docxHtml = signal<SafeHtml | null>(null);
  readonly loadingDocument = signal(true);
  readonly previewError = signal('');

  constructor(
    private readonly httpClient: HttpClient,
    private readonly sanitizer: DomSanitizer,
    private readonly destroyRef: DestroyRef,
    private readonly dialogRef: DynamicDialogRef,
  ) {
    this.destroyRef.onDestroy(() => {
      const url = this.downloadUrl();
      if (url) URL.revokeObjectURL(url);
    });
  }

  ngOnInit(): void {
    void this.loadDocument();
  }

  closePreview(): void {
    this.dialogRef.close();
  }

  private async loadDocument(): Promise<void> {
    try {
      const file = await this.getDocumentFile();
      if (!file || this.destroyRef.destroyed) return;

      const isPdf = this.format() === 'pdf';
      const documentFile =
        isPdf && file.type !== 'application/pdf'
          ? new Blob([file], { type: 'application/pdf' })
          : file;
      const url = URL.createObjectURL(documentFile);
      this.downloadUrl.set(url);

      if (isPdf) {
        this.setPdfPreview(url);
      } else {
        await this.setDocxPreview(file);
      }
    } catch {
      if (!this.destroyRef.destroyed) {
        this.previewError.set('ui.previewCouldNotBeOpened');
      }
    } finally {
      if (!this.destroyRef.destroyed) this.loadingDocument.set(false);
    }
  }

  private async getDocumentFile(): Promise<Blob | undefined> {
    const source = await this.getDocumentSource()();
    if (this.destroyRef.destroyed) return;
    if (source instanceof Blob) return source;

    return firstValueFrom(
      this.httpClient
        .get(source, { responseType: 'blob' })
        .pipe(takeUntilDestroyed(this.destroyRef)),
      { defaultValue: undefined },
    );
  }

  private setPdfPreview(url: string): void {
    if (navigator.pdfViewerEnabled === false) {
      this.previewError.set(
        'ui.embeddedPdfUnsupported',
      );
      return;
    }
    this.pdfUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(url));
  }

  private async setDocxPreview(file: Blob): Promise<void> {
    const { renderAsync } = await import('docx-preview');
    if (this.destroyRef.destroyed) return;

    const container = document.createElement('div');
    await renderAsync(file, container, undefined, {
      renderAltChunks: false,
      ignoreLastRenderedPageBreak: false,
      useBase64URL: true,
    });
    if (this.destroyRef.destroyed) return;

    container
      .querySelectorAll('a[href]')
      .forEach((link) => link.removeAttribute('href'));
    // The sandboxed iframe displays the document without running scripts or loading remote resources.
    const html = `<!doctype html><meta charset="utf-8">
      <meta http-equiv="Content-Security-Policy"
        content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:">
      <style>body { margin: 0; }</style>
      ${container.innerHTML}`;
    this.docxHtml.set(this.sanitizer.bypassSecurityTrustHtml(html));
  }
}
