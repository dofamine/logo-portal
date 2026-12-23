import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedLabelsPipe } from '../../core/i18n/localized-labels.pipe';
import { LocalizedDatePipe } from '../../core/i18n/localized-date.pipe';
import { UserService } from '../../core/services/user.service';
import { EUserStatus, IUser, UserModel } from '../../shared/models/user.model';
import { USER_STATUS_OPTIONS } from './config';
import { USER_ROLE_OPTIONS } from './components/user-actions-menu/config';
import { IUserFiltersForm, IUserTableRow } from './users.model';
import { NotificationService } from '../../core/services/notification.service';
import { UpperCasePipe } from '@angular/common';
import { Component, computed, type OnInit, signal } from '@angular/core';
import {
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
} from '@angular/forms';
import { TableLoadErrorComponent } from '../../shared/components/table-load-error/table-load-error.component';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { MultiselectActionsComponent } from '../../shared/components/multiselect-actions/multiselect-actions.component';
import { Table, TableModule } from 'primeng/table';
import { RouterLink } from '@angular/router';
import { TagModule } from 'primeng/tag';
import { AdminService } from './admin.service';
import { errorMessage } from '../../shared/utils/error-message';
import { LastActivePipe } from '../../shared/pipes/last-active-pipe';
import { InviteUserComponent } from './components/invite-user/invite-user.component';
import { InvitationLinkComponent } from './components/invitation-link/invitation-link.component';
import { UserActionsMenuComponent } from './components/user-actions-menu/user-actions-menu.component';
import { IUserActionRequest } from './components/user-actions-menu/user-action.model';
import { ContactComponent } from '../../shared/components/contact/contact.component';
import { UserByIdPipe } from './pipes/user-by-id-pipe';

@Component({
  selector: 'app-users-page',
  providers: [AdminService],
  imports: [
    TranslocoPipe,
    LocalizedLabelsPipe,
    RouterLink,
    LocalizedDatePipe,
    ReactiveFormsModule,
    ButtonModule,
    TableLoadErrorComponent,
    InputTextModule,
    MultiSelectModule,
    MultiselectActionsComponent,
    TableModule,
    TagModule,
    LastActivePipe,
    InviteUserComponent,
    InvitationLinkComponent,
    UserActionsMenuComponent,
    UpperCasePipe,
    ContactComponent,
    UserByIdPipe,
  ],
  templateUrl: './users.page.html',
  styleUrls: [
    '../../shared/styles/list-page.css',
    '../../shared/styles/directory-table.css',
    './users.page.css',
  ],
})
export class UsersPage implements OnInit {
  readonly currentUser;

  readonly data = signal<Partial<IUser>[]>([]);
  readonly isDataLoading = signal(false);
  readonly isDataLoadingFailed = signal(false);

  // Invitation dialog and request state.
  readonly inviting = signal(false);

  // Native table filters and presentation values.
  readonly statuses = USER_STATUS_OPTIONS;
  readonly roles = USER_ROLE_OPTIONS;
  readonly filtersForm: FormGroup<IUserFiltersForm>;
  readonly tableUsers = computed(() => this.getTableUsers());
  protected readonly EUserStatus = EUserStatus;

  constructor(
    private readonly notifications: NotificationService,
    private readonly adminService: AdminService,
    private readonly formBuilder: NonNullableFormBuilder,
    private readonly userService: UserService,
  ) {
    this.currentUser = this.userService.currentUser;
    this.filtersForm = this.initializeUserFilters();
  }

  async ngOnInit(): Promise<void> {
    await this.getUsers();
  }

  async getUsers(): Promise<void> {
    if (this.isDataLoading()) return;

    this.isDataLoading.set(true);
    this.isDataLoadingFailed.set(false);

    try {
      const [users, invitations] = await Promise.all([
        this.adminService.getUsers(),
        this.adminService.getInvitedUsers(),
      ]);
      const invitedUsers = invitations.map(
        ({ email, userId }) =>
          new UserModel({
            email,
            invitedBy: userId,
          }),
      );
      this.data.set([...users, ...invitedUsers]);
    } catch (error) {
      this.isDataLoadingFailed.set(true);
      this.notifications.error(errorMessage(error));
    } finally {
      this.isDataLoading.set(false);
    }
  }

  async onInviteUser(email: string): Promise<void> {
    this.inviting.set(true);

    try {
      await this.adminService.invite(email);
      this.notifications.success('ui.invitationSentToEmailUseGetLinkTo', {
        email,
      });
    } catch (error) {
      this.notifications.error(errorMessage(error));
    } finally {
      this.inviting.set(false);
      void this.getUsers();
    }
  }

  protected async onAction(
    user: IUser,
    { action, payload }: IUserActionRequest,
  ): Promise<void> {
    let request: Promise<any>;

    switch (action) {
      case 'activate':
      case 'deactivate':
        request = this.adminService.updateUser(user.id, {
          status:
            action === 'activate'
              ? EUserStatus.active
              : EUserStatus.deactivated,
        });
        break;
      case 'changeRole':
        request = this.adminService.updateUser(user.id, {
          role: payload!,
        });
        break;
      case 'deleteInvitation':
        request = this.adminService.deleteInvitation(user.email);
        break;
      case 'deleteUser':
        request = this.adminService.deleteUser(user);
        break;
    }

    try {
      await request;
      void this.getUsers();
    } catch (error) {
      this.notifications.error(errorMessage(error));
    }
  }

  protected clearFilters(table: Table): void {
    this.filtersForm.reset();
    table.clear();
  }

  private getTableUsers(): IUserTableRow[] {
    return this.data().map((user) => ({
      ...user,
      displayName: user.name || user.email || '',
    }));
  }

  private initializeUserFilters(): FormGroup<IUserFiltersForm> {
    return this.formBuilder.group({
      search: '',
      role: this.formBuilder.control<IUser['role'][]>([]),
      status: this.formBuilder.control<IUser['status'][]>([]),
    });
  }
}
