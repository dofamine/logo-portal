import { TranslocoPipe } from '@jsverse/transloco';
import {
  Component,
  effect,
  ElementRef,
  input,
  output,
  viewChildren,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { EUserRole } from '../../models/user.model';
import { UserService } from '../../../core/services/user.service';

const workspaceLinks = [
  { path: '/', label: 'ui.dashboard', icon: 'pi-home', adminOnly: false },
  { path: '/users', label: 'ui.users', icon: 'pi-users', adminOnly: true },
  {
    path: '/patients',
    label: 'ui.patients',
    icon: 'pi-heart',
    adminOnly: false,
  },
  {
    path: '/schools',
    label: 'ui.schools',
    icon: 'pi-building',
    adminOnly: false,
  },
  {
    path: '/task-board',
    label: 'tasks.tasks',
    icon: 'pi-list-check',
    adminOnly: false,
  },
  {
    path: '/calendar',
    label: 'calendar.title',
    icon: 'pi-calendar',
    adminOnly: false,
  },
];

const navigationGroups = [
  {
    label: 'ui.insights',
    icon: 'pi-chart-bar',
    adminOnly: true,
    links: [
      {
        path: '/insights/projected-workload',
        label: 'workload.projected',
        icon: 'pi-calendar-plus',
      },
      {
        path: '/insights/actual-workload',
        label: 'workload.actual',
        icon: 'pi-calendar',
      },
      {
        path: '/insights/analytics',
        label: 'ui.analytics',
        icon: 'pi-chart-bar',
      },
    ],
  },
  {
    label: 'ui.documents',
    icon: 'pi-folder',
    adminOnly: false,
    links: [
      {
        path: '/documents/templates',
        label: 'ui.templates',
        icon: 'pi-file-word',
      },
      { path: '/documents/variables', label: 'ui.variables', icon: 'pi-list' },
    ],
  },
];

@Component({
  selector: 'app-main-nav',
  imports: [TranslocoPipe, RouterLink, RouterLinkActive],
  templateUrl: './main-nav.component.html',
  styleUrl: './main-nav.component.css',
  host: { '(document:click)': 'closeMobileGroupsOnOutsideClick($event)' },
})
export class MainNavComponent {
  // Presentation and navigation links.
  readonly collapsed = input(false);
  readonly bottom = input(false);
  readonly expandRequested = output<void>();
  protected readonly workspaceLinks = workspaceLinks;
  protected readonly navigationGroups = navigationGroups;
  protected readonly adminRole = EUserRole.admin;
  private readonly groups =
    viewChildren<ElementRef<HTMLDetailsElement>>('navigationGroup');

  constructor(protected readonly userService: UserService) {
    this.updateGroupsOnLayoutChange();
  }

  closeMobileGroups(): void {
    if (!this.bottom()) return;
    for (const { nativeElement } of this.groups())
      this.closeGroup(nativeElement);
  }

  protected closeMobileGroupsOnOutsideClick(event: MouseEvent): void {
    if (!this.bottom() || !(event.target instanceof Node)) return;
    const target = event.target;
    for (const { nativeElement } of this.groups()) {
      if (!nativeElement.contains(target)) this.closeGroup(nativeElement);
    }
  }

  protected closeMobileGroupOnEscape(
    event: Event,
    group: HTMLDetailsElement,
  ): void {
    if (!this.bottom() || !group.open) return;
    event.stopPropagation();
    this.closeGroup(group);
  }

  protected expandGroupSidebar(
    event: MouseEvent,
    group: HTMLDetailsElement,
  ): void {
    if (!this.collapsed()) return;
    event.preventDefault();
    group.open = true;
    this.expandRequested.emit();
  }

  protected openActiveGroup(group: HTMLDetailsElement, active: boolean): void {
    if (active && !this.bottom()) group.open = true;
  }

  private closeGroup(group: HTMLDetailsElement): void {
    if (!group.open) return;
    if (group.contains(group.ownerDocument.activeElement)) {
      group.querySelector('summary')?.focus();
    }
    group.open = false;
  }

  private updateGroupsOnLayoutChange(): void {
    effect(() => {
      const bottom = this.bottom();
      for (const { nativeElement } of this.groups()) {
        nativeElement.open =
          !bottom && nativeElement.classList.contains('active-group');
      }
    });
  }
}
