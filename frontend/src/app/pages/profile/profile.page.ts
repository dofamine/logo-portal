import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedDatePipe } from '../../core/i18n/localized-date.pipe';
import { Component, DestroyRef, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DateInputComponent } from '../../shared/forms/date-input/date-input.component';
import { TextareaModule } from 'primeng/textarea';
import { IUserProfile } from '../../shared/models/profile.model';
import { IUnsavedChangesPage } from '../../core/guards/unsaved-changes.guard';
import { NotificationService } from '../../core/services/notification.service';
import { UserService } from '../../core/services/user.service';
import { errorMessage } from '../../shared/utils/error-message';
import { PROFILE_FIELDS } from './config';
import { IProfileForm } from './profile.model';
import { FieldErrorPipe } from './field-error.pipe';
import {
  dateFormatValidator,
  dateRangeValidator,
} from '../../shared/forms/validators/dateFormatValidator';
import { DATE_LIMITS } from '@shared-validation/calendar-date-range';
import { UnsavedChangesService } from '../../core/services/unsaved-changes.service';
import { UnsavedChangesDirective } from '../../shared/directives/unsaved-changes.directive';
import { PhoneInputComponent } from '../../shared/forms/phone-input/phone-input.component';
import { WhatsappNumberPipe } from '../../shared/pipes/whatsapp-number-pipe';
import { TelHrefPipe } from '../../shared/pipes/tel-href-pipe';
import { ScrollToInvalidDirective } from '../../shared/directives/scroll-to-invalid.directive';

@Component({
  selector: 'app-profile-page',
  providers: [UnsavedChangesService],
  imports: [
    TranslocoPipe,
    LocalizedDatePipe,
    FieldErrorPipe,
    ReactiveFormsModule,
    ScrollToInvalidDirective,
    ButtonModule,
    UnsavedChangesDirective,
    InputTextModule,
    DateInputComponent,
    TextareaModule,
    PhoneInputComponent,
    WhatsappNumberPipe,
    TelHrefPipe,
  ],
  templateUrl: './profile.page.html',
  styleUrl: './profile.page.css',
})
export class ProfilePage implements OnInit, IUnsavedChangesPage {
  // Profile data and editing state.
  readonly profile = signal<IUserProfile | null>(null);
  readonly saving = signal(false);
  readonly fields = PROFILE_FIELDS;
  readonly form: FormGroup<IProfileForm>;

  constructor(
    private readonly users: UserService,
    private readonly notifications: NotificationService,
    private readonly formBuilder: NonNullableFormBuilder,
    private readonly route: ActivatedRoute,
    private readonly destroyRef: DestroyRef,
    private readonly unsavedChanges: UnsavedChangesService,
  ) {
    this.form = this.initializeProfileForm();
  }

  get hasUnsavedChanges(): boolean {
    return this.fields.some(({ key }) => {
      const control = this.form.controls[key];
      return control.value !== control.defaultValue;
    });
  }

  ngOnInit(): void {
    this.route.data
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((data) => {
        this.setProfile(data['profile'] as IUserProfile);
      });
  }

  async saveChanges(): Promise<void> {
    if (this.saving() || !this.hasUnsavedChanges) return;

    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const profile = this.profile();
    if (!profile) return;
    this.saving.set(true);
    this.form.disable({ emitEvent: false });

    try {
      const values = this.form.getRawValue();
      const updated = await this.users.updateProfile(profile.id, {
        ...values,
        whatsappNumber: values.whatsappNumber || values.phoneNumber,
      });
      this.setProfile(updated);
      this.notifications.success('ui.profileDataHasBeenSaved');
    } catch (error) {
      this.notifications.error(errorMessage(error));
    } finally {
      this.form.enable({ emitEvent: false });
      this.saving.set(false);
    }
  }

  canLeave(): boolean | Promise<boolean> {
    return this.unsavedChanges.canLeave(this.hasUnsavedChanges, this.saving());
  }

  private setProfile(profile: IUserProfile): void {
    this.profile.set(profile);
    this.form.reset(
      {
        name: profile.name ?? '',
        surname: profile.surname ?? '',
        phoneNumber: profile.phoneNumber ?? '',
        whatsappNumber: profile.whatsappNumber ?? '',
        birthday: profile.birthday?.slice(0, 10) ?? '',
        profession: profile.profession ?? '',
        areasOfIntervention: profile.areasOfIntervention ?? '',
        aboutMe: profile.aboutMe ?? '',
      },
      { overwriteDefaultValue: true },
    );
  }

  private initializeProfileForm(): FormGroup<IProfileForm> {
    return this.formBuilder.group({
      name: ['', [Validators.maxLength(100), Validators.pattern(/^\D*$/)]],
      surname: ['', [Validators.maxLength(100), Validators.pattern(/^\D*$/)]],
      phoneNumber: ['', [Validators.minLength(10)]],
      whatsappNumber: ['', [Validators.minLength(10)]],
      birthday: [
        '',
        [dateFormatValidator, dateRangeValidator(DATE_LIMITS.birthday)],
      ],
      profession: ['', Validators.maxLength(150)],
      areasOfIntervention: ['', Validators.maxLength(500)],
      aboutMe: ['', Validators.maxLength(2000)],
    });
  }
}
