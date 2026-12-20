import { Pipe, PipeTransform } from '@angular/core';
import { LanguageService } from '../../../core/i18n/language.service';
import type { IPhoneCountry } from './phone-input.model';

@Pipe({ name: 'localizedCountries', pure: false })
export class LocalizedCountriesPipe implements PipeTransform {
  private readonly italianNames = new Intl.DisplayNames('it', { type: 'region', fallback: 'none' });
  private readonly localizedCountries = new WeakMap<IPhoneCountry[], IPhoneCountry[]>();

  constructor(private readonly languageService: LanguageService) {}

  transform(countries: IPhoneCountry[]): IPhoneCountry[] {
    if (this.languageService.language() === 'en') return countries;

    let localized = this.localizedCountries.get(countries);
    if (!localized) {
      localized = countries.map((country) => ({ ...country, name: this.getCountryName(country) }));
      this.localizedCountries.set(countries, localized);
    }
    return localized;
  }

  private getCountryName(country: IPhoneCountry): string {
    if (country.code.startsWith('+')) {
      return this.languageService.translate('ui.callingCodeCode', { code: country.dialCode });
    }
    return this.italianNames.of(country.code) ?? country.name;
  }
}
