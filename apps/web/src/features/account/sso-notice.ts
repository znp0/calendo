const notices = {
  'sso-connected': 'SSO connected. You can now use Sign in with SSO.',
  'sso-failed': 'SSO sign-in could not be verified. Try again.',
  'sso-expired': 'This SSO attempt expired or was already used. Start again.',
  'sso-cancelled': 'SSO sign-in was cancelled. You can try again.',
  'sso-unconnected':
    'This SSO account is not connected to an active Calendo account. Sign in with your Calendo password, then connect SSO on the Account page.',
  'sso-unavailable':
    'SSO is unavailable. Try again later or use your Calendo password.',
  'sso-conflict':
    'This Calendo account or SSO identity is already connected. Contact your administrator.',
} as const;

export function getSsoNotice(
  notice: string | string[] | undefined,
): string | undefined {
  if (typeof notice === 'string' && Object.hasOwn(notices, notice)) {
    return notices[notice as keyof typeof notices];
  }
  return undefined;
}
