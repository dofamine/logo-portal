import { TranslocoPipe } from '@jsverse/transloco';
import { Component, input, output, signal } from '@angular/core';
import type { MenuItem } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { RowActionsMenuComponent } from '../../../../shared/components/row-actions-menu/row-actions-menu.component';

@Component({
  selector: 'app-school-actions-menu',
  imports: [TranslocoPipe, RowActionsMenuComponent, ButtonModule, DialogModule],
  templateUrl: './school-actions-menu.component.html',
  styleUrl: '../../../../shared/styles/user-dialog.css',
})
export class SchoolActionsMenuComponent {
  // School identity and removal intent.
  readonly name = input.required<string>();
  readonly disabled = input(false);
  readonly removeSchool = output<void>();

  // Menu and confirmation dialog.
  readonly confirming = signal(false);
  readonly items: MenuItem[] = [
    {
      label: 'ui.removeSchool',
      icon: 'pi pi-trash',
      styleClass: 'danger-menu-item',
      command: () => this.confirming.set(true),
    },
  ];

  confirmRemoval(): void {
    this.confirming.set(false);

    if (!this.disabled()) this.removeSchool.emit();
  }
}
