import React from 'react';
import { MFAChallenge } from '../MFAChallenge/MFAChallenge';
import { MFAEnroll } from '../MFAEnroll/MFAEnroll';
import type { LocalizableProps } from '../../i18n/types';

/**
 * 1단계(코드 · 비밀번호)는 맞았지만 2단계 인증이 남은 세션의 다음 화면.
 * `challenge` 는 등록해 둔 인증 앱 확인, `enroll` 은 인증 앱 등록이다 —
 * 등록을 기다리는 세션에 확인 화면을 주면 넣을 코드가 없어 갇힌다.
 * SignIn 과 SignUp 이 같이 쓴다.
 */
export function MfaStep({
  kind,
  onSuccess,
  locale,
  labels,
}: LocalizableProps & { kind: 'challenge' | 'enroll'; onSuccess?: () => void }): React.ReactElement {
  return kind === 'enroll' ? (
    <MFAEnroll bare onSuccess={onSuccess} locale={locale} labels={labels} />
  ) : (
    <MFAChallenge bare onSuccess={onSuccess} locale={locale} labels={labels} />
  );
}
