import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { ThemeService } from '../../../core/services/theme.service';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UserService } from '../../../core/services/user.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { CalendarAlertSettingsComponent } from '../calendar-alert-settings/calendar-alert-settings.component';
import { UserMenuComponent } from '../user-menu/user-menu.component';

@Component({
  selector: 'app-header',
  imports: [
    TranslocoPipe,
    RouterLink,
    ButtonModule,
    CalendarAlertSettingsComponent,
    UserMenuComponent,
  ],
  templateUrl: './header.component.html',
})
export class HeaderComponent {
  constructor(
    readonly theme: ThemeService,
    protected readonly userService: UserService,
    protected readonly languageService: LanguageService,
  ) {}

  protected async changeLanguage(select: HTMLSelectElement): Promise<void> {
    await this.languageService.setLanguage(select.value);
    select.value = this.languageService.language();
  }
}
