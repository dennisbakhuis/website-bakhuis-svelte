import { homedir } from 'node:os';
import path from 'node:path';

/** Where everything is. Only the run folder and the state folder are ever written. */

export const HARNESS = path.resolve(import.meta.dirname, '..');
export const SITE = path.resolve(HARNESS, '../..');
export const DIVELOG = path.join(homedir(), 'repos/divelog-journeys');
export const KIT = path.join(DIVELOG, 'packages/kit');
export const SERVER = path.join(DIVELOG, 'packages/server');
/** Read-only sources of the throwaway copies. */
export const CONTENT_SOURCE = path.join(homedir(), 'repos/website-bakhuis-content');
export const COMMONS_SOURCE = path.join(homedir(), 'repos/divelog-sites');
export const MEDIA_SOURCE = path.join(homedir(), 'repos/divelog-media');

export const STATE_DIR = path.join(homedir(), '.divelog/journey-state');
export const REPORTS_DIR = path.join(homedir(), '.divelog/journey-reports');

export const SITE_URL = 'http://localhost:4500';
export const OWNER = 'owner@example.org';
export const BUDDY = 'buddy@example.org';

/** The run's own folder: content, commons, media, state, remotes, logs, gateway, overpass. */
export function runDir(): string {
  const dir = process.env.RUN_DIR;
  if (!dir) throw new Error('RUN_DIR is not set: start through "pnpm journeys"');
  return dir;
}
