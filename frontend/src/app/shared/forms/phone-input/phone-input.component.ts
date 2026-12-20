import { LocalizedMessagePipe } from '../../../core/i18n/localized-message.pipe';
import { LocalizedCountriesPipe } from './localized-countries.pipe';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  Component,
  DestroyRef,
  forwardRef,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ControlValueAccessor,
  FormGroup,
  NG_VALUE_ACCESSOR,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DEFAULT_PHONE_COUNTRY, PHONE_COUNTRIES } from './config';
import { IPhoneCountry, IPhoneInputForm } from './phone-input.model';
import { KeyFilter } from 'primeng/keyfilter';

@Component({
  selector: 'app-phone-input',
  imports: [
    LocalizedMessagePipe,
    TranslocoPipe,
    LocalizedCountriesPipe,
    ReactiveFormsModule,
    InputGroupModule,
    InputTextModule,
    SelectModule,
    KeyFilter,
  ],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => PhoneInputComponent),
      multi: true,
    },
  ],
  templateUrl: './phone-input.component.html',
  styleUrl: './phone-input.component.css',
})
export class PhoneInputComponent implements ControlValueAccessor, OnInit {
  // Presentation and accessibility inputs.
  private static nextId = 0;
  readonly inputId = input(`phone-input-${PhoneInputComponent.nextId++}`);
  readonly placeholder = input('ui.phoneNumber');
  readonly ariaLabel = input('ui.phoneNumber');
  readonly ariaLabelledBy = input<string | null>(null);
  readonly ariaDescribedBy = input<string | null>(null);
  readonly invalid = input(false);

  // Local form state and bundled country options.
  readonly countries = signal(PHONE_COUNTRIES);
  readonly form: FormGroup<IPhoneInputForm>;

  constructor(
    private readonly formBuilder: NonNullableFormBuilder,
    private readonly destroyRef: DestroyRef,
  ) {
    this.form = this.initializeForm();
  }

  ngOnInit(): void {
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.updatePhoneNumber());
  }

  writeValue(value: string | null): void {
    const separator = value?.indexOf('-') ?? -1;
    const dialCode = separator >= 0 ? `+${value!.slice(0, separator)}` : '';
    const country = this.resolveCountry(dialCode);

    this.countries.set(
      PHONE_COUNTRIES.includes(country)
        ? PHONE_COUNTRIES
        : [country, ...PHONE_COUNTRIES],
    );
    this.form.reset(
      {
        countryCode: country.code,
        nationalNumber:
          separator >= 0 ? value!.slice(separator + 1) : (value ?? ''),
      },
      { emitEvent: false },
    );
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    if (disabled) this.form.disable({ emitEvent: false });
    else this.form.enable({ emitEvent: false });
  }

  markTouched(): void {
    this.onTouched();
  }

  // Angular forms callbacks.
  private onChange: (value: string) => void = () => {};

  private onTouched: () => void = () => {};

  private updatePhoneNumber(): void {
    const { countryCode, nationalNumber } = this.form.getRawValue();
    const country = this.countries().find((item) => item.code === countryCode);
    if (!nationalNumber.trim()) {
      this.onChange('');
      return;
    }
    this.onChange(`${country?.dialCode.slice(1) ?? ''}-${nationalNumber}`);
  }

  private resolveCountry(dialCode: string): IPhoneCountry {
    const defaultCountry = PHONE_COUNTRIES.find(
      (item) => item.code === DEFAULT_PHONE_COUNTRY,
    )!;
    if (!dialCode || defaultCountry.dialCode === dialCode)
      return defaultCountry;
    const selected = this.countries().find(
      (item) => item.code === this.form.controls.countryCode.value,
    );
    if (selected?.dialCode === dialCode) return selected;

    return (
      PHONE_COUNTRIES.find((item) => item.dialCode === dialCode) ?? {
        code: dialCode,
        name: `Calling code ${dialCode}`,
        dialCode,
        flag: '',
        disabled: false,
      }
    );
  }

  private initializeForm(): FormGroup<IPhoneInputForm> {
    return this.formBuilder.group({
      countryCode: [DEFAULT_PHONE_COUNTRY],
      nationalNumber: ['', [Validators.required, Validators.minLength(5)]],
    });
  }
}
