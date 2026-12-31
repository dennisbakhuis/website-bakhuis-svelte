/**
 * Pages that moved or went, old path to new. Dive sites follow the `redirects.yaml` of the
 * shared sites; the first posts were replaced by new ones and lead to the list.
 */
const MOVED: Record<string, string> = {
  '/dive/sites/nld-vinkeveen': '/dive/sites/nld-zandeiland-4',
  '/dive/sites/nld-zoetersbout-zijpe': '/dive/sites/nld-zoetersbout',
  '/blog/turbulence-to-tensors': '/blog',
  '/blog/why-i-log-every-dive': '/blog',
  '/blog/postgres-jsonb-containment': '/blog',
  '/blog/svelte-5-actions-need-cleanup': '/blog',
  '/blog/uv-run-scripts-with-inline-deps': '/blog',
};

/** Where a page that moved is now, or null. */
export function movedTo(pathname: string): string | null {
  const path = pathname.replace(/\/$/, '');
  return Object.hasOwn(MOVED, path) ? MOVED[path] : null;
}
