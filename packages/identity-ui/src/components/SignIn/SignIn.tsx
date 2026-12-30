import React, { useEffect, useState } from 'react';
import type { AppearanceConfig } from '../../types/appearance';
import type { OrgAuthPolicy } from '@wegooli/identity-types';
import {
  useSignIn,
  useEmailOTP,
  usePhoneOTP,
  useMagicLink,
  usePasskey,
  usePassword,
  useIdentityContext,
  readBffBaseUrl,
  readPublishableKey,
  generatePKCEChallenge,
  readLastMethod,
  rememberLastMethod,
  stashPendingMethod,
  oauthMethod,
  setKeepSignedIn,
  takeLinkOpenedElsewhere,
  LINK_OPENED_ELSEWHERE_EVENT,
} from '@wegooli/identity-react';
import { Button } from '../../primitives/Button';
import { Input } from '../../primitives/Input';
import { Divider } from '../../primitives/Divider';
import { SocialButton } from '../../primitives/SocialButton';
import { ArrowRightIcon } from '../../primitives/icons';
import { Card } from '../../primitives/Card';
import { ErrorBanner } from '../../primitives/ErrorBanner';
import { MfaStep } from './MfaStep';
import { PasswordChange } from '../PasswordChange/PasswordChange';
import { useAuthLabels } from '../../i18n';
import type { LocalizableProps } from '../../i18n/types';

export interface SignInProps extends LocalizableProps {
  /** Called after successful sign-in (before redirect) */
  onSuccess?: () => void;
  /** Override the post sign-in redirect URL */
  redirectUrl?: string;
  /** Organization auth policy controlling which methods to display */
  authPolicy?: OrgAuthPolicy;
  /** Theme customization */
  appearance?: AppearanceConfig;
  /**
   * 'platform' for dashboard developer signups, 'tenant' (default) for SDK end-users.
   * Plumbed through to BFF /api/auth/sign-in body.
   */
  flow?: 'platform' | 'tenant';
  /**
   * When true, render only the auth method content without surrounding card/header.
   * Defaults to false: SignIn auto-renders a self-contained branded card so SDK
   * consumers can drop `<SignIn />` standalone. Set to true when wrapping in AuthLayout.
   */
  bare?: boolean;
  /**
   * 「로그인 상태 유지」 체크박스의 처음 값. 기본은 꺼짐 — 브라우저를 닫으면
   * 로그인이 끝난다(네이버 방식). 공용 PC 에서 창만 닫고 떠난 사람의 계정이
   * 다음 사람에게 열려 있지 않게 하는 쪽을 기본으로 둔다. 개인 기기 위주의
   * 앱이면 true 로 넘긴다.
   */
  defaultKeepSignedIn?: boolean;
}

const DEFAULT_POLICY: OrgAuthPolicy = {
  allowPasskey: true,
  allowEmailOtp: true,
  allowedOauthProviders: ['google'],
  ssoEnabled: true,
};

/**
 * Renders the auth method buttons + email/OTP form.
 * Card and page chrome are provided by AuthLayout — this component only renders the inner content.
 */
export function SignIn({
  onSuccess,
  redirectUrl,
  authPolicy: authPolicyProp,
  appearance,
  flow,
  bare = false,
  defaultKeepSignedIn = false,
  locale,
  labels: labelOverrides,
}: SignInProps): React.ReactElement {
  const { signIn, isLoading: ssoLoading, error: ssoError } = useSignIn();
  const { send: sendOTP, verify: verifyOTP, isLoading: otpLoading, error: otpError } = useEmailOTP(
    { intent: 'sign-in' },
  );
  const { send: sendPhoneOTP, verify: verifyPhoneOTP, isLoading: phoneOtpLoading, error: phoneOtpError } = usePhoneOTP(
    { intent: 'sign-in' },
  );
  const {
    send: sendMagicLink,
    isLoading: mlLoading,
    error: mlError,
    sentTo: magicLinkSentTo,
    reset: resetMagicLink,
  } = useMagicLink({ intent: 'sign-in' });
  const {
    signInWithPasskey,
    isAvailable: passkeyAvailable,
    isLoading: pkLoading,
    error: pkError,
  } = usePasskey();
  const {
    signIn: signInWithPassword,
    requestTemporary,
    isLoading: pwLoading,
    error: pwError,
  } = usePassword();
  const {
    authPolicy: contextPolicy,
    isLoaded: ctxLoaded,
    mfaPending,
    mfaPendingKind,
    passwordChangePending,
  } = useIdentityContext();
  const authPolicy = authPolicyProp ?? contextPolicy ?? DEFAULT_POLICY;
  // 문구. prop 으로 넘긴 언어 → 앱 설정에 적힌 언어 → 한국어 순으로 정해진다.
  const L = useAuthLabels(locale, labelOverrides, authPolicy);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  // Tracks whether the user opted into the magic-link flow on the email step.
  // Independent of the OTP step state — selecting magic link skips the code
  // entry entirely (the user clicks the email link instead).
  const [emailMode, setEmailMode] = useState<'otp' | 'magic_link'>('otp');

  const customProviders = authPolicy.customProviders ?? [];
  const isLoading = ssoLoading || otpLoading || phoneOtpLoading || mlLoading || pkLoading || pwLoading;
  // 훅마다 마지막 오류를 다음 요청 때까지 들고 있다. 화면을 바꿀 때 그때
  // 떠 있던 오류를 **모두** 숨긴 목록에 넣고, 숨기지 않은 것 가운데 첫 번째를
  // 보인다. 오류 하나만 숨기면, 앞 차례의 훅이 숨긴 오류를 쥐고 있는 동안
  // 뒤 차례 훅의 새 오류(틀린 비밀번호 등)가 아예 안 보였다(검토 N1).
  const hookErrors = [ssoError, otpError, phoneOtpError, mlError, pkError, pwError];
  const [hiddenErrors, setHiddenErrors] = useState<Error[]>([]);
  const error = hookErrors.find((e): e is Error => !!e && !hiddenErrors.includes(e)) ?? null;
  const hideCurrentErrors = () =>
    setHiddenErrors((prev) => [...prev, ...hookErrors.filter((e): e is Error => !!e && !prev.includes(e))]);

  // Identifier kind selection (Phase B). Defaults to the org's primary kind
  // when set; falls back to whatever the policy allows; finally falls back to
  // 'email' so legacy orgs without policy fields keep working unchanged.
  const allowedKinds: Array<'email' | 'phone' | 'username'> =
    authPolicy.allowedIdentifierKinds && authPolicy.allowedIdentifierKinds.length > 0
      ? authPolicy.allowedIdentifierKinds
      : ['email'];
  const initialKind: 'email' | 'phone' | 'username' =
    authPolicy.primaryIdentifierKind && allowedKinds.includes(authPolicy.primaryIdentifierKind)
      ? authPolicy.primaryIdentifierKind
      : allowedKinds[0];
  const [identifierKind, setIdentifierKind] = useState<'email' | 'phone' | 'username'>(initialKind);

  // Which method this browser used last time. It lives in the browser only, so
  // it is read after mount — a server-rendered first paint has no hint, and the
  // markup can't disagree with what the server produced.
  const [lastMethod, setLastMethod] = useState<string | null>(null);
  useEffect(() => {
    const last = readLastMethod();
    setLastMethod(last);
    // 지난번에 비밀번호로 들어왔으면 비밀번호 칸을 먼저 연다.
    if (last === 'password') setCredMode('password');
  }, []);

  // A sign-in link landed here, but it opens only in the browser that asked
  // for it. The provider may leave this note after we mount, hence the event.
  const [linkElsewhere, setLinkElsewhere] = useState(false);
  useEffect(() => {
    const check = () => {
      if (takeLinkOpenedElsewhere()) setLinkElsewhere(true);
    };
    check();
    window.addEventListener(LINK_OPENED_ELSEWHERE_EVENT, check);
    return () => window.removeEventListener(LINK_OPENED_ELSEWHERE_EVENT, check);
  }, []);

  // 「로그인 상태 유지」. 고른 값은 SDK 가 이 탭에 적어 두고, 어떤 방법으로
  // 로그인하든(코드 · 패스키 · 소셜 · 메일 링크) 서버에 함께 전해진다.
  const [keepSignedIn, setKeep] = useState(defaultKeepSignedIn);
  useEffect(() => {
    setKeepSignedIn(keepSignedIn);
  }, [keepSignedIn]);

  // The single input value reused across kinds — semantically email or phone
  // depending on identifierKind. Username path isn't a passwordless OTP so we
  // route those through passkey today.
  const usingPhone = identifierKind === 'phone';

  // 비밀번호 로그인(설계안 46번). 코드로 받을 수 있는 탭이면 둘 사이를 오가는
  // 버튼을 두고, 코드가 안 되는 탭이면 비밀번호 칸만 보인다.
  const allowPassword = Boolean(authPolicy.allowPassword);
  const codePossible = usingPhone || authPolicy.allowEmailOtp || Boolean(authPolicy.allowMagicLink);
  const [credMode, setCredMode] = useState<'code' | 'password'>('code');
  const passwordMode = allowPassword && (credMode === 'password' || !codePossible);
  const usernameAllowed = allowedKinds.includes('username');
  const [password, setPassword] = useState('');
  // 「비밀번호를 잊으셨나요?」 — 임시 비밀번호를 받는 작은 단계.
  const [forgot, setForgot] = useState(false);
  const [forgotChannel, setForgotChannel] = useState<'email' | 'sms'>('email');
  const [temporarySent, setTemporarySent] = useState(false);
  // 비밀번호는 맞았지만 2단계 인증이나 새 비밀번호가 남았다. 어떤 단계가
  // 남았는지는 로그인 답에 있으므로, 다음 /me 를 기다리지 않고 바로 그린다.
  const [pending, setPending] = useState<{
    mfa: 'challenge' | 'enroll' | null;
    passwordChange: boolean;
    redirectUrl: string;
  } | null>(null);

  // 문자 코드는 같은 번호에 1분에 한 번만 나간다(서버 제한). 버튼을 미리
  // 잠가 두면 눌렀다가 「너무 자주」를 보는 일이 없다.
  const [resendReadyAt, setResendReadyAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (step !== 'otp' || !usingPhone) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [step, usingPhone]);
  const resendWait = Math.max(0, Math.ceil((resendReadyAt - now) / 1000));

  async function handleResendPhone(): Promise<void> {
    try {
      await sendPhoneOTP(email);
      setResendReadyAt(Date.now() + 60_000);
    } catch (err) {
      const wait = (err as { retryAfter?: number }).retryAfter;
      if (typeof wait === 'number') setResendReadyAt(Date.now() + wait * 1000);
    }
    setNow(Date.now());
  }

  async function handlePasswordSubmit(): Promise<void> {
    let res;
    try {
      res = await signInWithPassword(email, password);
    } catch {
      // 훅이 오류를 들고 있고, 배너가 보여 준다.
      return;
    }
    rememberLastMethod('password');
    setTemporarySent(false);
    // 다음 단계로 넘어가면 비밀번호를 화면 상태에 남겨 두지 않는다.
    setPassword('');
    if (res.mfaState === 'complete' && !res.passwordChangeRequired) {
      // 훅이 이미 이동을 시작했다.
      onSuccess?.();
      return;
    }
    setPending({
      mfa: res.mfaState === 'complete' ? null : res.mfaState,
      passwordChange: res.passwordChangeRequired,
      redirectUrl: redirectUrl ?? (res.redirectUrl || '/'),
    });
  }

  async function handleForgotSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    try {
      await requestTemporary(email, forgotChannel);
    } catch {
      return;
    }
    setForgot(false);
    setPassword('');
    setTemporarySent(true);
  }

  function openForgot(): void {
    hideCurrentErrors();
    setForgotChannel(usingPhone ? 'sms' : 'email');
    setTemporarySent(false);
    setForgot(true);
  }

  // 2단계 인증을 마쳤다. 새 비밀번호가 남았으면 그 화면으로, 아니면 끝.
  function afterPendingMfa(): void {
    if (!pending) return;
    if (pending.passwordChange) {
      setPending({ ...pending, mfa: null });
      return;
    }
    if (typeof window !== 'undefined') window.location.href = pending.redirectUrl;
    onSuccess?.();
  }

  async function handleEmailSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (passwordMode) {
      await handlePasswordSubmit();
      return;
    }
    // Phone identifier — always OTP via SMS, no magic-link variant.
    if (usingPhone) {
      await sendPhoneOTP(email);
      setResendReadyAt(Date.now() + 60_000);
      setNow(Date.now());
      setStep('otp');
      return;
    }
    if (emailMode === 'magic_link') {
      if (!authPolicy.allowMagicLink) return;
      stashPendingMethod('magic_link');
      await sendMagicLink(email, redirectUrl);
      // Stay on the email step — the inner `magicLinkSentTo` panel takes over.
      return;
    }
    if (!authPolicy.allowEmailOtp) return;
    // Both platform and tenant flows now go through the BFF's self-contained
    // email-OTP endpoints. The BFF distinguishes them via the publishable_key
    // header (set by IdentityProvider) — no the upstream IdP UI redirect for either.
    await sendOTP(email);
    setStep('otp');
  }

  async function handleOtpSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    // The server answers a code sign-in with redirectUrl "/". When the app gave
    // its own redirectUrl, that is where it asked to land — as the password path
    // already does — so the hook must not navigate first.
    const own = redirectUrl ? { redirect: false } : undefined;
    if (usingPhone) {
      await verifyPhoneOTP(email, otp, own);
      rememberLastMethod('phone_otp');
    } else {
      await verifyOTP(email, otp, own);
      rememberLastMethod('email_otp');
    }
    onSuccess?.();
    if (redirectUrl && typeof window !== 'undefined') window.location.href = redirectUrl;
  }

  async function handlePasskey(): Promise<void> {
    // Self-contained passkey: BFF /webauthn/auth/begin → navigator.credentials.get()
    // → /webauthn/auth/finish → session cookie + redirect. Falls back to the
    // the upstream IdP hosted UI only if WebAuthn isn't available in this browser.
    if (passkeyAvailable) {
      try {
        await signInWithPasskey();
        rememberLastMethod('passkey');
        onSuccess?.();
        return;
      } catch {
        // Error already captured by hook; user-visible via the `error` banner.
        return;
      }
    }
    // Redirect path: we only know the intent here. It becomes "last used" when
    // the callback confirms the sign-in actually completed.
    stashPendingMethod('passkey');
    await signIn('passkey', { redirectUrl, flow });
    onSuccess?.();
  }

  async function handleOAuth(provider: string): Promise<void> {
    // Both platform and tenant flows redirect to the BFF's direct OAuth start.
    // The BFF resolves the publishable_key (sent on the query string here since
    // headers don't persist across full-page navigations) and tags the state as
    // tenant when an App is found — the upstream IdP hosted UI is bypassed in either case.
    //
    // We default the post-auth redirect to the current origin so the customer's
    // SDK app gets the user back automatically when no explicit redirectUrl prop
    // is set. Without this fallback the BFF would 302 to "/" relative to itself
    // (port 3001) and 404.
    const dest = resolveRedirect(redirectUrl);
    const params = new URLSearchParams();
    if (dest) params.set('redirectUrl', dest);
    const pk = readPublishableKey();
    if (pk) params.set('publishableKey', pk);
    params.set('intent', 'sign-in');
    // 다른 사이트를 다녀오는 흐름이라 요청 머리에 실을 수 없다. 주소로 보낸다.
    if (!keepSignedIn) params.set('session_only', '1');
    // Attach PKCE challenge so the BFF callback can issue a one-time `?code=`
    // instead of the legacy `#access_token=` fragment. The verifier is stashed
    // in sessionStorage and consumed by IdentityProvider's handleOAuthCallback
    // when the IdP redirects back. Falling back silently if Web Crypto is
    // unavailable (very old browsers / non-secure contexts) — the BFF still
    // supports the fragment surface for those clients.
    try {
      const challenge = await generatePKCEChallenge();
      params.set('code_challenge', challenge);
      params.set('code_challenge_method', 'S256');
    } catch {
      /* fall back to fragment flow */
    }
    // The page is about to leave. Note which button was pressed; the callback
    // promotes it to "last used" only if the round trip succeeds, so a
    // cancelled provider screen leaves no mark.
    stashPendingMethod(oauthMethod(provider));
    const qs = params.toString();
    const base = `/api/auth/social/${encodeURIComponent(provider)}/start`;
    const bffBase = readBffBaseUrl();
    window.location.href = `${bffBase}${base}${qs ? `?${qs}` : ''}`;
  }

  /**
   * "Last used" marker. Sits on the button's top edge so it reads as a note
   * about that button without stealing the button's own label. Decorative for
   * sighted users, announced for screen readers via the button's aria-describedby
   * would need an id per button — the visually-hidden text inside is simpler and
   * reads in order: "Google. Last used."
   */
  function LastUsed({ on }: { on: boolean }): React.ReactElement | null {
    if (!on) return null;
    return (
      <span className="pointer-events-none absolute -top-2 right-3 z-10 rounded-full border border-neutral-200 bg-white px-2 py-0.5 text-[11px] font-medium leading-none text-neutral-500 shadow-sm">
        {L.common.lastUsed}
      </span>
    );
  }

  /**
   * Compact marker for the identifier tabs. A full pill would not fit in a
   * segmented control, so the remembered tab gets a dot — the pill on the
   * button below still spells out what it means once the tab is selected.
   */
  function LastUsedDot({ on }: { on: boolean }): React.ReactElement | null {
    if (!on) return null;
    return (
      <span
        aria-label={L.common.lastUsed}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-[var(--brand-primary,theme(colors.primary.500))]"
      />
    );
  }

  /** Wraps a method button so the marker can sit on its edge. */
  function Marked({ on, children }: { on: boolean; children: React.ReactNode }): React.ReactElement {
    if (!on) return <>{children}</>;
    return (
      <div className="relative">
        <LastUsed on />
        {children}
      </div>
    );
  }

  // 이메일·전화 구간은 버튼 하나로 여러 방법을 감당한다. 지금 고른 탭이 어떤
  // 방법에 해당하는지 계산해, 지난번 방법과 같을 때만 표시를 붙인다.
  //
  // 코드로 받든 링크로 받든 사람이 하는 일은 "이메일을 넣는다"로 같아서, 둘을
  // 하나로 묶어 본다. 표시가 답하는 질문은 "지난번에 구글이었나 이메일이었나"지
  // "코드였나 링크였나"가 아니다.
  const emailFamily = ['email_otp', 'magic_link'];
  const lastWasEmail = lastMethod !== null && emailFamily.includes(lastMethod);
  const lastWasPhone = lastMethod === 'phone_otp';
  const identifierMatches = passwordMode ? lastMethod === 'password' : usingPhone ? lastWasPhone : lastWasEmail;
  // 지난번 방법이 지금 안 보이는 탭에 있으면, 그 탭에 표시를 붙여 데려간다.
  const emailTabMatches = lastWasEmail && usingPhone;
  const phoneTabMatches = lastWasPhone && !usingPhone;

  const hasUpperMethods = authPolicy.allowPasskey || authPolicy.allowedOauthProviders.length > 0 || customProviders.length > 0;

  // Branding from policy (publishable-key driven). Falls back to neutral defaults.
  const branding = authPolicy.branding;
  // 앱 이름과 화면 제목은 다른 것이다. 이름이 없는 앱에서 제목을 이름 자리에
  // 끌어다 쓰면 "로 / 로그인 / 로그인" 처럼 같은 말이 세 번 나온다 —
  // 가입 화면은 이미 이름이 있을 때만 그 줄을 그리고 있었고, 여기만 빠져 있었다.
  const brandName = branding?.appName || appearance?.logoAlt || '';
  const logoUrl = branding?.logoUrl || appearance?.logoUrl;
  const hasBrandHeader = Boolean(logoUrl || brandName);
  const appName = brandName || L.signIn.title;
  const accentColor = branding?.primaryColor || appearance?.variables?.colorPrimary;
  const textColor = branding?.textColor || undefined;

  // Brand CSS variables. These drive our own primary buttons
  // (`bg-[var(--brand-primary,…)]`) and headings, so they must be present in
  // BOTH modes — `bare` only means "no card chrome", not "no branding".
  const brandStyle: React.CSSProperties | undefined = (accentColor || textColor)
    ? ({
        ...(accentColor ? { ['--brand-primary' as string]: accentColor } : {}),
        ...(textColor ? { ['--brand-text' as string]: textColor, color: textColor } : {}),
      } as React.CSSProperties)
    : undefined;

  // In bare mode the consumer supplies the layout, so we must not introduce a
  // box of our own — `display: contents` carries the variables down the tree
  // without adding a layout box. Returns the node untouched when unbranded.
  const withBrand = (node: React.ReactElement): React.ReactElement =>
    brandStyle
      ? <div style={{ display: 'contents', ...brandStyle }}>{node}</div>
      : node;

  const inner = (
    <div className="space-y-4" style={{ fontFamily: appearance?.variables?.fontFamily }}>
      <ErrorBanner error={error} labels={L} />
      {linkElsewhere && (
        <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {L.signIn.linkOpenedElsewhere}
        </p>
      )}

      {authPolicy.allowPasskey && passkeyAvailable && (
        <Marked on={lastMethod === 'passkey'}>
          <Button onClick={handlePasskey} loading={isLoading} className="w-full" iconRight={<ArrowRightIcon />}>
            {L.signIn.passkey}
          </Button>
        </Marked>
      )}

      {(authPolicy.allowedOauthProviders.length > 0 || customProviders.length > 0) && (
        <div className="grid grid-cols-1 gap-2">
          {authPolicy.allowedOauthProviders.map((provider) => (
            <Marked key={provider} on={lastMethod === oauthMethod(provider)}>
              <SocialButton
                provider={provider}
                label={L.signIn.continueWithProvider(providerDisplayName(provider))}
                onClick={() => void handleOAuth(provider)}
                disabled={isLoading}
                className="w-full"
              />
            </Marked>
          ))}
          {customProviders.map((p) => (
            <Marked key={p.key} on={lastMethod === oauthMethod(p.key)}>
              <SocialButton
                provider={p.key}
                label={L.signIn.continueWithProvider(p.name)}
                iconUrl={p.iconUrl}
                onClick={() => void handleOAuth(p.key)}
                disabled={isLoading}
                className="w-full"
              />
            </Marked>
          ))}
        </div>
      )}

      {(authPolicy.allowEmailOtp || authPolicy.allowMagicLink || allowedKinds.includes('phone') || allowPassword) && (
        <>
          {hasUpperMethods && <Divider label={L.common.divider} className="my-2" />}

          {magicLinkSentTo ? (
            // Confirmation panel after a successful magic-link send. We don't
            // know when the user actually clicks the link, so we just tell
            // them to check their inbox and offer a way back.
            <div className="space-y-3 text-center">
              <div className="text-sm text-neutral-700">
                {L.signIn.magicLinkSent(
                  <strong className="text-neutral-900">{magicLinkSentTo}</strong>,
                )}
              </div>
              <p className="text-xs text-neutral-500">{L.signIn.magicLinkNote}</p>
              <button
                type="button"
                onClick={() => {
                  // The same mail carries a sign-in code; the code form is the
                  // ordinary email-code one.
                  resetMagicLink();
                  setOtp('');
                  setStep('otp');
                }}
                className="w-full text-sm text-neutral-600 hover:text-neutral-900"
              >
                {L.signIn.magicLinkEnterCode}
              </button>
              <button
                type="button"
                onClick={() => {
                  resetMagicLink();
                  setEmail('');
                }}
                className="w-full text-sm text-neutral-500 hover:text-neutral-700"
              >
                {L.signIn.magicLinkUseAnother}
              </button>
            </div>
          ) : step === 'email' && passwordMode && forgot ? (
            <form onSubmit={(e) => void handleForgotSubmit(e)} className="space-y-4">
              <div>
                <h2 className="text-sm font-medium text-neutral-900">{L.password.forgotTitle}</h2>
                <p className="text-sm text-neutral-600 mt-1">{L.password.forgotDescription}</p>
              </div>
              <Input
                label={usingPhone ? L.common.phoneLabel : usernameAllowed ? L.password.identifierLabel : L.common.emailLabel}
                type={usingPhone ? 'tel' : usernameAllowed ? 'text' : 'email'}
                inputMode={usingPhone ? 'tel' : usernameAllowed ? 'text' : 'email'}
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={usingPhone ? L.common.phonePlaceholder : L.common.emailPlaceholder}
              />
              {allowedKinds.includes('phone') && (
                <fieldset className="space-y-1.5">
                  <legend className="block text-sm font-medium text-neutral-700">{L.password.channelLabel}</legend>
                  <div className="flex gap-4 text-sm text-neutral-700">
                    {(['email', 'sms'] as const).map((ch) => (
                      <label key={ch} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="wg-temporary-channel"
                          value={ch}
                          checked={forgotChannel === ch}
                          onChange={() => setForgotChannel(ch)}
                          className="accent-[var(--brand-primary,#6c47ff)]"
                        />
                        {ch === 'email' ? L.password.channelEmail : L.password.channelSms}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              <Button type="submit" loading={isLoading} disabled={!email} className="w-full" iconRight={<ArrowRightIcon />}>
                {L.password.forgotSubmit}
              </Button>
              <button
                type="button"
                onClick={() => {
                  hideCurrentErrors();
                  setForgot(false);
                }}
                className="w-full text-sm text-neutral-500 hover:text-neutral-700"
              >
                {L.password.forgotBack}
              </button>
            </form>
          ) : step === 'email' ? (
            <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-4">
              {/* Identifier-kind selector — only shown when policy allows
                  multiple kinds. With one kind it's just the input. */}
              {allowedKinds.length > 1 && (
                <div className="flex gap-1 p-0.5 bg-neutral-100 rounded-md text-xs">
                  {allowedKinds.includes('email') && (
                    <button
                      type="button"
                      onClick={() => {
                        setIdentifierKind('email');
                        setEmail('');
                        setPassword('');
                      }}
                      className={`relative flex-1 py-1.5 rounded font-medium ${
                        identifierKind === 'email' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-500'
                      }`}
                    >
                      {L.common.emailTab}
                      <LastUsedDot on={emailTabMatches} />
                    </button>
                  )}
                  {allowedKinds.includes('phone') && (
                    <button
                      type="button"
                      onClick={() => {
                        setIdentifierKind('phone');
                        setEmail('');
                        setPassword('');
                      }}
                      className={`relative flex-1 py-1.5 rounded font-medium ${
                        identifierKind === 'phone' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-500'
                      }`}
                    >
                      {L.common.phoneTab}
                      <LastUsedDot on={phoneTabMatches} />
                    </button>
                  )}
                </div>
              )}

              {passwordMode ? (
                <>
                  {/* 비밀번호 관리자가 알아보도록 아이디 칸은 username, 비밀번호 칸은
                      current-password 로 둔다. 사용자 이름도 받는 앱이면 이메일
                      모양을 강요하지 않는다. */}
                  <Input
                    label={usingPhone ? L.common.phoneLabel : usernameAllowed ? L.password.identifierLabel : L.common.emailLabel}
                    type={usingPhone ? 'tel' : usernameAllowed ? 'text' : 'email'}
                    inputMode={usingPhone ? 'tel' : usernameAllowed ? 'text' : 'email'}
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={usingPhone ? L.common.phonePlaceholder : L.common.emailPlaceholder}
                  />
                  <Input
                    label={L.password.passwordLabel}
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  {temporarySent && (
                    <p role="status" className="p-3 bg-neutral-50 text-neutral-700 rounded-md text-sm border border-neutral-200">
                      {L.password.temporarySent}
                    </p>
                  )}
                </>
              ) : (
                <Input
                  label={usingPhone ? L.common.phoneLabel : L.common.emailLabel}
                  type={usingPhone ? 'tel' : 'email'}
                  inputMode={usingPhone ? 'tel' : 'email'}
                  autoComplete={usingPhone ? 'tel' : 'email'}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={usingPhone ? L.common.phonePlaceholder : L.common.emailPlaceholder}
                />
              )}
              <Marked on={identifierMatches}>
                <Button
                  type="submit"
                  loading={isLoading}
                  disabled={!email || (passwordMode && !password)}
                  className="w-full"
                  iconRight={<ArrowRightIcon />}
                >
                  {passwordMode
                    ? L.password.submit
                    : !usingPhone && emailMode === 'magic_link'
                      ? L.signIn.magicLinkSubmit
                      : L.common.submit}
                </Button>
              </Marked>

              {passwordMode && (
                <button
                  type="button"
                  onClick={openForgot}
                  className="w-full text-sm text-neutral-500 hover:text-neutral-700"
                >
                  {L.password.forgotLink}
                </button>
              )}

              {allowPassword && codePossible && (
                <button
                  type="button"
                  onClick={() => {
                    setCredMode(passwordMode ? 'code' : 'password');
                    setTemporarySent(false);
                    setPassword('');
                    hideCurrentErrors();
                  }}
                  className="w-full text-sm text-neutral-500 hover:text-neutral-700"
                >
                  {passwordMode ? L.password.switchToCode : L.password.switchToPassword}
                </button>
              )}

              {/* Magic-link mode switcher only visible when on the email tab AND
                  both methods are enabled — hidden on phone or when only one
                  email method is on. */}
              {!passwordMode && !usingPhone && authPolicy.allowEmailOtp && authPolicy.allowMagicLink && (
                <button
                  type="button"
                  onClick={() => setEmailMode((m) => (m === 'otp' ? 'magic_link' : 'otp'))}
                  className="w-full text-sm text-neutral-500 hover:text-neutral-700"
                >
                  {emailMode === 'otp' ? L.signIn.switchToMagicLink : L.signIn.switchToOtp}
                </button>
              )}
            </form>
          ) : (
            <form onSubmit={(e) => void handleOtpSubmit(e)} className="space-y-4">
              <p className="text-sm text-neutral-600">
                {(usingPhone ? L.common.otpSentToPhone : L.common.otpSentToEmail)(
                  <strong className="text-neutral-900">{email}</strong>,
                )}
              </p>
              <Input
                label={L.common.otpLabel}
                type="text"
                inputMode="numeric"
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder={L.common.otpPlaceholder}
              />
              <Button type="submit" loading={isLoading} disabled={!otp} className="w-full" iconRight={<ArrowRightIcon />}>
                {L.common.verifyOtp}
              </Button>
              {usingPhone && (
                <button
                  type="button"
                  onClick={() => void handleResendPhone()}
                  disabled={resendWait > 0 || isLoading}
                  aria-live="polite"
                  className="w-full text-sm text-neutral-600 hover:text-neutral-900 disabled:text-neutral-400 disabled:cursor-not-allowed"
                >
                  {resendWait > 0 ? L.common.resendIn(resendWait) : L.common.resendCode}
                </button>
              )}
              <button
                type="button"
                onClick={() => setStep('email')}
                className="w-full text-sm text-neutral-500 hover:text-neutral-700"
              >
                {usingPhone ? L.common.restartPhone : L.common.restartEmail}
              </button>
            </form>
          )}
        </>
      )}
      <label className="flex items-center gap-2 pt-1 text-sm text-neutral-600 select-none cursor-pointer">
        <input
          type="checkbox"
          checked={keepSignedIn}
          onChange={(e) => setKeep(e.target.checked)}
          className="h-4 w-4 rounded border-neutral-300 accent-[var(--brand-primary,#6c47ff)]"
        />
        {L.signIn.keepSignedIn}
      </label>
    </div>
  );

  // Primary auth done but the session still owes a step — a second factor, or
  // a new password after a temporary one. Replace the auth methods with that
  // step. We render bare here so the parent's <Card>/<AuthLayout> stays
  // consistent.
  //
  // 방금 비밀번호로 들어온 경우(pending)는 로그인 답이 남은 단계를 알려 줬으므로
  // 그것을 먼저 따른다. 그 밖에는(새로 고침 등) /me 가 알려 준 값을 따른다 —
  // 2단계 인증이 먼저다. 서버가 2단계를 마치기 전에는 비밀번호 정하기를 막는다.
  let pendingStep: React.ReactElement | null = null;
  if (pending) {
    if (pending.mfa) {
      pendingStep = (
        <MfaStep kind={pending.mfa} onSuccess={afterPendingMfa} locale={locale} labels={labelOverrides} />
      );
    } else if (pending.passwordChange) {
      pendingStep = (
        <PasswordChange
          bare
          redirectUrl={pending.redirectUrl}
          onSuccess={onSuccess}
          locale={locale}
          labels={labelOverrides}
        />
      );
    }
  } else if (mfaPending) {
    // 새로 고친 뒤. 이유를 보내지 않는 옛 서버면 확인(challenge)으로 본다.
    pendingStep = (
      <MfaStep kind={mfaPendingKind ?? 'challenge'} onSuccess={onSuccess} locale={locale} labels={labelOverrides} />
    );
  } else if (passwordChangePending) {
    pendingStep = (
      <PasswordChange
        bare
        redirectUrl={redirectUrl ?? '/'}
        onSuccess={onSuccess}
        locale={locale}
        labels={labelOverrides}
      />
    );
  }
  if (pendingStep) {
    return bare ? withBrand(pendingStep) : (
      <div
        className="min-h-[100vh] w-full bg-neutral-50 font-sans flex items-center justify-center px-4 py-12"
      >
        <div className="w-full max-w-md">
          <Card>{pendingStep}</Card>
        </div>
      </div>
    );
  }

  if (bare) {
    // Consumer owns the card; we still hand down the brand variables so the
    // buttons inside `inner` are the dashboard's color, not our default.
    return withBrand(inner);
  }

  // Self-contained branded card — what SDK consumers see when dropping <SignIn /> standalone.
  // Branding values come from /api/auth/policy via context; no manual props needed.
  // Wait for the policy fetch to complete before rendering so we don't flash
  // the default-policy state and then re-render with the brand-correct one.
  // Brand styles are exposed via CSS custom properties so descendants pick them
  // up (e.g. headings reference `var(--brand-text, …)`). Primary drives
  // buttons / focus rings; text color drives the heading + body copy on the
  // card (falls back to neutral palette when unset).
  const cardStyle = brandStyle;

  return (
    <div
      className="min-h-[100vh] w-full bg-neutral-50 font-sans flex items-center justify-center px-4 py-12"
      style={cardStyle}
    >
      <div className="w-full max-w-md">
        <Card>
          {!ctxLoaded ? (
            <SignInSkeleton />
          ) : (
            <>
              <div className="flex flex-col items-center mb-6">
                {hasBrandHeader && (
                  <div className="flex items-center gap-2 mb-3">
                    {logoUrl ? (
                      <img src={logoUrl} alt={appName} className="h-8 w-auto" />
                    ) : (
                      <div
                        className="w-8 h-8 rounded-md flex items-center justify-center text-white text-sm font-semibold"
                        style={{ backgroundColor: accentColor || '#6c47ff' }}
                      >
                        {appName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    {brandName && (
                      <span className="text-base font-semibold text-neutral-900 truncate">{brandName}</span>
                    )}
                  </div>
                )}
                <h1 className="text-lg font-semibold text-neutral-900">{L.signIn.title}</h1>
              </div>
              {inner}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

/**
 * 소셜 버튼에 쓸 제공자 이름.
 *
 * 정책이 주는 값은 `google` 같은 소문자 키다. 브랜드 이름은 번역하지 않는
 * 것이 맞으므로(핸드오프 §1 "이름은 표준대로"), 널리 쓰는 표기만 바로잡고
 * 나머지는 첫 글자만 대문자로 올린다.
 */
const PROVIDER_DISPLAY_NAMES: Record<string, string> = {
  google: 'Google',
  github: 'GitHub',
  apple: 'Apple',
  kakao: 'Kakao',
  naver: 'Naver',
  facebook: 'Facebook',
  microsoft: 'Microsoft',
};

export function providerDisplayName(provider: string): string {
  const known = PROVIDER_DISPLAY_NAMES[provider.toLowerCase()];
  if (known) return known;
  if (!provider) return '';
  return provider.charAt(0).toUpperCase() + provider.slice(1);
}

// resolveRedirect normalizes the redirect URL passed to BFF social-OAuth start.
// - undefined → current page origin (so the user comes back to where they were)
// - relative path "/foo" → joined with current origin
// - absolute URL → passed through
// Server-side / non-window contexts return whatever was given (string or '').
export function resolveRedirect(input?: string): string {
  if (typeof window === 'undefined') return input ?? '';
  if (!input) return window.location.origin + '/';
  if (/^https?:\/\//i.test(input)) return input;
  if (input.startsWith('/')) return window.location.origin + input;
  return input;
}

// SignInSkeleton avoids the "default policy → real policy" flash by reserving
// the same vertical space until /api/auth/policy resolves.
function SignInSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="flex flex-col items-center mb-6">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-md bg-neutral-200" />
          <div className="h-4 w-24 bg-neutral-200 rounded" />
        </div>
        <div className="h-5 w-16 bg-neutral-200 rounded" />
      </div>
      <div className="space-y-3">
        <div className="h-10 bg-neutral-100 rounded-md" />
        <div className="h-10 bg-neutral-100 rounded-md" />
        <div className="h-10 bg-neutral-100 rounded-md" />
      </div>
    </div>
  );
}
