import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { CalendarPage } from '../../../calendar/calendar.page';

@Component({
  selector: 'app-calendar-agenda',
  imports: [RouterLink, TranslocoPipe, CalendarPage],
  templateUrl: './calendar-agenda.component.html',
  styleUrl: './calendar-agenda.component.css',
})
export class CalendarAgendaComponent {}
