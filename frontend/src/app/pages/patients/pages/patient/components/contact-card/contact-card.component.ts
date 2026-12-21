import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedDatePipe } from '../../../../../../core/i18n/localized-date.pipe';
import { Component, input, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { IPatientContact } from '../../../../../../shared/models/contact.model';
import { TelHrefPipe } from '../../../../../../shared/pipes/tel-href-pipe';
import { WhatsappNumberPipe } from '../../../../../../shared/pipes/whatsapp-number-pipe';

@Component({
  selector: 'app-contact-card',
  imports: [
    TranslocoPipe,
    LocalizedDatePipe,
    ButtonModule,
    TelHrefPipe,
    WhatsappNumberPipe,
  ],
  templateUrl: './contact-card.component.html',
  styleUrls: [
    '../../../../../../shared/styles/detail-card.css',
    './contact-card.component.css',
  ],
})
export class ContactCardComponent {
  readonly contact = input.required<IPatientContact>();
  readonly removable = input(false);
  readonly disabled = input(false);
  readonly edited = output<void>();
  readonly removed = output<void>();
}
