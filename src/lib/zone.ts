/**
 * The two colour zones of the Sea chart theme (see DESIGN.md): reading and
 * contact live at the SURFACE, the dive log and the admin live at DEPTH.
 * The zone is set as `data-zone` on <html>: by hooks.server.ts for the first
 * paint and by the root layout on client-side navigation.
 */
import { urls } from '#lib/divelog-config.js';

export type Zone = 'surface' | 'depth';

const DEPTH_BASES = [urls.base, urls.admin.base];

/** Browser chrome colour per zone, the zone's `--color-bg`. */
export const ZONE_THEME_COLOR: Record<Zone, string> = {
  surface: '#f8fbfc',
  depth: '#13415e',
};

function under(pathname: string, base: string): boolean {
  return base !== '' && (pathname === base || pathname.startsWith(`${base}/`));
}

/** The zone of a page: depth for the dive log and the admin, surface for everything else, errors included. */
export function zoneFor(pathname: string, status = 200): Zone {
  if (status >= 400) return 'surface';
  return DEPTH_BASES.some((base) => under(pathname, base)) ? 'depth' : 'surface';
}

const ZONE_MARK = /<meta name="theme-color" content="[^"]*" data-page-zone="(surface|depth)"/;

/**
 * Put the page's zone on <html>. The layout renders the zone into the theme-color meta (it knows
 * the status, so error pages are right too); the path is the fallback.
 */
export function stampZone(html: string, pathname: string): string {
  if (!html.includes('%zone%')) return html;
  const zone = (html.match(ZONE_MARK)?.[1] as Zone | undefined) ?? zoneFor(pathname);
  return html.replace('%zone%', zone);
}
