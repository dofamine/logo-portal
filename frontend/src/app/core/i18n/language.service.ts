import { DOCUMENT, registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { computed, inject, Injectable, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { PrimeNG } from 'primeng/config';
import { firstValueFrom } from 'rxjs';
import { ITALIAN_PRIMENG } from './italian.primeng';

export type TLanguage = 'en' | 'it';
export type TMessageParams = Readonly<Record<string, string | number>>;

const languageStorageKey = 'portal-language';
const defaultTitle = 'ui.logoPortalYourWorkspace';

registerLocaleData(localeIt);

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly transloco = inject(TranslocoService);
  private readonly primeNg = inject(PrimeNG);
  private readonly englishPrimeNg = this.primeNg.translation;
  private readonly selectedLanguage = signal<TLanguage>('en');
  private pageTitle = defaultTitle;

  readonly language = this.selectedLanguage.asReadonly();
  readonly locale = computed(() => this.language() === 'it' ? 'it-IT' : 'en-US');
  readonly switching = signal(false);
  readonly loadFailed = signal(false);

  async initializeLanguage(): Promise<void> {
    await firstValueFrom(this.transloco.load('en'));
    this.updateLanguage('en');
    if (this.getPreferredLanguage() === 'it') await this.setLanguage('it');
  }

  async setLanguage(language: string): Promise<void> {
    if ((language !== 'en' && language !== 'it') || this.switching()) return;

    this.switching.set(true);
    this.loadFailed.set(false);
    try {
      await firstValueFrom(this.transloco.load(language));
      this.updateLanguage(language);
      this.savePreference(language);
    } catch {
      this.loadFailed.set(true);
    } finally {
      this.switching.set(false);
    }
  }

  setPageTitle(key: string | undefined): void {
    this.pageTitle = key ?? defaultTitle;
    this.document.title = this.transloco.translate(this.pageTitle);
  }

  translate(message: string, params?: TMessageParams): string {
    const language = this.language();
    const translations = this.transloco.getTranslation(language);
    if (Object.hasOwn(translations, message)) {
      return this.transloco.translate(message, params, language);
    }

    const serverKey = 'server.' + message;
    return Object.hasOwn(translations, serverKey)
      ? this.transloco.translate(serverKey, params, language)
      : message;
  }

  private getPreferredLanguage(): TLanguage {
    const browser = this.document.defaultView;
    try {
      const language = browser?.localStorage.getItem(languageStorageKey);
      if (language === 'en' || language === 'it') return language;
    } catch {
      // Use the browser language when storage is unavailable.
    }

    return browser?.navigator.language.toLowerCase().split('-')[0] === 'it' ? 'it' : 'en';
  }

  private savePreference(language: TLanguage): void {
    try {
      this.document.defaultView?.localStorage.setItem(languageStorageKey, language);
    } catch {
      // The selected language still applies for this session.
    }
  }

  private updateLanguage(language: TLanguage): void {
    this.transloco.setActiveLang(language);
    this.selectedLanguage.set(language);
    this.document.documentElement.lang = language;
    this.document.title = this.transloco.translate(this.pageTitle);
    this.primeNg.setTranslation(language === 'it' ? ITALIAN_PRIMENG : this.englishPrimeNg);
  }
}
