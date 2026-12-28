import { existsSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { sh } from '../support/shell.ts';

/** The journeys' own iPhone simulator. No other simulator is ever touched. */

export const DEVICE_NAME = 'Divelog test iPhone';
export const DEVICE_MODEL = process.env.JOURNEY_IPHONE ?? 'iPhone 15 Pro';

interface Device {
  name: string;
  udid: string;
  state: string;
  isAvailable: boolean;
  deviceTypeIdentifier: string;
  runtime: string;
}

export const simctl = (...args: string[]): string => sh('xcrun', ['simctl', ...args]);

function devices(): Device[] {
  const list = JSON.parse(simctl('list', 'devices', '-j')) as {
    devices: Record<string, Omit<Device, 'runtime'>[]>;
  };
  return Object.entries(list.devices).flatMap(([runtime, found]) =>
    found.filter((device) => device.isAvailable).map((device) => ({ ...device, runtime })),
  );
}

/** The device by its name; created on the newest iOS runtime when it is missing. */
export function journeyIphone(): Device {
  const typeId = `com.apple.CoreSimulator.SimDeviceType.${DEVICE_MODEL.replaceAll(' ', '-')}`;
  const found = devices().filter((device) => device.name === DEVICE_NAME);
  if (found.length > 1) throw new Error(`${found.length} simulators are named "${DEVICE_NAME}"`);
  if (found[0]) {
    if (found[0].deviceTypeIdentifier !== typeId)
      throw new Error(`"${DEVICE_NAME}" is not an ${DEVICE_MODEL}`);
    return found[0];
  }
  simctl('create', DEVICE_NAME, typeId);
  return journeyIphone();
}

/** Another simulator that is running belongs to someone else: a VoetLink run, or Dennis. */
export function otherSimulatorsRunning(): string[] {
  return devices()
    .filter((device) => device.state === 'Booted' && device.name !== DEVICE_NAME)
    .map((device) => device.name);
}

export function bootIphone(udid: string): void {
  if (journeyIphone().state !== 'Booted') simctl('boot', udid);
  simctl('bootstatus', udid, '-b');
}

export function shutdownIphone(): void {
  const device = devices().find((item) => item.name === DEVICE_NAME);
  if (device && device.state !== 'Shutdown') simctl('shutdown', device.udid);
}

export function screenshot(udid: string, file: string): Buffer {
  simctl('io', udid, 'screenshot', '--type=png', file);
  if (!existsSync(file)) throw new Error(`no screenshot at ${file}`);
  return readFileSync(file);
}

/**
 * Closes the tabs earlier runs left in Safari: a row of them takes the screen a journey measures.
 * Safari must not be running.
 */
export function forgetTabs(): void {
  const { udid } = journeyIphone();
  const safari = path.join(
    homedir(),
    'Library/Developer/CoreSimulator/Devices',
    udid,
    'data/Library/Safari',
  );
  for (const store of ['SafariTabs.db', 'BrowserState.db'])
    for (const end of ['', '-wal', '-shm']) rmSync(path.join(safari, store + end), { force: true });
}
