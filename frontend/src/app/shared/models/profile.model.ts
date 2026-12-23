import { IUser } from './user.model';

export interface IProfileData {
  name: string;
  surname: string;
  profession: string;
  areasOfIntervention: string;
  aboutMe: string;
  phoneNumber: string;
  whatsappNumber: string;
  birthday: string | null;
}

export interface IUserProfile
  extends IUser, Omit<IProfileData, 'areasOfIntervention'> {
  areasOfIntervention: string | null;
}
