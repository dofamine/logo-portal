import { Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import type { MultiSelect } from 'primeng/multiselect';

@Component({
  selector: 'app-multiselect-actions',
  imports: [ButtonModule, TranslocoPipe],
  templateUrl: './multiselect-actions.component.html',
  styleUrl: './multiselect-actions.component.css',
})
export class MultiselectActionsComponent {
  // The dropdown owns the options and the reactive form value.
  readonly select = input.required<MultiSelect>();

  protected get actionsDisabled(): boolean {
    const select = this.select();
    return (
      select.$disabled() ||
      !!select.readonly ||
      !!select.loading ||
      !select.options?.length
    );
  }

  protected setSelection(event: MouseEvent, selectAll: boolean): void {
    if (this.actionsDisabled) return;

    const select = this.select();
    const values = selectAll ? this.getOptionValues(select) : [];
    select.updateModel(values, event);
    select.onChange.emit({ originalEvent: event, value: values });
  }

  private getOptionValues(select: MultiSelect): unknown[] {
    const options: unknown[] = select.options ?? [];
    return options
      .filter((option) => !select.isOptionDisabled(option))
      .map((option) => select.getOptionValue(option));
  }
}
