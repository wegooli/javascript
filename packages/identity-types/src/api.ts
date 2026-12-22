import type { User, PlatformUser, Organization, Member, Membership, Role,
  CustomerOrganization,
} from './auth';

export interface ApiResponse<T> {
  data: T;
  error?: string;
}

/**
 * /api/auth/me response.
 * - `userKind` discriminates the active session: 'platform' = dashboard, 'tenant' = end-user.
 * - `memberships` is populated only for `userKind === 'platform'` (multi-org switcher).
 *
 * No `token` field — sessions are HttpOnly-cookie based; browsers send the
 * cookie automatically. Server-to-server callers use Bearer sk_dev_xxx via the
 * admin API instead.
 */
export interface MeResponse {
  userKind: 'platform' | 'tenant' | null;
  user: User | null;
  platformUser: PlatformUser | null;
  /** 이 사람이 속한 워크스페이스(개발사 계정). */
  workspace?: Organization | null;
  /** @deprecated `workspace` 를 쓰세요. 같은 값입니다. */
  organization: Organization | null;
  memberships?: Membership[];
  /**
   * 이 사람이 속한 **고객사** 목록. 앱 사용자에게만 온다.
   *
   * 워크스페이스와 다른 층이다 — 위의 `workspace` 는 이 앱을 만든 회사이고,
   * 이쪽은 이 앱을 쓰는 회사다.
   */
  organizations?: CustomerOrganization[];
  /**
   * 지금 어느 회사 일을 하고 있는가. **null 이 정상이다** — 회사에 안
   * 속했거나, 두 곳에 속했는데 아직 고르지 않았거나. 고르지 않은 상태를
   * "첫 번째 회사" 로 읽으면 아무도 고르지 않은 회사 이름으로 일이 나간다.
   */
  activeOrganization?: CustomerOrganization | null;
  /** TRUE when primary auth succeeded but the user must still complete MFA. */
  mfaPending?: boolean;
  /**
   * 2단계 인증을 기다리는 이유. `challenge` 는 등록해 둔 인증 앱 확인, `enroll`
   * 은 인증 앱 등록을 기다린다. 이 칸을 모르는 옛 서버는 보내지 않는다 —
   * 그때는 `challenge` 로 본다.
   */
  mfaPendingKind?: 'challenge' | 'enroll';
  /**
   * 임시 비밀번호로 들어온 세션. 새 비밀번호를 정하기 전에는 비밀번호 정하기 ·
   * 로그아웃 · 이 조회 말고는 아무것도 할 수 없고, 그동안 `user` 는 null 이다.
   */
  passwordChangePending?: boolean;
}

export interface SignInRequest {
  method: 'passkey' | 'email_otp' | 'oauth';
  email?: string;
  otp?: string;
  provider?: string;
  redirectUrl?: string;
  /**
   * 'platform' = dashboard developer signup/sign-in (creates platform_user + workspace)
   * 'tenant'   = SDK end-user signup/sign-in (default)
   */
  flow?: 'platform' | 'tenant';
}

export interface SignInResponse {
  sessionId: string;
  user: User;
  organization: Organization;
  token: string;
  redirectUrl?: string;
}

export interface SignUpRequest {
  email: string;
  displayName: string;
  organizationSlug?: string;
  inviteToken?: string;
  /**
   * 'platform' = dashboard developer signup (creates platform_user + workspace)
   * 'tenant'   = SDK end-user signup (default)
   */
  flow?: 'platform' | 'tenant';
}

export interface SignUpResponse {
  sessionId: string;
  user: User;
  organization: Organization;
  token: string;
  redirectUrl?: string;
}

export interface OrganizationMembersResponse {
  members: Member[];
  total: number;
}

/**
 * Effective branding shown on the SDK's SignIn — app-level overrides layered
 * over org defaults. All fields may be empty (component falls back to neutral defaults).
 */
export interface AuthBranding {
  appName: string;
  logoUrl: string;
  primaryColor: string;
  /** Optional body/heading text color (hex). Empty string = inherit defaults. */
  textColor?: string;
  /**
   * Language the SDK's sign-in screens render in for this app. Absent (or an
   * empty string, which is how the BFF sends "unset") means the SDK default.
   * A `locale` prop on the component still wins over this.
   */
  locale?: AuthLocale | '';
}

/** Languages the pre-built auth screens ship copy for. */
export type AuthLocale = 'ko' | 'en';

/** Phase B — which identifier kinds tenant users can sign in with. */
export type IdentifierKind = 'email' | 'phone' | 'username';

export interface OrgAuthPolicy {
  allowPasskey: boolean;
  allowEmailOtp: boolean;
  /** When true, the SignIn shows a "Email me a sign-in link" alternative. */
  allowMagicLink?: boolean;
  allowedOauthProviders: string[];
  /** Custom OIDC/OAuth providers configured per org (Track 3). */
  customProviders?: CustomProviderSummary[];
  /** Whether apps within this org share login sessions (Track 5). */
  ssoEnabled: boolean;
  /** Branding for the SignIn header — auto-applied by the SDK when present. */
  branding?: AuthBranding;
  /** Subset of {email, phone, username} the SignIn renders an input for. */
  allowedIdentifierKinds?: IdentifierKind[];
  /** Default tab/field shown when multiple kinds are allowed. */
  primaryIdentifierKind?: IdentifierKind;
  /** 비밀번호 로그인을 받는다. 켜져 있으면 SignIn 에 비밀번호 칸과 「비밀번호 찾기」가 생긴다. */
  allowPassword?: boolean;
  /**
   * 가입할 때 비밀번호를 꼭 정하게 한다. 꺼져 있으면(비밀번호 로그인은 켜진 채)
   * 가입 화면이 비밀번호 정하기를 「건너뛰기」 할 수 있게 보여 준다.
   *
   * **서버가 강제하지 않는다.** 가입은 코드 확인에서 끝나고, 비밀번호는 그
   * 다음 요청으로 정한다(설계안 46번 14장 3번). 그래서 비밀번호 단계에서 창을
   * 새로 고치거나 닫으면 비밀번호 없이 가입된다. 코드로는 계속 들어올 수
   * 있으므로 보안 구멍은 아니지만, 「모든 사람에게 비밀번호가 있다」고 믿으면
   * 안 된다. 꼭 필요하면 `useProfile().profile.hasPassword` 로 확인해 다시 묻는다.
   */
  passwordRequiredAtSignup?: boolean;
}

export interface MagicLinkSendRequest {
  email: string;
  /** Where to redirect after the user clicks the link. Must be on the app's allowed_domains. */
  redirectUrl?: string;
}

export interface MagicLinkSendResponse {
  status: 'ok';
}

// ---------------------------------------------------------------------------
// PKCE Authorization Code flow (SDK ↔ BFF)
// RFC 6749 §4.1 + RFC 7636. Used to exchange the one-time `?code=` the BFF
// emits after an OAuth callback for the SDK's bearer access_token, keeping
// the token off the URL fragment and out of browser history.

export interface TokenExchangeRequest {
  /** One-time authorization code from the OAuth callback `?code=…` */
  code: string;
  /** PKCE verifier the SDK generated at OAuth start (base64url 32-byte) */
  code_verifier: string;
}

export interface TokenExchangeResponse {
  /** Opaque session bearer — present in subsequent `Authorization: Bearer` */
  access_token: string;
  token_type: 'Bearer';
  /** Token lifetime in seconds (mirrors BFF cookie max-age, default 604800) */
  expires_in: number;
}

/** RFC 6749 §5.2 error envelope. */
export interface TokenExchangeError {
  error: 'invalid_request' | 'invalid_grant';
  error_description?: string;
}

// ---------------------------------------------------------------------------
// Self-contained dashboard auth (no the upstream IdP hosted UI)

export interface EmailOTPSendRequest {
  email: string;
}

export interface EmailOTPVerifyRequest {
  email: string;
  code: string;
}

export interface EmailOTPVerifyResponse {
  status: 'ok';
  redirectUrl: string;
  /**
   * Returned by the BFF when the caller supplied a publishable_key (SDK / tenant
   * flow). The SDK persists it via writeAccessToken so subsequent requests to
   * the customer app's own backend can attach Authorization: Bearer.
   */
  access_token?: string;
  /**
   * 2단계 인증이 더 남았는가(앱 사용자 흐름). `challenge` 는 인증 앱 확인,
   * `enroll` 은 인증 앱 등록을 마쳐야 세션이 풀린다. 그동안 다른 요청은
   * 403 `mfa_required` 로 막힌다. 이 칸을 모르는 옛 서버는 보내지 않는다.
   */
  mfaState?: 'complete' | 'challenge' | 'enroll';
}

// ---------------------------------------------------------------------------
// 번호 등록 링크 (설계안 45번 2단계)

/** POST /api/auth/phone-enrollment/inspect 의 답. 링크가 살아 있을 때만 온다(아니면 404). */
export interface PhoneEnrollmentInspectResponse {
  valid: true;
  expiresAt: string;
  /** 링크가 가리키는 계정의 이메일을 가린 것(`a***@example.com`). 이메일이 없는 계정이면 없다. */
  maskedEmail?: string;
}

/** POST /api/auth/phone-enrollment/verify 의 답. 문자 코드 확인과 같은 모양이다. */
export interface PhoneEnrollmentVerifyResponse {
  status: 'ok';
  redirectUrl: string;
  mfaState: 'complete' | 'challenge' | 'enroll';
  access_token?: string;
}

// ---------------------------------------------------------------------------
// 비밀번호 로그인 (설계안 46번)

export interface PasswordSignInRequest {
  /** 이메일, 휴대폰 번호(어떤 모양이든) 또는 사용자 이름. 320자까지. */
  identifier: string;
  password: string;
}

export interface PasswordSignInResponse {
  status: 'ok';
  redirectUrl: string;
  /**
   * 2단계 인증이 더 남았는가. `challenge` 는 인증 앱 확인, `enroll` 은 인증 앱
   * 등록을 마쳐야 로그인이 끝난다.
   */
  mfaState: 'complete' | 'challenge' | 'enroll';
  /** 임시 비밀번호로 들어왔다. 새 비밀번호를 정해야 세션이 풀린다. */
  passwordChangeRequired: boolean;
  access_token?: string;
}

export type TemporaryPasswordChannel = 'email' | 'sms';

export interface TemporaryPasswordRequest {
  identifier: string;
  channel: TemporaryPasswordChannel;
}

export interface SetPasswordRequest {
  newPassword: string;
  /** 로그인한 지 10분이 지난 세션에서 바꿀 때만 필요하다. 임시 비밀번호 세션은 필요 없다. */
  currentPassword?: string;
}

// ---------------------------------------------------------------------------
// Org switching (Track 4)

export interface SwitchOrgRequest {
  /** 옮겨 갈 워크스페이스. 둘 중 하나만 보내면 된다. */
  workspaceId?: string;
  /** @deprecated `workspaceId` 를 쓰세요. */
  organizationId?: string;
}

export interface SwitchOrgResponse {
  sessionId: string;
  workspace: Organization;
  /** @deprecated `workspace` 를 쓰세요. 같은 값입니다. */
  organization: Organization;
  memberships: Membership[];
}

// ---------------------------------------------------------------------------
// 고객사 (3단계) — 앱 사용자가 속한 회사

/** 사람이 지금 어느 회사 일을 하고 있는지 바꾼다. 빈 값이면 "어느 회사도 아님". */
export interface SwitchCustomerOrganizationRequest {
  organizationId: string | null;
}

export interface SwitchCustomerOrganizationResponse {
  organizationId: string | null;
}

// ---------------------------------------------------------------------------
// Invitations (Track 4)

export type InvitationRole = Exclude<Role, never>;

export interface SendInvitationRequest {
  email: string;
  role: InvitationRole;
}

export interface Invitation {
  id: string;
  /** 초대한 워크스페이스. */
  workspaceId?: string;
  /** @deprecated `workspaceId` 를 쓰세요. */
  organizationId: string;
  invitedEmail: string;
  role: InvitationRole;
  invitedBy: string;
  expiresAt: string;
  acceptedAt?: string;
  createdAt: string;
}

export interface AcceptInvitationRequest {
  token: string;
}

export interface AcceptInvitationResponse {
  organization: Organization;
  role: InvitationRole;
}

// ---------------------------------------------------------------------------
// Custom providers (Track 3)

export type CustomProviderType = 'oidc' | 'oauth2';

/** Public summary returned in /api/auth/policy — no secrets. */
export interface CustomProviderSummary {
  key: string;
  name: string;
  iconUrl?: string;
}

/** Full provider detail for dashboard CRUD — secret never returned. */
export interface CustomProvider {
  id: string;
  /** 이 제공자가 켜져 있는 배포(제품 × 환경). */
  instanceId?: string;
  /** @deprecated `instanceId` 를 쓰세요. */
  organizationId: string;
  key: string;
  name: string;
  providerType: CustomProviderType;
  clientId: string;
  issuerUrl?: string;
  scopes: string[];
  iconUrl?: string;
  configJson?: Record<string, unknown>;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProviderRequest {
  key: string;
  name: string;
  providerType: CustomProviderType;
  clientId: string;
  clientSecret: string; // write-only; never returned
  issuerUrl?: string;
  scopes?: string[];
  iconUrl?: string;
  configJson?: Record<string, unknown>;
}

export interface UpdateProviderRequest {
  name?: string;
  clientId?: string;
  /** Empty / undefined keeps the existing secret. */
  clientSecret?: string;
  issuerUrl?: string;
  scopes?: string[];
  iconUrl?: string;
  configJson?: Record<string, unknown>;
  isEnabled?: boolean;
}

// ---------------------------------------------------------------------------
// Application SSO mode (Track 5)

export type AppSsoMode = 'inherit' | 'enabled' | 'disabled';
