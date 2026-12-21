import { Component, computed, input, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-sort-button',
  imports: [ButtonModule],
  template: `
    <button
      pButton
      type="button"
      outlined
      [size]="compact() ? 'small' : undefined"
      [class.compact]="compact()"
      [attr.aria-pressed]="active()"
      [title]="description()"
      [attr.aria-label]="label() + ', ' + description()"
      (click)="toggled.emit()"
    >
      <span pButtonLabel>{{ label() }}</span>
      <i class="pi" [class]="icon()" aria-hidden="true"></i>
    </button>
  `,
  styles: `
    :host {
      display: flex;
    }

    button {
      width: 100%;
      white-space: nowrap;
    }

    .compact {
      gap: 5px;
      padding-inline: 6px;
    }

    .compact .pi {
      font-size: 0.8rem;
    }
  `,
})
export class SortButtonComponent {
  // Sort presentation and user intent.
  readonly label = input.required<string>();
  readonly description = input.required<string>();
  readonly active = input(true);
  readonly descending = input.required<boolean>();
  readonly compact = input(false);
  readonly toggled = output<void>();

  protected readonly icon = computed(() => this.getSortIcon());

  private getSortIcon(): string {
    if (!this.active()) return 'pi-sort-alt';
    return this.descending() ? 'pi-arrow-down' : 'pi-arrow-up';
  }
}
