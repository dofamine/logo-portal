import { TranslocoPipe } from '@jsverse/transloco';
import { Component } from '@angular/core';

@Component({
  imports: [TranslocoPipe],
  selector: 'app-dashboard-page',
  styles: ['h1 { margin: 0 0 20px; }'],
  template: `<section aria-labelledby="dashboard-title">
    <h1 id="dashboard-title">{{ 'ui.dashboard' | transloco }}</h1>
  </section>`,
})
export class DashboardPage {}
