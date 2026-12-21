import { EUserStatus, IUser } from '../../shared/models/user.model';

export const USER_STATUS_OPTIONS = [
  { label: 'ui.active', value: EUserStatus.active },
  { label: 'ui.deactivated', value: EUserStatus.deactivated },
  { label: 'ui.invited', value: EUserStatus.invited },
] satisfies { label: string; value: IUser['status'] }[];
