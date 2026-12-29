import { beforeEach, describe, expect, it, vi } from 'vitest';

const sendMail = vi.fn();
const createTransport = vi.fn(() => ({ sendMail }));

vi.mock('nodemailer', () => ({ default: { createTransport } }));
const privateEnv = vi.hoisted((): Record<string, string | undefined> => ({
  SMTP_HOST: 'mail.test',
  SMTP_PORT: '2525',
  SMTP_FROM_EMAIL: 'website@example.org',
  SMTP_TO_EMAIL: 'owner@example.org',
}));

vi.mock('$app/env/private', async () => (await import('#test/env.js')).envModule(privateEnv));

const { formatTimestamp, resetTransportForTests, sendContactEmail } = await import('./email');

describe('sendContactEmail', () => {
  beforeEach(() => {
    sendMail.mockReset();
    createTransport.mockClear();
    resetTransportForTests();
  });

  it('sends one escaped message with the sender as reply-to', async () => {
    await sendContactEmail({
      name: 'Ann\nOther',
      email: 'ann@example.org',
      message: 'Hi <there>\nsecond line',
      capToken: 'x',
    } as never);
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ host: 'mail.test', port: 2525, secure: false, auth: undefined }),
    );
    const mail = sendMail.mock.calls[0][0];
    expect(mail.replyTo).toBe('ann@example.org');
    expect(mail.subject).toBe('dennisbakhuis.nl: message from Ann Other');
    expect(mail.from).toBe('website@example.org');
    expect(mail.to).toBe('owner@example.org');
    expect(mail.html).toContain('Hi &lt;there&gt;<br>second line');
    expect(mail.text).toContain('Hi <there>\nsecond line');
  });

  it.each([
    ['mail.example.org', 'user', true],
    ['mail.example.org', '', false],
    ['127.0.0.1.example.org', 'user', true],
    ['localhost', 'user', false],
    ['127.0.0.1', 'user', false],
    ['::1', 'user', false],
  ])('for %s with login "%s" requires TLS: %s', async (host, user, required) => {
    const saved = privateEnv.SMTP_HOST;
    privateEnv.SMTP_HOST = host;
    privateEnv.SMTP_USERNAME = user;
    try {
      await sendContactEmail({ name: 'A', email: 'a@b.co', message: 'm', capToken: 'x' } as never);
      expect(createTransport).toHaveBeenCalledWith(
        expect.objectContaining({ requireTLS: required }),
      );
    } finally {
      privateEnv.SMTP_HOST = saved;
      delete privateEnv.SMTP_USERNAME;
    }
  });

  it('reuses the transport', async () => {
    const data = { name: 'A', email: 'a@b.co', message: 'm', capToken: 'x' } as never;
    await sendContactEmail(data);
    await sendContactEmail(data);
    expect(createTransport).toHaveBeenCalledTimes(1);
  });

  it('refuses a reply-to with more than one address', async () => {
    const data = { name: 'A', email: 'a@b.co, c@d.co', message: 'm', capToken: 'x' } as never;
    await expect(sendContactEmail(data)).rejects.toThrow('single address');
    expect(sendMail).not.toHaveBeenCalled();
  });

  it.each(['SMTP_FROM_EMAIL', 'SMTP_TO_EMAIL'])('refuses to send without %s', async (name) => {
    const saved = privateEnv[name];
    privateEnv[name] = '';
    try {
      const data = { name: 'A', email: 'a@b.co', message: 'm', capToken: 'x' } as never;
      await expect(sendContactEmail(data)).rejects.toThrow(`${name} is not set`);
      expect(sendMail).not.toHaveBeenCalled();
    } finally {
      privateEnv[name] = saved;
    }
  });

  it('formats timestamps in Amsterdam time', () => {
    expect(formatTimestamp(new Date('2026-01-01T12:00:00Z'))).toContain('13:00');
  });
});
