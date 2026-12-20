import { MessageService } from 'primeng/api';
import { DialogService } from 'primeng/dynamicdialog';
import { inject, isDevMode, provideAppInitializer, type ApplicationConfig } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, TitleStrategy } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { providePrimeNG } from 'primeng/config';
import { routes } from './app.routes';
import { sessionInterceptor } from './core/interceptors/session.interceptor';
import { LogoPortalPreset } from './core/theme/logo-portal.preset';
import { TranslocoHttpLoader } from './transloco-loader';
import { provideTransloco } from '@jsverse/transloco';
import { LanguageService } from './core/i18n/language.service';
import { LocalizedTitleStrategy } from './core/i18n/localized-title.strategy';

export const appConfig: ApplicationConfig = {
  providers: [
    MessageService,
    DialogService,
    provideHttpClient(withInterceptors([sessionInterceptor])),
    provideRouter(routes),
    { provide: TitleStrategy, useClass: LocalizedTitleStrategy },
    provideAppInitializer(() => inject(LanguageService).initializeLanguage()),
    providePrimeNG({
      theme: {
        preset: LogoPortalPreset,
        options: { darkModeSelector: '.portal-dark' },
      },
    }),
    provideTransloco({
      config: {
        availableLangs: ['en', 'it'],
        defaultLang: 'en',
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
      },
      loader: TranslocoHttpLoader,
    }),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
