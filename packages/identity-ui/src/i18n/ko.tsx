import type { AuthLabels } from './types';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../password-rules';

/**
 * 한국어 문구 — 이 화면들의 기본값.
 *
 * 읽는 사람은 개발자가 아니라 앱을 쓰는 사람(임대인·세입자)이다. 그래서
 * `publishable_key` 같은 코드 이름은 이 화면에 나오지 않고, 오류도 "무엇을
 * 하면 되는지"로 끝난다.
 *
 * 조사(로/으로)는 앞말에 따라 달라진다. 값이 들어가는 문장은 조사가 값에
 * 바로 붙지 않도록 짰다 — `{이메일} 주소로` 처럼 고정된 낱말 뒤에 붙인다.
 * 그러면 어떤 값이 와도 문장이 어색해지지 않는다.
 */
export const ko: AuthLabels = {
  common: {
    divider: '또는',
    emailLabel: '이메일 주소',
    emailPlaceholder: 'you@example.com',
    phoneLabel: '휴대폰 번호',
    phonePlaceholder: '010-1234-5678',
    emailTab: '이메일',
    phoneTab: '휴대폰',
    submit: '계속',
    otpLabel: '일회용 코드',
    otpPlaceholder: '123456',
    verifyOtp: '확인',
    otpSentToEmail: (target) => <>{target} 주소로 보낸 일회용 코드를 넣어 주세요.</>,
    // 서버는 등록되지 않은 번호에도 같은 답을 준다(누가 가입했는지 드러내지
    // 않으려고). 그래서 「보냈습니다」라고 단정하지 않는다.
    otpSentToPhone: (target) => (
      <>
        {target} 번호가 등록돼 있다면 문자로 코드를 보냈습니다. 문자가 오지 않으면 이메일로 로그인하거나 관리자에게
        문의해 주세요.
      </>
    ),
    resendCode: '코드 다시 받기',
    reauthAction: '다시 로그인',
    resendIn: (seconds) => `${seconds}초 뒤에 다시 받을 수 있습니다`,
    restartEmail: '이메일 주소 다시 넣기',
    restartPhone: '휴대폰 번호 다시 넣기',
    lastUsed: '지난번에 사용',
  },

  signIn: {
    title: '로그인',
    keepSignedIn: '로그인 상태 유지',
    passkey: '패스키로 로그인',
    continueWithProvider: (name) => `${name} 계정으로 로그인`,
    magicLinkSubmit: '로그인 링크 받기',
    switchToMagicLink: '대신 로그인 링크를 메일로 받기 →',
    switchToOtp: '← 대신 일회용 코드로 받기',
    magicLinkSent: (target) => <>{target} 주소로 로그인 링크를 보냈습니다. 메일함을 확인해 주세요.</>,
    magicLinkNote: '링크는 15분이 지나면 쓸 수 없고, 한 번만 쓸 수 있습니다.',
    magicLinkUseAnother: '다른 주소로 다시 보내기',
    magicLinkEnterCode: '다른 기기에서 메일을 보고 있다면 — 메일 속 코드 입력',
    linkOpenedElsewhere:
      '로그인 링크는 요청한 브라우저에서만 열립니다. 로그인을 요청한 화면에 메일 속 코드를 입력하거나, 여기서 다시 로그인하세요.',
  },

  signUp: {
    title: '계정 만들기',
    passkey: '패스키로 가입',
    continueWithProvider: (name) => `${name} 계정으로 가입`,
  },

  mfa: {
    title: '2단계 인증',
    prompt: (target) =>
      target ? (
        <>{target} 계정으로 로그인합니다. 인증 앱에 뜬 여섯 자리 숫자를 넣어 주세요.</>
      ) : (
        <>로그인을 마치려면 인증 앱에 뜬 여섯 자리 숫자를 넣어 주세요.</>
      ),
    codeLabel: '인증 코드',
    submit: '확인',
    enrollTitle: '2단계 인증 설정',
    enrollDescription:
      '인증 앱(Google Authenticator, 1Password 등)으로 QR 코드를 찍은 뒤, 앱에 뜬 여섯 자리 숫자를 넣어 주세요.',
    enrollQrAlt: '인증 앱에 등록할 QR 코드',
    enrollManualKey: 'QR 코드를 찍을 수 없으면 이 키를 인증 앱에 직접 넣어 주세요.',
    enrollOpenInApp: '이 기기의 인증 앱에서 열기',
    enrollScanned: '등록했습니다',
    enrollCodeLabel: '인증 코드',
    enrollDeviceLabel: '기기 이름 (선택)',
    enrollDevicePlaceholder: '회사 휴대폰',
    enrollSubmit: '확인',
    enrollDone: '2단계 인증을 켰습니다.',
  },

  password: {
    passwordLabel: '비밀번호',
    identifierLabel: '이메일 또는 아이디',
    switchToPassword: '비밀번호로 로그인',
    switchToCode: '코드로 받기',
    submit: '로그인',
    forgotLink: '비밀번호를 잊으셨나요?',
    forgotTitle: '임시 비밀번호 받기',
    forgotDescription: '계정에 등록된 이메일이나 휴대폰으로 임시 비밀번호를 보내 드립니다.',
    channelLabel: '받을 곳',
    channelEmail: '이메일',
    channelSms: '문자',
    forgotSubmit: '임시 비밀번호 보내기',
    forgotBack: '비밀번호 넣기로 돌아가기',
    temporarySent:
      '등록된 계정이라면 임시 비밀번호를 보냈습니다. 30분 안에 그것으로 로그인한 뒤 새 비밀번호를 정해 주세요.',
    changeTitle: '새 비밀번호 정하기',
    changeDescription: '임시 비밀번호로 로그인했습니다. 계속하려면 새 비밀번호를 정해 주세요.',
    setupTitle: '비밀번호 정하기',
    setupDescription: '다음부터 이 비밀번호로도 로그인할 수 있습니다.',
    newPasswordLabel: '새 비밀번호',
    confirmPasswordLabel: '새 비밀번호 확인',
    currentPasswordLabel: '지금 비밀번호',
    currentPasswordHint: '로그인한 지 10분이 안 됐다면 비워 둬도 됩니다.',
    lengthHint: (count, min) => `${min}자 이상 넣어 주세요. 지금 ${count}자입니다.`,
    tooShort: (min) => `비밀번호는 ${min}자 이상이어야 합니다.`,
    mismatch: '두 비밀번호가 서로 다릅니다. 같은 비밀번호를 한 번 더 넣어 주세요.',
    save: '비밀번호 저장',
    skip: '건너뛰기',
    cancel: '취소',
    sectionTitle: '비밀번호',
    sectionDescriptionNone: '비밀번호를 정하면 코드를 받지 않고도 로그인할 수 있습니다.',
    sectionDescriptionSet: '비밀번호를 바꾸면 다른 기기의 로그인은 모두 끝납니다.',
    setAction: '비밀번호 설정',
    changeAction: '비밀번호 바꾸기',
    removeAction: '비밀번호 지우기',
    removeConfirm: '비밀번호를 지울까요? 이메일이나 문자 코드로는 계속 로그인할 수 있습니다.',
    saved: '비밀번호를 저장했습니다.',
    removed: '비밀번호를 지웠습니다.',
  },

  phoneEnrollment: {
    title: '휴대폰 번호 등록',
    checking: '링크를 확인하고 있습니다…',
    intro: (target) =>
      target ? (
        <>{target} 계정에 휴대폰 번호를 등록합니다.</>
      ) : (
        <>관리자가 보낸 링크로 계정에 휴대폰 번호를 등록합니다.</>
      ),
    retry: '다시 시도',
    sendCode: '확인 코드 받기',
    codeSent: (target) => <>{target} 번호로 보낸 여섯 자리 코드를 넣어 주세요.</>,
    submit: '번호 등록',
    done: '휴대폰 번호를 등록했습니다. 다음부터 이 번호로 문자 코드를 받아 로그인할 수 있습니다.',
    registered: '휴대폰 번호가 등록됐습니다. 로그인해 주세요.',
    smsUnavailable: '지금은 문자를 보낼 수 없습니다. 잠시 뒤 다시 시도하거나 관리자에게 문의해 주세요.',
    methodDisabled: '이 앱에서는 지금 휴대폰 번호를 등록할 수 없습니다. 관리자에게 문의해 주세요.',
  },

  errors: {
    fallback: '문제가 생겼습니다. 잠시 뒤에 다시 시도해 주세요.',
    rateLimited: (seconds) => {
      if (!seconds || seconds < 1) return '너무 자주 시도했습니다. 잠시 뒤에 다시 시도해 주세요.';
      if (seconds < 60) return `너무 자주 시도했습니다. ${seconds}초 뒤에 다시 시도해 주세요.`;
      const minutes = Math.ceil(seconds / 60);
      if (minutes < 60) return `너무 자주 시도했습니다. ${minutes}분 뒤에 다시 시도해 주세요.`;
      return `너무 자주 시도했습니다. ${Math.ceil(minutes / 60)}시간 뒤에 다시 시도해 주세요.`;
    },
    byCode: {
      // 사람이 고칠 수 있는 것
      account_not_found: '등록된 계정이 없습니다. 가입하기에서 새 계정을 만드세요.',
      account_exists: '이미 계정이 있습니다. 로그인하세요.',
      invalid_email: '이메일 주소 형식이 맞지 않습니다. 다시 확인해 주세요.',
      invalid_phone: '휴대폰 번호를 010-1234-5678 처럼 넣어 주세요. 국내 휴대폰 번호만 받습니다.',
      phone_in_use: '이 번호는 다른 계정에 등록돼 있습니다. 관리자에게 문의해 주세요.',
      reauth_required: '로그인한 지 10분이 지났습니다. 보안을 위해 다시 로그인한 뒤 진행해 주세요.',
      invalid_body: '넣은 내용을 다시 확인해 주세요.',
      verify_failed: '코드가 맞지 않거나 시간이 지났습니다. 코드를 다시 받아 주세요.',
      unauthorized: '로그인 정보가 맞지 않습니다. 다시 시도해 주세요.',

      // 비밀번호 — 틀린 이유(없는 계정 · 틀린 비밀번호 · 너무 많이 틀림)는 서버가
      // 일부러 나누지 않는다. 나누면 누가 가입했는지 드러난다.
      invalid_credentials: '아이디 또는 비밀번호가 맞지 않습니다.',
      password_too_short: `비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상이어야 합니다.`,
      password_too_long: `비밀번호는 ${PASSWORD_MAX_LENGTH}자까지 넣을 수 있습니다.`,
      password_too_common: '너무 흔한 비밀번호입니다. 남이 짐작하기 어려운 것으로 정해 주세요.',
      password_same_as_account: '이메일 주소와 같은 비밀번호는 쓸 수 없습니다. 다른 것으로 정해 주세요.',
      current_password_invalid: '지금 비밀번호가 맞지 않습니다. 다시 확인해 주세요.',
      password_change_required: '새 비밀번호를 먼저 정해 주세요.',
      mfa_required: '2단계 인증을 먼저 마쳐 주세요.',
      last_sign_in_method: '비밀번호가 유일한 로그인 방법이라 지울 수 없습니다. 이메일이나 휴대폰 번호를 먼저 등록해 주세요.',

      // 매직링크 — 한 번 쓰면 끝나는 링크라 "이미 썼다"가 가장 흔하다
      invalid_token: '이 링크는 이미 썼거나 시간이 지났습니다. 링크를 다시 받아 주세요.',
      token_required: '링크가 온전하지 않습니다. 메일에 있는 링크를 다시 눌러 주세요.',
      org_mismatch: '이 링크는 다른 서비스에서 보낸 것입니다. 이 화면에서 다시 로그인해 주세요.',

      // 번호 등록 링크 — 링크가 왜 안 되는지(만료 · 이미 씀 · 회수)는 서버가 나누지 않는다
      enrollment_invalid: '링크가 만료됐거나 이미 쓰였습니다. 관리자에게 새 링크를 요청해 주세요.',
      enrollment_failed:
        '코드가 맞지 않거나 시간이 지났습니다. 코드를 다시 받아 주세요. 계속 안 되면 관리자에게 새 링크를 요청해 주세요.',

      // 패스키
      webauthn_unavailable: '이 브라우저에서는 패스키를 쓸 수 없습니다. 이메일로 로그인해 주세요.',
      passkey_cancelled: '패스키 확인이 취소됐습니다. 다시 시도하거나 이메일로 로그인해 주세요.',
      passkey_not_allowed: '패스키를 쓸 수 없습니다. 이메일로 로그인해 주세요.',
      passkey_duplicate: '이 기기에는 이미 패스키가 등록돼 있습니다.',
      passkey_insecure_context: '보안 연결(https)에서만 패스키를 쓸 수 있습니다.',
      invalid_credential: '패스키를 확인하지 못했습니다. 다시 시도해 주세요.',

      // 기다렸다 다시 하면 되는 것
      send_failed: '보내지 못했습니다. 잠시 뒤에 다시 시도해 주세요.',
      sms_unavailable: '지금은 문자를 보낼 수 없습니다. 이메일로 로그인하거나 잠시 뒤에 다시 시도해 주세요.',
      sms_daily_limit: '오늘 보낼 수 있는 문자를 모두 썼습니다. 이메일로 로그인하거나 관리자에게 문의해 주세요.',
      create_failed: '로그인 링크를 만들지 못했습니다. 잠시 뒤에 다시 시도해 주세요.',
      session_failed: '로그인을 마치지 못했습니다. 잠시 뒤에 다시 시도해 주세요.',
      auth_failed: '로그인을 마치지 못했습니다. 잠시 뒤에 다시 시도해 주세요.',
      begin_failed: '로그인을 시작하지 못했습니다. 잠시 뒤에 다시 시도해 주세요.',
      register_failed: '등록하지 못했습니다. 잠시 뒤에 다시 시도해 주세요.',
      network_error: '연결하지 못했습니다. 인터넷 상태를 확인하고 다시 시도해 주세요.',
      session_expired: '로그인이 풀렸습니다. 다시 로그인해 주세요.',
      password_unavailable: '지금은 비밀번호로 로그인할 수 없습니다. 코드로 로그인하거나 잠시 뒤에 다시 시도해 주세요.',
      password_busy: '사람이 많아 처리하지 못했습니다. 잠시 뒤에 다시 시도해 주세요.',
      mfa_unavailable: '로그인을 마치지 못했습니다. 잠시 뒤에 다시 시도해 주세요.',
      crypto_unavailable: '이 브라우저에서는 로그인을 시작할 수 없습니다. 최신 브라우저에서 다시 시도해 주세요.',

      // 사람이 아니라 앱 설정이 잘못된 것 — 사용자가 할 수 있는 일이 없으므로
      // 무엇을 하라고 하지 않고, 알릴 곳을 알려 준다.
      publishable_key_required: '이 앱의 로그인 설정이 올바르지 않습니다. 서비스 담당자에게 알려 주세요.',
      method_disabled: '이 앱에서는 이 방법으로 로그인할 수 없습니다. 다른 방법을 써 주세요.',
      policy_unavailable: '로그인 설정을 읽지 못했습니다. 잠시 뒤에 다시 시도해 주세요.',
      redirect_not_allowed: '돌아올 주소가 허용돼 있지 않습니다. 서비스 담당자에게 알려 주세요.',
      invalid_session_data: '로그인 과정이 끊겼습니다. 처음부터 다시 시도해 주세요.',
    },
  },
};
