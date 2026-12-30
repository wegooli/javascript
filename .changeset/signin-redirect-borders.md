---
"@wegooli/identity-ui": patch
"@wegooli/identity-react": patch
---

- `<SignIn redirectUrl>` 이 이메일·문자 코드 로그인에서도 지켜집니다. 전에는 서버가 준 `/` 로 먼저 옮겨져 이 값이 무시됐습니다(비밀번호 로그인은 이미 지켰음). `usePhoneOTP().verify` 에 `{ redirect: false }` 옵션이 생겼습니다(`useEmailOTP` 와 같은 모양).
- Tailwind 를 쓰지 않는 앱에서 SDK 화면의 버튼·입력칸 테두리가 입체로 보이거나 한쪽만 보이던 것을 고칩니다. 테두리 기본값을 SDK 화면 안(`.wg-identity`)에만, 유틸리티보다 낮은 우선순위로 넣었습니다. 앱의 다른 화면에는 번지지 않습니다.
