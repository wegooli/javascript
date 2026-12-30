# @wegooli/identity-ui

## 2.9.4

### Patch Changes

- 15119e1: - `<SignIn redirectUrl>` 이 이메일·문자 코드 로그인에서도 지켜집니다. 전에는 서버가 준 `/` 로 먼저 옮겨져 이 값이 무시됐습니다(비밀번호 로그인은 이미 지켰음). `usePhoneOTP().verify` 에 `{ redirect: false }` 옵션이 생겼습니다(`useEmailOTP` 와 같은 모양).
  - Tailwind 를 쓰지 않는 앱에서 SDK 화면의 버튼·입력칸 테두리가 입체로 보이거나 한쪽만 보이던 것을 고칩니다. 테두리 기본값을 SDK 화면 안(`.wg-identity`)에만, 유틸리티보다 낮은 우선순위로 넣었습니다. 앱의 다른 화면에는 번지지 않습니다.

## 2.9.3

### Patch Changes

- dfe54e2: `ProfileManager`: 등록된 한국 휴대폰 번호를 `+821012345678` 대신 `010-1234-5678` 로 보여 줍니다. 버튼 이름 `Add` · `Change` 를 「등록」 · 「바꾸기」로 바꿉니다.

## 2.9.1

### Patch Changes

- aad71c6: 번호 등록 화면(`PhoneEnrollment`)이 Next.js 처럼 서버에서 먼저 그리는 앱에서 오류로 떨어지던 것을 고쳤다. 첫 그림에서 주소의 토큰을 읽어 서버와 브라우저의 첫 그림이 달라졌다(hydration 불일치). 이제 화면이 붙은 뒤에 토큰을 읽는다.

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

### Patch Changes

- Updated dependencies [3c634e4]
  - @wegooli/identity-types@2.9.0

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

### Patch Changes

- Updated dependencies [cad4f65]
  - @wegooli/identity-types@2.8.0

## 2.7.0

### Minor Changes

- f10d8fa: 문자 로그인 1단계 화면 (Identity 설계안 45번)
  - 휴대폰 번호 예시를 `010-1234-5678` 로 바꿨다. 서버가 국내 휴대폰 번호를 어떤 모양으로 넣어도 같은 번호로 받는다.
  - 문자 코드를 보낸 뒤의 안내가 「등록된 번호라면 보냈습니다」로 바뀌었다. 서버가 등록 여부를 드러내지 않기 때문이다.
  - 「코드 다시 받기」 버튼. 보낸 뒤 60초 동안 잠기고 남은 초를 보여 준다.
  - 새 오류 코드의 한국어 · 영어 문구: `method_disabled`, `policy_unavailable`, `sms_unavailable`, `sms_daily_limit`, `reauth_required`, `phone_in_use`.
  - `ProfileManager`
    - `sections` 로 보여 줄 칸을 고른다. 휴대폰 번호 등록만 받으려면 `sections={['phone']}`.
    - 오류를 원문 대신 사람 말로 보여 준다. `locale` · `labels` 를 받는다.
    - `onReauthRequired` 를 주면 「다시 로그인」 버튼이 생긴다. 번호 등록은 로그인한 지 10분 안에만 된다.
    - 휴대폰 번호 칸에 「코드 다시 받기」.

## 2.6.0

### Minor Changes

- c203a7a: 공용 PC 대책: 로그인 화면에 「로그인 상태 유지」 체크박스(기본 꺼짐, `defaultKeepSignedIn` 으로 바꿀 수 있다).

  끄고 로그인하면 브라우저를 닫는 순간 로그인이 끝난다 — 서버가 Max-Age 없는 쿠키를 주고(요청 머리 `X-Identity-Session-Only: 1`, 소셜 · 메일 링크는 `session_only=1`), 화면 밖 토큰은 sessionStorage 에 두며, 「지난번에 사용」 표시를 남기지 않고 있던 것도 지운다. `setKeepSignedIn` · `isSessionOnly` 를 내보낸다. 서버(BFF)가 이 머리를 알아야 쿠키가 바뀐다.

## 2.5.0

### Minor Changes

- 81adfc8: `<SignUp>` / `<SignIn>` 이 로그인·가입 표시(intent)를 직접 보낸다 — Google 시작 주소의 `intent=` 와 이메일·휴대폰 코드·로그인 링크 요청 본문.

  지금까지는 소비자 앱이 `wg_auth_intent` 쿠키로 대신 알려야 했고, 앱과 통합 인증의 도메인이 다르면(예: `gw.hailor.ai` ↔ `api.idp.kr`) 쿠키가 넘어가지 않아 **Google 가입이 account_not_found 로 실패**했다. 이제 우회 코드(auth-intent)를 지워도 된다.

  `useEmailOTP` · `usePhoneOTP` · `useMagicLink` 가 선택 인자 `{ intent }` 를 받는다 (안 넘기면 예전과 같다).

## 2.4.0

### Patch Changes

- Updated dependencies [c78dc8a]
  - @wegooli/identity-types@2.4.0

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

### Patch Changes

- Updated dependencies [22a3cb5]
  - @wegooli/identity-types@2.3.0

## 2.2.0

### Minor Changes

- 8403380: 위임을 만들고·거두고·검사하는 서버 라이브러리와, 사람이 자기 화면에서 끄는 조각

  `@wegooli/identity-delegation` 이 새로 생겼습니다. 위임장 만들기·목록·거두기,
  토큰 발급, 그리고 받은 토큰 검사까지를 한 곳에 담았습니다. 여기까지는 회사마다
  글자 하나 다르지 않은 부분이고, 각자 짜게 두면 그중 몇은 반드시 **끄는 자리가
  빠진 채로** 나옵니다.

  `@wegooli/identity-ui` 에는 `<DelegationManager />` 가 추가됐습니다. "지금
  무엇을 위임했고 누가 쓰고 있나 / 끄기" 를 그립니다. 스스로 네트워크를 쓰지
  않습니다 — 위임 API 는 `sk_` 비밀 키로 인증하므로 반드시 고객사 서버를 거쳐야
  하고, 그 키가 브라우저에 있으면 누구나 그 조직의 모든 위임을 지울 수 있습니다.

  검사기는 `audience` 없이는 만들 수 없습니다. 빼면 다른 서비스용으로 발급된
  토큰이 여기서도 통과하고, 그 순간 위임장의 "이 토큰은 어디로 갈 수 있다" 는
  제한이 아무것도 막지 않게 됩니다.

## 2.1.1

### Patch Changes

- f4d74b1: "지난번에 쓴 방법" 표시를 이메일·전화 구간까지 넓힌다

  기록은 이메일 코드·전화 코드·매직링크까지 하고 있었는데, 표시는 패스키와 소셜
  버튼에만 붙었다. 그래서 이메일로 들어오던 사람에게는 아무 표시도 안 보였다 —
  "지난번에 뭘로 들어왔지"를 가장 많이 묻는 경우인데도.
  - 이메일·전화 제출 버튼에 표시가 붙는다
  - 코드로 받든 링크로 받든 하는 일은 "이메일을 넣는다"로 같아서 둘을 묶어 본다.
    표시가 답하는 질문은 "구글이었나 이메일이었나"지 "코드였나 링크였나"가 아니다
  - 지난번 방법이 지금 안 보이는 탭(전화)에 있으면 그 탭에 점을 찍어 데려간다

## 2.1.0

### Minor Changes

- 4fcaaf1: 로그인 화면에 "지난번에 쓴 방법" 표시

  로그인 방법이 여러 개면 사람들은 매번 "지난번에 뭘로 들어왔더라"를 떠올려야 한다.
  틀리면 다른 방법으로 들어가 계정이 하나 더 생기기도 한다. 마지막으로 성공한 방법을
  기억해 두고 그 버튼에만 `Last used` 표시를 붙인다.
  - 저장하는 것은 **방법 이름뿐**이다. 이메일·이름·식별자는 저장하지 않는다.
  - `localStorage` 라 브라우저·도메인마다 따로다. 앱 A 에서 구글로 들어갔다고 앱 B 에
    그 표시가 뜨지 않는다.
  - 소셜 로그인처럼 **페이지를 떠났다 돌아오는 방법**은 성공이 확인된 뒤에만 기록한다.
    구글 화면에서 취소하고 돌아오면 아무 표시도 남지 않는다.
  - 사생활 보호 모드처럼 저장소를 못 쓰는 환경에서는 조용히 표시만 생략한다.

  identity-react 에 `readLastMethod` · `rememberLastMethod` · `clearLastMethod` 등을
  내보내므로, SDK UI 를 쓰지 않고 직접 화면을 그리는 앱도 같은 규칙을 쓸 수 있다.

## 2.0.1

### Patch Changes

- c422326: bare 모드에서도 대시보드 브랜딩(색)을 적용한다

  `<SignIn bare>` · `<SignUp bare>` 는 카드 껍데기를 렌더하지 않는 모드인데,
  브랜드 색 변수(`--brand-primary`)를 심는 자리가 하필 그 껍데기였다. 그래서 자체
  카드 디자인을 쓰려고 bare 를 켠 앱에서는, 대시보드에서 색을 바꿔도 SDK 버튼이
  기본색 그대로였다(소비자 앱마다 같은 보정 코드를 따로 넣고 있었다).

  bare 는 "껍데기 없이"라는 뜻이지 "브랜딩 없이"가 아니다. 이제 bare 모드에서도
  변수를 내려보낸다. 소비자 레이아웃을 건드리지 않도록 `display: contents` 로
  감싸고, 브랜딩이 없는 앱에서는 아무것도 감싸지 않는다(기존 동작 그대로).

## 2.0.0

### Minor Changes

- 21a5031: 소비자 앱에서 조용히 깨지던 세 가지를 고쳤다. 세 가지 모두 오류를 내지 않아,
  붙이는 쪽에서 원인을 찾는 데 시간이 걸리던 것들이다.

  **React 19 를 설치할 수 없었다**

  `peerDependencies` 가 `react ^18` 로 고정돼 있어 React 19 앱에서 설치가 실패했다
  (`--legacy-peer-deps` 로 우회해야 했다). `^18 || ^19` 로 넓혔다.

  **로그아웃이 `/sign-in` 으로 고정돼 있었다**

  세션이 끝나면 SDK 가 `window.location.href = '/sign-in'` 으로 페이지를 날렸다.
  경로가 코드에 박혀 있어, 로그인 화면이 다른 경로인 앱은 로그아웃이 404 로
  떨어졌다. 게다가 강제 이동이 앱의 뒷정리(자체 세션 쿠키 삭제 등)를 끊어서,
  로그아웃했는데 다시 들어가면 로그인 상태로 보이는 일이 있었다.

  `IdentityProvider` 에 `signInUrl` 을 추가했다. 기본값은 종전과 같은 `/sign-in`
  이고, `null` 을 주면 SDK 가 이동시키지 않는다.

  **스타일이 붙지 않았다**

  CSS 를 동봉하지 않고 소비자 앱의 Tailwind 가 클래스를 생성해 주기를 기대했다.
  그래서 소비자가 `content` 에 이 패키지를 넣지 않았거나, 프리셋을 적용하지
  않았거나, 간격 스케일을 다르게 정의해 뒀으면 화면이 조용히 깨졌다. 실제로
  버튼이 흰 바탕에 흰 글씨가 되어 보이지 않고, 카드 여백이 두 배가 되는 사례가
  있었다.

  `dist/styles.css` 를 함께 배포한다.

  ```ts
  import '@wegooli/identity-ui/styles.css';
  ```

  모든 규칙이 컴포넌트 자체 래퍼(`.wg-identity`) 후손으로 한정돼 있어 소비자
  마크업에 새지 않고, 후손 선택자라 명시도가 높아 소비자가 스케일을 바꿔 뒀어도
  의도한 모습으로 그려진다. 종전 방식(프리셋 + content)도 계속 동작한다.

### Patch Changes

- Updated dependencies [21a5031]
  - @wegooli/identity-react@2.0.0

## 1.0.7

### Patch Changes

- Updated dependencies [fa04fa6]
  - @wegooli/identity-types@1.0.7
  - @wegooli/identity-react@1.0.7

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

- Updated dependencies [964e210]
  - @wegooli/identity-types@1.0.6
  - @wegooli/identity-react@1.0.6

## 1.0.5

### Patch Changes

- Updated dependencies [2868645]
  - @wegooli/identity-react@1.0.5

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

- Updated dependencies [b7fb5ae]
  - @wegooli/identity-react@1.0.4
  - @wegooli/identity-types@1.0.4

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

- Updated dependencies [1307cae]
  - @wegooli/identity-types@1.0.3
  - @wegooli/identity-react@1.0.3

## 1.0.2

### Patch Changes

- 30bb1ea: Expose `tailwind.preset.js` as a public subpath export so consumers can share the SDK's Tailwind theme tokens.

  Usage:

  ```js
  // tailwind.config.js
  module.exports = {
    presets: [require('@wegooli/identity-ui/tailwind.preset')],
    content: ['./src/**/*.{ts,tsx}', './node_modules/@wegooli/identity-ui/dist/**/*.{js,mjs}'],
  };
  ```

  The preset bundles the brand color scale, neutral grays, font stack, radius scale, and card shadows used by `@wegooli/identity-ui` primitives so the consuming app stays visually in sync.

## 1.0.1

### Patch Changes

- 24fc487: Verify the end-to-end automated publish flow after the NODE_AUTH_TOKEN fix in #8. No runtime change in any package.
- Updated dependencies [24fc487]
  - @wegooli/identity-types@1.0.1
  - @wegooli/identity-react@1.0.1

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

### Patch Changes

- Updated dependencies [9f1c34f]
  - @wegooli/identity-types@1.0.0
  - @wegooli/identity-react@1.0.0

## 0.1.1

### Patch Changes

- 218a874: test CI release flow
