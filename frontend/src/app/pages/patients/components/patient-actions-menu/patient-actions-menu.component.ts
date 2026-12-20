import { TranslocoPipe } from '@jsverse/transloco';
import { Component, computed, input, output, signal } from '@angular/core';
import { EPatientStatus } from '@prisma-shared/enums';
import type { MenuItem } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { RowActionsMenuComponent } from '../../../../shared/components/row-actions-menu/row-actions-menu.component';
import { PATIENT_ACTIONS, type TPatientAction } from './config';

@Component({
  selector: 'app-patient-actions-menu',
  imports: [TranslocoPipe, RowActionsMenuComponent, ButtonModule, DialogModule],
  templateUrl: './patient-actions-menu.component.html',
  styleUrl: '../../../../shared/styles/user-dialog.css',
})
export class PatientActionsMenuComponent {
  // Row context and confirmed action.
  readonly name = input.required<string>();
  readonly status = input.required<EPatientStatus>();
  readonly disabled = input(false);
  readonly action = output<TPatientAction>();

  // Menu and confirmation dialog.
  readonly selected = signal<TPatientAction | null>(null);
  readonly items = computed(() => this.getMenuItems());
  readonly dialog = computed(() => {
    const action = this.selected();

    return action ? PATIENT_ACTIONS[action] : null;
  });

  confirm(): void {
    const action = this.selected();

    if (action && !this.disabled()) this.action.emit(action);

    this.selected.set(null);
  }

  private getMenuItems(): MenuItem[] {
    const statusAction = this.status() === EPatientStatus.active ? 'deactivate' : 'activate';

    return [
      this.createMenuItem(statusAction),
      { ...this.createMenuItem('deletePatient'), styleClass: 'danger-menu-item' },
    ];
  }

  private createMenuItem(action: TPatientAction): MenuItem {
    const { label, icon } = PATIENT_ACTIONS[action];

    return { label, icon, disabled: this.disabled(), command: () => this.selected.set(action) };
  }
}
