import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RequestEvent } from '@sveltejs/kit';

const { send, verify, valid } = vi.hoisted(() => ({
  send: vi.fn(),
  verify: vi.fn(),
  valid: { value: true },
}));

vi.mock('$app/env/private', async () => (await import('#test/env.js')).envModule({}));
vi.mock('sveltekit-superforms', () => ({
  superValidate: async () => ({ valid: valid.value, data: { capToken: 'x' } }),
}));
vi.mock('sveltekit-superforms/adapters', () => ({ zod4: (schema: unknown) => schema }));
vi.mock('#lib/server/cap.js', () => ({ verifyCapToken: verify }));
vi.mock('#lib/server/email.js', () => ({ sendContactEmail: send }));
vi.mock('#lib/server/umami.js', () => ({ trackEvent: vi.fn() }));

import { contactAction } from './contact-action';

let visitor = 0;

async function submit() {
  const address = `198.51.100.${++visitor}`;
  const event = {
    request: new Request('http://localhost/contact', { method: 'POST' }),
    url: new URL('http://localhost/contact'),
    getClientAddress: () => address,
  } as unknown as RequestEvent;
  return (await contactAction(event)) as { status?: number; success?: boolean };
}

beforeEach(() => {
  send.mockReset();
  verify.mockReset().mockResolvedValue(true);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('contactAction', () => {
  it('sends twenty mails an hour in all and counts only what would send', async () => {
    valid.value = false;
    for (let i = 0; i < 30; i++) await submit();
    valid.value = true;
    verify.mockResolvedValueOnce(false);
    await submit();

    for (let i = 0; i < 20; i++) expect((await submit()).success).toBe(true);
    expect((await submit()).status).toBe(429);
    expect(send).toHaveBeenCalledTimes(20);
  });
});
