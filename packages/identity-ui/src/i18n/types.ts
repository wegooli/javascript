import type React from 'react';
import type { AuthLocale } from '@wegooli/identity-types';

export type { AuthLocale };

/**
 * 화면에 나오는 모든 문구.
 *
 * 규칙 두 가지를 지킨다 (핸드오프 20- 문서 §1):
 *
 *  - **문장을 이어 붙여 만들지 않는다.** 값이 문장 가운데 들어가야 하면 그
 *    문장 전체를 하나의 함수로 둔다. `'총 ' + n + '개'` 처럼 조각을 이으면
 *    어순이 다른 언어에서 문장이 무너진다.
 *  - **문구는 한곳에 모은다.** 컴포넌트 안에 하드코딩된 문자열을 두지 않는다.
 *
 * 값이 들어가는 자리는 `React.ReactNode` 를 받는다. 이메일 주소처럼 강조해서
 * 보여 줄 것이 있어서인데, 강조를 어떻게 할지(굵게·색)는 컴포넌트가 정하고
 * 사전은 그 자리가 문장 어디에 오는지만 정한다.
 */
export interface AuthLabels {
  common: CommonLabels;
  signIn: SignInLabels;
  signUp: SignUpLabels;
  mfa: MFALabels;
  password: PasswordLabels;
  phoneEnrollment: PhoneEnrollmentLabels;
  errors: AuthErrorLabels;
}

export interface CommonLabels {
  /** 위쪽 방법들과 이메일 입력 사이의 구분선 글자. */
  divider: string;
  emailLabel: string;
  emailPlaceholder: string;
  phoneLabel: string;
  /**
   * 서버가 `010-1234-5678` · `01012345678` · `+82 10 1234 5678` 을 모두
   * 같은 번호로 받는다(국내 휴대폰만). 예시는 사람이 늘 쓰는 모양으로 둔다.
   */
  phonePlaceholder: string;
  emailTab: string;
  phoneTab: string;
  submit: string;
  otpLabel: string;
  otpPlaceholder: string;
  verifyOtp: string;
  /** 코드를 보낸 뒤의 안내. 받는 곳이 이메일일 때와 전화일 때를 나눈다. */
  otpSentToEmail: (target: React.ReactNode) => React.ReactNode;
  otpSentToPhone: (target: React.ReactNode) => React.ReactNode;
  /** 코드를 다시 보내는 버튼과, 기다리는 동안의 글자. 서버는 같은 번호에 1분에 한 번만 보낸다. */
  resendCode: string;
  resendIn: (seconds: number) => string;
  /** 「다시 로그인해야 합니다」 오류 옆에 붙는 버튼. 앱이 onReauthRequired 를 줄 때만 보인다. */
  reauthAction: string;
  /** 코드 입력 화면에서 주소/번호를 다시 넣으러 돌아가는 버튼. */
  restartEmail: string;
  restartPhone: string;
  /** 지난번에 쓴 방법 표시. */
  lastUsed: string;
}

export interface SignInLabels {
  title: string;
  /** 브라우저를 닫아도 로그인을 남길지 고르는 체크박스. */
  keepSignedIn: string;
  passkey: string;
  /** 소셜 로그인 버튼. 제공자 이름이 들어간다. */
  continueWithProvider: (providerName: string) => string;
  magicLinkSubmit: string;
  switchToMagicLink: string;
  switchToOtp: string;
  magicLinkSent: (target: React.ReactNode) => React.ReactNode;
  magicLinkNote: string;
  magicLinkUseAnother: string;
  /** Switches the sent panel to the code form, for a mail read on another device. */
  magicLinkEnterCode: string;
  /** Shown when a sign-in link came back to a browser that did not ask for it. */
  linkOpenedElsewhere: string;
}

export interface SignUpLabels {
  title: string;
  passkey: string;
  /**
   * 가입 화면의 소셜 버튼. 로그인 쪽과 따로 두는 이유는 한국어에서
   * "로그인"과 "가입"이 다른 낱말이기 때문이다 — 영어 `Continue with …` 는
   * 양쪽에 다 쓸 수 있어서 한 벌로 써도 티가 안 났다.
   */
  continueWithProvider: (providerName: string) => string;
}

export interface MFALabels {
  title: string;
  /** 로그인 중인 계정을 알 수 있을 때만 target 이 들어온다. */
  prompt: (target: React.ReactNode | null) => React.ReactNode;
  codeLabel: string;
  submit: string;
  /** 인증 앱 등록(MFAEnroll). 로그인 중 「등록이 필요한」 세션에도 나온다. */
  enrollTitle: string;
  enrollDescription: string;
  enrollQrAlt: string;
  enrollManualKey: string;
  /** QR 을 그리지 못했을 때, 휴대폰에서 바로 인증 앱을 여는 링크. */
  enrollOpenInApp: string;
  enrollScanned: string;
  enrollCodeLabel: string;
  enrollDeviceLabel: string;
  enrollDevicePlaceholder: string;
  enrollSubmit: string;
  enrollDone: string;
}

/** 비밀번호 로그인 · 임시 비밀번호 · 새 비밀번호 · 내 정보의 비밀번호 칸. */
export interface PasswordLabels {
  passwordLabel: string;
  /** 이메일 탭인데 사용자 이름으로도 들어올 수 있는 앱의 아이디 칸. */
  identifierLabel: string;
  /** 아이디 칸 아래의 전환 버튼. 코드 로그인 ↔ 비밀번호 로그인. */
  switchToPassword: string;
  switchToCode: string;
  submit: string;
  forgotLink: string;
  forgotTitle: string;
  forgotDescription: string;
  /** 임시 비밀번호를 받을 곳 고르기. */
  channelLabel: string;
  channelEmail: string;
  channelSms: string;
  forgotSubmit: string;
  forgotBack: string;
  /**
   * 임시 비밀번호를 요청한 뒤의 안내. 서버는 계정이 있든 없든 같은 답을
   * 주므로 「보냈습니다」라고 단정하지 않는다.
   */
  temporarySent: string;
  /** 임시 비밀번호로 들어온 뒤 새 비밀번호를 정하는 화면. */
  changeTitle: string;
  changeDescription: string;
  /** 가입 직후 비밀번호를 정하는 화면. */
  setupTitle: string;
  setupDescription: string;
  newPasswordLabel: string;
  confirmPasswordLabel: string;
  currentPasswordLabel: string;
  /** 내 정보에서 바꿀 때 지금 비밀번호 칸 아래 안내. */
  currentPasswordHint: string;
  /** 입력하는 동안 보이는 길이 안내. count 는 지금 넣은 글자 수. */
  lengthHint: (count: number, min: number) => string;
  tooShort: (min: number) => string;
  mismatch: string;
  save: string;
  skip: string;
  cancel: string;
  /** 내 정보의 비밀번호 칸. */
  sectionTitle: string;
  sectionDescriptionNone: string;
  sectionDescriptionSet: string;
  setAction: string;
  changeAction: string;
  removeAction: string;
  removeConfirm: string;
  saved: string;
  removed: string;
}

/**
 * 번호 등록 링크(PhoneEnrollment). 관리자가 준 한 번짜리 링크로 들어온
 * 사람이 자기 휴대폰 번호를 등록한다. 번호 칸 · 코드 칸 · 다시 받기 글자는
 * `common` 의 것을 같이 쓴다.
 */
export interface PhoneEnrollmentLabels {
  title: string;
  /** 링크를 확인하는 동안. */
  checking: string;
  /**
   * 링크를 연 사람에게 어느 계정인지 알려 주는 첫 문장. 가린 이메일
   * (`a***@example.com`)을 알 수 있을 때만 target 이 들어온다.
   */
  intro: (target: React.ReactNode | null) => React.ReactNode;
  /** 링크 확인이 실패했을 때(쓸 수 없는 링크 말고) 다시 묻는 버튼. */
  retry: string;
  sendCode: string;
  /** 코드를 보낸 뒤의 안내. 링크가 가리키는 계정의 번호 등록이라 「보냈습니다」라고 말해도 된다. */
  codeSent: (target: React.ReactNode) => React.ReactNode;
  submit: string;
  /** 등록을 마쳤고 이동할 곳이 없을 때. */
  done: string;
  /**
   * 번호는 등록됐지만 이 화면에서 로그인을 마칠 수 없을 때(2단계 인증 중에
   * 새로 고쳤는데 세션이 없거나, 서버가 2단계 인증 여부를 확인하지 못했을 때).
   */
  registered: string;
  /**
   * 이 화면에서만 쓰는 오류 문장. 로그인 화면의 문장은 「이메일로 로그인하라」고
   * 하는데, 이 화면에 오는 사람은 그럴 수 없는 경우가 많다.
   * 쓸 수 없는 링크 문장은 `errors.byCode.enrollment_invalid` 를 쓴다.
   */
  smsUnavailable: string;
  methodDisabled: string;
}

export interface AuthErrorLabels {
  /** 모르는 오류일 때 보여 줄 문장. 서버 원문을 사람에게 보이지 않는다. */
  fallback: string;
  /** 오류 코드 → 사람이 읽을 문장. */
  byCode: Record<string, string>;
  /**
   * 너무 자주 눌렀을 때. 서버가 "몇 초 뒤"를 알려 주므로 문장 안에 넣는다.
   * 초를 분으로 바꿔 읽는 방식이 언어마다 다르니 사전이 직접 만든다.
   */
  rateLimited: (retryAfterSeconds?: number) => string;
}

/** `labels` prop 으로 넘길 수 있는 부분 덮어쓰기. */
export type PartialAuthLabels = {
  [K in keyof AuthLabels]?: K extends 'errors'
    ? Partial<Omit<AuthErrorLabels, 'byCode'>> & { byCode?: Record<string, string> }
    : Partial<AuthLabels[K]>;
};

/** 문구를 받는 컴포넌트가 공통으로 갖는 prop. */
export interface LocalizableProps {
  /**
   * 화면 언어. 넘기지 않으면 앱 설정(`authPolicy.branding.locale`)을 따르고,
   * 그것도 없으면 한국어다.
   */
  locale?: AuthLocale;
  /**
   * 문구 일부만 바꾸고 싶을 때. 여기 넣은 것이 `locale` 보다 우선한다.
   * 넘기지 않은 문구는 `locale` 의 것을 그대로 쓴다.
   */
  labels?: PartialAuthLabels;
}
