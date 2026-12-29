import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RequestEvent } from '@sveltejs/kit';

const envMock = vi.hoisted((): Record<string, string | undefined> => ({}));

vi.mock('$app/env/private', async () => (await import('#test/env.js')).envModule(envMock));

const from = (address: string) => ({ getClientAddress: () => address }) as RequestEvent;

/** Fresh counters for every test. */
async function load() {
  vi.resetModules();
  return import('./rate-limiter');
}

async function times(n: number, run: () => Promise<boolean>): Promise<boolean[]> {
  const results: boolean[] = [];
  for (let i = 0; i < n; i++) results.push(await run());
  return results;
}

beforeEach(() => {
  for (const key of Object.keys(envMock)) delete envMock[key];
});

describe('clientKey', () => {
  it.each([
    ['203.0.113.7', '203.0.113.7'],
    ['::ffff:203.0.113.7', '203.0.113.7'],
    ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2::/64'],
    ['2001:0DB8:0001:0002::1', '2001:db8:1:2::/64'],
    ['2001:db8::1', '2001:db8:0:0::/64'],
    ['fe80::1%eth0', 'fe80:0:0:0::/64'],
    ['::1', '0:0:0:0::/64'],
  ])('counts %s as %s', async (address, key) => {
    const { clientKey } = await load();
    expect(clientKey(address)).toBe(key);
  });
});

describe('contactLimiter', () => {
  it('lets one address send five times in the window', async () => {
    const { contactLimiter } = await load();
    const results = await times(6, () => contactLimiter.isLimited(from('203.0.113.7')));
    expect(results).toEqual([false, false, false, false, false, true]);
    await expect(contactLimiter.isLimited(from('203.0.113.8'))).resolves.toBe(false);
  });

  it('never lets one address keep a second visitor out, over six hours', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    // The counters' cache holds on to `performance`, so its clock is moved by hand.
    const start = Date.now();
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => Date.now() - start);
    const refused: string[] = [];

    // A second visitor every half hour from minute 70, at every minute of it in turn.
    for (let phase = 0; phase < 30; phase++) {
      const { contactLimiter, contactTotalLimiter } = await load();
      const send = async (address: string) =>
        !(await contactLimiter.isLimited(from(address))) &&
        !(await contactTotalLimiter.isLimited(from(address)));

      for (let minute = 0; minute < 360; minute++) {
        // A first try that sends nothing, then all it gets, timed to the end of its hour.
        if (minute === 0) await contactLimiter.isLimited(from('203.0.113.7'));
        if (minute >= 40) for (let i = 0; i < 6; i++) await send('203.0.113.7');
        if (minute >= 70 && minute % 30 === phase && !(await send(`198.51.100.${minute % 250}`))) {
          refused.push(`phase ${phase}, minute ${minute}`);
        }
        await vi.advanceTimersByTimeAsync(60_000);
      }
    }

    expect(refused).toEqual([]);
    clock.mockRestore();
    vi.useRealTimers();
  }, 30_000);

  it('counts the addresses of one IPv6 /64 together', async () => {
    const { contactLimiter } = await load();
    let i = 0;
    const results = await times(6, () => contactLimiter.isLimited(from(`2001:db8:1:2::${++i}`)));
    expect(results.at(-1)).toBe(true);
    await expect(contactLimiter.isLimited(from('2001:db8:1:3::1'))).resolves.toBe(false);
  });

  it('keeps a bounded number of counters', async () => {
    const { contactLimiter, MAX_TRACKED } = await load();
    await times(6, () => contactLimiter.isLimited(from('203.0.113.7')));
    for (let i = 0; i < MAX_TRACKED; i++) {
      await contactLimiter.isLimited(from(`10.${i >> 16}.${(i >> 8) & 255}.${i & 255}`));
    }
    await expect(contactLimiter.isLimited(from('203.0.113.7'))).resolves.toBe(false);
  }, 30_000);

  it('never limits when E2E_DISABLE_RATE_LIMITER is true', async () => {
    envMock.E2E_DISABLE_RATE_LIMITER = 'true';
    const { contactLimiter } = await load();
    const results = await times(6, () => contactLimiter.isLimited(from('203.0.113.7')));
    expect(results).not.toContain(true);
  });
});

describe('contactTotalLimiter', () => {
  it('stops at twenty an hour, whoever asks', async () => {
    const { contactTotalLimiter } = await load();
    let i = 0;
    const results = await times(21, () => contactTotalLimiter.isLimited(from(`203.0.113.${++i}`)));
    expect(results.slice(0, 20)).not.toContain(true);
    expect(results[20]).toBe(true);
  });
});
