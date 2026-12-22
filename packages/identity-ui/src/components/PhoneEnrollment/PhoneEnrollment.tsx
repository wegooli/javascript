import React, { useContext, useEffect, useState } from 'react';
import { usePhoneEnrollment, IdentityContext } from '@wegooli/identity-react';
import { Button } from '../../primitives/Button';
import { Input } from '../../primitives/Input';
import { Card } from '../../primitives/Card';
import { ErrorBanner } from '../../primitives/ErrorBanner';
import { ArrowRightIcon } from '../../primitives/icons';
import { MfaStep } from '../SignIn/MfaStep';
import { useAuthLabels, errorCode } from '../../i18n';
import type { LocalizableProps } from '../../i18n/types';

/** 관리자가 준 링크에 토큰이 실려 오는 자리. */
const TOKEN_PARAM = 'enrollment_token';

export interface PhoneEnrollmentProps extends LocalizableProps {
  /**
   * 링크의 토큰. 주지 않으면 지금 주소의 `#enrollment_token=` 을, 없으면
   * `?enrollment_token=` 을 읽는다. 주소에서 읽었으면 등록을 마친 뒤 주소에서 지운다.
   */
  token?: string;
  /** 등록을 마친 뒤(2단계 인증까지) 불린다. */
  onSuccess?: () => void;
  /**
   * 등록을 마친 뒤 이동할 주소. 주지 않으면 `onSuccess` 가 없을 때만 서버가 준
   * 주소로 간다. `onSuccess` 만 주면 이동하지 않는다.
   */
  redirectUrl?: string;
  /** 카드 없이 내용만 그린다. 기본 false. */
  bare?: boolean;
}

type Step = 'checking' | 'invalid' | 'blocked' | 'phone' | 'code' | 'mfa' | 'done';

/**
 * 링크의 토큰을 읽는다. 링크는 토큰을 주소의 `#` 뒤에 싣는다 — `#` 뒤는
 * 서버로 가지 않으므로 앱 서버 로그 · 프록시 · Referer 에 남지 않는다. 예전
 * 모양(`?enrollment_token=`)도 받는다.
 */
function tokenFromLocation(): string {
  if (typeof window === 'undefined') return '';
  const fromHash = new URLSearchParams(window.location.hash.replace(/^#/, '')).get(TOKEN_PARAM);
  if (fromHash) return fromHash;
  return new URLSearchParams(window.location.search).get(TOKEN_PARAM) ?? '';
}

/** 쓴 링크가 주소창 · 방문 기록에 남지 않게 토큰만 지운다(`#` 뒤와 `?` 뒤 둘 다). */
function stripTokenFromLocation(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
  const inHash = hashParams.has(TOKEN_PARAM);
  const inQuery = url.searchParams.has(TOKEN_PARAM);
  if (!inHash && !inQuery) return;
  if (inQuery) url.searchParams.delete(TOKEN_PARAM);
  let hash = url.hash;
  if (inHash) {
    hashParams.delete(TOKEN_PARAM);
    const rest = hashParams.toString();
    hash = rest ? `#${rest}` : '';
  }
  window.history.replaceState(window.history.state, '', url.pathname + url.search + hash);
}

/**
 * 번호 등록 링크 화면. 관리자가 만든 한 번짜리 링크
 * (`<이 화면 주소>#enrollment_token=…`)를 연 사람이 자기 휴대폰 번호를 넣고
 * 문자 코드로 확인한다. 확인되면 번호가 계정에 등록되고 로그인된다.
 *
 * 토큰은 로그 · 오류 문장 어디에도 쓰지 않는다.
 */
export function PhoneEnrollment({
  token: tokenProp,
  onSuccess,
  redirectUrl,
  bare = false,
  locale,
  labels: labelOverrides,
}: PhoneEnrollmentProps): React.ReactElement {
  const ctx = useContext(IdentityContext);
  const L = useAuthLabels(locale, labelOverrides, ctx?.authPolicy);
  const [token] = useState(() => tokenProp ?? tokenFromLocation());
  const { inspect, send, verify, isLoading, error } = usePhoneEnrollment(token);

  const [step, setStep] = useState<Step>(token ? 'checking' : 'invalid');
  const [maskedEmail, setMaskedEmail] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [mfaKind, setMfaKind] = useState<'challenge' | 'enroll'>('challenge');
  const [serverRedirect, setServerRedirect] = useState('/');

  useEffect(() => {
    if (!token) return;
    let live = true;
    inspect().then(
      (res) => {
        if (!live) return;
        setMaskedEmail(res.maskedEmail || null);
        setStep('phone');
      },
      (err: unknown) => {
        if (!live) return;
        setStep(errorCode(err) === 'enrollment_invalid' ? 'invalid' : 'blocked');
      },
    );
    return () => {
      live = false;
    };
  }, [token, inspect]);

  // 문자 코드는 같은 번호에 1분에 한 번만 나간다(서버 제한). SignIn 과 같다.
  const [resendReadyAt, setResendReadyAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (step !== 'code') return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [step]);
  const resendWait = Math.max(0, Math.ceil((resendReadyAt - now) / 1000));

  // 링크가 그새 끝났으면(만료 · 회수) 어느 단계에서든 안내 화면으로 간다.
  function failed(err: unknown): void {
    if (errorCode(err) === 'enrollment_invalid') setStep('invalid');
  }

  async function sendCode(): Promise<boolean> {
    try {
      await send(phone);
      setResendReadyAt(Date.now() + 60_000);
      return true;
    } catch (err) {
      const wait = (err as { retryAfter?: number }).retryAfter;
      if (typeof wait === 'number') setResendReadyAt(Date.now() + wait * 1000);
      failed(err);
      return false;
    } finally {
      setNow(Date.now());
    }
  }

  async function handlePhoneSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (await sendCode()) {
      setCode('');
      setStep('code');
    }
  }

  function finish(dest: string): void {
    onSuccess?.();
    const target = redirectUrl ?? (onSuccess ? undefined : dest || '/');
    if (typeof window === 'undefined') return;
    if (target) {
      window.location.href = target;
      return;
    }
    // 이동하지 않으면 IdentityProvider 가 새 세션을 읽도록 알린다(창이 다시 보일 때 /me 를 묻는다).
    window.dispatchEvent(new Event('focus'));
    setStep('done');
  }

  async function handleCodeSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    let res;
    try {
      res = await verify(phone, code, { redirect: false });
    } catch (err) {
      failed(err);
      return;
    }
    // 링크는 이걸로 끝났다. 2단계 인증이 남았어도 주소에 남겨 둘 까닭이 없다.
    if (!tokenProp) stripTokenFromLocation();
    setCode('');
    if (res.mfaState === 'challenge' || res.mfaState === 'enroll') {
      setServerRedirect(res.redirectUrl || '/');
      setMfaKind(res.mfaState);
      setStep('mfa');
      return;
    }
    finish(res.redirectUrl || '/');
  }

  let body: React.ReactElement;
  if (step === 'mfa') {
    body = <MfaStep kind={mfaKind} onSuccess={() => finish(serverRedirect)} locale={locale} labels={labelOverrides} />;
  } else {
    body = (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-neutral-900">{L.phoneEnrollment.title}</h2>

        {step === 'checking' && (
          <p className="text-sm text-neutral-600" aria-live="polite">
            {L.phoneEnrollment.checking}
          </p>
        )}

        {step === 'invalid' && (
          <div
            role="alert"
            data-error-code="enrollment_invalid"
            className="p-3 bg-red-50 text-red-700 rounded-md text-sm border border-red-100"
          >
            {L.phoneEnrollment.invalidLink}
          </div>
        )}

        {step === 'blocked' && <ErrorBanner error={error} labels={L} />}

        {step === 'done' && (
          <p className="text-sm text-neutral-700" role="status">
            {L.phoneEnrollment.done}
          </p>
        )}

        {step === 'phone' && (
          <form onSubmit={(e) => void handlePhoneSubmit(e)} className="space-y-4" noValidate>
            <p className="text-sm text-neutral-600">
              {L.phoneEnrollment.intro(
                maskedEmail ? <strong className="text-neutral-900">{maskedEmail}</strong> : null,
              )}
            </p>
            <ErrorBanner error={error} labels={L} />
            <Input
              label={L.common.phoneLabel}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={L.common.phonePlaceholder}
            />
            <Button
              type="submit"
              loading={isLoading}
              disabled={!phone || resendWait > 0}
              className="w-full"
              iconRight={<ArrowRightIcon />}
            >
              {resendWait > 0 ? L.common.resendIn(resendWait) : L.phoneEnrollment.sendCode}
            </Button>
          </form>
        )}

        {step === 'code' && (
          <form onSubmit={(e) => void handleCodeSubmit(e)} className="space-y-4" noValidate>
            <p className="text-sm text-neutral-600">
              {L.phoneEnrollment.codeSent(<strong className="text-neutral-900">{phone}</strong>)}
            </p>
            <ErrorBanner error={error} labels={L} />
            <Input
              label={L.common.otpLabel}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={L.common.otpPlaceholder}
            />
            <Button type="submit" loading={isLoading} disabled={!code} className="w-full" iconRight={<ArrowRightIcon />}>
              {L.phoneEnrollment.submit}
            </Button>
            <button
              type="button"
              onClick={() => void sendCode()}
              disabled={resendWait > 0 || isLoading}
              aria-live="polite"
              className="w-full text-sm text-neutral-600 hover:text-neutral-900 disabled:text-neutral-400 disabled:cursor-not-allowed"
            >
              {resendWait > 0 ? L.common.resendIn(resendWait) : L.common.resendCode}
            </button>
            <button
              type="button"
              onClick={() => setStep('phone')}
              className="w-full text-sm text-neutral-500 hover:text-neutral-700"
            >
              {L.common.restartPhone}
            </button>
          </form>
        )}
      </div>
    );
  }

  if (bare) return body;

  return (
    <div className="min-h-[100vh] w-full bg-neutral-50 font-sans flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <Card>{body}</Card>
      </div>
    </div>
  );
}
