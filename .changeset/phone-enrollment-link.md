---
'@wegooli/identity-ui': minor
'@wegooli/identity-react': minor
'@wegooli/identity-types': minor
---

번호 등록 링크 화면 (Identity 설계안 45번 2단계). 관리자가 만든 한 번짜리 링크를 받은 사람이 자기 휴대폰 번호를 넣고 문자 코드로 확인하면, 번호가 계정에 등록되고 로그인된다. 이메일 코드를 받을 수 없는 신규 입사자 · 휴대폰을 잃어버린 직원용이다.

- 새 컴포넌트 `<PhoneEnrollment>`: 관리자가 링크의 돌아올 주소로 적은 앱 화면에 둔다.
  - `token` prop → 주소의 `#enrollment_token=` → `?enrollment_token=` 순으로 토큰을 찾는다. 주소에서 읽으면 곧바로 주소에서 지우고, 흐름이 끝날 때까지 이 탭의 보관함(sessionStorage)에만 둔다 — 진행 중에 새로 고쳐도 이어진다. `?` 모양은 앱 서버 로그에 남을 수 있으니 `#` 나 `token` prop 을 권한다. 해시 라우터 앱은 `token` 으로 넘긴다.
  - 열자마자 링크를 확인하고 「k***@example.com 계정에 휴대폰 번호를 등록합니다」를 보인다. 쓸 수 없는 링크면 「링크가 만료됐거나 이미 쓰였습니다. 관리자에게 새 링크를 요청해 주세요」.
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
