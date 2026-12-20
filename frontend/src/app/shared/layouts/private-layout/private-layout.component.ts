import { BreakpointObserver } from '@angular/cdk/layout';
import {
  Component,
  computed,
  ElementRef,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationEnd,
  NavigationSkipped,
  Router,
  RouterOutlet,
} from '@angular/router';
import { filter } from 'rxjs';
import { MainNavComponent } from '../../components/main-nav/main-nav.component';
import { UserMenuComponent } from '../../components/user-menu/user-menu.component';

const mobileNavigationQuery = '(width < 1024px)';

@Component({
  selector: 'app-private-layout',
  imports: [RouterOutlet, MainNavComponent, UserMenuComponent],
  templateUrl: './private-layout.component.html',
  styleUrl: './private-layout.component.css',
  host: {
    '[class.mobile-workspace]': 'mobileNavigation()',
    '(document:keydown.escape)': 'closeSidebarOnEscape()',
  },
})
export class PrivateLayoutComponent {
  // Workspace navigation state.
  protected readonly mobileNavigation = signal(false);
  private readonly sidebarInteraction = signal<'closed' | 'hovered' | 'pinned'>(
    'closed',
  );
  protected readonly desktopSidebarOpen = computed(
    () =>
      !this.mobileNavigation() &&
      (this.sidebarInteraction() !== 'closed' ||
        !!this.accountMenu()?.menuOpen()),
  );
  private readonly workspaceNav =
    viewChild<ElementRef<HTMLElement>>('workspaceNav');
  private readonly mainNav = viewChild(MainNavComponent);
  private readonly accountMenu = viewChild(UserMenuComponent);

  constructor(
    private readonly breakpointObserver: BreakpointObserver,
    private readonly router: Router,
  ) {
    this.watchNavigationBreakpoint();
    this.watchNavigationEnd();
  }

  protected pinSidebar(): void {
    this.sidebarInteraction.set('pinned');
  }

  protected updateSidebarHover(event: PointerEvent, hovered: boolean): void {
    if (
      !this.mobileNavigation() &&
      event.pointerType === 'mouse' &&
      this.sidebarInteraction() !== 'pinned'
    ) {
      this.sidebarInteraction.set(hovered ? 'hovered' : 'closed');
    }
  }

  protected retainSidebarFocus(event: FocusEvent): void {
    if (
      this.sidebarInteraction() === 'hovered' &&
      event.target instanceof HTMLElement &&
      event.target.matches(':focus-visible')
    ) {
      this.pinSidebar();
    }
  }

  protected closeSidebarOnEscape(): void {
    if (this.desktopSidebarOpen() && !this.accountMenu()?.menuOpen()) {
      this.closeNavigation();
    }
  }

  protected closeNavigation(restoreFocus = true): void {
    const sidebarWasOpen = this.desktopSidebarOpen();
    this.sidebarInteraction.set('closed');
    this.accountMenu()?.closeMenu();
    this.mainNav()?.closeMobileDocuments();

    if (restoreFocus && sidebarWasOpen) {
      this.workspaceNav()?.nativeElement.focus();
    }
  }

  private watchNavigationBreakpoint(): void {
    this.breakpointObserver
      .observe(mobileNavigationQuery)
      .pipe(takeUntilDestroyed())
      .subscribe(({ matches }) => {
        this.closeNavigation(false);
        this.mobileNavigation.set(matches);
      });
  }

  private watchNavigationEnd(): void {
    this.router.events
      .pipe(
        filter(
          (event) =>
            event instanceof NavigationEnd ||
            event instanceof NavigationSkipped,
        ),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeNavigation());
  }
}
