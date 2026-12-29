import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Lane } from '../types.ts';

export const LANES: readonly Lane[] = ['chrome', 'webkit', 'ios', 'safari'];
export const DEVICE_NAME = 'Divelog test iPhone';

export const isLane = (value: unknown): value is Lane => LANES.includes(value as Lane);

/** The browser of each lane as text; a function throws when it cannot be found out. */
export type BrowserVersions = Record<Lane, () => string>;

function read(command: string, ...args: string[]): string {
  const done = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const text = done.stdout?.trim();
  if (done.error || done.status !== 0 || !text) throw new Error(`${command} gave no version`);
  return text;
}

const appVersion = (app: string): string =>
  read(
    'plutil',
    ...['-extract', 'CFBundleShortVersionString', 'raw'],
    `/Applications/${app}.app/Contents/Info.plist`,
  );

interface Simulators {
  devices: Record<string, { name: string; isAvailable: boolean; deviceTypeIdentifier: string }[]>;
}

/** The runtime and model of the journeys' own simulator, from `simctl list -j devices`. */
export function deviceVersion(listing: string): string {
  const found = Object.entries((JSON.parse(listing) as Simulators).devices).flatMap(
    ([runtime, devices]) =>
      devices
        .filter((device) => device.name === DEVICE_NAME && device.isAvailable)
        .map((device) => [runtime, device.deviceTypeIdentifier].map((id) => id.split('.').at(-1))),
  );
  if (found.length !== 1) throw new Error(`${found.length} simulators named "${DEVICE_NAME}"`);
  return found[0]!.join(', ');
}

/** The desktop WebKit that comes with this version of Playwright. */
export function bundledWebkit(listing: string): string {
  const { browsers } = JSON.parse(listing) as {
    browsers: { name: string; revision: string; browserVersion?: string }[];
  };
  const found = browsers.find((browser) => browser.name === 'webkit');
  if (!found) throw new Error('Playwright lists no WebKit');
  return `WebKit ${found.browserVersion ?? '?'} (${found.revision})`;
}

const playwrightBrowsers = (): string =>
  readFileSync(
    path.join(
      path.dirname(createRequire(import.meta.url).resolve('playwright-core/package.json')),
      'browsers.json',
    ),
    'utf8',
  );

/** The browsers of this Mac. Reads only; starts no browser and no simulator. */
export const installedBrowsers: BrowserVersions = {
  chrome: () => `Chrome ${Number.parseInt(appVersion('Google Chrome'), 10)}`,
  webkit: () => bundledWebkit(playwrightBrowsers()),
  safari: () => `Safari ${appVersion('Safari')}, macOS ${read('sw_vers', '-productVersion')}`,
  ios: () =>
    [
      deviceVersion(read('xcrun', 'simctl', 'list', '-j', 'devices')),
      read('xcodebuild', '-version').replace(/\s*\n\s*/g, ' '),
    ].join(', '),
};
