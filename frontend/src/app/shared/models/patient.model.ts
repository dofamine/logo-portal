// @ts-ignore
import { EActivity, EPatientStatus, ETreatment } from '@prisma-shared/enums';

export interface IPatientTreatment {
  types: ETreatment[];
  timesPerMonth: number;
}

export interface IPatientClass {
  class: string;
  section?: string | null;
  date: string;
}

export interface ICreatePatientPayload {
  name: string;
  surname: string;
  fiscalCode: string;
  birthday: string | null;
  email: string | null;
  residentPlace: string;
  residentAddress: string;
  livingAddress: string;
  birthPlace: string;
  phoneNumber: string | null;
  whatsappNumber: string | null;
  notes: string | null;
}

export type TUpdatePatientPayload = Partial<ICreatePatientPayload>;

export interface IPatientPreview {
  preferred: boolean;
  createdBy?: Pick<
    NonNullable<IPatient['createdBy']>,
    'id' | 'name' | 'surname' | 'email'
  >;
  id: string;
  name: string;
  surname: string;
  fiscalCode: string;
  birthday: string | null;
  email: string | null;
  treatments?: IPatientTreatment[];
  activity: EActivity;
  status: EPatientStatus;
  createdAt: string;
  scheduledDeletionAt: string | null;
  school: { id: string; name: string } | null;
}

export class PatientPreviewModel implements IPatientPreview {
  preferred: boolean;
  createdBy: IPatientPreview['createdBy'];
  id: string;
  name: string;
  surname: string;
  fiscalCode: string;
  birthday: string;
  email: string;
  treatments: IPatientTreatment[];
  activity: EActivity;
  status: EPatientStatus;
  createdAt: string;
  scheduledDeletionAt: string | null;
  school: IPatientPreview['school'];

  constructor(props: Partial<IPatientPreview> = {}) {
    this.preferred = props.preferred ?? false;
    this.createdBy = props.createdBy;
    this.id = props.id ?? '';
    this.name = props.name?.trim() ?? '';
    this.surname = props.surname?.trim() ?? '';
    this.fiscalCode = props.fiscalCode?.trim() ?? '';
    this.birthday = props.birthday?.slice(0, 10) ?? '';
    this.email = props.email?.trim() ?? '';
    this.treatments = props.treatments ?? [];
    this.activity = props.activity ?? EActivity.none;
    this.createdAt = props.createdAt ?? '';
    this.scheduledDeletionAt = props.scheduledDeletionAt ?? null;
    this.school = props.school ?? null;
    this.status = props.status ?? EPatientStatus.pending;
  }
}

export interface IPatient extends Omit<ICreatePatientPayload, 'residentPlace'> {
  id?: string;
  residentPlace: string | null;
  status: EPatientStatus;
  createdAt: string;
  createdBy?: { id: string; name: string; surname: string; email: string };
}

export class PatientModel implements IPatient {
  id: string;
  name: string;
  surname: string;
  fiscalCode: string;
  birthday: string;
  email: string;
  residentPlace: string;
  residentAddress: string;
  livingAddress: string;
  birthPlace: string;
  phoneNumber: string;
  whatsappNumber: string;
  notes: string;
  createdAt: string;
  createdBy: IPatient['createdBy'];
  status: EPatientStatus;

  constructor(props: Partial<IPatient> = {}) {
    this.id = props.id ?? '';
    this.name = props.name?.trim() ?? '';
    this.surname = props.surname?.trim() ?? '';
    this.fiscalCode = props.fiscalCode?.trim() ?? '';
    this.birthday = props.birthday?.slice(0, 10) ?? '';
    this.email = props.email?.trim() ?? '';
    this.residentPlace = props.residentPlace?.trim() ?? '';
    this.residentAddress = props.residentAddress?.trim() ?? '';
    this.livingAddress = props.livingAddress?.trim() ?? '';
    this.birthPlace = props.birthPlace?.trim() ?? '';
    this.phoneNumber = props.phoneNumber?.trim() ?? '';
    this.whatsappNumber = props.whatsappNumber?.trim() ?? '';
    this.notes = props.notes?.trim() ?? '';
    this.createdAt = props.createdAt ?? '';
    this.createdBy = props.createdBy;
    this.status = props.status ?? EPatientStatus.pending;
  }
}
