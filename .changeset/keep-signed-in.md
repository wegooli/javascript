---
'@wegooli/identity-react': minor
'@wegooli/identity-ui': minor
---

공용 PC 대책: 로그인 화면에 「로그인 상태 유지」 체크박스(기본 꺼짐, `defaultKeepSignedIn` 으로 바꿀 수 있다).

끄고 로그인하면 브라우저를 닫는 순간 로그인이 끝난다 — 서버가 Max-Age 없는 쿠키를 주고(요청 머리 `X-Identity-Session-Only: 1`, 소셜 · 메일 링크는 `session_only=1`), 화면 밖 토큰은 sessionStorage 에 두며, 「지난번에 사용」 표시를 남기지 않고 있던 것도 지운다. `setKeepSignedIn` · `isSessionOnly` 를 내보낸다. 서버(BFF)가 이 머리를 알아야 쿠키가 바뀐다.
