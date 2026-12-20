import { Pipe, PipeTransform } from '@angular/core';
import { ValidationErrors } from '@angular/forms';
import { LanguageService } from '../../core/i18n/language.service';

@Pipe({ name: 'controlError', pure: false })
export class ControlErrorPipe implements PipeTransform {
  constructor(private readonly languageService: LanguageService) {}

  transform(errors: ValidationErrors | null): string {
    if (!errors) return '';
    if (errors['required']) return this.languageService.translate('ui.thisFieldIsRequired');
    if (errors['email']) return this.languageService.translate('ui.enterAValidEmailAddress');
    if (errors['date']) return this.languageService.translate('ui.enterAValidDateInDdMmYyyy');
    if (errors['dateRange']) {
      return this.languageService.translate('ui.enterADateBetweenTodayAndYearsYears', {
        years: errors['dateRange'].maxYears,
      });
    }
    if (errors['maxlength']) {
      return this.languageService.translate('ui.useNoMoreThanLimitCharacters', {
        limit: errors['maxlength'].requiredLength,
      });
    }
    return this.languageService.translate('ui.enterAValidValue');
  }
}
