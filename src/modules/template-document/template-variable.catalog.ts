import type {
  Patient,
  PatientContact,
  User,
} from '../../generated/prisma/client.js';

export interface ITemplateVariableGroup {
  entity: string;
  label: string;
  variables: { placeholder: string; description: string }[];
}

export const patientFields = {
  name: 'Patient’s first name',
  surname: 'Patient’s surname',
  birthday: 'Patient’s date of birth',
  birthPlace: 'Patient’s place of birth',
  fiscalCode: 'Patient’s fiscal code',
  residentPlace: 'Patient’s municipality of registered residence',
  residentAddress: 'Patient’s registered address',
  livingAddress: 'Address where the patient currently lives',
  email: 'Patient’s email address',
  phoneNumber: 'Patient’s phone number',
  whatsappNumber: 'Patient’s WhatsApp number',
  status: 'Patient’s record status (active, deactivated, or pending)',
} satisfies Partial<Record<keyof Patient, string>>;

export const contactFields = {
  name: 'Selected contact’s first name',
  surname: 'Selected contact’s surname',
  relation: 'Selected contact’s relationship to the patient',
  birthday: 'Selected contact’s date of birth',
  birthPlace: 'Selected contact’s place of birth',
  fiscalCode: 'Selected contact’s fiscal code',
  residentPlace: 'Selected contact’s municipality of registered residence',
  livingAddress: 'Address where the selected contact currently lives',
  email: 'Selected contact’s email address',
  phoneNumber: 'Selected contact’s phone number',
  whatsappNumber: 'Selected contact’s WhatsApp number',
  profession: 'Selected contact’s profession',
} satisfies Partial<Record<keyof PatientContact, string>>;

export const staffFields = {
  name: 'First name of the staff member generating the document',
  surname: 'Surname of the staff member generating the document',
  profession: 'Profession of the staff member generating the document',
  email: 'Email address of the staff member generating the document',
  phoneNumber: 'Phone number of the staff member generating the document',
} satisfies Partial<Record<keyof User, string>>;

function createTemplateVariableGroup(
  entity: string,
  label: string,
  fields: Record<string, string>,
  additionalVariables: ITemplateVariableGroup['variables'] = [],
): ITemplateVariableGroup {
  return {
    entity,
    label,
    variables: [
      ...Object.entries(fields).map(([field, description]) => ({
        placeholder: `{{ ${entity}.${field} }}`,
        description,
      })),
      ...additionalVariables,
    ],
  };
}

export const templateVariableCatalog = [
  createTemplateVariableGroup('patient', 'Patient', patientFields, [
    {
      placeholder: [
        '{{#patient.contacts}}',
        '{{ contact.name }} {{ contact.surname }}',
        '{{/patient.contacts}}',
      ].join('\n'),
      description:
        'Repeats for each patient contact. Inside the loop, contact placeholders refer to the current contact.',
    },
  ]),
  createTemplateVariableGroup('contact', 'Contact', contactFields),
  createTemplateVariableGroup('staff', 'Staff member', staffFields),
  {
    entity: 'general',
    label: 'General',
    variables: [
      {
        placeholder: '{{ now }}',
        description: 'Document generation date in Rome (DD/MM/YYYY)',
      },
    ],
  },
];
