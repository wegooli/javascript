import React, { useContext, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useMFA, IdentityContext } from '@wegooli/identity-react';
import { Button } from '../../primitives/Button';
import { Input } from '../../primitives/Input';
import { Card } from '../../primitives/Card';
import { ErrorBanner } from '../../primitives/ErrorBanner';
import { useAuthLabels } from '../../i18n';
import type { LocalizableProps } from '../../i18n/types';

export interface MFAEnrollProps extends LocalizableProps {
  /** Called after the user successfully enrolls a factor. */
  onSuccess?: () => void;
  /** Bare = no card chrome. */
  bare?: boolean;
  /** Optional default label saved with the factor (e.g. "Work iPhone"). */
  defaultLabel?: string;
}

/**
 * TOTP enrollment ceremony. Two steps:
 *   1. Begin → server returns secret + otpauth URI. UI shows QR + manual key.
 *   2. Confirm → user types first 6-digit code from their authenticator app.
 *
 * After confirm, the BFF auto-completes the session's MFA challenge so the
 * user doesn't have to enter another code immediately.
 */
export function MFAEnroll({
  onSuccess,
  bare = false,
  defaultLabel,
  locale,
  labels: labelOverrides,
}: MFAEnrollProps): React.ReactElement {
  const ctx = useContext(IdentityContext);
  const L = useAuthLabels(locale, labelOverrides, ctx?.authPolicy);
  const { beginTOTP, confirmTOTP, isLoading, error } = useMFA();
  const [phase, setPhase] = useState<'idle' | 'show_qr' | 'confirm' | 'done'>('idle');
  const [enrollmentId, setEnrollmentId] = useState('');
  const [otpauthUrl, setOtpauthUrl] = useState('');
  const [secret, setSecret] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [code, setCode] = useState('');
  const [label, setLabel] = useState(defaultLabel ?? '');

  // Auto-start enrollment on mount — most callers drop this component when
  // the user clicks "Enable 2FA", so the click already implies consent.
  useEffect(() => {
    if (phase !== 'idle') return;
    void (async () => {
      try {
        const r = await beginTOTP(label);
        setEnrollmentId(r.enrollmentId);
        setOtpauthUrl(r.otpauthUrl);
        setSecret(r.secret);
        setPhase('show_qr');
      } catch {
        // error already captured by hook
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // QR 은 이 브라우저 안에서 그린다. 전에는 otpauth 주소(비밀 키가 들어 있다)를
  // 바깥 QR 서비스에 보내 그림을 받아 왔다 — 그 서비스가 이 사람의 2단계 인증
  // 키를 알게 된다. 그리지 못하면 아래의 키 글자와 「인증 앱에서 열기」로 등록한다.
  useEffect(() => {
    if (!otpauthUrl) return;
    let cancelled = false;
    QRCode.toDataURL(otpauthUrl, { width: 192, margin: 1 })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [otpauthUrl]);

  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    try {
      await confirmTOTP(enrollmentId, code);
    } catch {
      // 훅이 오류를 들고 있고, 배너가 보여 준다.
      return;
    }
    setPhase('done');
    onSuccess?.();
  }

  const inner = (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">{L.mfa.enrollTitle}</h2>
        <p className="text-sm text-neutral-600 mt-1">{L.mfa.enrollDescription}</p>
      </div>

      <ErrorBanner error={error} labels={L} />

      {phase === 'show_qr' && (
        <>
          <div className="flex flex-col items-center gap-3 p-4 bg-neutral-50 rounded-md border border-neutral-200">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={L.mfa.enrollQrAlt}
                className="w-48 h-48"
                // CSP 의 img-src 가 data: 를 막는 사이트에서는 그림이 안 뜬다.
                // 그때는 아래의 「인증 앱에서 열기」 링크로 돌아간다.
                onError={() => setQrDataUrl('')}
              />
            ) : (
              <a href={otpauthUrl} className="text-sm font-medium underline text-neutral-700">
                {L.mfa.enrollOpenInApp}
              </a>
            )}
            <div className="text-xs text-neutral-500 text-center">{L.mfa.enrollManualKey}</div>
            <code className="text-xs font-mono bg-white px-2 py-1 rounded border border-neutral-200 break-all">
              {secret}
            </code>
          </div>
          <Button onClick={() => setPhase('confirm')} className="w-full">
            {L.mfa.enrollScanned}
          </Button>
        </>
      )}

      {phase === 'confirm' && (
        <form onSubmit={(e) => void submitCode(e)} className="space-y-4">
          <Input
            label={L.mfa.enrollCodeLabel}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder={L.common.otpPlaceholder}
          />
          <Input
            label={L.mfa.enrollDeviceLabel}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={L.mfa.enrollDevicePlaceholder}
          />
          <Button type="submit" loading={isLoading} disabled={code.length !== 6} className="w-full">
            {L.mfa.enrollSubmit}
          </Button>
        </form>
      )}

      {phase === 'done' && (
        <div
          role="status"
          className="p-3 bg-emerald-50 text-emerald-700 rounded-md text-sm border border-emerald-100"
        >
          {L.mfa.enrollDone}
        </div>
      )}
    </div>
  );

  if (bare) return inner;
  return (
    <div className="min-h-[100vh] w-full bg-neutral-50 font-sans flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <Card>{inner}</Card>
      </div>
    </div>
  );
}
