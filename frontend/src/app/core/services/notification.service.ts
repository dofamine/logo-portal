import { Injectable } from '@angular/core';
import { MessageService } from 'primeng/api';
import { LanguageService, type TMessageParams } from '../i18n/language.service';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  constructor(
    private readonly messages: MessageService,
    private readonly languageService: LanguageService,
  ) {}

  success(detail: string, params?: TMessageParams): void {
    this.messages.add({
      severity: 'success',
      summary: this.languageService.translate('ui.success'),
      detail: this.languageService.translate(detail, params),
      life: 5000,
    });
  }

  error(detail: string, params?: TMessageParams): void {
    this.messages.add({
      severity: 'error',
      summary: this.languageService.translate('ui.error'),
      detail: this.languageService.translate(detail, params),
      life: 8000,
    });
  }

  info(detail: string): void {
    this.messages.add({
      severity: 'info',
      summary: this.languageService.translate('ui.information'),
      detail: this.languageService.translate(detail),
      life: 6000,
    });
  }
}
