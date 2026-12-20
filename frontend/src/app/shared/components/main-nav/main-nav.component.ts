import {
  Component,
  effect,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { EUserRole } from '../../../core/models/user.model';
import { UserService } from '../../../core/services/user.service';

const workspaceLinks = [
  { path: '/', label: 'Dashboard', icon: 'pi-home', adminOnly: false },
  { path: '/users', label: 'Users', icon: 'pi-users', adminOnly: true },
  { path: '/patients', label: 'Patients', icon: 'pi-heart', adminOnly: false },
  { path: '/schools', label: 'Schools', icon: 'pi-building', adminOnly: false },
];

const documentsLinks = [
  { path: '/documents/templates', label: 'Templates', icon: 'pi-file-word' },
  { path: '/documents/variables', label: 'Variables', icon: 'pi-list' },
];

@Component({
  selector: 'app-main-nav',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './main-nav.component.html',
  styleUrl: './main-nav.component.css',
  host: { '(document:click)': 'closeMobileDocumentsOnOutsideClick($event)' },
})
export class MainNavComponent {
  // Presentation and navigation links.
  readonly collapsed = input(false);
  readonly bottom = input(false);
  readonly expandRequested = output<void>();
  protected readonly workspaceLinks = workspaceLinks;
  protected readonly documentsLinks = documentsLinks;
  protected readonly adminRole = EUserRole.admin;
  private readonly documentsGroup =
    viewChild<ElementRef<HTMLDetailsElement>>('documentsGroup');
  private readonly documentsRoute =
    viewChild<RouterLinkActive>('documentsRoute');

  constructor(protected readonly userService: UserService) {
    this.updateDocumentsOnLayoutChange();
  }

  closeMobileDocuments(): void {
    const group = this.documentsGroup()?.nativeElement;
    if (!this.bottom() || !group?.open) return;

    if (group.contains(group.ownerDocument.activeElement)) {
      group.querySelector('summary')?.focus();
    }

    group.open = false;
  }

  protected closeMobileDocumentsOnOutsideClick(event: MouseEvent): void {
    if (
      event.target instanceof Node &&
      !this.documentsGroup()?.nativeElement.contains(event.target)
    ) {
      this.closeMobileDocuments();
    }
  }

  protected closeMobileDocumentsOnEscape(event: Event): void {
    if (this.bottom() && this.documentsGroup()?.nativeElement.open) {
      event.stopPropagation();
      this.closeMobileDocuments();
    }
  }

  protected expandDocumentsSidebar(
    event: MouseEvent,
    group: HTMLDetailsElement,
  ): void {
    if (!this.collapsed()) return;

    event.preventDefault();
    group.open = true;
    this.expandRequested.emit();
  }

  protected openActiveDocuments(
    group: HTMLDetailsElement,
    active: boolean,
  ): void {
    if (active && !this.bottom()) group.open = true;
  }

  private updateDocumentsOnLayoutChange(): void {
    effect(() => {
      const group = this.documentsGroup()?.nativeElement;
      const bottom = this.bottom();
      if (group)
        group.open = !bottom && this.documentsRoute()?.isActive === true;
    });
  }
}
