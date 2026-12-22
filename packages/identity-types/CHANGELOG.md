# @wegooli/identity-types

## 2.9.0

### Minor Changes

- 3c634e4: 번호 등록 링크 화면 (Identity 설계안 45번 2단계). 관리자가 만든 한 번짜리 링크를 받은 사람이 자기 휴대폰 번호를 넣고 문자 코드로 확인하면, 번호가 계정에 등록되고 로그인된다. 이메일 코드를 받을 수 없는 신규 입사자 · 휴대폰을 잃어버린 직원용이다.
  - 새 컴포넌트 `<PhoneEnrollment>`: 관리자가 링크의 돌아올 주소로 적은 앱 화면에 둔다.
    - `token` prop → 주소의 `#enrollment_token=` → `?enrollment_token=` 순으로 토큰을 찾는다. 주소에서 읽으면 곧바로 주소에서 지우고, 흐름이 끝날 때까지 이 탭의 보관함(sessionStorage)에만 둔다 — 진행 중에 새로 고쳐도 이어진다. `?` 모양은 앱 서버 로그에 남을 수 있으니 `#` 나 `token` prop 을 권한다. 해시 라우터 앱은 `token` 으로 넘긴다.
    - 열자마자 링크를 확인하고 「k\*\*\*@example.com 계정에 휴대폰 번호를 등록합니다」를 보인다. 쓸 수 없는 링크면 「링크가 만료됐거나 이미 쓰였습니다. 관리자에게 새 링크를 요청해 주세요」.
    - 번호 → 문자 코드(「코드 다시 받기」는 로그인 화면처럼 60초 잠김, 다른 번호를 넣으면 바로 풀림) → 여섯 자리를 넣으면 등록. 2단계 인증이 남은 계정이면 인증 앱 확인 · 등록 화면이 이어지고, 그 사이 새로 고쳐도 그 화면으로 돌아온다. 세션이 없으면 「휴대폰 번호가 등록됐습니다. 로그인해 주세요」.
    - 링크 확인이 일시적으로 실패하면 「다시 시도」 버튼.
    - 등록을 마치면 `redirectUrl` 로 가거나 `onSuccess` 를 부른다. 둘 다 없으면 서버가 준 주소로 간다.
    - 이 화면의 문자 발송 실패 · 방법 꺼짐 문구는 「이메일로 로그인」을 권하지 않는다.
    - `locale` · `labels` · `bare` 를 받는다. 문구 묶음 `phoneEnrollment` 이 새로 생겼다.
  - 새 오류 문구(한국어 · 영어): `enrollment_invalid`, `enrollment_failed`.
  - `@wegooli/identity-react`
    - `usePhoneEnrollment(token)` — `inspect` · `send` · `verify`. `verify` 는 2단계 인증이 남았으면 이동하지 않고 결과를 돌려준다. `{ redirect: false }` 면 늘 이동하지 않는다.
    - 401 이라도 번호 등록 확인 창구의 `enrollment_failed`(틀린 코드)면 세션 만료로 다루지 않는다 — 토큰을 지우거나 로그인 화면으로 보내지 않는다. 비밀번호 로그인의 `invalid_credentials` 예외도 이제 그 창구에서 온 답일 때만 적용된다.
  - `@wegooli/identity-types`: `PhoneEnrollmentInspectResponse` · `PhoneEnrollmentVerifyResponse`.

## 2.8.0

### Minor Changes

- cad4f65: 비밀번호 로그인 화면 (Identity 설계안 46번 2단계). 앱이 로그인 설정에서 「비밀번호」를 켜야 보인다 — 켜지 않은 앱은 화면이 그대로다.
  - `<SignIn>`
    - 아이디 칸 아래 「비밀번호로 로그인」 ↔ 「코드로 받기」 전환. 코드 로그인이 꺼진 앱이면 비밀번호 칸만 보인다. 사용자 이름도 받는 앱이면 아이디 칸이 「이메일 또는 아이디」가 된다. 비밀번호 칸은 `autocomplete="current-password"`.
    - 「비밀번호를 잊으셨나요?」 → 임시 비밀번호 받기. 휴대폰 번호를 받는 앱이면 이메일 · 문자 중 고른다(휴대폰 탭이면 문자가 기본). 보낸 뒤에는 계정이 있는지 드러내지 않는 안내를 보이고 비밀번호 칸으로 돌아온다.
    - 임시 비밀번호로 들어오면 새 비밀번호 화면이 나온다. 2단계 인증이 남았으면 인증 앱 확인(또는 등록)이 먼저다. 새로 고친 뒤에도 세션이 잠겨 있으면 같은 화면을 그린다.
    - 틀린 비밀번호는 「아이디 또는 비밀번호가 맞지 않습니다」로 알리고, 로그인 화면을 새로 고치지 않는다.
  - 새 컴포넌트 `<PasswordChange>`: 새 비밀번호 + 확인, 입력하는 동안 길이 안내(10자 이상). 짧거나 확인이 다르면 서버에 묻기 전에 알린다.
  - `<SignUp>`: 비밀번호를 받는 앱이면 코드 확인 다음에 비밀번호를 정한다. 앱이 「가입 때 필수」로 두지 않았으면 「건너뛰기」가 있다. 2단계 인증을 요구하는 앱이면 인증 앱 확인 · 등록을 먼저 한다. 「가입 때 필수」는 화면 규칙이다 — 서버가 강제하지 않아 그 단계에서 새로 고치면 비밀번호 없이 가입된다.
  - `<MFAEnroll>`
    - 한국어 · 영어 문구(`locale` · `labels`). 로그인 중 「인증 앱 등록이 필요한」 세션에도 나오므로 다른 화면과 같은 규칙을 따른다.
    - QR 코드를 브라우저 안에서 그린다(`qrcode` 패키지를 새로 쓴다). 전에는 비밀 키가 든 otpauth 주소를 바깥 QR 서비스(api.qrserver.com)에 보내 그림을 받아 왔다. 그리지 못하면 「인증 앱에서 열기」 링크와 키 글자로 등록한다.
    - 오류를 원문 대신 사람 말로 보여 주고, 코드가 틀려도 처리되지 않은 거절이 남지 않는다(`<MFAChallenge>` 도 같다).
  - 새로 고친 뒤 2단계를 기다리는 세션이 「등록」을 기다리면(`/me` 의 `mfaPendingKind: 'enroll'`) 확인 화면 대신 등록 화면을 그린다. 이 값을 보내지 않는 옛 서버면 예전처럼 확인 화면이다.
  - `<ProfileManager>`: `'password'` 칸 — 「비밀번호 설정」 / 「비밀번호 바꾸기」(지금 비밀번호 + 새 비밀번호 + 확인) / 「비밀번호 지우기」. 앱이 비밀번호를 받으면 기본 칸 목록 끝에 붙는다.
  - 새 오류 문구(한국어 · 영어): `invalid_credentials`, `mfa_required`, `password_too_short`, `password_too_long`, `password_too_common`, `password_same_as_account`, `current_password_invalid`, `password_change_required`, `password_unavailable`, `password_busy`, `mfa_unavailable`, `last_sign_in_method`. `reauth_required` 문구는 번호 등록에만 맞던 것을 어디서나 맞게 고쳤다.
  - `@wegooli/identity-react`
    - `usePassword()` — `signIn` · `requestTemporary` · `setPassword` · `removePassword`. `signIn` 은 2단계 인증이나 새 비밀번호가 남았으면 이동하지 않고 결과를 돌려준다.
    - 컨텍스트에 `passwordChangePending` · `mfaPendingKind`(`mfaPending` 옆). `MockProvider` 는 `false` · `null`.
    - `useProfile` 에 `hasPassword` · `setPassword` · `removePassword`.
    - `useEmailOTP().verify` 가 `{ redirect: false }` 를 받고 서버 답을 돌려준다(안 넘기면 예전과 같다).
    - 401 이라도 `invalid_credentials` 면 세션 만료로 다루지 않는다 — 토큰을 지우거나 로그인 화면으로 보내지 않는다.
  - `@wegooli/identity-types`: 정책의 `allowPassword` · `passwordRequiredAtSignup`, `/me` 의 `passwordChangePending` · `mfaPendingKind`, 이메일 코드 확인 답의 `mfaState`, 비밀번호 요청 · 응답 타입.

## 2.4.0

### Minor Changes

- c78dc8a: 이름이 이제 층을 가리킨다 — `workspace` · `instance` · `organization`.

  `organizationId` 는 한 이름으로 세 가지를 뜻해 왔습니다. 층이 하나뿐이던 때
  붙은 이름이고, 층이 셋이 된 뒤에도 밖으로 나가는 이름은 일부러 그대로 뒀습니다
  — 바꾸면 붙어 있는 모든 것이 한꺼번에 멎으니까요. 이번 릴리스는 **새 이름을
  같이 내보냅니다.** 옛 이름은 그대로 옵니다.

  ```
  workspace       개발사 계정 — 앱을 등록하고 팀을 두는 곳
  instance        제품 × 환경 — 개발 · 샌드박스 · 운영. 회원 풀의 경계
  organization    고객사 — 이 앱을 쓰는 회사. 이 이름은 여기 남습니다
  ```

  **바뀐 것.** `Workspace`(= `Organization` 의 새 이름)와 `CustomerOrganization`
  타입이 생겼습니다. `useAuth`·컨텍스트에 `workspace` 가 `organization` 과 나란히
  옵니다. `Membership` 에 `workspaceId`·`workspaceSlug`·`workspaceName` 이,
  `Grant`·`ExternalPrincipal` 에 `instanceId` 가 붙었습니다. 위임 토큰 검증
  결과(`DelegatedCaller`)에는 `instanceId` 와 **`customerOrganizationId`** 가
  생겼습니다.

  ⚠️ **`organizationId` 는 회사를 뜻하지 않습니다.** 위임 토큰에서 그 값은
  배포(`instanceId`)이고, 회사는 새로 생긴 `customerOrganizationId` 입니다.
  회사 단위로 무엇을 넓히고 있었다면 그쪽으로 옮기세요 — 옛 값으로 넓히면 한
  작업공간에 든 서로 다른 회사가 서로의 것을 보게 됩니다.

  **새 기능 하나.** `useCustomerOrganization()` — 이 사람이 속한 고객사 목록,
  지금 일하고 있는 회사, 그리고 바꾸는 함수. `organization` 이 `null` 인 것이
  정상입니다: 회사에 안 속했거나, 두 곳에 속했는데 아직 고르지 않았거나. 그걸
  "첫 번째 회사" 로 읽지 마세요 — 사람이 고르지 않은 회사 이름으로 계약이 나가는
  것은 화면 오류가 아닙니다.

  옛 이름은 **아직 지우지 않습니다.** 지우는 것은 붙어 있는 쪽이 전부 옮긴 뒤의
  메이저 릴리스입니다.

## 2.3.0

### Minor Changes

- 22a3cb5: Sign-in, sign-up and the two-factor step now speak Korean by default, and the
  copy can be changed without forking the components.

  These screens are the only thing an app's own users ever see of this SDK, and
  every word on them was English — `Continue with Passkey`, `Email address`,
  `Email me a sign-in link instead`. There was also no way for an integrator to
  change any of it: `SignInProps` took no copy, and `appearance` only reaches
  colours, the logo and class names.

  **Language.** `<SignIn />`, `<SignUp />` and `<MFAChallenge />` take a `locale`
  (`'ko' | 'en'`) and a `labels` object that overrides individual strings. When
  neither is given they fall back to the app's `branding.locale` from
  `/api/auth/policy` — a field this release adds to `AuthBranding` so the setting
  can eventually live in the dashboard — and finally to Korean. Existing apps get
  Korean by shipping this version; pass `locale="en"` to keep English.

  **Errors.** The red banner used to print the transport's own message, so a
  mistyped phone number read `BFF request failed (400): {"error":"invalid_phone"}`.
  Failures now carry a code (`IdentityError`, exported from `@wegooli/identity-react`)
  and the banner renders a sentence in the chosen language that says what to do
  next; the code stays available as `data-error-code` for debugging. Passkey
  cancellation is covered too — closing the fingerprint prompt rejects with a
  browser-authored `DOMException` that the previous code never recognised.

  **Header.** `<SignIn />` used the screen title as a stand-in app name when an
  app had no branding, which rendered the same word three times. It now draws the
  name row only when there is a name or logo, matching what `<SignUp />` already did.

## 1.0.7

### Patch Changes

- fa04fa6: Persist `access_token` returned by tenant-flow auth verify endpoints.

  Previously only the PKCE callback (`/api/auth/token`) called `writeAccessToken`
  with the BFF response. OTP and Passkey verify hooks read `redirectUrl` from the
  response but ignored `access_token`, leaving `localStorage['wg_access_token']`
  empty after sign-in. As a result, SDK consumers using `Authorization: Bearer`
  to call their own backend received 401 even though the BFF session cookie was
  set.

  This change makes `useEmailOTP.verify`, `usePhoneOTP.verify`, and
  `usePasskey.signInWithPasskey` call `writeAccessToken(res.access_token)` when
  the BFF includes it (tenant flow, i.e. publishable_key was attached). Platform
  (dashboard) flow continues to rely on the HttpOnly cookie alone, unaffected.

  Also exposes `access_token?: string` on `EmailOTPVerifyResponse` for type
  parity with the BFF response (matches `addAccessTokenIfSDK` in identity#bff).

## 1.0.6

### Patch Changes

- 964e210: Add optional `textColor` to AuthBranding and apply it on the SignIn card.

  Mirrors the matching field that BFF now surfaces via `/api/auth/policy`
  (identity#97). When the operator picks a text color in Dashboard's
  Branding form, the SDK's SignIn card heading and body copy adopt it via
  the `--brand-text` CSS variable (and a direct `color` inline style on the
  card root so non-themed children pick it up too).

  Backwards compatible: `textColor` is optional and the SDK falls back to
  the existing neutral palette when unset.

## 1.0.4

### Patch Changes

- b7fb5ae: Fix PKCE `code_challenge` hash input to match RFC 7636 §4.2.

  `generatePKCEChallenge()` was hashing the raw 32 random bytes used to
  produce the verifier; per the spec the hash must be over the _ASCII bytes
  of the base64url-encoded verifier string_ that actually travels on the
  wire. Spec-compliant servers (including our BFF) rejected every token
  exchange with `code_verifier mismatch`, so the entire OAuth-via-PKCE
  sign-in flow shipped in 1.0.3 was broken end-to-end.

  The fix is a one-line change inside `generatePKCEChallenge`:

  ```ts
  const verifierAscii = new TextEncoder().encode(verifier);
  const digest = await window.crypto.subtle.digest('SHA-256', verifierAscii);
  ```

  Backwards compatible — same function signature, no API change. Consumers
  on 1.0.3 only need to bump.

## 1.0.3

### Patch Changes

- 1307cae: Add PKCE Authorization Code flow support for OAuth sign-in.

  The SDK now generates a PKCE `code_challenge` (S256) when starting a social
  OAuth flow and exchanges the resulting one-time `?code=` against
  `POST /api/auth/token` on callback — keeping the bearer access token off the
  URL fragment, browser history, and referrer headers (replaces the legacy
  `#access_token=` surface, RFC 6749 §4.2.2 implicit, deprecated in OAuth 2.1).
  - `@wegooli/identity-types`: new `TokenExchangeRequest` / `TokenExchangeResponse` / `TokenExchangeError`
  - `@wegooli/identity-react`:
    - `generatePKCEChallenge()`, `readPKCEVerifier()`, `clearPKCEVerifier()`
    - `handleOAuthCallback()` — runs automatically on `IdentityProvider` mount
    - `readAccessToken()` / `writeAccessToken()` / `clearAccessToken()` exports
    - `bffClient` now attaches `Authorization: Bearer` automatically when a token is stored
    - `useAuth().getToken()` now returns the stored bearer (was always `null`)
  - `@wegooli/identity-ui`: `SignIn` / `SignUp` attach `code_challenge` + `code_challenge_method=S256` to OAuth start

  Backwards compatible — when Web Crypto is unavailable (very old browsers / non-secure contexts) the SDK falls back to the BFF's legacy fragment surface, and the BFF still supports it for clients pinned to ≤ 1.0.2.

## 1.0.1

### Patch Changes

- 24fc487: Verify the end-to-end automated publish flow after the NODE_AUTH_TOKEN fix in #8. No runtime change in any package.

## 1.0.0

### Minor Changes

- 9f1c34f: **Breaking**: Renamed `ZitadelProvider` to `IdentityProvider`, `ZitadelContext` to `IdentityContext`, `ZitadelContextValue` to `IdentityContextValue`, and `useZitadelContext` to `useIdentityContext`.

  The SDK no longer exposes the upstream IdP implementation in its public API surface. The backend protocol (OIDC/OAuth2) is unchanged — only the identifier names are renamed.

  Migration:

  ```diff
  - import { ZitadelProvider, useZitadelContext } from '@wegooli/identity-react';
  + import { IdentityProvider, useIdentityContext } from '@wegooli/identity-react';

  - <ZitadelProvider bffBaseUrl="..." publishableKey="...">
  + <IdentityProvider bffBaseUrl="..." publishableKey="...">
      {children}
  - </ZitadelProvider>
  + </IdentityProvider>
  ```

  No alias is exported — this is an immediate rename.
