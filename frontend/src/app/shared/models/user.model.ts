export interface IUser {
  id: string;
  name: string;
  surname: string;
  email: string;
  phoneNumber: string;
  whatsappNumber: string;
  role: EUserRole;
  status: EUserStatus;
  createdAt: string | null;
  lastActiveAt: string | null;
  deactivatedAt: string | null;
  updatedAt: string | null;
  invitedBy?: string | null;
}

export enum EUserStatus {
  active = 'active',
  deactivated = 'deactivated',
  invited = 'invited',
}

export enum EUserRole {
  admin = 'admin',
  therapist = 'therapist',
  none = 'none',
}

export class UserModel implements IUser {
  id: string = '';
  name: string = '';
  surname: string = '';
  email: string = '';
  phoneNumber: string = '';
  whatsappNumber: string = '';
  role: EUserRole = EUserRole.none;
  status: EUserStatus = EUserStatus.invited;
  createdAt: string | null = null;
  lastActiveAt: string | null = null;
  deactivatedAt: string | null = null;
  updatedAt: string | null = null;
  invitedBy: string | null = null;

  constructor(props?: Partial<IUser>) {
    if (props) {
      this.id = props.id ?? this.id;
      this.name = props.name ?? this.name;
      this.surname = props.surname ?? this.surname;
      this.email = props.email ?? this.email;
      this.phoneNumber = props.phoneNumber ?? this.phoneNumber;
      this.whatsappNumber = props.whatsappNumber ?? this.whatsappNumber;
      this.role = props.role ?? this.role;
      this.status = props.deactivatedAt
        ? EUserStatus.deactivated
        : props.createdAt
          ? EUserStatus.active
          : this.status;
      this.createdAt = props.createdAt ?? this.createdAt;
      this.lastActiveAt = props.lastActiveAt ?? this.lastActiveAt;
      this.deactivatedAt = props.deactivatedAt ?? this.deactivatedAt;
      this.updatedAt = props.updatedAt ?? this.updatedAt;
      this.invitedBy = props.invitedBy ?? this.invitedBy;
    }
  }
}
