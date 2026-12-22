import { useCallback, useState } from 'react';
import { bffClient } from '../api/bff-client';
import { toIdentityError } from '../api/errors';

export interface ProfileIdentifiers {
  email: string;
  phoneNumber: string;
  username: string;
  displayName: string;
  /** 비밀번호를 정해 두었는가. 비밀번호를 모르는 옛 서버에서는 오지 않는다. */
  hasPassword?: boolean;
}

export type ProfileIdentifierKind = 'email' | 'phone' | 'username';

export interface UseProfileReturn {
  profile: ProfileIdentifiers | null;
  isLoading: boolean;
  error: Error | null;

  refresh: () => Promise<void>;

  /** Email change — sends OTP to the new address, then confirm with the code. */
  startEmailChange: (newEmail: string) => Promise<void>;
  confirmEmailChange: (newEmail: string, code: string) => Promise<void>;

  /** Phone change — sends SMS OTP, then confirm. */
  startPhoneChange: (newPhone: string) => Promise<void>;
  confirmPhoneChange: (newPhone: string, code: string) => Promise<void>;

  /** Username and displayName don't need verification. */
  setUsername: (username: string) => Promise<void>;
  setDisplayName: (displayName: string) => Promise<void>;

  /** Remove an identifier. Server refuses to remove the user's last one. */
  removeIdentifier: (kind: ProfileIdentifierKind) => Promise<void>;

  /**
   * 비밀번호를 정하거나 바꾼다. 로그인한 지 10분이 지났으면 지금 비밀번호가
   * 있어야 한다(없으면 `reauth_required`). 성공하면 다른 기기의 로그인은 끝난다.
   */
  setPassword: (newPassword: string, currentPassword?: string) => Promise<void>;
  /** 비밀번호를 지운다. 다른 로그인 수단이 없으면 `last_sign_in_method` 로 거절된다. */
  removePassword: () => Promise<void>;
}

/**
 * Profile management hook. Tenant-only — platform users (dashboard developers)
 * have a separate management surface (and only an email column today).
 */
export function useProfile(): UseProfileReturn {
  const [profile, setProfile] = useState<ProfileIdentifiers | null>(null);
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

  const refresh = useCallback(
    () =>
      wrap(async () => {
        const r = await bffClient.get<ProfileIdentifiers>('/api/auth/profile');
        setProfile(r);
      }),
    [wrap],
  );

  const startEmailChange = useCallback(
    (email: string) => wrap(() => bffClient.post('/api/auth/profile/email/start', { email }).then(() => undefined)),
    [wrap],
  );

  const confirmEmailChange = useCallback(
    (email: string, code: string) =>
      wrap(async () => {
        await bffClient.post('/api/auth/profile/email/confirm', { email, code });
        await refresh();
      }),
    [wrap, refresh],
  );

  const startPhoneChange = useCallback(
    (phone: string) => wrap(() => bffClient.post('/api/auth/profile/phone/start', { phone }).then(() => undefined)),
    [wrap],
  );

  const confirmPhoneChange = useCallback(
    (phone: string, code: string) =>
      wrap(async () => {
        await bffClient.post('/api/auth/profile/phone/confirm', { phone, code });
        await refresh();
      }),
    [wrap, refresh],
  );

  const setUsername = useCallback(
    (username: string) =>
      wrap(async () => {
        await bffClient.put('/api/auth/profile/username', { username });
        await refresh();
      }),
    [wrap, refresh],
  );

  const setDisplayName = useCallback(
    (displayName: string) =>
      wrap(async () => {
        await bffClient.put('/api/auth/profile/display-name', { displayName });
        await refresh();
      }),
    [wrap, refresh],
  );

  const removeIdentifier = useCallback(
    (kind: ProfileIdentifierKind) =>
      wrap(async () => {
        await bffClient.delete(`/api/auth/profile/identifier/${kind}`);
        await refresh();
      }),
    [wrap, refresh],
  );

  const setPassword = useCallback(
    (newPassword: string, currentPassword?: string) =>
      wrap(async () => {
        await bffClient.put(
          '/api/auth/profile/password',
          currentPassword ? { newPassword, currentPassword } : { newPassword },
        );
        await refresh();
      }),
    [wrap, refresh],
  );

  const removePassword = useCallback(
    () =>
      wrap(async () => {
        await bffClient.delete('/api/auth/profile/password');
        await refresh();
      }),
    [wrap, refresh],
  );

  return {
    profile,
    isLoading,
    error,
    refresh,
    startEmailChange,
    confirmEmailChange,
    startPhoneChange,
    confirmPhoneChange,
    setUsername,
    setDisplayName,
    removeIdentifier,
    setPassword,
    removePassword,
  };
}
