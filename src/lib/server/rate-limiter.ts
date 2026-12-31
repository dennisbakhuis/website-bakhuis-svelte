import { RateLimiter, type Rate } from 'sveltekit-rate-limiter/server';
import type { RequestEvent } from '@sveltejs/kit';
import { E2E_DISABLE_RATE_LIMITER } from '$app/env/private';

// The hour's share keeps one visitor under the total, also where two of their
// hours fall inside one hour of it: at most 9 and 10 of the 20.
const CONTACT_PER_CLIENT: Rate[] = [
  [5, '10m'],
  [10, 'h'],
];
const CONTACT_TOTAL: Rate = [20, 'h'];
// One visit takes one challenge and one redeem.
const CAP_PER_CLIENT: Rate = [30, 'm'];
/** Most counters one limiter keeps; past it the oldest make room. */
export const MAX_TRACKED = 10_000;

/**
 * What a visitor is counted by: the whole IPv4 address, or the /64 of an IPv6
 * address, since one connection usually holds all of a /64.
 */
export function clientKey(address: string): string {
  const bare = address.split('%')[0];
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(bare);
  if (mapped) return mapped[1];
  if (!bare.includes(':')) return bare;
  const [head, tail] = bare.split('::');
  const groups = head ? head.split(':') : [];
  if (tail !== undefined) {
    const rest = tail ? tail.split(':') : [];
    // A dotted IPv4 ending stands for two groups.
    const width = rest.length + (tail.includes('.') ? 1 : 0);
    groups.push(...Array<string>(Math.max(0, 8 - groups.length - width)).fill('0'), ...rest);
  }
  const prefix = groups.slice(0, 4).map((group) => (parseInt(group, 16) || 0).toString(16));
  return `${prefix.join(':')}::/64`;
}

export type Limiter = { isLimited: (event: RequestEvent) => Promise<boolean> };

function limit(rate: Rate | Rate[], key: (event: RequestEvent) => string): Limiter {
  const limiter = new RateLimiter({
    plugins: [{ rate, hash: async (event: RequestEvent) => key(event) }],
    maxItems: MAX_TRACKED,
  });
  return {
    isLimited: async (event) =>
      E2E_DISABLE_RATE_LIMITER === 'true' ? false : limiter.isLimited(event),
  };
}

const byClient = (event: RequestEvent) => clientKey(event.getClientAddress());

export const contactLimiter: Limiter = limit(CONTACT_PER_CLIENT, byClient);
/** Mails the form sends in all, whoever asks. */
export const contactTotalLimiter: Limiter = limit(CONTACT_TOTAL, () => 'all');
export const capLimiter: Limiter = limit(CAP_PER_CLIENT, byClient);
