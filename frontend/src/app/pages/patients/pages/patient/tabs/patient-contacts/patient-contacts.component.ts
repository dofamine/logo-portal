import { TranslocoPipe } from '@jsverse/transloco';
import type { IUnsavedChangesPage } from '../../../../../../core/guards/unsaved-changes.guard';
import {
  Component,
  DestroyRef,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import {
  ICreateContact,
  IPatientContact,
} from '../../../../../../core/models/contact.model';
import { PatientContactsService } from '../../../../../../core/services/patient-contacts.service';
import { NotificationService } from '../../../../../../core/services/notification.service';
import { errorMessage } from '../../../../../../core/utils/error-message';
import { UnsavedChangesService } from '../../../../../../core/services/unsaved-changes.service';
import { UnsavedChangesDirective } from '../../../../../../shared/directives/unsaved-changes.directive';
import { ContactCardComponent } from '../../components/contact-card/contact-card.component';
import { ContactDialogComponent } from '../../components/contact-dialog/contact-dialog.component';
import { patientId } from '../../../../resolvers/patient-tab.resolvers';

@Component({
  selector: 'app-patient-contacts',
  providers: [UnsavedChangesService],
  imports: [
    TranslocoPipe,
    ButtonModule,
    ContactCardComponent,
    ContactDialogComponent,
    UnsavedChangesDirective,
  ],
  templateUrl: './patient-contacts.component.html',
  styleUrls: ['../patient-tab.css', './patient-contacts.component.css'],
})
export class PatientContactsComponent implements OnInit, IUnsavedChangesPage {
  // Contact list and request state.
  readonly contacts = signal<IPatientContact[]>([]);
  readonly saving = signal(false);

  // Contact dialog state.
  readonly contactDialog = signal<{ contact?: IPatientContact } | null>(null);
  readonly dialog = viewChild(ContactDialogComponent);

  constructor(
    private readonly route: ActivatedRoute,
    private readonly patientContactsService: PatientContactsService,
    private readonly destroyRef: DestroyRef,
    private readonly unsavedChanges: UnsavedChangesService,
    private readonly notifications: NotificationService,
  ) {}

  get hasUnsavedChanges(): boolean {
    return !!this.dialog()?.form.dirty;
  }

  ngOnInit(): void {
    this.route.data
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((data) => {
        this.contactDialog.set(null);
        this.contacts.set(data['contacts'] as IPatientContact[]);
      });
  }

  async saveContact(payload: ICreateContact): Promise<void> {
    const dialog = this.contactDialog();
    if (!dialog) return;

    const id = patientId(this.route.snapshot);
    const contactId = dialog.contact?.id;
    const saved = await this.saveContacts(
      () =>
        contactId
          ? this.updateContact(id, contactId, payload)
          : this.patientContactsService.create(id, payload),
      contactId ? 'ui.contactUpdated' : 'ui.contactAdded',
    );
    if (saved) this.contactDialog.set(null);
  }

  async removeContact(contactId: string): Promise<void> {
    const id = patientId(this.route.snapshot);
    await this.saveContacts(
      () => this.patientContactsService.remove(id, contactId),
      'ui.contactRemoved',
    );
  }

  canLeave(): boolean | Promise<boolean> {
    return this.unsavedChanges.canLeave(this.hasUnsavedChanges, this.saving());
  }

  private async updateContact(
    id: string,
    contactId: string,
    payload: ICreateContact,
  ): Promise<IPatientContact[]> {
    const updatedContact = await this.patientContactsService.updateContact(
      id,
      contactId,
      payload,
    );
    return this.contacts().map((contact) =>
      contact.id === updatedContact.id ? updatedContact : contact,
    );
  }

  private async saveContacts(
    request: () => Promise<IPatientContact[]>,
    message: string,
  ): Promise<boolean> {
    if (this.saving()) return false;

    this.saving.set(true);
    try {
      this.contacts.set(await request());
      this.notifications.success(message);
      return true;
    } catch (error) {
      this.notifications.error(errorMessage(error));
      return false;
    } finally {
      this.saving.set(false);
    }
  }
}
