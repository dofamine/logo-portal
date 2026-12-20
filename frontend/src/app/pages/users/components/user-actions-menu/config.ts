import { EUserRole, type IUser } from '../../../../core/models/user.model';

export type TUserAction =
  'changeRole' | 'deleteUser' | 'deactivate' | 'activate' | 'deleteInvitation';

export const USER_ROLE_OPTIONS = [
  { label: 'ui.admin', value: EUserRole.admin },
  { label: 'ui.therapist', value: EUserRole.therapist },
  { label: 'ui.none', value: EUserRole.none },
] satisfies { label: string; value: IUser['role'] }[];

export const USER_ACTION_TITLES = {
  changeRole: 'ui.editRole',
  deleteUser: 'ui.deleteUser',
  deleteInvitation: 'ui.deleteInvitation',
  deactivate: 'ui.deactivateUser',
  activate: 'ui.reactivateUser',
} satisfies Record<TUserAction, string>;

export const USER_ACTION_LABELS = {
  changeRole: 'ui.save',
  deleteInvitation: 'ui.deleteInvitation',
  deleteUser: 'ui.deleteUser',
  deactivate: 'ui.deactivate',
  activate: 'ui.reactivate',
} satisfies Record<TUserAction, string>;

export const USER_ACTION_MESSAGES = {
  changeRole: '',
  deleteUser:
    'ui.confirmUserDeletion',
  deleteInvitation: 'ui.deleteThisInvitationItsLinkWillStopWorking',
  deactivate:
    'ui.deactivateThisUserTheyWillBeSignedOut',
  activate: 'ui.allowThisUserToSignInAgain',
} satisfies Record<TUserAction, string>;
