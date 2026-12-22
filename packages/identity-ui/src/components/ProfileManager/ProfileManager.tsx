import React, { useContext, useEffect, useState } from 'react';
import { useProfile, IdentityContext } from '@wegooli/identity-react';
import type { AuthLocale } from '@wegooli/identity-types';
import { Button } from '../../primitives/Button';
import { Input } from '../../primitives/Input';
import { describeError, errorCode, useAuthLabels } from '../../i18n';
import { PASSWORD_MIN_LENGTH } from '../../password-rules';
import type { AuthLabels, PartialAuthLabels } from '../../i18n/types';

export type ProfileSection = 'displayName' | 'email' | 'phone' | 'username' | 'password';

export interface ProfileManagerProps {
  /** Tailwind className for the outer container. */
  className?: string;
  /**
   * 보여 줄 칸과 차례. 기본은 넷 다 — 앱이 비밀번호 로그인을 받으면
   * (`authPolicy.allowPassword`) 맨 끝에 `'password'` 가 붙는다. 정책은
   * IdentityProvider 가 처음 그릴 때 발급키로 받아 오므로, 받아 오기 전 잠깐은
   * 비밀번호 칸이 없다. 제공자 밖에서 그리면 늘 없다 — 그때는 `sections` 로
   * 넘긴다. 「내 정보」에서 휴대폰 번호 등록만 받고 싶은 앱은 `['phone']` 을 넘긴다.
   */
  sections?: ProfileSection[];
  locale?: AuthLocale;
  labels?: PartialAuthLabels;
  /**
   * 번호 등록 · 변경과 비밀번호 정하기는 로그인한 지 10분 안에만 된다(서버 규칙). 그보다 오래된
   * 화면에서 시도하면 `reauth_required` 가 온다. 이 함수를 주면 오류 옆에
   * 「다시 로그인」 버튼이 생긴다. 보통 로그아웃 뒤 로그인 화면으로 보낸다.
   */
  onReauthRequired?: () => void;
}

const ALL_SECTIONS: ProfileSection[] = ['displayName', 'email', 'phone', 'username'];
const RESEND_SECONDS = 60;

/**
 * End-user profile management. Drop into a tenant app's "Account settings"
 * page. Lets the user view + change their email, phone, username, and display
 * name. Verification codes go through the same OTP path as sign-in (email →
 * SMTP, phone → SMSSender).
 */
export function ProfileManager({
  className,
  sections: sectionsProp,
  locale,
  labels,
  onReauthRequired,
}: ProfileManagerProps): React.ReactElement {
  const L = useAuthLabels(locale, labels);
  // 제공자 밖에서도 그려질 수 있어 useIdentityContext(없으면 던진다) 대신 직접 읽는다.
  const allowPassword = Boolean(useContext(IdentityContext)?.authPolicy?.allowPassword);
  const sections = sectionsProp ?? (allowPassword ? [...ALL_SECTIONS, 'password' as const] : ALL_SECTIONS);
  const {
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
  } = useProfile();

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!profile) {
    return (
      <div className={className}>
        {error ? (
          <p className="text-sm text-red-600">{describeError(error, L)}</p>
        ) : (
          <p className="text-sm text-neutral-500">Loading…</p>
        )}
      </div>
    );
  }

  return (
    <div className={`space-y-6 ${className ?? ''}`}>
      {error && (
        <div
          role="alert"
          data-error-code={errorCode(error)}
          className="p-3 bg-red-50 text-red-700 rounded-md text-sm border border-red-100 flex items-center gap-3"
        >
          <span className="flex-1">{describeError(error, L)}</span>
          {errorCode(error) === 'reauth_required' && onReauthRequired && (
            <button type="button" onClick={onReauthRequired} className="text-sm font-medium underline">
              {L.common.reauthAction}
            </button>
          )}
        </div>
      )}

      {sections.map((section) => {
        switch (section) {
          case 'displayName':
            return (
              <DisplayNameSection
                key={section}
                currentValue={profile.displayName}
                onSave={setDisplayName}
                loading={isLoading}
              />
            );
          case 'email':
            return (
              <EmailSection
                key={section}
                currentValue={profile.email}
                onStart={startEmailChange}
                onConfirm={confirmEmailChange}
                onRemove={() => removeIdentifier('email')}
                loading={isLoading}
              />
            );
          case 'phone':
            return (
              <PhoneSection
                key={section}
                labels={L}
                currentValue={profile.phoneNumber}
                onStart={startPhoneChange}
                onConfirm={confirmPhoneChange}
                onRemove={() => removeIdentifier('phone')}
                loading={isLoading}
              />
            );
          case 'username':
            return (
              <UsernameSection
                key={section}
                currentValue={profile.username}
                onSave={setUsername}
                onRemove={() => removeIdentifier('username')}
                loading={isLoading}
              />
            );
          case 'password':
            return (
              <PasswordSection
                key={section}
                labels={L}
                hasPassword={Boolean(profile.hasPassword)}
                onSave={setPassword}
                onRemove={removePassword}
                loading={isLoading}
              />
            );
          default:
            return null;
        }
      })}
    </div>
  );
}

// ── Sub-sections ────────────────────────────────────────────────────────────

function DisplayNameSection({
  currentValue,
  onSave,
  loading,
}: {
  currentValue: string;
  onSave: (v: string) => Promise<void>;
  loading: boolean;
}): React.ReactElement {
  const [value, setValue] = useState(currentValue);
  useEffect(() => setValue(currentValue), [currentValue]);
  const dirty = value !== currentValue;

  return (
    <Section title="Display name" description="다른 사용자에게 보일 이름입니다.">
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="홍길동" />
        </div>
        <Button onClick={() => void onSave(value)} disabled={!dirty || loading} loading={loading}>
          Save
        </Button>
      </div>
    </Section>
  );
}

function EmailSection({
  currentValue,
  onStart,
  onConfirm,
  onRemove,
  loading,
}: {
  currentValue: string;
  onStart: (v: string) => Promise<void>;
  onConfirm: (v: string, code: string) => Promise<void>;
  onRemove: () => Promise<void>;
  loading: boolean;
}): React.ReactElement {
  return (
    <ChangeWithVerificationSection
      title="Email"
      description="새 이메일로 6자리 인증 코드를 발송합니다."
      placeholder="you@example.com"
      type="email"
      currentValue={currentValue}
      onStart={onStart}
      onConfirm={onConfirm}
      onRemove={onRemove}
      loading={loading}
    />
  );
}

function PhoneSection({
  labels,
  currentValue,
  onStart,
  onConfirm,
  onRemove,
  loading,
}: {
  labels: AuthLabels;
  currentValue: string;
  onStart: (v: string) => Promise<void>;
  onConfirm: (v: string, code: string) => Promise<void>;
  onRemove: () => Promise<void>;
  loading: boolean;
}): React.ReactElement {
  return (
    <ChangeWithVerificationSection
      title="휴대폰 번호"
      description="문자로 받은 코드로 번호를 확인합니다. 확인을 마치면 다른 기기의 로그인은 끊깁니다."
      placeholder={labels.common.phonePlaceholder}
      type="tel"
      currentValue={currentValue}
      onStart={onStart}
      onConfirm={onConfirm}
      onRemove={onRemove}
      loading={loading}
      resend={{ seconds: RESEND_SECONDS, label: labels.common.resendCode, waiting: labels.common.resendIn }}
    />
  );
}

/**
 * 한국 휴대폰 번호는 저장된 국제 형식(+821012345678) 대신 늘 보던 모양(010-1234-5678)으로 보여 준다.
 * 그 밖의 번호는 저장된 그대로 둔다.
 */
export function displayPhone(v: string): string {
  const m = /^\+82(1\d)(\d{3,4})(\d{4})$/.exec(v);
  return m ? `0${m[1]}-${m[2]}-${m[3]}` : v;
}

function ChangeWithVerificationSection({
  title,
  description,
  placeholder,
  type,
  currentValue,
  onStart,
  onConfirm,
  onRemove,
  loading,
  resend,
}: {
  title: string;
  description: string;
  placeholder: string;
  type: 'email' | 'tel';
  currentValue: string;
  onStart: (v: string) => Promise<void>;
  onConfirm: (v: string, code: string) => Promise<void>;
  onRemove: () => Promise<void>;
  loading: boolean;
  /** 코드 다시 받기. 주면 확인 단계에 버튼이 생기고 seconds 동안 잠긴다. */
  resend?: { seconds: number; label: string; waiting: (seconds: number) => string };
}): React.ReactElement {
  const [step, setStep] = useState<'idle' | 'verify'>('idle');
  const [pendingValue, setPendingValue] = useState('');
  const [code, setCode] = useState('');
  const [readyAt, setReadyAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (step !== 'verify' || !resend) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [step, resend]);
  const wait = Math.max(0, Math.ceil((readyAt - now) / 1000));

  const send = async () => {
    try {
      await onStart(pendingValue);
      if (resend) setReadyAt(Date.now() + resend.seconds * 1000);
    } catch (err) {
      const retry = (err as { retryAfter?: number }).retryAfter;
      if (typeof retry === 'number') setReadyAt(Date.now() + retry * 1000);
      throw err;
    } finally {
      setNow(Date.now());
    }
  };

  const start = async () => {
    if (!pendingValue) return;
    await send();
    setStep('verify');
  };
  const confirm = async () => {
    await onConfirm(pendingValue, code);
    setStep('idle');
    setPendingValue('');
    setCode('');
  };
  const remove = async () => {
    if (!confirm_(`현재 등록된 ${title.toLowerCase()}을(를) 제거하시겠습니까?`)) return;
    await onRemove();
  };

  return (
    <Section title={title} description={description}>
      {currentValue && (
        <div className="flex items-center gap-2 mb-3">
          <code className="text-sm bg-neutral-100 px-2 py-1 rounded flex-1 truncate">{type === 'tel' ? displayPhone(currentValue) : currentValue}</code>
          <button
            type="button"
            onClick={() => void remove()}
            className="text-xs text-red-600 hover:text-red-800"
          >
            제거
          </button>
        </div>
      )}

      {step === 'idle' ? (
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Input
              type={type}
              value={pendingValue}
              onChange={(e) => setPendingValue(e.target.value)}
              placeholder={placeholder}
            />
          </div>
          <Button onClick={() => void start()} disabled={!pendingValue || loading} loading={loading}>
            {currentValue ? '바꾸기' : '등록'}
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-neutral-500">
            {pendingValue} 로 발송된 6자리 코드를 입력하세요.
          </p>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                inputMode="numeric"
              />
            </div>
            <Button onClick={() => void confirm()} disabled={code.length !== 6 || loading} loading={loading}>
              Verify
            </Button>
          </div>
          {resend && (
            <button
              type="button"
              onClick={() => void send().catch(() => undefined)}
              disabled={wait > 0 || loading}
              className="block text-xs text-neutral-600 hover:text-neutral-900 disabled:text-neutral-400"
            >
              {wait > 0 ? resend.waiting(wait) : resend.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setStep('idle');
              setCode('');
            }}
            className="text-xs text-neutral-500 hover:text-neutral-700"
          >
            Cancel
          </button>
        </div>
      )}
    </Section>
  );
}

// `confirm` shadows the global; alias to avoid the lint warning when used inline.
function confirm_(msg: string): boolean {
  if (typeof window === 'undefined') return true;
  return window.confirm(msg);
}

function UsernameSection({
  currentValue,
  onSave,
  onRemove,
  loading,
}: {
  currentValue: string;
  onSave: (v: string) => Promise<void>;
  onRemove: () => Promise<void>;
  loading: boolean;
}): React.ReactElement {
  const [value, setValue] = useState(currentValue);
  useEffect(() => setValue(currentValue), [currentValue]);
  const dirty = value !== currentValue && value.length >= 3;

  return (
    <Section title="Username" description="3–32자, 영문/숫자/_/./- 허용. 검증 단계 없이 바로 저장됩니다.">
      {currentValue && (
        <div className="flex items-center gap-2 mb-3">
          <code className="text-sm bg-neutral-100 px-2 py-1 rounded flex-1 truncate">{currentValue}</code>
          <button
            type="button"
            onClick={() => {
              if (confirm_('현재 username을 제거하시겠습니까?')) void onRemove();
            }}
            className="text-xs text-red-600 hover:text-red-800"
          >
            제거
          </button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="my_username" />
        </div>
        <Button onClick={() => void onSave(value)} disabled={!dirty || loading} loading={loading}>
          {currentValue ? '바꾸기' : '등록'}
        </Button>
      </div>
    </Section>
  );
}

function PasswordSection({
  labels: L,
  hasPassword,
  onSave,
  onRemove,
  loading,
}: {
  labels: AuthLabels;
  hasPassword: boolean;
  onSave: (newPassword: string, currentPassword?: string) => Promise<void>;
  onRemove: () => Promise<void>;
  loading: boolean;
}): React.ReactElement {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reset = () => {
    setOpen(false);
    setCurrent('');
    setNext('');
    setConfirm('');
    setLocalError(null);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next.length < PASSWORD_MIN_LENGTH) {
      setLocalError(L.password.tooShort(PASSWORD_MIN_LENGTH));
      return;
    }
    if (next !== confirm) {
      setLocalError(L.password.mismatch);
      return;
    }
    setLocalError(null);
    try {
      await onSave(next, hasPassword && current ? current : undefined);
    } catch {
      // 위의 배너가 오류를 보여 준다(다시 로그인이 필요하면 버튼도).
      return;
    }
    reset();
    setNotice(L.password.saved);
  };

  const remove = async () => {
    if (!confirm_(L.password.removeConfirm)) return;
    try {
      await onRemove();
    } catch {
      return;
    }
    reset();
    setNotice(L.password.removed);
  };

  return (
    <Section
      title={L.password.sectionTitle}
      description={hasPassword ? L.password.sectionDescriptionSet : L.password.sectionDescriptionNone}
    >
      {notice && (
        <p role="status" className="text-xs text-green-700">
          {notice}
        </p>
      )}
      {!open ? (
        <div className="flex items-center gap-2">
          <Button
            onClick={() => {
              setNotice(null);
              setOpen(true);
            }}
            disabled={loading}
          >
            {hasPassword ? L.password.changeAction : L.password.setAction}
          </Button>
          {hasPassword && (
            <button
              type="button"
              onClick={() => void remove()}
              disabled={loading}
              className="text-xs text-red-600 hover:text-red-800"
            >
              {L.password.removeAction}
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={(e) => void save(e)} className="space-y-3" noValidate>
          {hasPassword && (
            <div className="space-y-1">
              <Input
                label={L.password.currentPasswordLabel}
                type="password"
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
              <p className="text-xs text-neutral-500">{L.password.currentPasswordHint}</p>
            </div>
          )}
          <div className="space-y-1">
            <Input
              label={L.password.newPasswordLabel}
              type="password"
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
            <p
              aria-live="polite"
              className={`text-xs ${next.length >= PASSWORD_MIN_LENGTH ? 'text-green-700' : 'text-neutral-500'}`}
            >
              {L.password.lengthHint(next.length, PASSWORD_MIN_LENGTH)}
            </p>
          </div>
          <Input
            label={L.password.confirmPasswordLabel}
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          {localError && (
            <p role="alert" data-error-code="client_validation" className="text-xs text-red-600">
              {localError}
            </p>
          )}
          <div className="flex items-center gap-2">
            <Button type="submit" disabled={!next || !confirm || loading} loading={loading}>
              {L.password.save}
            </Button>
            <button type="button" onClick={reset} className="text-xs text-neutral-500 hover:text-neutral-700">
              {L.password.cancel}
            </button>
          </div>
        </form>
      )}
    </Section>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <section className="space-y-2">
      <div>
        <h3 className="text-sm font-medium text-neutral-900">{title}</h3>
        <p className="text-xs text-neutral-500 mt-0.5">{description}</p>
      </div>
      {children}
    </section>
  );
}

