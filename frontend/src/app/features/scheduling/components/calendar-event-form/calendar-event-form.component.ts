import { FieldErrorDirective } from '../../../../shared/forms/field-error.directive';
import { RequiredLabelDirective } from '../../../../shared/forms/required-label.directive';
import { StandardFormDirective } from '../../../../shared/forms/standard-form.directive';
import {
  Component,
  computed,
  DestroyRef,
  input,
  type OnInit,
  output,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { TranslocoPipe } from '@jsverse/transloco';
import { merge } from 'rxjs';
import {
  ECalendarEventType,
  type ECalendarPlace,
  type ECalendarReminderOffset,
} from '@scheduling/calendar.contract';
import type { ETreatment } from '@prisma-shared/enums';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { LocalizedLabelsPipe } from '../../../../core/i18n/localized-labels.pipe';
import { MultiselectActionsComponent } from '../../../../shared/components/multiselect-actions/multiselect-actions.component';
import { TREATMENT_OPTIONS } from '../../../../shared/constants/patient-treatments';
import { createRequiredTextControl } from '../../../../shared/forms/required-text-control';
import {
  calendarAllDayEndHour,
  calendarDefaultStartHour,
  calendarDescriptionMaxLength,
  calendarTimePickerStepMinutes,
  calendarTitleMaxLength,
  calendarWeekStartsOn,
} from '../../calendar.constants';
import {
  calendarEventTypeOptions,
  calendarPlaceOptions,
  calendarReminderOptions,
  calendarRepeatOptions,
  getCalendarPersonName,
  type ICalendarEventForm,
  type ICalendarOptions,
  type ICalendarPerson,
  type ICalendarTiming,
  type TCalendarRepeat,
  type TCalendarScope,
} from '../../calendar.model';
import {
  createCalendarPickerTime,
  getCalendarInstant,
  getCalendarPickerDate,
  getCalendarPickerTime,
} from '../../calendar-time';

interface IEventForm {
  title: FormControl<string>;
  description: FormControl<string>;
  isPrivate: FormControl<boolean>;
  eventType: FormControl<ECalendarEventType>;
  treatment: FormControl<ETreatment | null>;
  place: FormControl<ECalendarPlace | null>;
  startDate: FormControl<Date | null>;
  endDate: FormControl<Date | null>;
  startTime: FormControl<Date | null>;
  endTime: FormControl<Date | null>;
  allDay: FormControl<boolean>;
  repeat: FormControl<TCalendarRepeat>;
  patientIds: FormControl<string[]>;
  guestIds: FormControl<string[]>;
  reminderOffsets: FormControl<ECalendarReminderOffset[]>;
}

@Component({
  selector: 'app-calendar-event-form',
  imports: [
    ReactiveFormsModule,
    FieldErrorDirective,
    StandardFormDirective,
    RequiredLabelDirective,
    TranslocoPipe,
    LocalizedLabelsPipe,
    ButtonModule,
    CheckboxModule,
    DatePickerModule,
    DialogModule,
    InputTextModule,
    MultiSelectModule,
    MultiselectActionsComponent,
    SelectModule,
    TextareaModule,
  ],
  templateUrl: './calendar-event-form.component.html',
  styleUrl: './calendar-event-form.component.css',
})
export class CalendarEventFormComponent implements OnInit {
  // Dialog data and actions.
  readonly initial = input.required<ICalendarEventForm>();
  readonly selectedPeople = input.required<ICalendarOptions>();
  readonly options = input.required<ICalendarOptions>();
  readonly editing = input(false);
  readonly patientCalendar = input(false);
  readonly requiredGuest = input<ICalendarPerson>();
  readonly editScope = input<TCalendarScope | null>(null);
  readonly loading = input(false);
  readonly optionsFailed = input(false);
  readonly saving = input(false);
  readonly error = input<string | null>(null);
  readonly closed = output<void>();
  readonly retryOptions = output<void>();
  readonly submitted = output<ICalendarEventForm>();

  // Form state and dropdown labels.
  protected readonly form = this.createForm();
  protected readonly allDay = toSignal(this.form.controls.allDay.valueChanges, {
    initialValue: false,
  });
  protected readonly patientOptions = computed(() =>
    this.getPeopleOptions(
      this.options().patients,
      this.selectedPeople().patients,
    ),
  );
  protected readonly guestOptions = computed(() => {
    const requiredGuestId = this.requiredGuest()?.id;
    return this.getPeopleOptions(
      this.options().guests,
      this.selectedPeople().guests,
    ).filter(({ id }) => id !== requiredGuestId);
  });
  protected readonly requiredGuestName = computed(() => {
    const guest = this.requiredGuest();
    return guest ? getCalendarPersonName(guest) : '';
  });
  protected readonly repeatOptions = calendarRepeatOptions;
  protected readonly eventTypeOptions = calendarEventTypeOptions;
  protected readonly treatmentOptions = TREATMENT_OPTIONS;
  protected readonly placeOptions = calendarPlaceOptions;
  protected readonly reminderOptions = calendarReminderOptions;
  protected readonly timeReference = createCalendarPickerTime(12);
  protected readonly timePickerStepMinutes = calendarTimePickerStepMinutes;
  protected readonly titleMaxLength = calendarTitleMaxLength;
  protected readonly descriptionMaxLength = calendarDescriptionMaxLength;
  protected readonly weekStartsOn = calendarWeekStartsOn;
  private readonly eventType = toSignal(
    this.form.controls.eventType.valueChanges,
    {
      initialValue: ECalendarEventType.meeting,
    },
  );
  protected readonly isTherapy = computed(
    () => this.eventType() === ECalendarEventType.therapy,
  );

  constructor(private readonly destroyRef: DestroyRef) {}

  get hasUnsavedChanges(): boolean {
    return this.form.dirty;
  }

  ngOnInit(): void {
    const { start, end, ...fields } = this.initial();
    this.form.patchValue({
      ...fields,
      startDate: getCalendarPickerDate(start),
      endDate: getCalendarPickerDate(end, fields.allDay),
      startTime: fields.allDay
        ? createCalendarPickerTime(calendarDefaultStartHour)
        : getCalendarPickerTime(start),
      endTime: fields.allDay
        ? createCalendarPickerTime(calendarAllDayEndHour)
        : getCalendarPickerTime(end),
    });
    this.updateConditionalControls();
    this.observeConditionalControls();
  }

  protected submitEvent(): void {
    const timing = this.getTiming();
    if (!timing || this.saving()) return;

    const {
      title,
      description,
      isPrivate,
      eventType,
      treatment,
      place,
      repeat,
      patientIds,
      guestIds,
      reminderOffsets,
    } = this.form.getRawValue();
    const isTherapy = eventType === ECalendarEventType.therapy;
    this.submitted.emit({
      title,
      description,
      isPrivate,
      eventType,
      treatment: isTherapy ? treatment : null,
      place: isTherapy ? place : null,
      repeat,
      patientIds,
      guestIds,
      reminderOffsets,
      ...timing,
    });
  }

  private createForm(): FormGroup<IEventForm> {
    const controls: IEventForm = {
      title: createRequiredTextControl(calendarTitleMaxLength),
      description: new FormControl('', {
        nonNullable: true,
        validators: Validators.maxLength(calendarDescriptionMaxLength),
      }),
      isPrivate: new FormControl(false, { nonNullable: true }),
      eventType: new FormControl<ECalendarEventType>(
        ECalendarEventType.meeting,
        { nonNullable: true },
      ),
      treatment: new FormControl<ETreatment | null>(null, Validators.required),
      place: new FormControl<ECalendarPlace | null>(null),
      startDate: new FormControl(null, Validators.required),
      endDate: new FormControl(null, Validators.required),
      startTime: new FormControl(null, Validators.required),
      endTime: new FormControl(null, Validators.required),
      allDay: new FormControl(false, { nonNullable: true }),
      repeat: new FormControl<TCalendarRepeat>('none', { nonNullable: true }),
      patientIds: new FormControl<string[]>([], { nonNullable: true }),
      guestIds: new FormControl<string[]>([], { nonNullable: true }),
      reminderOffsets: new FormControl<ECalendarReminderOffset[]>([], {
        nonNullable: true,
      }),
    };
    return new FormGroup(controls, {
      validators: () => this.validateTiming(controls),
    });
  }

  private observeConditionalControls(): void {
    const { allDay, eventType } = this.form.controls;
    merge(allDay.valueChanges, eventType.valueChanges)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.updateConditionalControls());
  }

  private updateConditionalControls(): void {
    const {
      allDay,
      endTime,
      eventType,
      patientIds,
      place,
      startTime,
      treatment,
    } = this.form.controls;
    const isTherapy = eventType.value === ECalendarEventType.therapy;
    const creatingTherapy = isTherapy && !this.editing();

    this.setControlEnabled(startTime, !allDay.value);
    this.setControlEnabled(endTime, !allDay.value);
    this.setControlEnabled(treatment, isTherapy);
    this.setControlEnabled(place, isTherapy);

    for (const control of [place, patientIds]) {
      if (creatingTherapy) control.addValidators(Validators.required);
      else control.removeValidators(Validators.required);
      control.updateValueAndValidity({ onlySelf: true, emitEvent: false });
    }

    this.form.updateValueAndValidity({ emitEvent: false });
  }

  private setControlEnabled(control: FormControl, enabled: boolean): void {
    if (control.enabled === enabled) return;

    const options = { onlySelf: true, emitEvent: false };
    if (enabled) control.enable(options);
    else control.disable(options);
  }

  private validateTiming(controls: IEventForm): { invalidRange: true } | null {
    const { startDate, endDate, startTime, endTime } = controls;
    if (
      [startDate, endDate, startTime, endTime].some(
        (control) => control.invalid,
      )
    )
      return null;

    return this.getTiming(controls) ? null : { invalidRange: true };
  }

  private getTiming(controls = this.form.controls): ICalendarTiming | null {
    const { startDate, endDate, startTime, endTime, allDay } = controls;
    const isAllDay = allDay.value;
    if (
      !startDate.value ||
      !endDate.value ||
      (!isAllDay && (!startTime.value || !endTime.value))
    )
      return null;

    const start = getCalendarInstant(
      startDate.value,
      isAllDay ? null : startTime.value,
    );
    const end = getCalendarInstant(
      endDate.value,
      isAllDay ? null : endTime.value,
      isAllDay,
    );
    if (!(start < end)) return null;
    return {
      start: start.toISOString(),
      end: end.toISOString(),
      allDay: isAllDay,
    };
  }

  private getPeopleOptions(
    available: ICalendarPerson[],
    selected: ICalendarPerson[],
  ): { id: string; label: string }[] {
    const people = new Map(
      [...selected, ...available].map((person) => [person.id, person]),
    );
    return [...people.values()].map((person) => ({
      id: person.id,
      label: getCalendarPersonName(person),
    }));
  }
}
