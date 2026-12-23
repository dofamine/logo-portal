import { IProfileField } from './profile.model';

export const PROFILE_FIELDS: IProfileField[] = [
  { key: 'name', label: 'ui.name', type: 'text', maxLength: 100 },
  { key: 'surname', label: 'ui.surname', type: 'text', maxLength: 100 },
  { key: 'phoneNumber', label: 'ui.phoneNumber', type: 'tel', maxLength: 16 },
  {
    key: 'whatsappNumber',
    label: 'ui.whatsappNumber',
    type: 'tel',
    maxLength: 16,
  },
  { key: 'birthday', label: 'ui.birthday', type: 'birthday', maxLength: 10 },
  { key: 'profession', label: 'ui.profession', type: 'text', maxLength: 150 },
  {
    key: 'areasOfIntervention',
    label: 'ui.areasOfIntervention',
    type: 'text',
    maxLength: 500,
  },
  { key: 'aboutMe', label: 'ui.aboutMe', type: 'textarea', maxLength: 2000 },
];
