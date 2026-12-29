import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/env/private', async () => (await import('#test/env.js')).envModule({}));
vi.mock('#lib/server/cap.js', () => ({
  isCapEnabled: () => true,
  getCapSecret: () => 'a-secret-of-sixteen-bytes-or-more',
}));
vi.mock('capjs-core', () => ({
  generateChallenge: async () => ({}),
  validateChallenge: async () => ({ success: false, reason: 'invalid_solutions' }),
}));

import { POST as challenge } from '../../routes/api/cap/challenge/+server';
import { POST as redeem } from '../../routes/api/cap/redeem/+server';

const event = (address: string) =>
  ({
    getClientAddress: () => address,
    request: new Request('http://localhost/api/cap/redeem', {
      method: 'POST',
      body: JSON.stringify({ token: 't', solutions: [] }),
    }),
  }) as never;

describe.each([
  ['challenge', challenge, '203.0.113.1'],
  ['redeem', redeem, '203.0.113.2'],
])('cap %s', (_name, post, address) => {
  it('answers 429 after thirty requests a minute from one visitor', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    // The two endpoints share the count, so each uses its own address.
    for (let i = 0; i < 30; i++) await post(event(address));
    await expect(post(event(address))).rejects.toMatchObject({ status: 429 });
  });
});
