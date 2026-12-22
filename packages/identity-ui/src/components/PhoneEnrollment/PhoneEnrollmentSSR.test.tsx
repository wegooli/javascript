import { describe, it, expect, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { PhoneEnrollment } from './PhoneEnrollment';

// 서버에서 먼저 그리는 앱(Next.js)에서는 첫 그림이 서버와 브라우저에서 같아야
// 한다. 첫 그림에서 주소를 읽으면 서버(주소 없음)와 브라우저(#토큰)가 달라져
// hydration 이 깨지고 화면이 오류로 떨어졌다 — 개발계에서 눌러 보다 찾았다.
describe('PhoneEnrollment 첫 그림', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState(null, '', '/enroll#enrollment_token=tok-abc');
  });

  it('주소에 토큰이 있어도 첫 그림은 「확인 중」이고 주소를 건드리지 않는다', () => {
    const html = renderToString(<PhoneEnrollment />);
    const withoutToken = (() => {
      window.history.replaceState(null, '', '/enroll');
      return renderToString(<PhoneEnrollment />);
    })();
    expect(html).toBe(withoutToken);
    expect(html).not.toContain('tok-abc');
  });

  it('첫 그림 단계에서는 토큰을 주소에서 지우거나 보관하지 않는다', () => {
    renderToString(<PhoneEnrollment />);
    expect(window.location.hash).toContain('enrollment_token=tok-abc');
    expect(window.sessionStorage.length).toBe(0);
  });
});
