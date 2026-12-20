import { TranslocoPipe } from '@jsverse/transloco';
import { Component } from '@angular/core';

@Component({
  imports: [TranslocoPipe],
  selector: 'app-footer',
  template: `<footer>
    <span>{{ 'ui.integratedSpeechTherapy' | transloco }}</span><span>{{ 'ui.connectedToYourTeam' | transloco }}</span>
  </footer>`,
})
export class FooterComponent {}
