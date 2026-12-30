import { useCallback, useState } from 'react';
import { bffClient, writeAccessToken } from '../api/bff-client';
import { toIdentityError } from '../api/errors';

export interface UsePhoneOTPReturn {
  send: (phone: string) => Promise<void>;
  /** opts.redirect=false: do not follow the server's redirectUrl (the caller navigates itself). */
  verify: (phone: string, code: string, opts?: { redirect?: boolean }) => Promise<void>;
  isLoading: boolean;
  error: Error | null;
}

/**
 * Phone-based OTP authentication. Tenant-only — the BFF endpoint requires a
 * publishable_key (org context).
 *
 * The server answers `send` with the same 200 whether or not the number is
 * registered, and sends nothing for numbers that may not sign in — so a
 * resolved `send` means "asked", not "delivered". It accepts 010-1234-5678,
 * 01012345678 or +82 10 1234 5678 (Korean mobiles only) and allows one code a
 * minute per number; a second call inside that minute rejects with
 * `rate_limited` and `retryAfter`.
 */
export function usePhoneOTP(opts?: { intent?: 'sign-in' | 'sign-up' }): UsePhoneOTPReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const intent = opts?.intent;

  const send = useCallback(async (phone: string): Promise<void> => {
    setIsLoading(true);
    setError(null);
    try {
      await bffClient.post('/api/auth/phone-otp/send', intent ? { phone, intent } : { phone });
    } catch (err) {
      const e = toIdentityError(err);
      setError(e);
      throw e;
    } finally {
      setIsLoading(false);
    }
  }, [intent]);

  const verify = useCallback(async (phone: string, code: string, opts?: { redirect?: boolean }): Promise<void> => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await bffClient.post<{ status: string; redirectUrl?: string; access_token?: string }>(
        '/api/auth/phone-otp/verify',
        intent ? { phone, code, intent } : { phone, code },
      );
      // Tenant flow returns access_token; persist for Authorization: Bearer use.
      if (res.access_token) {
        writeAccessToken(res.access_token);
      }
      if (opts?.redirect !== false && typeof window !== 'undefined' && res.redirectUrl) {
        window.location.href = res.redirectUrl;
      }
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
