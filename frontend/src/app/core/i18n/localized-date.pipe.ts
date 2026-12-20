import { DatePipe } from '@angular/common';
import { inject, Pipe, PipeTransform } from '@angular/core';
import { LanguageService } from './language.service';

@Pipe({ name: 'localizedDate', pure: false })
export class LocalizedDatePipe implements PipeTransform {
  private readonly languageService = inject(LanguageService);
  private readonly datePipe = new DatePipe('en-US');

  transform(value: string | number | Date | null | undefined, format?: string, timezone?: string): string | null {
    return this.datePipe.transform(value, format, timezone, this.languageService.locale());
  }
}
