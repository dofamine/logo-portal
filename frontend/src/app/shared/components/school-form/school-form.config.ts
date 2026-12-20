export const SCHOOL_TEXT_FIELDS = {
  name: {
    key: 'name',
    label: 'ui.schoolName',
    required: true,
    type: 'text',
    autocomplete: 'organization',
    maxLength: 200,
  },
  plesso: {
    key: 'plesso',
    label: 'ui.plesso',
    required: true,
    type: 'text',
    autocomplete: 'off',
    maxLength: 200,
  },
  address: {
    key: 'address',
    label: 'ui.address',
    required: true,
    type: 'text',
    autocomplete: 'street-address',
    maxLength: 500,
  },
  email: {
    key: 'email',
    label: 'ui.email',
    required: false,
    type: 'email',
    autocomplete: 'email',
    maxLength: 254,
  },
} as const;

export const SCHOOL_FIELDS = [
  { key: 'number', label: 'ui.schoolNumber', required: true, type: 'number' },
  ...Object.values(SCHOOL_TEXT_FIELDS),
  { key: 'phoneNumber', label: 'ui.phoneNumber', required: false, type: 'tel' },
  { key: 'notes', label: 'ui.notes', required: false, type: 'textarea' },
] as const;
