import { describe, expect, it, vi } from 'vitest';

const track = vi.hoisted(() => vi.fn());

vi.mock('$app/env/private', async () =>
  (await import('#test/env.js')).envModule({ UMAMI_API_URL: 'https://umami.example.org' }),
);
vi.mock('@sveltejs/kit/hooks', () => ({ sequence: (...handles: unknown[]) => handles.at(-1) }));
vi.mock('@divelog/kit/server', () => ({ handleDivelog: () => undefined }));
vi.mock('#lib/divelog.server.js', () => ({ divelog: {} }));
vi.mock('#lib/server/umami.js', () => ({ trackEvent: track, referrerHost: () => '' }));

import { handle } from './hooks.server';

async function open(path: string) {
  return handle({
    event: {
      url: new URL(path, 'https://dennisbakhuis.nl'),
      request: new Request('https://dennisbakhuis.nl/'),
      getClientAddress: () => '203.0.113.7',
    } as never,
    resolve: async () => new Response('', { headers: { 'content-type': 'text/html' } }),
  });
}

describe('handle', () => {
  it('lets a page opened with a sign link name only the site as referrer', async () => {
    const response = await open('/dive/12?sign=secret');
    expect(response.headers.get('referrer-policy')).toBe('strict-origin');
    expect(track).toHaveBeenLastCalledWith(expect.objectContaining({ url: '/dive/12' }));
  });

  it('keeps the usual policy elsewhere', async () => {
    const response = await open('/dive/12');
    expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
  });

  it.each([
    ['/dive/sites/nld-vinkeveen', '/dive/sites/nld-zandeiland-4'],
    ['/dive/sites/nld-zoetersbout-zijpe/', '/dive/sites/nld-zoetersbout'],
    ['/blog/why-i-log-every-dive', '/blog'],
  ])('sends %s on to %s', async (from, to) => {
    const response = await open(from);
    expect(response.status).toBe(301);
    expect(response.headers.get('location')).toBe(to);
  });

  it('answers a page that never moved itself', async () => {
    expect((await open('/dive/sites/constructor')).status).toBe(200);
  });
});
