import { Directive, input } from '@angular/core';
import { AbstractControl, Validators } from '@angular/forms';

@Directive({
  selector: '[appRequiredLabel]',
  host: { '[class.required-form-label]': 'isRequired' },
})
export class RequiredLabelDirective {
  readonly appRequiredLabel = input.required<AbstractControl>();

  get isRequired(): boolean {
    const control = this.appRequiredLabel();
    return (
      control.hasValidator(Validators.required) ||
      control.hasValidator(Validators.requiredTrue)
    );
  }
}
