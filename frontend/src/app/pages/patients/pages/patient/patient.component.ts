import { TranslocoPipe } from '@jsverse/transloco';
import { Component, computed, DestroyRef, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterOutlet,
} from '@angular/router';
import { filter, map } from 'rxjs';
import { Tabs, TabsModule } from 'primeng/tabs';
import { TooltipModule } from 'primeng/tooltip';
import { PatientModel } from '../../../../shared/models/patient.model';
import { getPatientAgeInMonths } from '../../patient-age';
import { PatientAgePipe } from '../../patient-age.pipe';

@Component({
  selector: 'app-patient',
  imports: [
    TranslocoPipe,
    PatientAgePipe,
    RouterOutlet,
    TabsModule,
    TooltipModule,
  ],
  templateUrl: './patient.component.html',
  styleUrl: './patient.component.css',
})
export class PatientComponent implements OnInit {
  // Patient header and current tab.
  readonly activeTab = signal('personal');
  readonly patient;
  readonly isNewPatient;
  readonly title = computed(() => this.getTitle());
  readonly ageInMonths = computed(() =>
    getPatientAgeInMonths(this.patient()?.birthday),
  );
  readonly fullHeightPanel = computed(() =>
    [
      'contacts',
      'personal-documents',
      'medical-documents',
      'diary',
      'calendar',
    ].includes(this.activeTab()),
  );

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly destroyRef: DestroyRef,
  ) {
    this.patient = toSignal(
      route.data.pipe(
        map((data) => (data['patient'] as PatientModel | undefined) ?? null),
      ),
      { requireSync: true },
    );
    this.isNewPatient = toSignal(
      route.paramMap.pipe(map((params) => !params.has('id'))),
      { requireSync: true },
    );
  }

  ngOnInit(): void {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.syncTab());
    this.syncTab();
  }

  openTab(tabs: Tabs, tab: string | number | undefined): void {
    if (
      this.isNewPatient() ||
      typeof tab !== 'string' ||
      tab === this.activeTab()
    )
      return;
    tabs.value.set(this.activeTab());
    void this.router.navigate([tab], { relativeTo: this.route });
  }

  private syncTab(): void {
    this.activeTab.set(
      this.route.firstChild?.snapshot.routeConfig?.path || 'personal',
    );
  }

  private getTitle(): string {
    const patient = this.patient();
    return patient ? `${patient.name} ${patient.surname}` : '';
  }
}
