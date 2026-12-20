import { TranslocoPipe } from '@jsverse/transloco';
import { Component, input } from '@angular/core';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-patient-tab-save',
  imports: [ButtonModule, TranslocoPipe],
  template: `
    <p-button
      [disabled]="saving() || disabled()"
      [label]="label() | transloco"
      [loading]="saving()"
      icon="pi pi-save"
      type="submit"
    />
  `,
  styles: `
    :host {
      display: flex;
      justify-content: flex-end;
      margin-block: calc(32px + 1.125rem) -1.125rem;
    }
  `,
})
export class PatientTabSaveComponent {
  readonly label = input('ui.saveChanges');
  readonly saving = input.required<boolean>();
  readonly disabled = input(false);
}
