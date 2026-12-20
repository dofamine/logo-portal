import { LocalizedLabelsPipe } from '../../../core/i18n/localized-labels.pipe';
import { Component, input } from '@angular/core';
import type { MenuItem } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { MenuModule } from 'primeng/menu';

@Component({
  selector: 'app-row-actions-menu',
  imports: [LocalizedLabelsPipe, ButtonModule, MenuModule],
  template: `
    <p-button
      (onClick)="menu.toggle($event)"
      [ariaLabel]="label()"
      [disabled]="disabled()"
      [text]="true"
      icon="pi pi-ellipsis-h"
      severity="secondary"
    />
    <p-menu #menu [model]="items() | localizedLabels" [popup]="true" appendTo="body" />
  `,
})
export class RowActionsMenuComponent {
  // Menu presentation.
  readonly label = input.required<string>();
  readonly items = input.required<MenuItem[]>();
  readonly disabled = input(false);
}
