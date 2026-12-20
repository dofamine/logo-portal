export enum EAuthPageMode {
  login,
  register,
  forgot,
  reset,
}

export const AUTH_PAGE_TITLES = {
  [EAuthPageMode.login]: 'ui.welcomeBack',
  [EAuthPageMode.register]: 'ui.joinYourTeam',
  [EAuthPageMode.forgot]: 'ui.letsGetYouBackIn',
  [EAuthPageMode.reset]: 'ui.aFreshStart',
} satisfies Record<EAuthPageMode, string>;

export const AUTH_PAGE_DESCRIPTIONS = {
  [EAuthPageMode.login]: 'ui.signInToYourWorkspace',
  [EAuthPageMode.register]:
    'ui.useTheEmailAddressYourInvitationWasSent',
  [EAuthPageMode.forgot]: 'ui.wellSendYouALinkToResetYour',
  [EAuthPageMode.reset]: 'ui.chooseANewPasswordForYourAccount',
} satisfies Record<EAuthPageMode, string>;

export const AUTH_PAGE_BUTTON_LABELS = {
  [EAuthPageMode.login]: 'ui.signIn',
  [EAuthPageMode.register]: 'ui.createAccount',
  [EAuthPageMode.forgot]: 'ui.sendResetLink',
  [EAuthPageMode.reset]: 'ui.updatePassword',
} satisfies Record<EAuthPageMode, string>;
