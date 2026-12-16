import { describe, expect, it } from 'vitest';
import { stampZone, zoneFor } from './zone';

describe('zoneFor', () => {
  it('puts the dive log and the admin at depth', () => {
    for (const path of ['/dive', '/dive/sites', '/dive/657', '/admin', '/admin/login'])
      expect(zoneFor(path), path).toBe('depth');
  });

  it('keeps reading, contact and the front page at the surface', () => {
    for (const path of [
      '/',
      '/blog',
      '/blog/why-i-log-every-dive',
      '/til/x',
      '/contact',
      '/privacy',
      '/divers',
    ])
      expect(zoneFor(path), path).toBe('surface');
  });

  it('surfaces every error page', () => {
    expect(zoneFor('/dive/nope', 404)).toBe('surface');
    expect(zoneFor('/admin', 500)).toBe('surface');
  });
});

describe('stampZone', () => {
  const doc = (head: string) => `<html lang="en" data-zone="%zone%"><head>${head}</head></html>`;

  it('takes the zone the layout rendered', () => {
    const html = doc('<meta name="theme-color" content="#f8fbfc" data-page-zone="surface">');
    expect(stampZone(html, '/dive/nope')).toContain('data-zone="surface"');
  });

  it('falls back to the path', () => {
    expect(stampZone(doc(''), '/dive')).toContain('data-zone="depth"');
    expect(stampZone(doc(''), '/blog')).toContain('data-zone="surface"');
  });

  it('leaves later chunks alone', () => {
    expect(stampZone('<script>1</script>', '/dive')).toBe('<script>1</script>');
  });
});
