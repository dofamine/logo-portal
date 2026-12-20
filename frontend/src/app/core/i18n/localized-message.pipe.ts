import { Pipe, PipeTransform } from '@angular/core';
import { LanguageService } from './language.service';

@Pipe({ name: 'localizedMessage', pure: false })
export class LocalizedMessagePipe implements PipeTransform {
  constructor(private readonly languageService: LanguageService) {}

  transform(message: string): string;
  transform(message: string | null | undefined): string | null | undefined;
  transform(message: string | null | undefined): string | null | undefined {
    return message == null ? message : this.languageService.translate(message);
  }
}
