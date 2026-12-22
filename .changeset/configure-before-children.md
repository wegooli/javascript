---
"@wegooli/identity-react": patch
---

처음 여는 페이지에서 `ProfileManager` · `PhoneEnrollment` 처럼 그려지자마자 BFF 를 부르는 화면이 앱 자기 주소로 요청해 404 가 나던 것을 고칩니다. 자식의 `useEffect` 가 제공자보다 먼저 돌아 BFF 주소가 아직 비어 있었습니다. 이제 제공자가 그리는 동안 주소를 맞춥니다.
