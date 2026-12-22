import { useCallback, useState } from 'react';
import type { PhoneEnrollmentInspectResponse, PhoneEnrollmentVerifyResponse } from '@wegooli/identity-types';
import { bffClient, writeAccessToken } from '../api/bff-client';
import { toIdentityError } from '../api/errors';

export interface UsePhoneEnrollmentReturn {
  /**
   * 링크가 아직 쓸 수 있는지 묻는다. 쓸 수 없으면 `enrollment_invalid` 로
   * 거절된다. 답의 `maskedEmail` 은 어느 계정의 링크인지 알려 주는 가린 주소다.
   */
  inspect: () => Promise<PhoneEnrollmentInspectResponse>;
  /**
   * 넣은 번호로 확인 코드를 보낸다. 같은 번호에 1분에 한 번만 나가고, 다른
   * 계정에 이미 등록된 번호면 `phone_in_use` 로 거절된다.
   */
  send: (phone: string) => Promise<void>;
  /**
   * 코드를 확인한다. 맞으면 번호가 계정에 등록되고 로그인된다 — 링크는 이걸로
   * 끝난다. 더 할 일이 없으면(`mfaState: 'complete'`) 서버가 준 주소로
   * 이동한다. 2단계 인증이 남았으면 이동하지 않고 결과를 돌려준다.
   * `{ redirect: false }` 이면 어느 쪽이든 이동하지 않는다.
   */
  verify: (phone: string, code: string, opts?: { redirect?: boolean }) => Promise<PhoneEnrollmentVerifyResponse>;
  isLoading: boolean;
  error: Error | null;
}

/**
 * 번호 등록 링크. 관리자가 만든 한 번짜리 링크(`#enrollment_token=…`)를 받은
 * 사람이 자기 휴대폰 번호를 등록한다. 앱 사용자 전용이다 — 서버가
 * 발급키(publishable key)로 어느 앱인지 알아야 한다.
 *
 * 토큰은 요청 본문으로만 보낸다. 로그나 오류 문장에 넣지 않는다.
 */
export function usePhoneEnrollment(token: string): UsePhoneEnrollmentReturn {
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

  const inspect = useCallback(
    () =>
      wrap(() =>
        bffClient.post<PhoneEnrollmentInspectResponse>('/api/auth/phone-enrollment/inspect', { token }),
      ),
    [wrap, token],
  );

  const send = useCallback(
    (phone: string) =>
      wrap(async () => {
        await bffClient.post('/api/auth/phone-enrollment/send', { token, phone });
      }),
    [wrap, token],
  );

  const verify = useCallback(
    (phone: string, code: string, opts?: { redirect?: boolean }) =>
      wrap(async () => {
        const res = await bffClient.post<PhoneEnrollmentVerifyResponse>('/api/auth/phone-enrollment/verify', {
          token,
          phone,
          code,
        });
        // 2단계 인증도 이 세션으로 부르므로 열쇠는 늘 남긴다.
        if (res.access_token) {
          writeAccessToken(res.access_token);
        }
        if (
          opts?.redirect !== false &&
          res.mfaState === 'complete' &&
          typeof window !== 'undefined' &&
          res.redirectUrl
        ) {
          window.location.href = res.redirectUrl;
        }
        return res;
      }),
    [wrap, token],
  );

  return { inspect, send, verify, isLoading, error };
}
