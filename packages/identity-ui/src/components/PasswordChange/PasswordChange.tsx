import React, { useContext, useState } from 'react';
import { usePassword, IdentityContext } from '@wegooli/identity-react';
import { Button } from '../../primitives/Button';
import { Input } from '../../primitives/Input';
import { Card } from '../../primitives/Card';
import { ErrorBanner } from '../../primitives/ErrorBanner';
import { useAuthLabels } from '../../i18n';
import type { LocalizableProps } from '../../i18n/types';

import { PASSWORD_MIN_LENGTH } from '../../password-rules';

export { PASSWORD_MIN_LENGTH };

export interface PasswordChangeProps extends LocalizableProps {
  /** 새 비밀번호를 저장한 뒤 불린다. */
  onSuccess?: () => void;
  /** 저장한 뒤 이동할 주소. 주지 않으면 이동하지 않는다. */
  redirectUrl?: string;
  /** 카드 없이 내용만 그린다. 기본 false. */
  bare?: boolean;
  /**
   * 어떤 상황의 화면인가.
   *  - `temporary`(기본): 임시 비밀번호로 들어와 새 비밀번호를 정해야 한다.
   *  - `sign-up`: 가입 직후 비밀번호를 정한다.
   */
  purpose?: 'temporary' | 'sign-up';
  /** 주면 「건너뛰기」 버튼이 생긴다. 비밀번호가 선택일 때만 넘긴다. */
  onSkip?: () => void;
}

/**
 * 새 비밀번호 정하기. 임시 비밀번호로 들어온 세션은 이것 말고는 할 수 있는
 * 일이 없다 — `<SignIn>` 이 그런 세션을 보면 이 화면을 대신 그린다.
 *
 * 지금 비밀번호는 묻지 않는다. 임시 비밀번호 세션과 막 로그인한(10분 안)
 * 세션은 서버가 지금 비밀번호 없이 받아 준다.
 */
export function PasswordChange({
  onSuccess,
  redirectUrl,
  bare = false,
  purpose = 'temporary',
  onSkip,
  locale,
  labels: labelOverrides,
}: PasswordChangeProps): React.ReactElement {
  const ctx = useContext(IdentityContext);
  const L = useAuthLabels(locale, labelOverrides, ctx?.authPolicy);
  const { setPassword, isLoading, error } = usePassword();
  const [password, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  async function submit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (password.length < PASSWORD_MIN_LENGTH) {
      setLocalError(L.password.tooShort(PASSWORD_MIN_LENGTH));
      return;
    }
    if (password !== confirm) {
      setLocalError(L.password.mismatch);
      return;
    }
    setLocalError(null);
    try {
      await setPassword(password);
    } catch {
      // 훅이 오류를 들고 있고, 아래 배너가 보여 준다.
      return;
    }
    // 잠긴 세션이 풀렸다. IdentityProvider 는 창이 다시 보일 때 /me 를 묻는다.
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('focus'));
      if (redirectUrl) window.location.href = redirectUrl;
    }
    onSuccess?.();
  }

  const isSignUp = purpose === 'sign-up';

  const inner = (
    <form onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">
          {isSignUp ? L.password.setupTitle : L.password.changeTitle}
        </h2>
        <p className="text-sm text-neutral-600 mt-1">
          {isSignUp ? L.password.setupDescription : L.password.changeDescription}
        </p>
      </div>

      {localError ? (
        <div
          role="alert"
          data-error-code="client_validation"
          className="p-3 bg-red-50 text-red-700 rounded-md text-sm border border-red-100"
        >
          {localError}
        </div>
      ) : (
        <ErrorBanner error={error} labels={L} />
      )}

      <div className="space-y-1">
        <Input
          label={L.password.newPasswordLabel}
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPw(e.target.value)}
        />
        <p
          aria-live="polite"
          className={`text-xs ${password.length >= PASSWORD_MIN_LENGTH ? 'text-green-700' : 'text-neutral-500'}`}
        >
          {L.password.lengthHint(password.length, PASSWORD_MIN_LENGTH)}
        </p>
      </div>
      <Input
        label={L.password.confirmPasswordLabel}
        type="password"
        autoComplete="new-password"
        required
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
      />
      <Button type="submit" loading={isLoading} disabled={!password || !confirm} className="w-full">
        {L.password.save}
      </Button>
      {onSkip && (
        <button
          type="button"
          onClick={onSkip}
          disabled={isLoading}
          className="w-full text-sm text-neutral-500 hover:text-neutral-700"
        >
          {L.password.skip}
        </button>
      )}
    </form>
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
