import { TranslocoPipe } from '@jsverse/transloco';
import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { TableLoadErrorComponent } from '../../shared/components/table-load-error/table-load-error.component';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { Table, TableModule } from 'primeng/table';
import { ISchool } from '../../shared/models/school.model';
import { SchoolService } from '../../core/services/school.service';
import { errorMessage } from '../../shared/utils/error-message';
import { SchoolDialogComponent } from '../../shared/components/school-dialog/school-dialog.component';
import { SchoolActionsComponent } from './components/school-actions/school-actions.component';
import { SchoolPreviewDialogComponent } from './components/school-preview-dialog/school-preview-dialog.component';
import { ContactComponent } from '../../shared/components/contact/contact.component';

@Component({
  selector: 'app-schools-page',
  imports: [
    TranslocoPipe,
    ReactiveFormsModule,
    TableModule,
    ButtonModule,
    TableLoadErrorComponent,
    InputTextModule,
    SchoolDialogComponent,
    ContactComponent,
    SchoolActionsComponent,
    SchoolPreviewDialogComponent,
  ],
  templateUrl: './schools.page.html',
  styleUrls: [
    '../../shared/styles/list-page.css',
    '../../shared/styles/directory-table.css',
    '../../shared/styles/school-name.css',
  ],
})
export class SchoolsPage implements OnInit, OnDestroy {
  // Directory data and requests.
  readonly removing = signal(false);
  readonly items = signal<ISchool[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  // Preview and create/edit dialogs.
  readonly selectedSchool = signal<ISchool | null>(null);
  readonly dialogSchool = signal<ISchool | null>(null);
  readonly dialogVisible = signal(false);

  // Search form and lifecycle.
  readonly filtersForm = this.initializeFilters();
  private destroyed = false;

  constructor(private readonly schools: SchoolService) {}

  ngOnInit(): void {
    void this.getSchools();
  }

  async getSchools(): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    try {
      const schools = await this.schools.getSchools();
      if (!this.destroyed) this.items.set(schools);
    } catch (error) {
      if (!this.destroyed) this.error.set(errorMessage(error));
    } finally {
      if (!this.destroyed) this.loading.set(false);
    }
  }

  async removeSchool(id: string): Promise<void> {
    if (this.loading() || this.removing()) return;

    this.removing.set(true);

    try {
      await this.schools.remove(id);
      if (!this.destroyed) await this.getSchools();
    } catch (error) {
      if (!this.destroyed) this.error.set(errorMessage(error));
    } finally {
      this.removing.set(false);
    }
  }

  clearFilters(table: Table): void {
    this.filtersForm.reset();
    table.clear();
  }

  openSchoolDialog(school: ISchool | null): void {
    this.dialogSchool.set(school);
    this.dialogVisible.set(true);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
  }

  private initializeFilters(): FormGroup<ISchoolFiltersForm> {
    return new FormGroup({
      search: new FormControl('', { nonNullable: true }),
    });
  }
}

interface ISchoolFiltersForm {
  search: FormControl<string>;
}
