import { useCallback, useState } from 'react';
import type { PasswordSignInResponse, TemporaryPasswordChannel } from '@wegooli/identity-types';
import { bffClient, writeAccessToken } from '../api/bff-client';
import { toIdentityError } from '../api/errors';

export interface UsePasswordReturn {
  /**
   * 비밀번호로 로그인한다. 더 할 일이 없으면(`mfaState: 'complete'` 이고 새
   * 비밀번호도 필요 없으면) 서버가 준 주소로 이동한다. 2단계 인증이나 새
   * 비밀번호가 남았으면 이동하지 않고 결과를 돌려준다 — 화면이 다음 단계를
   * 그린다.
   */
  signIn: (identifier: string, password: string) => Promise<PasswordSignInResponse>;
  /**
   * 임시 비밀번호를 보내 달라고 한다. 계정이 있든 없든 같은 답이 오므로,
   * 끝났다는 것은 「요청했다」는 뜻이지 「보냈다」는 뜻이 아니다.
   */
  requestTemporary: (identifier: string, channel: TemporaryPasswordChannel) => Promise<void>;
  /**
   * 비밀번호를 정하거나 바꾼다. 로그인한 지 10분이 지난 세션은 지금 비밀번호가
   * 있어야 한다(없으면 `reauth_required`). 성공하면 다른 기기의 로그인은 끝난다.
   */
  setPassword: (newPassword: string, currentPassword?: string) => Promise<void>;
  /** 비밀번호를 지운다. 다른 로그인 수단이 없으면 `last_sign_in_method` 로 거절된다. */
  removePassword: () => Promise<{ removed: boolean }>;
  isLoading: boolean;
  error: Error | null;
}

/**
 * 비밀번호 로그인 · 임시 비밀번호 · 비밀번호 정하기. 앱 사용자 전용이다 —
 * 서버가 발급키(publishable key)로 어느 앱인지 알아야 한다.
 */
export function usePassword(): UsePasswordReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const wrap = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    setIsLoading(true);
    setError(null);
    try {
      return await fn();
    } catch (err) {
      const e = toIdentityError(err);
      setError(e);
      throw e;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signIn = useCallback(
    (identifier: string, password: string) =>
      wrap(async () => {
        const res = await bffClient.post<PasswordSignInResponse>('/api/auth/password/sign-in', {
          identifier,
          password,
        });
        // 다음 단계(2단계 인증 · 새 비밀번호)도 이 세션으로 부르므로 열쇠는 늘 남긴다.
        if (res.access_token) {
          writeAccessToken(res.access_token);
        }
        const done = res.mfaState === 'complete' && !res.passwordChangeRequired;
        if (done && typeof window !== 'undefined' && res.redirectUrl) {
          window.location.href = res.redirectUrl;
        }
        return res;
      }),
    [wrap],
  );

  const requestTemporary = useCallback(
    (identifier: string, channel: TemporaryPasswordChannel) =>
      wrap(async () => {
        await bffClient.post('/api/auth/password/temporary', { identifier, channel });
      }),
    [wrap],
  );

  const setPassword = useCallback(
    (newPassword: string, currentPassword?: string) =>
      wrap(async () => {
        await bffClient.put(
          '/api/auth/profile/password',
          currentPassword ? { newPassword, currentPassword } : { newPassword },
        );
      }),
    [wrap],
  );

  const removePassword = useCallback(
    () =>
      wrap(async () => {
        const res = await bffClient.delete<{ status: string; removed?: boolean }>('/api/auth/profile/password');
        return { removed: Boolean(res.removed) };
      }),
    [wrap],
  );

  return { signIn, requestTemporary, setPassword, removePassword, isLoading, error };
}
