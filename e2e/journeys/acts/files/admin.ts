import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { parse } from 'yaml';
import { ownerApi } from '../../support/device/session.ts';
import { expect, lane } from '../../support/journey.ts';
import { runDir } from '../../support/paths.ts';
import { sh } from '../../support/shell.ts';

/** What the admin journeys share: the owner's API, the stored files and the commits. */

/** A short word no other run of a journey has used. */
export const unique = (): string =>
  `${Date.now().toString(36).slice(-5)}${Math.floor(Math.random() * 1296).toString(36)}`;

export async function api<T = Record<string, unknown>>(
  method: string,
  pathname: string,
  body?: unknown,
): Promise<T> {
  const answer = await ownerApi(lane, method, `/api/v1${pathname}`, body);
  if (answer.status >= 300)
    throw new Error(`${method} ${pathname}: ${answer.status} ${JSON.stringify(answer.json)}`);
  return answer.json as T;
}

/** Clean-up: take away what a journey made, when it is still there. */
export async function remove(...pathnames: string[]): Promise<void> {
  for (const pathname of pathnames) await ownerApi(lane, 'DELETE', `/api/v1${pathname}`);
}

const contentFile = (file: string) => path.join(runDir(), 'content', file);

export const storedText = (file: string): string => readFileSync(contentFile(file), 'utf8');

export function isStored(file: string): boolean {
  try {
    readFileSync(contentFile(file));
    return true;
  } catch {
    return false;
  }
}

/** The front matter of a markdown record of the log, with its body as `body`. */
export function stored(file: string): Record<string, unknown> {
  const [, head, ...body] = storedText(file).split(/^---$/m);
  return { ...(parse(head!) as Record<string, unknown>), body: body.join('---').trim() };
}

export const diveFile = (number: number): string => `dives/${String(number).padStart(5, '0')}.md`;

const bare = (name: 'content' | 'commons') => path.join(runDir(), 'remotes', `${name}.git`);

/** The head of the local bare remote: what has been pushed. */
export const pushedHead = (name: 'content' | 'commons' = 'content'): string =>
  sh('git', ['-C', bare(name), 'rev-parse', 'main']).trim();

export const pushedSince = (head: string): string[] =>
  sh('git', ['-C', bare('content'), 'log', '--format=%s', `${head}..main`])
    .split('\n')
    .filter(Boolean);

/** A commit with this message reached the remote, so it was both made and pushed. */
export async function expectPushed(since: string, message: string | RegExp): Promise<void> {
  await expect
    .poll(
      () =>
        pushedSince(since).some((subject) =>
          typeof message === 'string' ? subject === message : message.test(subject),
        ),
      { message: `pushed commit ${message}`, timeout: 60_000 },
    )
    .toBe(true);
}

export const toast = (page: Page, text: string | RegExp) => page.getByText(text).first();

export const dialog = (page: Page, title: string | RegExp) =>
  page.getByRole('dialog').filter({ hasText: title });
