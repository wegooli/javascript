# @wegooli/identity-ui

Pre-built React UI components for the Wegooli Identity platform — `SignIn`, `SignUp`, `UserProfile`, `OrganizationSwitcher`, and more.

Styled with [Tailwind CSS](https://tailwindcss.com) and theme-able through an `appearance` prop. Pair with [`@wegooli/identity-react`](https://www.npmjs.com/package/@wegooli/identity-react) for end-to-end auth flows.

## Install

```bash
npm install @wegooli/identity-ui @wegooli/identity-react @tanstack/react-query react react-dom
# or
pnpm add @wegooli/identity-ui @wegooli/identity-react @tanstack/react-query react react-dom
```

## Quick start

```tsx
import { IdentityProvider } from '@wegooli/identity-react';
import { SignIn } from '@wegooli/identity-ui';

export default function SignInPage() {
  return (
    <IdentityProvider bffBaseUrl="https://api.your-domain.com" publishableKey="pk_live_xxx">
      <SignIn redirectUrl="/dashboard" />
    </IdentityProvider>
  );
}
```

## Components

| Component | Description |
|---|---|
| `<SignIn />` | Email/password, OTP, magic link, passkey, and social login. |
| `<SignUp />` | Self-service registration flow. |
| `<AuthLayout />` | Centered card layout used by SignIn/SignUp. |
| `<UserProfile />` | Profile editor (display name, email, phone, password). |
| `<OrganizationSwitcher />` | Dropdown for switching between organizations. |
| `<OrganizationProfile />` | Organization settings (name, logo, branding). |
| `<MFAChallenge />` | Step-up MFA prompt during sign-in. |
| `<PasswordChange />` | Choose a new password (after a temporary one, or right after sign-up). |
| `<PhoneEnrollment />` | Register a phone number from an admin-issued enrollment link. |
| `<MFAEnroll />` | Enroll TOTP / SMS / email factors. |
| `<PasskeyManager />` | List, add, and remove WebAuthn credentials. |
| `<ProfileManager />` | Manage identifiers (email/phone/username) and the password. |

Primitives are also exported for custom flows:

```ts
import { Button, Input, Card, Divider, SocialButton, GoogleIcon } from '@wegooli/identity-ui';
```

## Password sign-in

Turn on 「비밀번호」 in the app's sign-in settings and the screens pick it up from the public policy (`allowPassword`):

- `<SignIn />` offers a password field, 「비밀번호를 잊으셨나요?」 (temporary password), and the `<PasswordChange />` step after a temporary-password sign-in.
- `<SignUp />` asks for a password right after the code is verified. With `passwordRequiredAtSignup` off there is a 「건너뛰기」 button.
- `<ProfileManager />` adds a `'password'` section to its default list once the policy has loaded (`IdentityProvider` fetches it on mount with the publishable key, signed in or not). Pass `sections` to choose explicitly.

**`passwordRequiredAtSignup` is a screen rule, not a server rule.** The account is created when the code is verified; the password is set by a second request. Someone who reloads or closes the tab on the password step ends up with an account and no password. They can still sign in with a code, so it is not a security hole, but do not assume every account has a password — check `useProfile().profile.hasPassword` if you need one.

> **QR 코드와 CSP:** 인증 앱 등록 화면(`MFAEnroll`)은 QR 을 브라우저 안에서 `data:` 그림으로 만든다. 사이트의 CSP `img-src` 에 `data:` 가 없으면 그림 대신 「인증 앱에서 열기」 링크와 직접 입력용 키가 보인다.

## Phone enrollment link

An administrator issues a one-time link for a member (`POST /v1/users/:id/phone-enrollment` with a secret key, giving the app page that hosts this screen as `redirectUrl`). The link looks like `https://app.example.com/enroll#enrollment_token=…`. Put the component on that page:

```tsx
import { PhoneEnrollment } from '@wegooli/identity-ui';

export default function EnrollPage() {
  return <PhoneEnrollment redirectUrl="/" />;
}
```

- It reads the token from the `token` prop, else from `#enrollment_token=`, else from `?enrollment_token=`. A token read from the address is removed from it at once and kept in this tab's `sessionStorage` until the flow ends, so a reload mid-flow still works.
- **Prefer `#` or the `token` prop.** The `?enrollment_token=` form is accepted as a fallback, but a query string is sent to your server, so the token can end up in your server, proxy or CDN logs before the page even loads. Text after `#` never leaves the browser.
- **Hash-router apps** (`#/route`) should read the token themselves and pass it as `token`; the component only looks for `enrollment_token=` directly after `#`.
- The person enters their number, gets a text message code and confirms it. The number is then registered as verified and they are signed in. If the app requires two-factor authentication, that step follows.
- The link works once. If the app requires two-factor authentication and the person reloads during that step, the screen picks the step up again; if the session is gone it says the number is registered and asks them to sign in.
- Afterwards it goes to `redirectUrl`, or calls `onSuccess` (and stays put if only `onSuccess` is given), or else goes where the server says.
- Text messages must be on for the app (otherwise `method_disabled`).

## Styles

Import the stylesheet once, anywhere in your app:

```ts
import '@wegooli/identity-ui/styles.css';
```

That is all. It works whether or not your app uses Tailwind, and whatever
config it has — the stylesheet ships prebuilt and every rule is scoped to the
components' own wrapper (`.wg-identity`), so it neither leaks into your markup
nor loses to your own utility classes.

> **Upgrading from 1.0.7 or earlier?** Earlier versions shipped no CSS and
> relied on the consuming app's Tailwind to generate the classes. That broke
> silently — with no error — when the app didn't add this package to its
> `content` array, didn't apply the preset, or redefined the spacing scale.
> Add the import above and you can drop both workarounds.

<details>
<summary>Using Tailwind and prefer to generate the classes yourself?</summary>

Apply the preset and include the package in `content`. Note that your own
`theme.extend.spacing` / `colors` will then apply to the components too, so a
customised scale changes how they look.

```js
// tailwind.config.js
module.exports = {
  presets: [require('@wegooli/identity-ui/tailwind.preset')],
  content: [
    './src/**/*.{ts,tsx}',
    './node_modules/@wegooli/identity-ui/dist/**/*.{js,mjs}',
  ],
};
```
</details>

## Theming

```tsx
<SignIn
  appearance={{
    variables: {
      colorPrimary: '#6366F1',
      borderRadius: '0.75rem',
    },
    elements: {
      card: 'shadow-xl',
      button: 'font-semibold',
    },
  }}
/>
```

## Peer dependencies

- `react` ≥ 18
- `react-dom` ≥ 18
- `@wegooli/identity-react` (workspace peer)

## License

MIT
