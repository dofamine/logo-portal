import { LocalizedMessagePipe } from '../../../core/i18n/localized-message.pipe';
import { Component, forwardRef, input } from '@angular/core';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';
import { InputMaskDirective } from 'primeng/inputmask';
import { InputTextModule } from 'primeng/inputtext';

@Component({
  selector: 'app-date-input',
  imports: [LocalizedMessagePipe, ReactiveFormsModule, InputMaskDirective, InputTextModule],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DateInputComponent),
      multi: true,
    },
  ],
  templateUrl: './date-input.component.html',
  styleUrl: './date-input.component.css',
})
export class DateInputComponent implements ControlValueAccessor {
  private static nextId = 0;
  readonly inputId = input(`date-input-${DateInputComponent.nextId++}`);
  readonly placeholder = input('ui.ddMmYyyy');
  readonly autocomplete = input('off');
  readonly ariaLabel = input('ui.date');
  readonly ariaLabelledBy = input<string | null>(null);
  readonly ariaDescribedBy = input<string | null>(null);
  readonly invalid = input(false);
  readonly control = new FormControl('', { nonNullable: true });

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: string | null): void {
    const displayValue = value?.replace(
      /^(\d{4})-(\d{2})-(\d{2})$/,
      '$3-$2-$1',
    );
    this.control.setValue(displayValue ?? '', { emitEvent: false });
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    if (disabled) this.control.disable({ emitEvent: false });
    else this.control.enable({ emitEvent: false });
  }

  updateDate(digits: string): void {
    // Partial entries stay invalid in the parent form until all digits are entered.
    this.onChange(digits.replace(/^(\d{2})(\d{2})(\d{4})$/, '$3-$2-$1'));
  }

  markTouched(): void {
    this.onTouched();
  }
}
