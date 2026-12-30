import type { AuthLabels } from './types';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../password-rules';

/**
 * English copy — opt in with `locale="en"` (or the app's `branding.locale`).
 *
 * Kept in step with `ko.tsx`: same keys, same audience (the person signing in,
 * not the developer integrating the SDK). Errors say what to do next rather
 * than what failed internally.
 */
export const en: AuthLabels = {
  common: {
    divider: 'or',
    emailLabel: 'Email address',
    emailPlaceholder: 'you@example.com',
    phoneLabel: 'Phone number',
    phonePlaceholder: '010-1234-5678',
    emailTab: 'Email',
    phoneTab: 'Phone',
    submit: 'Continue',
    otpLabel: 'One-time code',
    otpPlaceholder: '123456',
    verifyOtp: 'Verify code',
    otpSentToEmail: (target) => <>Enter the one-time code we sent to {target}.</>,
    otpSentToPhone: (target) => (
      <>
        If {target} is registered, we texted it a code. No text? Sign in with email or contact your administrator.
      </>
    ),
    resendCode: 'Send a new code',
    reauthAction: 'Sign in again',
    resendIn: (seconds) => `You can ask for a new code in ${seconds}s`,
    restartEmail: 'Use a different email',
    restartPhone: 'Use a different number',
    lastUsed: 'Last used',
  },

  signIn: {
    title: 'Sign in',
    keepSignedIn: 'Keep me signed in',
    passkey: 'Continue with passkey',
    continueWithProvider: (name) => `Continue with ${name}`,
    magicLinkSubmit: 'Email me a sign-in link',
    switchToMagicLink: 'Email me a sign-in link instead →',
    switchToOtp: '← Use a one-time code instead',
    magicLinkSent: (target) => <>Check your inbox — we sent a sign-in link to {target}.</>,
    magicLinkNote: 'The link expires in 15 minutes and can be used once.',
    magicLinkUseAnother: 'Use a different email',
    magicLinkEnterCode: 'Reading the email on another device? Enter the code from it',
    linkOpenedElsewhere:
      'Sign-in links open only in the browser that asked for them. Enter the code from the email on the screen where you asked, or sign in again here.',
  },

  signUp: {
    title: 'Create your account',
    passkey: 'Sign up with passkey',
    continueWithProvider: (name) => `Continue with ${name}`,
  },

  mfa: {
    title: 'Two-factor authentication',
    prompt: (target) =>
      target ? (
        <>Enter the 6-digit code from your authenticator app to finish signing in as {target}.</>
      ) : (
        <>Enter the 6-digit code from your authenticator app to finish signing in.</>
      ),
    codeLabel: 'Authentication code',
    submit: 'Verify',
    enrollTitle: 'Set up two-factor authentication',
    enrollDescription:
      'Scan the QR code with your authenticator app (Google Authenticator, 1Password…), then enter the 6-digit code it shows.',
    enrollQrAlt: 'QR code for your authenticator app',
    enrollManualKey: "Can't scan? Enter this key in your authenticator app.",
    enrollOpenInApp: 'Open in an authenticator app on this device',
    enrollScanned: "I've added it",
    enrollCodeLabel: 'Verification code',
    enrollDeviceLabel: 'Device name (optional)',
    enrollDevicePlaceholder: 'Work phone',
    enrollSubmit: 'Confirm',
    enrollDone: 'Two-factor authentication is now on.',
  },

  password: {
    passwordLabel: 'Password',
    identifierLabel: 'Email or username',
    switchToPassword: 'Sign in with a password',
    switchToCode: 'Get a code instead',
    submit: 'Sign in',
    forgotLink: 'Forgot your password?',
    forgotTitle: 'Get a temporary password',
    forgotDescription: "We'll send a temporary password to the email or phone on your account.",
    channelLabel: 'Send it by',
    channelEmail: 'Email',
    channelSms: 'Text message',
    forgotSubmit: 'Send temporary password',
    forgotBack: 'Back to password',
    temporarySent:
      'If an account exists, we sent it a temporary password. Sign in with it within 30 minutes, then choose a new password.',
    changeTitle: 'Choose a new password',
    changeDescription: 'You signed in with a temporary password. Choose a new password to continue.',
    setupTitle: 'Choose a password',
    setupDescription: 'Next time you can also sign in with this password.',
    newPasswordLabel: 'New password',
    confirmPasswordLabel: 'Confirm new password',
    currentPasswordLabel: 'Current password',
    currentPasswordHint: 'You can leave this empty if you signed in less than 10 minutes ago.',
    lengthHint: (count, min) => `Use at least ${min} characters. You have ${count}.`,
    tooShort: (min) => `Your password needs at least ${min} characters.`,
    mismatch: "The two passwords don't match. Enter the same password again.",
    save: 'Save password',
    skip: 'Skip',
    cancel: 'Cancel',
    sectionTitle: 'Password',
    sectionDescriptionNone: 'With a password you can sign in without waiting for a code.',
    sectionDescriptionSet: 'Changing your password signs you out on every other device.',
    setAction: 'Set a password',
    changeAction: 'Change password',
    removeAction: 'Remove password',
    removeConfirm: 'Remove your password? You can still sign in with an email or text code.',
    saved: 'Your password has been saved.',
    removed: 'Your password has been removed.',
  },

  phoneEnrollment: {
    title: 'Add your phone number',
    checking: 'Checking your link…',
    intro: (target) =>
      target ? (
        <>You are adding a phone number to the account {target}.</>
      ) : (
        <>Use this link from your administrator to add a phone number to your account.</>
      ),
    retry: 'Try again',
    sendCode: 'Text me a code',
    codeSent: (target) => <>Enter the six-digit code we texted to {target}.</>,
    submit: 'Add number',
    done: 'Your phone number is added. Next time you can sign in with a text message code.',
    registered: 'Your phone number has been added. Please sign in.',
    smsUnavailable: "We can't send text messages right now. Try again shortly or contact your administrator.",
    methodDisabled: "Phone numbers can't be added for this app right now. Please contact your administrator.",
  },

  errors: {
    fallback: 'Something went wrong. Please try again in a moment.',
    rateLimited: (seconds) => {
      if (!seconds || seconds < 1) return 'Too many attempts. Please try again in a moment.';
      if (seconds < 60) return `Too many attempts. Please try again in ${seconds} seconds.`;
      const minutes = Math.ceil(seconds / 60);
      if (minutes < 60) {
        return `Too many attempts. Please try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
      }
      const hours = Math.ceil(minutes / 60);
      return `Too many attempts. Please try again in ${hours} ${hours === 1 ? 'hour' : 'hours'}.`;
    },
    byCode: {
      account_not_found: "No account exists for that email. Create one from the sign-up page.",
      account_exists: 'An account already exists. Please sign in instead.',
      invalid_email: "That email address doesn't look right. Please check it and try again.",
      invalid_phone: 'Enter a Korean mobile number like 010-1234-5678.',
      phone_in_use: 'This number belongs to another account. Please contact your administrator.',
      reauth_required: 'For your security, sign in again and then try once more.',
      invalid_body: 'Please check what you entered and try again.',
      verify_failed: 'That code is wrong or has expired. Request a new one.',
      unauthorized: "Those sign-in details didn't work. Please try again.",

      invalid_credentials: "That username or password isn't right.",
      password_too_short: `Your password needs at least ${PASSWORD_MIN_LENGTH} characters.`,
      password_too_long: `Your password can be at most ${PASSWORD_MAX_LENGTH} characters.`,
      password_too_common: "That password is too common. Choose one that's hard to guess.",
      password_same_as_account: "Your password can't be the same as your email address. Choose another.",
      current_password_invalid: "Your current password isn't right. Please check it.",
      password_change_required: 'Please choose a new password first.',
      mfa_required: 'Please finish two-factor authentication first.',
      last_sign_in_method:
        "Your password is your only way to sign in, so it can't be removed. Add an email or phone number first.",

      invalid_token: 'This link has already been used or has expired. Request a new one.',
      token_required: 'This link is incomplete. Open the link from your email again.',
      org_mismatch: 'This link was sent by a different service. Please sign in from this screen.',

      enrollment_invalid: 'This link has expired or has already been used. Ask your administrator for a new one.',
      enrollment_failed:
        "That code is wrong or has expired. Request a new one. If it still doesn't work, ask your administrator for a new link.",

      webauthn_unavailable: "This browser can't use passkeys. Sign in with your email instead.",
      passkey_cancelled: 'Passkey check was cancelled. Try again or sign in with your email.',
      passkey_not_allowed: "Passkeys aren't available here. Sign in with your email instead.",
      passkey_duplicate: 'A passkey is already registered on this device.',
      passkey_insecure_context: 'Passkeys only work over a secure (https) connection.',
      invalid_credential: "We couldn't verify that passkey. Please try again.",

      send_failed: "We couldn't send that. Please try again in a moment.",
      sms_unavailable: "We can't send text messages right now. Sign in with email or try again shortly.",
      sms_daily_limit: "Today's text message limit has been reached. Sign in with email or contact your administrator.",
      create_failed: "We couldn't create the sign-in link. Please try again in a moment.",
      session_failed: "We couldn't finish signing you in. Please try again in a moment.",
      auth_failed: "We couldn't finish signing you in. Please try again in a moment.",
      begin_failed: "We couldn't start signing you in. Please try again in a moment.",
      register_failed: "We couldn't complete registration. Please try again in a moment.",
      network_error: "We couldn't reach the server. Check your connection and try again.",
      session_expired: 'Your session ended. Please sign in again.',
      password_unavailable: "Password sign-in isn't available right now. Use a code or try again shortly.",
      password_busy: "We're busy right now. Please try again in a moment.",
      mfa_unavailable: "We couldn't finish signing you in. Please try again in a moment.",
      crypto_unavailable: "This browser can't start sign-in. Please use an up-to-date browser.",

      publishable_key_required: "This app's sign-in setup is incomplete. Please let the site owner know.",
      method_disabled: "This sign-in method isn't available for this app. Please use another one.",
      policy_unavailable: "We couldn't load the sign-in settings. Please try again in a moment.",
      redirect_not_allowed: 'That return address is not allowed. Please let the site owner know.',
      invalid_session_data: 'The sign-in was interrupted. Please start again.',
    },
  },
};
