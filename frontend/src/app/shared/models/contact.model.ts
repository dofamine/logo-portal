export interface ICreateContact {
  name: string;
  surname: string;
  birthPlace: string;
  birthday: string;
  profession: string;
  phoneNumber: string;
  email: string;
  relation: string;
  residentPlace: string;
  livingAddress: string;
  whatsappNumber: string | null;
  fiscalCode: string | null;
  notes: string | null;
}

export interface IPatientContact extends Omit<
  ICreateContact,
  'residentPlace' | 'livingAddress'
> {
  id: string;
  createdAt: string;
  residentPlace: string | null;
  livingAddress: string | null;
}
