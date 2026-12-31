import {
  afterNextRender,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  input,
  OnInit,
  output,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroupDirective } from '@angular/forms';

const formContainers = 'form, fieldset, [formGroupName], [formArrayName]';
const invalidField = `.ng-invalid:not(${formContainers}), [data-invalid-field]`;
const controlAncestor = `:is(.ng-valid, .ng-invalid):not(${formContainers})`;
const fieldInput =
  'input:not([type="hidden"]), textarea, select, [role="combobox"]';
const otherInput = 'button, [tabindex]';

@Directive({
  selector: 'form[appStandardForm][formGroup]',
  exportAs: 'appStandardForm',
})
export class StandardFormDirective implements OnInit {
  readonly appFormBusy = input(false);
  readonly appAllowPristineSubmit = input(false);
  readonly appValidSubmit = output<void>();

  constructor(
    private readonly formGroup: FormGroupDirective,
    private readonly formElement: ElementRef<HTMLFormElement>,
    private readonly injector: Injector,
    private readonly destroyRef: DestroyRef,
  ) {}

  get submitDisabled(): boolean {
    return (
      this.appFormBusy() ||
      (!this.appAllowPristineSubmit() && this.formGroup.form.pristine)
    );
  }

  ngOnInit(): void {
    this.formGroup.ngSubmit
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event: Event) => {
        this.submitForm(event);
      });
  }

  private submitForm(event: Event): void {
    if (event.target !== this.formElement.nativeElement) return;

    event.stopPropagation();
    if (this.submitDisabled) return;

    const form = this.formGroup.form;
    if (form.valid) {
      this.appValidSubmit.emit();
      return;
    }

    form.markAllAsTouched();
    this.revealInvalidField();
  }

  private revealInvalidField(): void {
    afterNextRender(
      {
        earlyRead: () => this.getInvalidField(),
        write: (field) => {
          if (!field) return;

          field.focus({ preventScroll: true });
          const reduceMotion = field.ownerDocument.defaultView?.matchMedia(
            '(prefers-reduced-motion: reduce)',
          ).matches;
          field.scrollIntoView({
            behavior: reduceMotion ? 'instant' : 'smooth',
            block: 'center',
          });
        },
      },
      { injector: this.injector },
    );
  }

  private getInvalidField(): HTMLElement | undefined {
    const form = this.formElement.nativeElement;
    const invalidFields = Array.from(
      form.querySelectorAll<HTMLElement>(invalidField),
    );
    for (const field of invalidFields) {
      if (
        field.closest('form') !== form ||
        field.parentElement?.closest(controlAncestor)
      )
        continue;

      const input = this.getFieldInput(field);
      if (input) return input;
    }
    return undefined;
  }

  private getFieldInput(field: HTMLElement): HTMLElement | undefined {
    const inputs = [
      ...(field.matches(`${fieldInput}, ${otherInput}`) ? [field] : []),
      ...Array.from(field.querySelectorAll<HTMLElement>(fieldInput)),
      ...Array.from(field.querySelectorAll<HTMLElement>(otherInput)),
    ];
    return inputs.find(
      (input) =>
        input.closest('form') === this.formElement.nativeElement &&
        !input.matches(':disabled, [aria-disabled="true"]') &&
        input.checkVisibility({ visibilityProperty: true }),
    );
  }
}
