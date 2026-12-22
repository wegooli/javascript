---
'@wegooli/identity-ui': minor
'@wegooli/identity-react': minor
'@wegooli/identity-types': minor
---

비밀번호 로그인 화면 (Identity 설계안 46번 2단계). 앱이 로그인 설정에서 「비밀번호」를 켜야 보인다 — 켜지 않은 앱은 화면이 그대로다.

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
