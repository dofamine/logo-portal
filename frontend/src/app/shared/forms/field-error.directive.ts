import {
  Directive,
  DoCheck,
  ElementRef,
  input,
  OnDestroy,
  Optional,
  Renderer2,
  Self,
} from '@angular/core';
import { AbstractControl, NgControl, ValidationErrors } from '@angular/forms';
import { LanguageService } from '../../core/i18n/language.service';
import {
  DEFAULT_FIELD_ERROR_MESSAGE,
  FIELD_ERROR_MESSAGES,
} from './field-error-messages';

let nextFieldErrorId = 0;

@Directive({
  selector: '[appFieldError]',
  exportAs: 'appFieldError',
  host: {
    '[attr.data-invalid-field]': 'invalid ? "" : null',
    '[attr.aria-invalid]': 'invalid ? "true" : null',
  },
})
export class FieldErrorDirective implements DoCheck, OnDestroy {
  readonly appFieldError = input<AbstractControl | ''>('');
  readonly appAdditionalErrors = input<ValidationErrors | null>(null);
  readonly appFieldErrorKeys = input<Readonly<Record<string, string>>>({});
  readonly appShowFieldError = input(false);

  private readonly messageId = `form-field-error-${++nextFieldErrorId}`;
  private messageElement?: HTMLElement;
  private message = '';

  constructor(
    private readonly hostElement: ElementRef<HTMLElement>,
    private readonly renderer: Renderer2,
    private readonly languageService: LanguageService,
    @Optional() @Self() private readonly ngControl: NgControl | null,
  ) {}

  get invalid(): boolean {
    return this.getErrors() !== null;
  }

  get descriptionId(): string | null {
    return this.invalid ? this.messageId : null;
  }

  ngDoCheck(): void {
    const message = this.getMessage();
    if (message === this.message) return;

    this.message = message;
    if (message) this.showMessage(message);
    else this.removeMessage();
  }

  ngOnDestroy(): void {
    this.removeMessage();
  }

  private getErrors(): ValidationErrors | null {
    const control = this.appFieldError() || this.ngControl?.control;
    if (control?.disabled) return null;
    if (!this.appShowFieldError() && !control?.touched && !control?.dirty)
      return null;

    const controlErrors = control?.errors;
    const additionalErrors = this.appAdditionalErrors();
    if (controlErrors && additionalErrors)
      return { ...additionalErrors, ...controlErrors };

    return (
      controlErrors ??
      (additionalErrors && Object.keys(additionalErrors).length
        ? additionalErrors
        : null)
    );
  }

  private getMessage(): string {
    const errors = this.getErrors();
    if (!errors) return '';

    const error =
      Object.keys(FIELD_ERROR_MESSAGES).find((key) =>
        Object.hasOwn(errors, key),
      ) ?? Object.keys(errors)[0];
    const details = errors[error];
    const key =
      this.appFieldErrorKeys()[error] ??
      FIELD_ERROR_MESSAGES[error] ??
      DEFAULT_FIELD_ERROR_MESSAGE;
    return this.languageService.translate(key, {
      limit: details?.requiredLength,
      years: details?.maxYears,
    });
  }

  private showMessage(message: string): void {
    if (!this.messageElement) this.messageElement = this.createMessageElement();
    this.renderer.setProperty(this.messageElement, 'textContent', message);
    this.updateDescription(true);
  }

  private createMessageElement(): HTMLElement {
    const field = this.hostElement.nativeElement;
    const message: HTMLElement = this.renderer.createElement('small');
    this.renderer.setAttribute(message, 'id', this.messageId);
    this.renderer.setAttribute(message, 'role', 'alert');
    this.renderer.addClass(message, 'standard-field-error');
    this.renderer.insertBefore(
      this.renderer.parentNode(field),
      message,
      this.renderer.nextSibling(field),
    );
    return message;
  }

  private removeMessage(): void {
    if (!this.messageElement) return;

    const parent = this.renderer.parentNode(this.messageElement);
    if (parent) this.renderer.removeChild(parent, this.messageElement);
    this.messageElement = undefined;
    this.updateDescription(false);
  }

  private updateDescription(showMessage: boolean): void {
    const field = this.hostElement.nativeElement;
    const ids = new Set(
      (field.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .filter(Boolean),
    );
    if (showMessage) ids.add(this.messageId);
    else ids.delete(this.messageId);

    if (ids.size)
      this.renderer.setAttribute(field, 'aria-describedby', [...ids].join(' '));
    else this.renderer.removeAttribute(field, 'aria-describedby');
  }
}
