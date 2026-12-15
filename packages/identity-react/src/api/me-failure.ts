import { IdentityError } from './errors';

/**
 * `/api/auth/me` 가 실패했을 때 — 세션이 끝난 것인가, 서버가 잠깐 끊긴 것인가.
 *
 * 둘을 같이 다루면 서버를 교체(배포)하는 몇 초 사이에 문을 연 사람이 모두
 * 로그아웃된 것처럼 보이고, 앱은 그 사람을 로그인 화면으로 보낸다. 실제로
 * 개발자 콘솔에서 그랬다(2026-12-15, 서버 교체 중 502).
 *
 * 세션이 끝났다고 말할 수 있는 것은 서버가 **401** 로 답했을 때뿐이다.
 * 네트워크 오류 · 5xx · 429 는 「지금은 모른다」이다.
 */
export function isSessionEnded(err: unknown): boolean {
  return err instanceof IdentityError && err.status === 401;
}

/**
 * 처음 불러올 때 잠깐 끊긴 경우 다시 묻는 간격(밀리초).
 *
 * 이미 떠 있는 화면은 다시 묻지 않고 지금 상태를 지킨다 — 1분마다 · 창에
 * 돌아올 때마다 어차피 다시 묻는다. 처음 불러올 때는 지킬 상태가 없으므로
 * 몇 번 더 물어본 뒤에야 「로그인 안 됨」으로 정한다. 배포 중 교체는 보통
 * 몇 초 안에 끝난다.
 */
export const INITIAL_ME_RETRY_DELAYS_MS = [1000, 3000] as const;
