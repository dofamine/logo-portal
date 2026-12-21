export interface ICreateSchool {
  name: string;
  address: string;
  plesso: string;
  email: string;
  phoneNumber: string | null;
  notes: string;
}

export interface ISchool extends Omit<ICreateSchool, 'notes'> {
  id: string;
  notes: string | null;
  createdAt: string;
}
