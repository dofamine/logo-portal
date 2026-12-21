import { inject, Pipe, PipeTransform } from '@angular/core';
import { IUser } from '../../../shared/models/user.model';
import { LanguageService } from '../../../core/i18n/language.service';

@Pipe({
  name: 'invitedByUser',
  pure: false,
})
export class UserByIdPipe implements PipeTransform {
  private readonly languageService = inject(LanguageService);

  transform(users: Partial<IUser>[], id?: string): string | null {
    const user = id ? users.find((user) => user?.id === id) : undefined;
    const name = user?.name || user?.email;

    return name
      ? this.languageService.translate('ui.invitedByName', { name })
      : null;
  }
}
