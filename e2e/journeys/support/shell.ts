import { spawnSync, type SpawnSyncOptions } from 'node:child_process';

/** Run a program and return its output; a failure throws with the end of what it said. */
export function sh(command: string, args: string[], options: SpawnSyncOptions = {}): string {
  const done = spawnSync(command, args, {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    ...options,
  });
  if (done.error) throw new Error(`${command}: ${done.error.message}`);
  if (done.status !== 0) {
    const said = `${done.stderr ?? ''}${done.stdout ?? ''}`.trim().slice(-3000);
    throw new Error(`${command} ${args.slice(0, 6).join(' ')} failed (${done.status}): ${said}`);
  }
  return String(done.stdout ?? '');
}

export const git = (root: string, ...args: string[]): string =>
  sh('git', ['-C', root, ...args]).trim();
