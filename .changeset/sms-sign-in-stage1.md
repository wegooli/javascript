---
"@wegooli/identity-ui": minor
"@wegooli/identity-react": patch
---

문자 로그인 1단계 화면 (Identity 설계안 45번)

- 휴대폰 번호 예시를 `010-1234-5678` 로 바꿨다. 서버가 국내 휴대폰 번호를 어떤 모양으로 넣어도 같은 번호로 받는다.
- 문자 코드를 보낸 뒤의 안내가 「등록된 번호라면 보냈습니다」로 바뀌었다. 서버가 등록 여부를 드러내지 않기 때문이다.
- 「코드 다시 받기」 버튼. 보낸 뒤 60초 동안 잠기고 남은 초를 보여 준다.
- 새 오류 코드의 한국어 · 영어 문구: `method_disabled`, `policy_unavailable`, `sms_unavailable`, `sms_daily_limit`, `reauth_required`, `phone_in_use`.
- `ProfileManager`
  - `sections` 로 보여 줄 칸을 고른다. 휴대폰 번호 등록만 받으려면 `sections={['phone']}`.
  - 오류를 원문 대신 사람 말로 보여 준다. `locale` · `labels` 를 받는다.
  - `onReauthRequired` 를 주면 「다시 로그인」 버튼이 생긴다. 번호 등록은 로그인한 지 10분 안에만 된다.
  - 휴대폰 번호 칸에 「코드 다시 받기」.
