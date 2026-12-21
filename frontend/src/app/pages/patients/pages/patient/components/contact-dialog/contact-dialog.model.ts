import { FormControl } from '@angular/forms';
import { ICreateContact } from '../../../../../../shared/models/contact.model';

export type TContactForm = { [K in keyof ICreateContact]: FormControl<string> };
