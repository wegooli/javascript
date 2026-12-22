import React, { useCallback, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { User, PlatformUser, Organization, MeResponse, OrgAuthPolicy, Membership,
  CustomerOrganization,
} from '@wegooli/identity-types';
import { IdentityContext, IdentityContextValue } from '../context/IdentityContext';
import { bffClient, clearAccessToken, configureBffClient, readAccessToken, readSignInUrl } from '../api/bff-client';
import { isSessionEnded, INITIAL_ME_RETRY_DELAYS_MS } from '../api/me-failure';
import { handleOAuthCallback } from '../api/oauth-callback';
import { consumeAccessTokenFragment } from '../api/fragment-token';

export interface AppearanceConfig {
  primaryColor?: string;
  logoUrl?: string;
  borderRadius?: string;
  fontFamily?: string;
}

export interface IdentityProviderProps {
  children: React.ReactNode;
  /** BFF base URL. Defaults to '' (same origin). */
  bffBaseUrl?: string;
  /** Organization identifier / publishable key */
  publishableKey: string;
  /** Optional theme customization */
  appearance?: AppearanceConfig;
  /**
   * 세션이 끊겼을 때(401) 또는 로그아웃 후 보낼 경로.
   *
   * 소비자 앱마다 로그인 화면 경로가 다르다. 대시보드는 `/sign-in` 이지만
   * `/login` 을 쓰는 앱도 있다. 값을 주지 않으면 `/sign-in` 으로 이동하므로,
   * 다른 경로를 쓰는 앱은 반드시 지정해야 한다 (지정하지 않으면 로그아웃이
   * 404 로 떨어지고, 앱이 자체 세션 쿠키를 정리할 틈도 없이 페이지가 날아간다).
   *
   * `null` 을 주면 SDK 가 이동시키지 않는다. 앱이 직접 처리하고 싶을 때 쓴다.
   */
  signInUrl?: string | null;
}

const defaultQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function IdentityProviderInner({
  children,
  bffBaseUrl = '',
  publishableKey,
  signInUrl,
}: IdentityProviderProps): React.ReactElement {
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [userKind, setUserKind] = useState<'platform' | 'tenant' | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [platformUser, setPlatformUser] = useState<PlatformUser | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [organizations, setOrganizations] = useState<CustomerOrganization[]>([]);
  const [activeOrganization, setActiveOrganization] = useState<CustomerOrganization | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [authPolicy, setAuthPolicy] = useState<OrgAuthPolicy | null>(null);
  const [mfaPending, setMfaPending] = useState(false);
  const [mfaPendingKind, setMfaPendingKind] = useState<'challenge' | 'enroll' | null>(null);
  const [passwordChangePending, setPasswordChangePending] = useState(false);

  // 주소는 그리는 동안 바로 맞춘다. 자식의 useEffect 는 이 제공자의 useEffect 보다
  // **먼저** 돈다 — 화면을 처음 열자마자 BFF 를 부르는 자식(ProfileManager,
  // PhoneEnrollment 등)이 빈 주소로 불러 앱 자기 주소로 요청이 가던 것(404).
  // 같은 값을 다시 넣는 것뿐이라 여러 번 그려도 안전하다.
  configureBffClient(bffBaseUrl, publishableKey, signInUrl);

  useEffect(() => {

    // Single fetch + state writer. Reused on mount, on tab focus, and on the
    // background interval so a force-logout from the dashboard takes effect
    // without a full page reload.
    let cancelled = false;

    const clearSession = () => {
      setIsSignedIn(false);
      setUserKind(null);
      setUser(null);
      setPlatformUser(null);
      setOrganization(null);
      setOrganizations([]);
      setActiveOrganization(null);
      setMemberships([]);
      setMfaPending(false);
      setMfaPendingKind(null);
      setPasswordChangePending(false);
    };

    // `markLoaded` is true only for the first load. `attempt` counts retries
    // of that first load after a transient failure (see me-failure.ts).
    const refreshMe = (markLoaded: boolean, attempt = 0) => {
      bffClient
        .get<MeResponse>('/api/auth/me')
        .then((data) => {
          if (cancelled) return;
          setUserKind(data.userKind);
          setUser(data.user);
          setPlatformUser(data.platformUser);
          // 새 이름이 오면 그것을, 아직 옛 이름만 오는 서버면 그것을. 같은
          // 값이고, 둘 다 없을 때만 null 이다.
          setOrganization(data.workspace ?? data.organization);
          setOrganizations(data.organizations ?? []);
          setActiveOrganization(data.activeOrganization ?? null);
          setMemberships(data.memberships ?? []);
          setMfaPending(Boolean(data.mfaPending));
          setMfaPendingKind(data.mfaPending ? (data.mfaPendingKind === 'enroll' ? 'enroll' : 'challenge') : null);
          setPasswordChangePending(Boolean(data.passwordChangePending));
          setIsSignedIn(data.user !== null || data.platformUser !== null);
          if (markLoaded) setIsLoaded(true);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          if (!isSessionEnded(err)) {
            // 서버가 잠깐 끊긴 것(배포 중 교체 · 네트워크 · 5xx · 429).
            // 떠 있는 화면은 지금 상태를 지킨다 — 다음 확인 때 다시 묻는다.
            if (!markLoaded) return;
            // 처음 불러오는 중이면 몇 번 더 묻는다.
            const delay = INITIAL_ME_RETRY_DELAYS_MS[attempt];
            if (delay !== undefined) {
              setTimeout(() => {
                if (!cancelled) refreshMe(true, attempt + 1);
              }, delay);
              return;
            }
          }
          clearSession();
          if (markLoaded) setIsLoaded(true);
        });
    };

    // Redirect-delivered session — magic links and non-PKCE social sign-in
    // arrive as `#access_token=…` on the consumer's own origin, where the BFF's
    // cookie cannot follow. Synchronous, so the token is stored before the
    // /api/auth/me below goes out.
    consumeAccessTokenFragment();

    // PKCE callback redemption — when a `?code=` is present on the URL,
    // exchange it for a bearer token before the first /api/auth/me fetch
    // so the request is authenticated on the first try (avoids a flash of
    // signed-out UI). Resolves to false on plain page loads.
    handleOAuthCallback().finally(() => {
      if (!cancelled) refreshMe(true);
    });

    bffClient
      .get<OrgAuthPolicy>(`/api/auth/policy?publishableKey=${encodeURIComponent(publishableKey)}`)
      .then((p) => {
        if (!cancelled) setAuthPolicy(p);
      })
      .catch(() => null);

    // Re-check on tab focus: catches "I just got force-logged-out from another
    // tab/dashboard" without polling continuously.
    const onFocus = () => refreshMe(false);
    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        refreshMe(false);
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', onFocus);
      document.addEventListener('visibilitychange', onVisibility);
    }

    // Belt-and-suspenders 60s interval. Cheap (a single GET against the BFF
    // BFF is hot in the same datacenter) and bounds the worst-case window in
    // which a revoked session continues to look "signed in" client-side.
    const interval = setInterval(() => refreshMe(false), 60_000);

    return () => {
      cancelled = true;
      clearInterval(interval);
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', onFocus);
        document.removeEventListener('visibilitychange', onVisibility);
      }
    };
  }, [bffBaseUrl, publishableKey, signInUrl]);

  // Same-site consumers sign in via HttpOnly cookie and getToken stays null.
  // Cross-site SDK consumers receive a bearer token through the PKCE callback
  // and getToken surfaces it (e.g. for caller's own fetch interceptor).
  const getToken = useCallback(async (): Promise<string | null> => readAccessToken(), []);

  const signOut = useCallback(async (): Promise<void> => {
    await bffClient.post('/api/auth/sign-out', {});
    clearAccessToken();
    setIsSignedIn(false);
    setUserKind(null);
    setUser(null);
    setPlatformUser(null);
    setOrganization(null);
    setOrganizations([]);
    setActiveOrganization(null);
    setMemberships([]);
    setMfaPending(false);
    setMfaPendingKind(null);
    setPasswordChangePending(false);
    const target = readSignInUrl();
    if (typeof window !== 'undefined' && target) {
      window.location.href = target;
    }
  }, []);

  // 일하는 고객사를 바꾼다. 서버가 소속을 확인하고, 확인된 뒤에야 화면이
  // 바뀐다 — 먼저 바꿔 두고 거절당하면 사람은 옮겨 갔다고 믿은 채로 남의
  // 회사 이름을 달고 다니게 된다.
  const switchOrganization = useCallback(async (organizationId: string | null) => {
    await bffClient.post('/api/auth/switch-organization', {
      organizationId: organizationId ?? '',
    });
    const data = await bffClient.get<MeResponse>('/api/auth/me');
    setOrganizations(data.organizations ?? []);
    setActiveOrganization(data.activeOrganization ?? null);
  }, []);

  const value: IdentityContextValue = {
    isLoaded,
    isSignedIn,
    userKind,
    userId: user?.id ?? platformUser?.id ?? null,
    user,
    platformUser,
    workspace: organization,
    organization,
    organizations,
    activeOrganization,
    switchOrganization,
    memberships,
    authPolicy,
    mfaPending,
    mfaPendingKind,
    passwordChangePending,
    getToken,
    signOut,
  };

  return <IdentityContext.Provider value={value}>{children}</IdentityContext.Provider>;
}

export function IdentityProvider(props: IdentityProviderProps): React.ReactElement {
  return (
    <QueryClientProvider client={defaultQueryClient}>
      <IdentityProviderInner {...props} />
    </QueryClientProvider>
  );
}
