import { DatePipe } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import type {
  IDocument,
  IDocumentVersion,
} from '../../../../../../../../core/models/document.model';
import { DocumentService } from '../../../../../../../../core/services/document.service';
import { NotificationService } from '../../../../../../../../core/services/notification.service';
import { errorMessage } from '../../../../../../../../core/utils/error-message';
import { DocumentPreviewService } from '../../../../../../../../shared/components/document-preview/document-preview.service';
import { startDownload } from '../../../../../../../../shared/utils/start-download';
import { historyLabels } from './config';

interface IVersionRow extends IDocumentVersion {
  label: string;
  version: number | null;
  canPreview: boolean;
}

@Component({
  selector: 'app-document-versions',
  imports: [DatePipe, ButtonModule, DialogModule],
  templateUrl: './document-versions.component.html',
  styleUrl: './document-versions.component.css',
})
export class DocumentVersionsComponent implements OnInit {
  // Dialog selection and close event.
  readonly selectedDocument = input.required<IDocument>();
  readonly dismissed = output<void>();

  // History request and rendered entries.
  readonly historyLoadFailed = signal(false);
  readonly historyEntries = computed(() => this.getHistoryRows());
  private readonly history = signal<IDocumentVersion[] | null>(null);

  constructor(
    private readonly documentService: DocumentService,
    private readonly notificationService: NotificationService,
    private readonly destroyRef: DestroyRef,
    private readonly documentPreviewService: DocumentPreviewService,
  ) {}

  ngOnInit(): void {
    void this.loadDocumentHistory();
  }

  async loadDocumentHistory(): Promise<void> {
    this.history.set(null);
    this.historyLoadFailed.set(false);

    try {
      const history = await this.documentService.getDocumentHistory(
        this.selectedDocument(),
      );
      if (!this.destroyRef.destroyed) this.history.set(history);
    } catch (error) {
      if (this.destroyRef.destroyed) return;

      this.historyLoadFailed.set(true);
      this.notificationService.error(errorMessage(error));
    }
  }

  async downloadDocumentVersion(entry: IDocumentVersion): Promise<void> {
    try {
      const { url } = await this.documentService.getDocumentDownloadUrl(
        this.selectedDocument(),
        entry.id,
      );
      startDownload(url, entry.name);
    } catch (error) {
      this.notificationService.error(errorMessage(error));
    }
  }

  previewDocumentVersion(entry: IDocumentVersion): void {
    const document = this.selectedDocument();
    this.documentPreviewService.openDocumentPreview(entry.name, async () =>
      (await this.documentService.getDocumentDownloadUrl(document, entry.id)).url,
    );
  }

  private getHistoryRows(): IVersionRow[] | null {
    const entries = this.history();
    if (!entries) return null;

    let version = 0;

    return [...entries]
      .reverse()
      .map((entry) => ({
        ...entry,
        canPreview: this.documentPreviewService.canPreviewDocument(entry.name),
        label: historyLabels[entry.action],
        version:
          entry.action === 'upload' || entry.action === 'replace'
            ? ++version
            : null,
      }))
      .reverse();
  }
}
