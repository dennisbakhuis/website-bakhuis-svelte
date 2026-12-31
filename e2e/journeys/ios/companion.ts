import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, unlinkSync } from 'node:fs';
import net from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';

const SOCKET_WAIT_MS = 20_000;
const POLL_MS = 250;

let started: ChildProcess | undefined;

/** Unix socket the idb client looks for when it talks to the companion of `udid`. */
export function companionSocket(udid: string): string {
  return `/tmp/idb/${udid}_companion.sock`;
}

function accepts(socketPath: string): Promise<boolean> {
  return new Promise((resolve) => {
    const connection = net.connect(socketPath);
    connection.once('connect', () => {
      connection.destroy();
      resolve(true);
    });
    connection.once('error', () => resolve(false));
  });
}

/**
 * Make sure an idb companion serves `udid`.
 *
 * A companion somebody else started (its socket accepts connections) is left
 * alone. Otherwise a stale socket file is removed, `idb_companion` is started
 * for the simulator and waited for (20 s at most). Whatever this started is
 * stopped again by `stopCompanion`.
 */
export async function ensureCompanion(udid: string): Promise<void> {
  const socketPath = companionSocket(udid);
  if (await accepts(socketPath)) {
    if (!started) console.log(`idb companion for ${udid} already running, leaving it alone`);
    return;
  }
  if (existsSync(socketPath)) unlinkSync(socketPath);
  console.log(`starting idb companion for ${udid}`);
  const child = spawn('idb_companion', ['--udid', udid, '--grpc-domain-sock', socketPath], {
    stdio: 'ignore',
  });
  started = child;
  let failure: Error | undefined;
  child.once('error', (error) => {
    failure = new Error(
      `idb_companion could not be started: ${error.message} (brew install idb-companion)`,
    );
  });
  child.once('exit', (code) => {
    failure ??= new Error(`idb_companion exited with code ${code} before its socket appeared`);
  });
  const deadline = Date.now() + SOCKET_WAIT_MS;
  while (Date.now() < deadline) {
    if (failure) break;
    if (existsSync(socketPath) && (await accepts(socketPath))) {
      spawnSync('idb', ['connect', udid], { encoding: 'utf8', timeout: 15_000 });
      return;
    }
    await sleep(POLL_MS);
  }
  stopCompanion();
  throw (
    failure ??
    new Error(`idb companion socket ${socketPath} did not appear within ${SOCKET_WAIT_MS / 1000} s`)
  );
}

/** Stop the companion started by `ensureCompanion`, if any. */
export function stopCompanion(): void {
  const child = started;
  started = undefined;
  if (!child) return;
  if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    stopCompanion();
    process.exit(130);
  });
}
process.once('exit', stopCompanion);
