import { DOCUMENT } from '@angular/common';
import {
  ApplicationRef,
  DestroyRef,
  Inject,
  Injectable,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { filter, fromEvent, interval, merge, of, switchMap, take } from 'rxjs';
import { LanguageService } from '../i18n/language.service';
import { NotificationService } from './notification.service';

const updateCheckIntervalMs = 5 * 60 * 1000;

@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly availableUpdate = signal(false);
  readonly updateAvailable = this.availableUpdate.asReadonly();
  private readonly refreshingApp = signal(false);
  readonly refreshing = this.refreshingApp.asReadonly();

  constructor(
    private readonly swUpdate: SwUpdate,
    private readonly appRef: ApplicationRef,
    private readonly destroyRef: DestroyRef,
    @Inject(DOCUMENT) private readonly document: Document,
    private readonly languageService: LanguageService,
    private readonly notificationService: NotificationService,
  ) {}

  startCheckingForUpdates(): void {
    const worker = this.document.defaultView?.navigator.serviceWorker;
    if (!this.swUpdate.isEnabled || !worker) return;

    this.swUpdate.versionUpdates
      .pipe(
        filter((event) => event.type === 'VERSION_READY'),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.availableUpdate.set(true));

    this.appRef.isStable
      .pipe(
        filter(Boolean),
        take(1),
        switchMap(() =>
          merge(
            of(0),
            interval(updateCheckIntervalMs),
            fromEvent(this.document, 'visibilitychange'),
            fromEvent(worker, 'controllerchange'),
          ),
        ),
        filter(() => this.document.visibilityState === 'visible'),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(
        () =>
          void this.checkForUpdate().catch((error: unknown) => {
            console.warn('Application update check failed', error);
          }),
      );
  }

  async refreshApplication(): Promise<void> {
    if (this.refreshing()) return;
    const browser = this.document.defaultView;
    if (!browser) return;

    this.refreshingApp.set(true);
    try {
      if (!this.updateAvailable()) await this.checkForUpdate();
      if (
        browser.confirm(this.languageService.translate('ui.confirmAppRefresh'))
      ) {
        browser.location.reload();
      }
    } catch {
      this.notificationService.error('ui.appUpdateCheckFailed');
    } finally {
      this.refreshingApp.set(false);
    }
  }

  private async checkForUpdate(): Promise<void> {
    if (
      !this.swUpdate.isEnabled ||
      !this.document.defaultView?.navigator.serviceWorker?.controller
    )
      return;

    if (await this.swUpdate.checkForUpdate()) {
      this.availableUpdate.set(true);
    }
  }
}
