import { LocalizedMessagePipe } from '../../../core/i18n/localized-message.pipe';
import { TranslocoPipe } from '@jsverse/transloco';
import { Component, input, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-table-load-error',
  imports: [LocalizedMessagePipe, TranslocoPipe, ButtonModule],
  template: `
    <div role="alert">{{ message() | localizedMessage }}</div>
    <p-button [label]="'ui.retry' | transloco" [text]="true" (onClick)="retry.emit()" />
  `,
  styles: `
    :host {
      display: grid;
      justify-items: center;
      gap: 0.5rem;
    }
  `,
})
export class TableLoadErrorComponent {
  // Error display and retry intent.
  readonly message = input.required<string>();
  readonly retry = output<void>();
}
