import { NotificationService } from '../../../core/services/notification.service';
import { Component, computed, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import type { MenuItem } from 'primeng/api';
import { Menu } from 'primeng/menu';
import { AuthService } from '../../../core/services/auth.service';
import { UserService } from '../../../core/services/user.service';
import { errorMessage } from '../../../core/utils/error-message';

@Component({
  selector: 'app-user-menu',
  imports: [Menu],
  templateUrl: './user-menu.component.html',
  styleUrl: './user-menu.component.css',
})
export class UserMenuComponent {
  // Sidebar presentation and menu visibility.
  readonly collapsed = input(false);
  readonly menuOpen = signal(false);
  private readonly accountMenu = viewChild(Menu);

  // Account information and actions.
  protected readonly accountInitials = computed(() =>
    this.getAccountInitials(),
  );
  readonly loading = signal(false);
  readonly menu = computed<MenuItem[]>(() => [
    {
      label: 'My profile',
      icon: 'pi pi-user',
      routerLink: ['/profile', this.users.currentUser()?.id],
      disabled: this.loading(),
    },
    { separator: true },
    {
      label: 'Log out',
      icon: 'pi pi-sign-out',
      command: () => void this.logout(),
      disabled: this.loading(),
    },
    {
      label: 'Log out from everywhere',
      icon: 'pi pi-desktop',
      command: () => void this.logout(true),
      disabled: this.loading(),
    },
  ]);

  constructor(
    readonly users: UserService,
    private readonly notifications: NotificationService,
    private readonly auth: AuthService,
    private readonly router: Router,
  ) {}

  closeMenu(): void {
    this.accountMenu()?.hide();
    this.menuOpen.set(false);
  }

  private getAccountInitials(): string {
    const user = this.users.currentUser();
    const accountName = user?.name.trim() || user?.email || '';
    return accountName
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word.charAt(0))
      .join('')
      .toUpperCase();
  }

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
