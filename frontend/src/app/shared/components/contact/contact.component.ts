import { TranslocoPipe } from '@jsverse/transloco';
import { Component, input } from '@angular/core';
import type { IContactDetails } from './contact.model';
import { TelHrefPipe } from '../../pipes/tel-href-pipe';
import { WhatsappNumberPipe } from '../../pipes/whatsapp-number-pipe';

@Component({
  selector: 'app-contact',
  imports: [TranslocoPipe, TelHrefPipe, WhatsappNumberPipe],
  templateUrl: './contact.component.html',
  styleUrl: './contact.component.css',
})
export class ContactComponent {
  // Contact details supplied by the parent.
  readonly contact = input.required<IContactDetails>();
}
