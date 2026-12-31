import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { addFixtures } from './fixtures.ts';
import {
  COMMONS_SOURCE,
  CONTENT_SOURCE,
  HARNESS,
  KIT,
  MEDIA_SOURCE,
  runDir,
  SERVER,
  SITE,
} from './paths.ts';
import { git, sh } from './shell.ts';

/** The run's copies, the images and the containers (docs/flows/SAFETY.md). */

const COMPOSE = ['compose', '-p', 'divelog-journeys', '-f', path.join(HARNESS, 'compose.yml')];
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

export function compose(args: string[], env: Record<string, string> = {}): string {
  return sh('docker', [...COMPOSE, ...args], { env: { ...process.env, ...env } });
}

/** A clone at the pinned commit whose only remote is a bare repository inside the run folder. */
function cloneWithLocalRemote(source: string, commit: string, name: string): string {
  const copy = path.join(runDir(), name);
  const bare = path.join(runDir(), 'remotes', `${name}.git`);
  sh('git', ['clone', '--quiet', '--no-hardlinks', '--no-tags', source, copy]);
  git(copy, 'checkout', '--quiet', '-B', 'main', commit);
  git(copy, 'remote', 'remove', 'origin');
  git(copy, 'config', 'user.name', 'Journeys');
  git(copy, 'config', 'user.email', 'journeys@example.org');
  git(copy, 'config', 'commit.gpgsign', 'false');
  sh('git', ['init', '--quiet', '--bare', '--initial-branch=main', bare]);
  return copy;
}

/** Commit what the harness changed and connect the copy to its bare remote, by its container path. */
function publishCopy(name: string): void {
  const copy = path.join(runDir(), name);
  const bare = path.join(runDir(), 'remotes', `${name}.git`);
  git(copy, 'add', '-A');
  if (git(copy, 'status', '--porcelain')) git(copy, 'commit', '--quiet', '-m', 'Test data');
  git(copy, 'push', '--quiet', bare, 'main');
  git(copy, 'remote', 'add', 'origin', `/data/remotes/${name}.git`);
  git(copy, 'update-ref', 'refs/remotes/origin/main', 'main');
  git(copy, 'config', 'branch.main.remote', 'origin');
  git(copy, 'config', 'branch.main.merge', 'refs/heads/main');
}

function replaceAddresses(root: string): void {
  const found = sh('sh', ['-c', `git -C "$0" grep -Il '@' || true`, root]);
  for (const file of found.split('\n').filter(Boolean)) {
    const full = path.join(root, file);
    const text = readFileSync(full, 'utf8');
    const clean = text.replaceAll(EMAIL, 'nobody@example.org');
    if (clean !== text) writeFileSync(full, clean);
  }
}

/** An authority and a certificate that exist for this run only, for the Overpass stub. */
function overpassStub(): void {
  const dir = path.join(runDir(), 'overpass');
  mkdirSync(dir);
  copyFileSync(path.join(HARNESS, 'overpass.mjs'), path.join(dir, 'overpass.mjs'));
  const at = (file: string) => path.join(dir, file);
  const names = ['overpass-api.de', 'overpass.kumi.systems', 'lz4.overpass-api.de'];
  writeFileSync(
    at('ext.cnf'),
    `subjectAltName=${names.map((name) => `DNS:${name}`).join(',')}\n` +
      'authorityKeyIdentifier=keyid:always\nextendedKeyUsage=serverAuth\n',
  );
  const openssl = (...args: string[]) => sh('openssl', args, { cwd: dir });
  openssl(
    ...['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '7', '-subj', '/CN=Journey CA'],
    ...[
      '-addext',
      'keyUsage=critical,keyCertSign',
      '-addext',
      'subjectKeyIdentifier=hash',
      '-addext',
      'basicConstraints=critical,CA:TRUE',
      '-keyout',
      'ca.key',
      '-out',
      'ca.pem',
    ],
  );
  openssl(
    ...['req', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=overpass'],
    ...['-keyout', 'key.pem', '-out', 'req.pem'],
  );
  openssl(
    ...['x509', '-req', '-in', 'req.pem', '-CA', 'ca.pem', '-CAkey', 'ca.key', '-days', '7'],
    ...['-CAcreateserial', '-extfile', 'ext.cnf', '-out', 'cert.pem'],
  );
}

/** Fresh copies of the content, commons and media, an empty state, and what the gateway needs. */
export function prepareRun(): void {
  const dir = runDir();
  if (existsSync(path.join(dir, 'content'))) throw new Error(`${dir} already holds a run`);
  for (const part of ['remotes', 'state', 'logs', 'gateway'])
    mkdirSync(path.join(dir, part), { recursive: true });
  const lock = parse(readFileSync(path.join(HARNESS, 'content.lock'), 'utf8')) as {
    content: string;
    commons: string;
  };
  const content = cloneWithLocalRemote(CONTENT_SOURCE, lock.content, 'content');
  const commons = cloneWithLocalRemote(COMMONS_SOURCE, lock.commons, 'commons');
  replaceAddresses(content);
  replaceAddresses(commons);
  addFixtures(content, commons);
  publishCopy('content');
  publishCopy('commons');
  sh('cp', ['-c', '-R', MEDIA_SOURCE, path.join(dir, 'media')]);
  copyFileSync(path.join(HARNESS, 'Caddyfile'), path.join(dir, 'gateway/Caddyfile'));
  overpassStub();
}

/** Build the kit, the site and the server from the working trees. */
export function buildImages(): void {
  sh('pnpm', ['build'], { cwd: KIT });
  sh('docker', [
    ...['build', '--quiet', '--target', 'runtime', '-t', 'divelog-journeys/server', SERVER],
  ]);
  sh('docker', [
    ...['build', '--quiet', '-f', path.join(HARNESS, 'Site.Dockerfile')],
    ...['--build-context', `content=${path.join(runDir(), 'content/posts')}`],
    ...['--build-context', `kit=${KIT}`, '-t', 'divelog-journeys/site', SITE],
  ]);
}

const GIT_ON = { GIT_ENABLED: 'true', COMMONS_GIT_ENABLED: 'true' };

export function startStack(env: Record<string, string> = {}): void {
  compose(['up', '-d', '--wait', '--wait-timeout', '180'], { ...GIT_ON, ...env });
}

/** Restart one service with other settings, for the journeys that need them (captcha, dead mail). */
export function restartService(service: string, env: Record<string, string> = {}): void {
  compose(['up', '-d', '--wait', '--no-deps', '--force-recreate', service], { ...GIT_ON, ...env });
}

export function stopStack(): void {
  compose(['down', '--volumes', '--remove-orphans', '--timeout', '5'], {
    RUN_DIR: process.env.RUN_DIR ?? '/nonexistent',
  });
}

/** Remove the copies; the logs stay, for the report. */
export function removeCopies(): void {
  for (const part of readdirSync(runDir())) {
    if (part !== 'logs') rmSync(path.join(runDir(), part), { recursive: true, force: true });
  }
}

/** The way in to the stack, closed while a test is without a connection. */
export function frontDoor() {
  let closed = false;
  return {
    shut(to: boolean): void {
      if (to === closed) return;
      compose([to ? 'pause' : 'unpause', 'gateway']);
      closed = to;
    },
  };
}
