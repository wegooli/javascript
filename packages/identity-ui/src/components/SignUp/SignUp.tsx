import React, { useState } from 'react';
import type { AppearanceConfig } from '../../types/appearance';
import type { OrgAuthPolicy } from '@wegooli/identity-types';
import {
  useSignIn,
  useEmailOTP,
  useIdentityContext,
  readBffBaseUrl,
  readPublishableKey,
  generatePKCEChallenge,
} from '@wegooli/identity-react';
import { Button } from '../../primitives/Button';
import { Input } from '../../primitives/Input';
import { Divider } from '../../primitives/Divider';
import { SocialButton } from '../../primitives/SocialButton';
import { ArrowRightIcon } from '../../primitives/icons';
import { Card } from '../../primitives/Card';
import { ErrorBanner } from '../../primitives/ErrorBanner';
import { resolveRedirect, providerDisplayName } from '../SignIn/SignIn';
import { PasswordChange } from '../PasswordChange/PasswordChange';
import { MfaStep } from '../SignIn/MfaStep';
import { useAuthLabels } from '../../i18n';
import type { LocalizableProps } from '../../i18n/types';

export interface SignUpProps extends LocalizableProps {
  onSuccess?: () => void;
  redirectUrl?: string;
  authPolicy?: OrgAuthPolicy;
  appearance?: AppearanceConfig;
  /** 'platform' or 'tenant' (default). See SignIn for semantics. */
  flow?: 'platform' | 'tenant';
  /** Render only inner content (no card chrome). Default false → branded card auto-rendered. */
  bare?: boolean;
}

const DEFAULT_POLICY: OrgAuthPolicy = {
  allowPasskey: true,
  allowEmailOtp: true,
  allowedOauthProviders: ['google'],
  ssoEnabled: true,
};

/**
 * Sign-up flow content (no card chrome — wrap in AuthLayout).
 * Since the platform uses OTP/social/passkey only (no password), sign-up is
 * effectively the same flow as sign-in. the upstream IdP provisions the user on first
 * authentication; the BFF callback creates platform_user or tenant user based on `flow`.
 */
export function SignUp({
  onSuccess,
  redirectUrl,
  authPolicy: authPolicyProp,
  appearance,
  flow,
  bare = false,
  locale,
  labels: labelOverrides,
}: SignUpProps): React.ReactElement {
  const { signIn, isLoading: ssoLoading, error: ssoError } = useSignIn();
  const { send: sendOTP, verify: verifyOTP, isLoading: otpLoading, error: otpError } = useEmailOTP(
    { intent: 'sign-up' },
  );
  const { authPolicy: contextPolicy, isLoaded: ctxLoaded } = useIdentityContext();
  const authPolicy = authPolicyProp ?? contextPolicy ?? DEFAULT_POLICY;
  const L = useAuthLabels(locale, labelOverrides, authPolicy);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'email' | 'otp' | 'mfa' | 'password'>('email');
  // 2단계 인증을 모두에게 요구하는 앱이면 코드 확인 직후의 세션은 2단계를
  // 기다린다. 그동안 비밀번호 정하기는 403 mfa_required 로 막히므로 2단계가 먼저다.
  const [mfaKind, setMfaKind] = useState<'challenge' | 'enroll'>('challenge');
  // 코드 확인으로 계정이 생긴 뒤, 비밀번호를 정하고 나서 갈 곳.
  const [afterPassword, setAfterPassword] = useState('/');
  // 비밀번호 로그인을 받는 앱이면 코드 확인 다음에 비밀번호를 정하게 한다.
  // 앱이 「가입 때 필수」로 두지 않았으면 건너뛸 수 있다(설계안 46번 13장 3번).
  const offerPassword = Boolean(authPolicy.allowPassword);
  const passwordRequired = offerPassword && Boolean(authPolicy.passwordRequiredAtSignup);

  const customProviders = authPolicy.customProviders ?? [];
  const isLoading = ssoLoading || otpLoading;
  const error = ssoError ?? otpError;

  async function handleEmailSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!authPolicy.allowEmailOtp) return;
    await sendOTP(email);
    setStep('otp');
  }
  async function handleOtpSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!offerPassword) {
      await verifyOTP(email, otp);
      onSuccess?.();
      return;
    }
    // 바로 이동하지 않는다 — 막 열린 세션(10분 안)이라 지금 비밀번호 없이
    // 비밀번호를 정할 수 있다.
    const res = await verifyOTP(email, otp, { redirect: false });
    setAfterPassword(res?.redirectUrl || '/');
    if (res?.mfaState === 'challenge' || res?.mfaState === 'enroll') {
      setMfaKind(res.mfaState);
      setStep('mfa');
      return;
    }
    setStep('password');
  }

  function skipPassword(): void {
    if (typeof window !== 'undefined') window.location.href = afterPassword;
    onSuccess?.();
  }
  async function handlePasskey(): Promise<void> {
    await signIn('passkey', { redirectUrl, flow });
    onSuccess?.();
  }
  async function handleOAuth(provider: string): Promise<void> {
    const dest = resolveRedirect(redirectUrl);
    const params = new URLSearchParams();
    if (dest) params.set('redirectUrl', dest);
    const pk = readPublishableKey();
    if (pk) params.set('publishableKey', pk);
    params.set('intent', 'sign-up');
    // PKCE challenge — IdentityProvider's handleOAuthCallback redeems the
    // resulting `?code=` against POST /api/auth/token. See SignIn.tsx for
    // the full rationale.
    try {
      const challenge = await generatePKCEChallenge();
      params.set('code_challenge', challenge);
      params.set('code_challenge_method', 'S256');
    } catch {
      /* fall back to fragment flow */
    }
    const qs = params.toString();
    const base = `/api/auth/social/${encodeURIComponent(provider)}/start`;
    const bffBase = readBffBaseUrl();
    window.location.href = `${bffBase}${base}${qs ? `?${qs}` : ''}`;
  }

  const hasUpperMethods = authPolicy.allowPasskey || authPolicy.allowedOauthProviders.length > 0 || customProviders.length > 0;

  const branding = authPolicy.branding;
  const appName = branding?.appName || appearance?.logoAlt || L.signUp.title;
  const logoUrl = branding?.logoUrl || appearance?.logoUrl;
  const accentColor = branding?.primaryColor || appearance?.variables?.colorPrimary;

  // Same rule as SignIn: `bare` drops the card, not the branding. `display:
  // contents` hands the variables down without adding a layout box.
  const brandStyle: React.CSSProperties | undefined = accentColor
    ? ({ ['--brand-primary' as string]: accentColor } as React.CSSProperties)
    : undefined;
  const withBrand = (node: React.ReactElement): React.ReactElement =>
    brandStyle
      ? <div style={{ display: 'contents', ...brandStyle }}>{node}</div>
      : node;

  const inner = step === 'mfa' ? (
    <div style={{ fontFamily: appearance?.variables?.fontFamily }}>
      <MfaStep kind={mfaKind} onSuccess={() => setStep('password')} locale={locale} labels={labelOverrides} />
    </div>
  ) : step === 'password' ? (
    <div style={{ fontFamily: appearance?.variables?.fontFamily }}>
      <PasswordChange
        bare
        purpose="sign-up"
        redirectUrl={afterPassword}
        onSuccess={onSuccess}
        onSkip={passwordRequired ? undefined : skipPassword}
        locale={locale}
        labels={labelOverrides}
      />
    </div>
  ) : (
    <div className="space-y-4" style={{ fontFamily: appearance?.variables?.fontFamily }}>
      <ErrorBanner error={error} labels={L} />

      {authPolicy.allowPasskey && (
        <Button onClick={handlePasskey} loading={isLoading} className="w-full" iconRight={<ArrowRightIcon />}>
          {L.signUp.passkey}
        </Button>
      )}

      {(authPolicy.allowedOauthProviders.length > 0 || customProviders.length > 0) && (
        <div className="grid grid-cols-1 gap-2">
          {authPolicy.allowedOauthProviders.map((provider) => (
            <SocialButton
              key={provider}
              provider={provider}
              label={L.signUp.continueWithProvider(providerDisplayName(provider))}
              onClick={() => void handleOAuth(provider)}
              disabled={isLoading}
              className="w-full"
            />
          ))}
          {customProviders.map((p) => (
            <SocialButton
              key={p.key}
              provider={p.key}
              label={L.signUp.continueWithProvider(p.name)}
              iconUrl={p.iconUrl}
              onClick={() => void handleOAuth(p.key)}
              disabled={isLoading}
              className="w-full"
            />
          ))}
        </div>
      )}

      {authPolicy.allowEmailOtp && (
        <>
          {hasUpperMethods && <Divider label={L.common.divider} className="my-2" />}

          {step === 'email' ? (
            <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-4">
              <Input
                label={L.common.emailLabel}
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={L.common.emailPlaceholder}
              />
              <Button type="submit" loading={isLoading} disabled={!email} className="w-full" iconRight={<ArrowRightIcon />}>
                {L.common.submit}
              </Button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleOtpSubmit(e)} className="space-y-4">
              <p className="text-sm text-neutral-600">
                {L.common.otpSentToEmail(<strong className="text-neutral-900">{email}</strong>)}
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
              <button
                type="button"
                onClick={() => setStep('email')}
                className="w-full text-sm text-neutral-500 hover:text-neutral-700"
              >
                {L.common.restartEmail}
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );

  if (bare) {
    // Consumer owns the card; the brand variables still go down.
    return withBrand(inner);
  }

  const cardStyle = brandStyle;

  return (
    <div
      className="min-h-[100vh] w-full bg-neutral-50 font-sans flex items-center justify-center px-4 py-12"
      style={cardStyle}
    >
      <div className="w-full max-w-md">
        <Card>
          {!ctxLoaded ? (
            <div className="animate-pulse">
              <div className="flex flex-col items-center mb-6">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-md bg-neutral-200" />
                  <div className="h-4 w-24 bg-neutral-200 rounded" />
                </div>
                <div className="h-5 w-32 bg-neutral-200 rounded" />
              </div>
              <div className="space-y-3">
                <div className="h-10 bg-neutral-100 rounded-md" />
                <div className="h-10 bg-neutral-100 rounded-md" />
                <div className="h-10 bg-neutral-100 rounded-md" />
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-col items-center mb-6">
                {/* 이름도 로고도 없는 앱에서는 이 줄을 통째로 그리지 않는다.
                    빈 이름의 첫 글자를 만들려고 'A' 를 끼워 넣으면, 아무 뜻도
                    없는 동그라미가 제목 위에 남는다. SignIn 과 같은 규칙이다. */}
                {(logoUrl || branding?.appName) && (
                  <div className="flex items-center gap-2 mb-3">
                    {logoUrl ? (
                      <img src={logoUrl} alt={branding?.appName || 'Logo'} className="h-8 w-auto" />
                    ) : (
                      <div
                        className="w-8 h-8 rounded-md flex items-center justify-center text-white text-sm font-semibold"
                        style={{ backgroundColor: accentColor || '#6c47ff' }}
                      >
                        {(branding?.appName ?? '').charAt(0).toUpperCase()}
                      </div>
                    )}
                    {branding?.appName && (
                      <span className="text-base font-semibold text-neutral-900 truncate">{branding.appName}</span>
                    )}
                  </div>
                )}
                <h1 className="text-lg font-semibold text-neutral-900">
                  {appName === branding?.appName ? L.signUp.title : appName}
                </h1>
              </div>
              {inner}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
