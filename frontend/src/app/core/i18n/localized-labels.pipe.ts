import { inject, Pipe, PipeTransform } from '@angular/core';
import { LanguageService, type TLanguage } from './language.service';

@Pipe({ name: 'localizedLabels', pure: false })
export class LocalizedLabelsPipe implements PipeTransform {
  private readonly languageService = inject(LanguageService);
  private readonly cache = new WeakMap<object, { language: TLanguage; items: unknown[] }>();

  transform<T extends { label?: string }>(items: T[]): T[] {
    const language = this.languageService.language();
    const cached = this.cache.get(items);
    if (cached?.language === language) return cached.items as T[];

    const localized = items.map((item) => item.label == null
      ? item
      : { ...item, label: this.languageService.translate(item.label) });
    this.cache.set(items, { language, items: localized });
    return localized;
  }
}
