---
"@wegooli/identity-ui": patch
---

번호 등록 화면(`PhoneEnrollment`)이 Next.js 처럼 서버에서 먼저 그리는 앱에서 오류로 떨어지던 것을 고쳤다. 첫 그림에서 주소의 토큰을 읽어 서버와 브라우저의 첫 그림이 달라졌다(hydration 불일치). 이제 화면이 붙은 뒤에 토큰을 읽는다.
