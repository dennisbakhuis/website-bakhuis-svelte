import { chmodSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { runDir } from '../../support/paths.ts';
import { git, sh } from '../../support/shell.ts';

/** Commit to the local bare remotes the way somebody on another machine would. */

export const remoteRepo = (name: 'content' | 'commons'): string =>
  path.join(runDir(), 'remotes', `${name}.git`);

export function otherClone(name: 'content' | 'commons', dir: string): string {
  sh('git', ['clone', '-q', remoteRepo(name), dir]);
  git(dir, 'config', 'user.name', 'Journeys');
  git(dir, 'config', 'user.email', 'journeys@example.org');
  git(dir, 'config', 'commit.gpgsign', 'false');
  return dir;
}

export function publish(dir: string, message: string, files: Record<string, string | null>): void {
  git(dir, 'pull', '-q', '--rebase');
  for (const [file, text] of Object.entries(files)) {
    if (text === null) rmSync(path.join(dir, file), { force: true });
    else writeFileSync(path.join(dir, file), text);
  }
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', message);
  git(dir, 'push', '-q');
}

export function commonsSite(id: string, name: string, revision: number): string {
  const changelog = Array.from(
    { length: revision },
    (_, i) =>
      `- revision: ${revision - i}\n  date: '1999-01-0${revision - i}'\n  author: Journeys\n  note: Journey revision ${revision - i}`,
  ).join('\n');
  return `---
site_id: ${id}
name: ${name}
region: lot-karst
country: FRA
type: quarry
lat: 44.6
lon: 1.7
location_visibility: exact
water: fresh
halocline: false
summary: Revision ${revision} of a journey site.
revision: ${revision}
changelog:
${changelog}
---
`;
}

/** Make the content remote refuse every push until the returned function is called. */
export function refusePushes(): () => void {
  const hook = path.join(remoteRepo('content'), 'hooks', 'pre-receive');
  writeFileSync(hook, '#!/bin/sh\necho "refused by a journey" >&2\nexit 1\n');
  chmodSync(hook, 0o755);
  return () => rmSync(hook, { force: true });
}
