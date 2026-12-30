import { Component, OnInit, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { AppUpdateService } from '../../../core/services/app-update.service';

@Component({
  selector: 'app-update-notice',
  imports: [TranslocoPipe, ButtonModule, MessageModule],
  templateUrl: './app-update-notice.component.html',
  styleUrl: './app-update-notice.component.css',
})
export class AppUpdateNoticeComponent implements OnInit {
  protected readonly updateNoticeDismissed = signal(false);

  constructor(protected readonly appUpdateService: AppUpdateService) {}

  ngOnInit(): void {
    this.appUpdateService.startCheckingForUpdates();
  }
}
