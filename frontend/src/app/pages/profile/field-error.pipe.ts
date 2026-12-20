import { Pipe, PipeTransform } from '@angular/core';
import { ValidationErrors } from '@angular/forms';
import { LanguageService } from '../../core/i18n/language.service';
import { IProfileField } from './profile.model';

@Pipe({ name: 'fieldError', pure: false })
export class FieldErrorPipe implements PipeTransform {
  constructor(private readonly languageService: LanguageService) {}

  transform(
    errors: ValidationErrors | null,
    field: IProfileField,
    showError: boolean,
  ): string | null {
    if (!errors || !showError) return null;

    if (errors['date']) {
      return this.languageService.translate('ui.enterAValidBirthdayInDdMmYyyy');
    }
    if (errors['dateRange']) {
      return this.languageService.translate('ui.enterADateBetweenTodayAndYearsYears', {
        years: errors['dateRange'].maxYears,
      });
    }

    const label = this.languageService.translate(field.label);
    if (errors['maxlength']) {
      return this.languageService.translate('ui.fieldMustBeLimitCharactersOrFewer', {
        field: label,
        limit: errors['maxlength'].requiredLength,
      });
    }
    if (errors['minlength']) {
      return this.languageService.translate('ui.fieldMustBeAtLeastLimitCharacters', {
        field: label,
        limit: errors['minlength'].requiredLength,
      });
    }
    if (errors['pattern']) {
      return field.key === 'phoneNumber'
        ? this.languageService.translate('ui.selectACountryCodeAndEnterALocal')
        : this.languageService.translate('ui.fieldMustNotContainDigits', { field: label });
    }
    return this.languageService.translate('ui.enterAValidField', { field: label.toLowerCase() });
  }
}
