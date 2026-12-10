import { EUserRole } from '../../../core/models/user.model';
import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { UserService } from '../../../core/services/user.service';

@Component({
  selector: 'app-main-nav',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="main-nav" aria-label="Main navigation">
      <span class="eyebrow">WORKSPACE</span>
      <a
        routerLink="/"
        routerLinkActive="active"
        [routerLinkActiveOptions]="{ exact: true }"
        ariaCurrentWhenActive="page"
        ><i class="pi pi-home" aria-hidden="true"></i> Dashboard</a
      >
      @if (users.currentUser()?.role === EUserRole.admin) {
        <a
          routerLink="/users"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
          ><i class="pi pi-users" aria-hidden="true"></i> Users</a
        >
      }
      <a
        routerLink="/patients"
        routerLinkActive="active"
        ariaCurrentWhenActive="page"
        ><i class="pi pi-heart" aria-hidden="true"></i> Patients</a
      >
      <a
        routerLink="/schools"
        routerLinkActive="active"
        ariaCurrentWhenActive="page"
      >
        <i class="pi pi-building" aria-hidden="true"></i> Schools
      </a>
      <a
        routerLink="/template-documents"
        routerLinkActive="active"
        ariaCurrentWhenActive="page"
      >
        <i class="pi pi-file-word" aria-hidden="true"></i> Template Documents
      </a>
      <a
        routerLink="/template-variables"
        routerLinkActive="active"
        ariaCurrentWhenActive="page"
      >
        <i class="pi pi-list" aria-hidden="true"></i> Template Variables
      </a>
    </nav>
  `,
})
export class MainNavComponent {
  protected readonly EUserRole = EUserRole;

  constructor(readonly users: UserService) {}
}
