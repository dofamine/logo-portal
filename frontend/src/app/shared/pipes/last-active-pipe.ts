import { computed, Pipe, PipeTransform } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';

@Pipe({ name: 'lastActive', pure: false })
export class LastActivePipe implements PipeTransform {
  private readonly formatter = computed(() => new Intl.RelativeTimeFormat(this.languageService.locale()));

  constructor(private readonly languageService: LanguageService) {}

  transform(value: string | null): string {
    if (!value) return '—';
    const minutes = Math.max(
      0,
      Math.floor((Date.now() - new Date(value).getTime()) / 60_000),
    );
    if (!Number.isFinite(minutes)) return '—';
    if (minutes < 1) return this.languageService.translate('ui.justNow');

    const [amount, unit]: [number, Intl.RelativeTimeFormatUnit] =
      minutes < 60
        ? [minutes, 'minute']
        : minutes < 1440
          ? [Math.floor(minutes / 60), 'hour']
          : minutes < 10080
            ? [Math.floor(minutes / 1440), 'day']
            : [Math.floor(minutes / 10080), 'week'];
    return this.formatter().format(-amount, unit);
  }
}
