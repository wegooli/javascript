import { useState, useCallback } from 'react';
import type { EmailOTPVerifyResponse } from '@wegooli/identity-types';
import { bffClient, writeAccessToken } from '../api/bff-client';
import { toIdentityError } from '../api/errors';

export interface UseEmailOTPReturn {
  /** Send a 6-digit code to the given email. */
  send: (email: string) => Promise<void>;
  /**
   * Verify the code; on success the BFF sets the session cookie and we navigate.
   * `{ redirect: false }` 이면 이동하지 않고 서버 답을 돌려준다 — 가입 화면이
   * 코드 확인 다음에 비밀번호를 정하게 할 때 쓴다.
   */
  verify: (email: string, code: string, opts?: { redirect?: boolean }) => Promise<EmailOTPVerifyResponse>;
  isLoading: boolean;
  error: Error | null;
}

/**
 * Email-OTP authentication hook for the dashboard's self-contained sign-in/sign-up
 * (no the upstream IdP hosted UI involvement).
 *
 * On successful `verify`, the browser is navigated to the BFF-returned redirect URL
 * (typically `/dashboard`).
 */
export function useEmailOTP(opts?: { intent?: 'sign-in' | 'sign-up' }): UseEmailOTPReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const intent = opts?.intent;

  const send = useCallback(async (email: string): Promise<void> => {
    setIsLoading(true);
    setError(null);
    try {
      await bffClient.post('/api/auth/email-otp/send', intent ? { email, intent } : { email });
    } catch (err) {
      const e = toIdentityError(err);
      setError(e);
      throw e;
    } finally {
      setIsLoading(false);
    }
  }, [intent]);

  const verify = useCallback(async (
    email: string,
    code: string,
    opts?: { redirect?: boolean },
  ): Promise<EmailOTPVerifyResponse> => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await bffClient.post<EmailOTPVerifyResponse>(
        '/api/auth/email-otp/verify',
        intent ? { email, code, intent } : { email, code },
      );
      // Tenant flow (publishable_key present) returns access_token so external
      // customer apps can attach Authorization: Bearer to their own backend
      // calls. Platform flow omits it (cookie-only).
      if (res.access_token) {
        writeAccessToken(res.access_token);
      }
      if (opts?.redirect !== false && typeof window !== 'undefined' && res.redirectUrl) {
        window.location.href = res.redirectUrl;
      }
      return res;
    } catch (err) {
      const e = toIdentityError(err);
      setError(e);
      throw e;
    } finally {
      setIsLoading(false);
    }
  }, [intent]);

  return { send, verify, isLoading, error };
}
