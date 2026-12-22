import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { MFAEnroll } from './MFAEnroll';

const urls: string[] = [];
let confirmStatus = 200;

beforeEach(() => {
  urls.length = 0;
  confirmStatus = 200;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      urls.push(url);
      if (url.endsWith('/enroll/begin')) {
        return new Response(
          JSON.stringify({
            enrollmentId: 'e1',
            secret: 'JBSWY3DPEHPK3PXP',
            otpauthUrl: 'otpauth://totp/App:a%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=App',
          }),
          { status: 200 },
        );
      }
      if (url.endsWith('/enroll/confirm')) {
        return new Response(
          JSON.stringify(confirmStatus === 200 ? { factor: { id: 'f1' } } : { error: 'invalid_code' }),
          { status: confirmStatus },
        );
      }
      return new Response('{}', { status: 200 });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('MFAEnroll', () => {
  it('QR 을 이 브라우저에서 그린다 — 비밀 키를 바깥 서비스로 보내지 않는다', async () => {
    render(<MFAEnroll />);
    const img = await screen.findByAltText('인증 앱에 등록할 QR 코드');
    expect(img.getAttribute('src')).toMatch(/^data:image\/png;base64,/);
    expect(screen.getByText('JBSWY3DPEHPK3PXP')).toBeDefined();
    expect(urls.every((u) => !u.includes('qrserver'))).toBe(true);
    expect(document.body.innerHTML).not.toContain('qrserver');
  });

  it('영어로도 그린다', async () => {
    render(<MFAEnroll locale="en" />);
    expect(screen.getByText('Set up two-factor authentication')).toBeDefined();
    expect(await screen.findByAltText('QR code for your authenticator app')).toBeDefined();
  });

  it('코드가 틀리면 사람 말로 알리고, 거절이 밖으로 새지 않는다', async () => {
    confirmStatus = 400;
    const onSuccess = vi.fn();
    render(<MFAEnroll onSuccess={onSuccess} />);
    fireEvent.click(await screen.findByRole('button', { name: '등록했습니다' }));
    fireEvent.change(screen.getByLabelText('인증 코드'), { target: { value: '000000' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '확인' }));
    });
    await waitFor(() => expect(screen.getByRole('alert')).toBeDefined());
    expect(document.body.textContent).not.toContain('BFF request failed');
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('맞으면 켜졌다고 알리고 onSuccess 를 부른다', async () => {
    const onSuccess = vi.fn();
    render(<MFAEnroll onSuccess={onSuccess} />);
    fireEvent.click(await screen.findByRole('button', { name: '등록했습니다' }));
    fireEvent.change(screen.getByLabelText('인증 코드'), { target: { value: '123456' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '확인' }));
    });
    expect(screen.getByRole('status').textContent).toBe('2단계 인증을 켰습니다.');
    expect(onSuccess).toHaveBeenCalled();
  });
});
