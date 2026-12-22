/**
 * 서버의 비밀번호 규칙 중 화면이 미리 알려 주는 것(설계안 46번 3장).
 * 서버가 다시 확인하므로, 여기 값이 서버와 어긋나면 서버 오류 문장이 대신 나온다.
 */
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;
