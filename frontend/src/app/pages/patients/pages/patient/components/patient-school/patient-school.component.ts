import { LocalizedMessagePipe } from '../../../../../../core/i18n/localized-message.pipe';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  Component,
  computed,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { AbstractControl, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { ISchool } from '../../../../../../shared/models/school.model';
import { RequiredLabelDirective } from '../../../../../../shared/forms/required-label.directive';
import { SchoolService } from '../../../../../../core/services/school.service';
import { errorMessage } from '../../../../../../shared/utils/error-message';
import { SchoolCardComponent } from '../school-card/school-card.component';
import { SchoolDialogComponent } from '../../../../../../shared/components/school-dialog/school-dialog.component';

@Component({
  selector: 'app-patient-school',
  imports: [
    LocalizedMessagePipe,
    TranslocoPipe,
    ButtonModule,
    MessageModule,
    ReactiveFormsModule,
    RequiredLabelDirective,
    SelectModule,
    SchoolCardComponent,
    SchoolDialogComponent,
  ],
  templateUrl: './patient-school.component.html',
  styleUrl: './patient-school.component.css',
})
export class PatientSchoolComponent implements OnInit {
  // Draft selection owned by the patient form.
  readonly selectedSchoolId = input<string | null>(null);
  readonly invalid = input(false);
  readonly schoolControl = input.required<AbstractControl>();

  readonly changed = output<string | null>();
  readonly loading = output<boolean>();
  readonly error = signal('');

  // School dialog context.
  readonly dialogVisible = signal(false);
  readonly dialogSchool = signal<ISchool | null>(null);

  private readonly schoolList = signal<ISchool[] | null>(null);
  readonly options = computed(() =>
    this.schoolList()?.map((school) => ({
      ...school,
      displayName: school.plesso
        ? `${school.name} (${school.plesso})`
        : school.name,
    })),
  );
  readonly selectedSchool = computed<ISchool | null>(() => {
    const id = this.selectedSchoolId();

    return id
      ? (this.schoolList()?.find((school) => school.id === id) ?? null)
      : null;
  });

  constructor(private readonly schools: SchoolService) {}

  ngOnInit(): void {
    void this.loadSchools();
  }

  async loadSchools(): Promise<void> {
    this.error.set('');

    try {
      const schools = await this.schools.getSchools();
      this.schoolList.set(schools);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  selectSchool(id: string): void {
    const school = this.schoolList()?.find((item) => item.id === id);

    if (school) this.changed.emit(id);
  }

  openSchoolDialog(school: ISchool | null): void {
    this.dialogSchool.set(school);
    this.dialogVisible.set(true);
  }

  onSchoolSaved(school: ISchool): void {
    if (this.dialogSchool()) {
      this.schoolList.update(
        (items) =>
          items?.map((item) => (item.id === school.id ? school : item)) ?? [
            school,
          ],
      );
    } else {
      this.schoolList.update((items) => [...(items ?? []), school]);
      this.changed.emit(school.id);
    }
  }
}
