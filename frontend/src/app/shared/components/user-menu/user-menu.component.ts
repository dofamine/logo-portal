import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedLabelsPipe } from '../../../core/i18n/localized-labels.pipe';
import { NotificationService } from '../../../core/services/notification.service';
import { Component, computed, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { MenuItem } from 'primeng/api';
import { Menu } from 'primeng/menu';
import { AuthService } from '../../../core/services/auth.service';
import { UserService } from '../../../core/services/user.service';
import { AppUpdateService } from '../../../core/services/app-update.service';
import { errorMessage } from '../../utils/error-message';
import { UserAvatarComponent } from '../user-avatar/user-avatar.component';

@Component({
  selector: 'app-user-menu',
  imports: [TranslocoPipe, LocalizedLabelsPipe, Menu, UserAvatarComponent],
  templateUrl: './user-menu.component.html',
  styleUrl: './user-menu.component.css',
})
export class UserMenuComponent {
  readonly loading = signal(false);
  readonly menu = computed<MenuItem[]>(() => [
    {
      label: 'ui.myProfile',
      icon: 'pi pi-user',
      routerLink: ['/profile', this.users.currentUser()?.id],
      disabled: this.loading(),
    },
    {
      label: this.appUpdateService.updateAvailable()
        ? 'ui.updateAppNow'
        : 'ui.refreshApplication',
      icon: 'pi pi-refresh',
      command: () => void this.appUpdateService.refreshApplication(),
      disabled: this.loading() || this.appUpdateService.refreshing(),
    },
    { separator: true },
    {
      label: 'ui.logOut',
      icon: 'pi pi-sign-out',
      command: () => void this.logout(),
      disabled: this.loading(),
    },
    {
      label: 'ui.logOutFromEverywhere',
      icon: 'pi pi-desktop',
      command: () => void this.logout(true),
      disabled: this.loading(),
    },
  ]);
  // Menu visibility.
  protected readonly menuOpen = signal(false);

  constructor(
    readonly users: UserService,
    private readonly notifications: NotificationService,
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly appUpdateService: AppUpdateService,
  ) {}

  async logout(all = false): Promise<void> {
    if (this.loading()) return;

    this.loading.set(true);

    try {
      await this.auth.logout(all);
      await this.router.navigateByUrl('/login');
    } catch (error) {
      this.notifications.error(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
