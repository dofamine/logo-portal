import { computed, Pipe, type PipeTransform } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';

@Pipe({ name: 'patientAge', pure: false })
export class PatientAgePipe implements PipeTransform {
  private readonly formatters = computed(() => this.getFormatters());

  constructor(private readonly languageService: LanguageService) {}

  transform(ageInMonths: number | null): string | null {
    if (ageInMonths === null) return null;

    const formatters = this.formatters();
    const years = Math.floor(ageInMonths / 12);
    const months = ageInMonths % 12;
    if (years === 0) return formatters.month.format(months);
    if (months === 0) return formatters.year.format(years);

    return `${formatters.year.format(years)} ${formatters.month.format(months)}`;
  }

  private getFormatters(): Record<'year' | 'month', Intl.NumberFormat> {
    const locale = this.languageService.locale();
    return {
      year: new Intl.NumberFormat(locale, {
        style: 'unit',
        unit: 'year',
        unitDisplay: 'long',
      }),
      month: new Intl.NumberFormat(locale, {
        style: 'unit',
        unit: 'month',
        unitDisplay: 'long',
      }),
    };
  }
}
