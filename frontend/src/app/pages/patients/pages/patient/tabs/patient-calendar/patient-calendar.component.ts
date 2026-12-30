import { Component, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import type { IUnsavedChangesPage } from '../../../../../../core/guards/unsaved-changes.guard';
import type { PatientModel } from '../../../../../../shared/models/patient.model';
import { CalendarEditorComponent } from '../../../../../../features/scheduling/components/calendar-editor/calendar-editor.component';

@Component({
  selector: 'app-patient-calendar',
  imports: [CalendarEditorComponent],
  templateUrl: './patient-calendar.component.html',
  styleUrl: './patient-calendar.component.css',
})
export class PatientCalendarComponent implements IUnsavedChangesPage {
  // Keep the embedded calendar tied to the resolved patient.
  protected readonly patients;
  private readonly calendarEditor = viewChild(CalendarEditorComponent);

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
    return this.calendarEditor()?.canLeave() ?? true;
  }
}
