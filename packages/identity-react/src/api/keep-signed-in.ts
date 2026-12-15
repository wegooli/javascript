/**
 * 「로그인 상태 유지」 — 이 탭에서 하는 로그인을 브라우저를 닫으면 끝나게 할 것인가.
 *
 * 공용 PC 에서 로그인한 사람이 창만 닫고 떠나면, 다음 사람이 같은 서비스를 열었을
 * 때 그대로 들어가 있었다(세션 쿠키 7일 · localStorage 토큰). 끄면:
 *   - 서버가 Max-Age 없는 쿠키를 준다 → 브라우저를 닫으면 사라진다
 *     (요청 머리 `X-Identity-Session-Only: 1`, 다른 페이지를 거치는 흐름은
 *     `session_only=1` 주소 값)
 *   - 화면 밖 토큰은 localStorage 대신 sessionStorage 에 둔다
 *   - 「지난번에 사용」 표시를 남기지 않고, 있던 것도 지운다 — 다음 사람에게
 *     앞 사람이 무엇으로 들어왔는지 알려 줄 이유가 없다
 *
 * 선택은 sessionStorage 에 둔다. 소셜 로그인처럼 다른 사이트를 다녀와도 같은
 * 탭이면 남고, 브라우저를 닫으면(쿠키와 함께) 사라진다.
 */
const SESSION_ONLY_KEY = 'wg_session_only';

/** SignIn 의 체크박스가 부른다. true = 유지(지금까지의 동작). */
export function setKeepSignedIn(keep: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (keep) window.sessionStorage.removeItem(SESSION_ONLY_KEY);
    else window.sessionStorage.setItem(SESSION_ONLY_KEY, '1');
  } catch {
    /* 저장이 막힌 브라우저 — 유지(기본)로 남는다 */
  }
}

/** 이번 로그인은 브라우저를 닫으면 끝나야 하는가. 아무것도 고르지 않았으면 false. */
export function isSessionOnly(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(SESSION_ONLY_KEY) === '1';
  } catch {
    return false;
  }
}
