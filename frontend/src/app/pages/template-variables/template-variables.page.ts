import { LocalizedMessagePipe } from '../../core/i18n/localized-message.pipe';
import { TranslocoPipe } from '@jsverse/transloco';
import { ClipboardModule } from '@angular/cdk/clipboard';
import { Component, type OnInit, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { NotificationService } from '../../core/services/notification.service';
import { TableLoadErrorComponent } from '../../shared/components/table-load-error/table-load-error.component';
import type { ITemplateVariableGroup } from '../../shared/models/template-document.model';
import { TemplateDocumentService } from '../../core/services/template-document.service';

@Component({
  imports: [
    LocalizedMessagePipe,
    TranslocoPipe,
    ButtonModule,
    ClipboardModule,
    TableLoadErrorComponent,
  ],
  providers: [TemplateDocumentService],
  templateUrl: './template-variables.page.html',
  styleUrl: './template-variables.page.css',
})
export class TemplateVariablesPage implements OnInit {
  // Catalog and request status.
  readonly templateVariableGroups = signal<ITemplateVariableGroup[]>([]);
  readonly loadingTemplateVariables = signal(true);
  readonly templateVariablesLoadFailed = signal(false);

  constructor(
    private readonly templateDocumentService: TemplateDocumentService,
    private readonly notificationService: NotificationService,
  ) {}

  ngOnInit(): void {
    void this.loadTemplateVariables();
  }

  onPlaceholderCopied(copied: boolean): void {
    if (copied) {
      this.notificationService.success('ui.placeholderCopied');
    } else {
      this.notificationService.info('ui.selectThePlaceholderAndCopyItManually');
    }
  }

  async loadTemplateVariables(): Promise<void> {
    this.loadingTemplateVariables.set(true);
    this.templateVariablesLoadFailed.set(false);

    try {
      this.templateVariableGroups.set(
        await this.templateDocumentService.getTemplateVariables(),
      );
    } catch {
      this.templateVariablesLoadFailed.set(true);
    } finally {
      this.loadingTemplateVariables.set(false);
    }
  }
}
