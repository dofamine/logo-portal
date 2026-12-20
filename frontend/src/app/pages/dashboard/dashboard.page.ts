import { TranslocoPipe } from '@jsverse/transloco';
import { Component } from '@angular/core';

@Component({
  imports: [TranslocoPipe],
  selector: 'app-dashboard-page',
  template: `<section aria-labelledby="dashboard-title">
    <h1 id="dashboard-title">{{ 'ui.dashboard' | transloco }}</h1>
  </section>`,
})
export class DashboardPage {}
