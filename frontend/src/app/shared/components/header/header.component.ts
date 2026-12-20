import { ButtonModule } from 'primeng/button';
import { ThemeService } from '../../../core/services/theme.service';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UserService } from '../../../core/services/user.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink, ButtonModule],
  templateUrl: './header.component.html',
})
export class HeaderComponent {
  constructor(
    readonly theme: ThemeService,
    protected readonly userService: UserService,
  ) {}
}
