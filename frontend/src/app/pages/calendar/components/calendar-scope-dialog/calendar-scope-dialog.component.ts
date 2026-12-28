import { Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { RadioButtonModule } from 'primeng/radiobutton';
import type { TCalendarScope } from '../../calendar.model';

@Component({
  selector: 'app-calendar-scope-dialog',
  imports: [
    FormsModule,
    TranslocoPipe,
    ButtonModule,
    DialogModule,
    RadioButtonModule,
  ],
  templateUrl: './calendar-scope-dialog.component.html',
  styleUrl: './calendar-scope-dialog.component.css',
})
export class CalendarScopeDialogComponent {
  // Scope prompt and actions.
  readonly action = input.required<'edit' | 'move' | 'delete'>();
  readonly recurring = input.required<boolean>();
  readonly busy = input(false);
  readonly error = input<string | null>(null);
  readonly closed = output<void>();
  readonly chosen = output<TCalendarScope>();
  protected readonly scope = signal<TCalendarScope>('occurrence');

  protected submitScope(): void {
    this.chosen.emit(this.recurring() ? this.scope() : 'series');
  }
}
