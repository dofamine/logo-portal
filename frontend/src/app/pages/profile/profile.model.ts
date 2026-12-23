import { FormControl } from '@angular/forms';
import { IProfileData } from '../../shared/models/profile.model';

export interface IProfileForm {
  name: FormControl<string>;
  surname: FormControl<string>;
  profession: FormControl<string>;
  areasOfIntervention: FormControl<string>;
  aboutMe: FormControl<string>;
  phoneNumber: FormControl<string>;
  whatsappNumber: FormControl<string>;
  birthday: FormControl<string>;
}

export interface IProfileField {
  key: keyof IProfileData;
  label: string;
  type: 'text' | 'textarea' | 'tel' | 'birthday';
  maxLength: number;
}
