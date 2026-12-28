import { Component, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import type { IUnsavedChangesPage } from '../../../../../../core/guards/unsaved-changes.guard';
import type { PatientModel } from '../../../../../../shared/models/patient.model';
import { CalendarPage } from '../../../../../calendar/calendar.page';

@Component({
  selector: 'app-patient-calendar',
  imports: [CalendarPage],
  templateUrl: './patient-calendar.component.html',
  styleUrl: './patient-calendar.component.css',
})
export class PatientCalendarComponent implements IUnsavedChangesPage {
  // Keep the embedded calendar tied to the resolved patient.
  protected readonly patients;
  private readonly calendarPage = viewChild(CalendarPage);

  constructor(route: ActivatedRoute) {
    this.patients = toSignal(
      route.data.pipe(
        map(({ calendarPatient }) =>
          calendarPatient ? [calendarPatient as PatientModel] : [],
        ),
      ),
      { requireSync: true },
    );
  }

  canLeave(): boolean | Promise<boolean> {
    return this.calendarPage()?.canLeave() ?? true;
  }
}
