import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, readlinkSync, statSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

/** Where the selection reads its files. The content repo and the commons are only read by commit. */
export interface Roots {
  site: string;
  /** Worktree of the divelog monorepo; the kit is `packages/kit`, the server `packages/server`. */
  divelog: string;
  content: string;
  commons: string;
  media: string;
  /** The state file itself. */
  state: string;
}

export const ROOT_NAMES = ['site', 'kit', 'server', 'divelog', 'content', 'commons'] as const;
export type RootName = (typeof ROOT_NAMES)[number];

/** `hash` leaves out version stamps and kit pins, `raw` does not. */
export interface FileHash {
  hash: string;
  raw: string;
}
export type Tree = Map<string, FileHash>;
export type Trees = Record<RootName, Tree>;

export interface ContentLock {
  content: string;
  commons: string;
}

export const LOCK_FILE = 'e2e/journeys/content.lock';

export const sha = (data: string | Buffer): string =>
  createHash('sha256').update(data).digest('hex').slice(0, 24);

export const errorText = (error: unknown): string =>
  error instanceof Error ? (error.message.split('\n')[0] ?? '') : String(error);

export const isMissing = (error: unknown): boolean =>
  ['ENOENT', 'ENOTDIR'].includes((error as NodeJS.ErrnoException)?.code ?? '');

/** Run git without the caller's git variables and without taking optional locks. */
export function git(root: string, args: string[], allowed: number[] = [0]): string {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
  );
  const done = spawnSync('git', ['-C', root, ...args], {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    env: { ...env, GIT_OPTIONAL_LOCKS: '0' },
  });
  if (done.error) throw done.error;
  if (!allowed.includes(done.status ?? -1))
    throw new Error(`git ${args[0]} in ${root}: ${done.stderr.trim().split('\n')[0]}`);
  return done.stdout;
}

const dropKitPins = (lock: string): string =>
  lock
    .replace(/^ {6}'@(?:blog|divelog)\/kit':\n(?: {8}.*\n)*/gm, '')
    .replace(
      /^ {2}'@(?:blog|divelog)\/kit@.*\n(?: {4}resolution:.*\n)?(?: {4}version:.*\n)?/gm,
      '',
    );

/** The text without the version stamps; undefined for a file that has none. */
function withoutStamps(root: RootName, file: string, text: () => string): string | undefined {
  if (root === 'site' && file === 'VERSION') return '';
  if (root === 'site' && file === 'pnpm-lock.yaml') return dropKitPins(text());
  if (root === 'kit' && file === 'src/lib/version.ts')
    return text().replace(/(KIT_VERSION = ')[^']*/, '$1');
  switch (path.basename(file)) {
    case 'package.json':
      return text().replace(/^ {2}"version": .*\n|^ {4}"@(?:blog|divelog)\/kit": .*\n/gm, '');
    case 'pyproject.toml':
      return text().replace(/(\[project\]\n(?:[^[\n].*\n|\n)*?version = ")[^"]*/, '$1');
    case 'uv.lock':
      return text().replace(/(\nversion = ")[^"]*(?="\nsource = \{ (?:editable|virtual) )/g, '$1');
    default:
      return undefined;
  }
}

function hashFile(root: RootName, file: string, full: string): FileHash | undefined {
  try {
    const stat = lstatSync(full);
    if (stat.isDirectory()) throw new Error(`${full} is a nested repository`);
    if (stat.isSymbolicLink()) {
      const link = sha(`link ${readlinkSync(full)}`);
      return { hash: link, raw: link };
    }
    const data = readFileSync(full);
    const mode = stat.mode & 0o111 ? 'x' : '-';
    const raw = sha(Buffer.concat([Buffer.from(mode), data]));
    const plain = withoutStamps(root, file, () => data.toString('utf8'));
    return { hash: plain === undefined ? raw : sha(mode + plain), raw };
  } catch (error) {
    if (isMissing(error)) return undefined;
    throw error;
  }
}

/** Tracked and untracked files on disk, as `[root, path in that root, full path]`. */
function workingTree(dir: string, place: (file: string) => [RootName, string]): Partial<Trees> {
  const trees: Partial<Trees> = {};
  const listed = git(dir, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']);
  for (const file of new Set(listed.split('\0').filter(Boolean))) {
    const [root, name] = place(file);
    const hash = hashFile(root, name, path.join(dir, file));
    if (hash) (trees[root] ??= new Map()).set(name, hash);
  }
  return trees;
}

function pinnedTree(dir: string, commit: string): Tree {
  const tree: Tree = new Map();
  for (const line of git(dir, ['ls-tree', '-r', '-z', commit]).split('\0').filter(Boolean)) {
    const tab = line.indexOf('\t');
    const hash = sha(line.slice(0, tab));
    tree.set(line.slice(tab + 1), { hash, raw: hash });
  }
  return tree;
}

/** The commits of the test data. Throws when one is missing or is not a full commit id. */
export function readContentLock(site: string): ContentLock {
  const lock = parse(readFileSync(path.join(site, LOCK_FILE), 'utf8')) as Partial<ContentLock>;
  for (const name of ['content', 'commons'] as const)
    if (!/^[0-9a-f]{40}$/.test(String(lock?.[name])))
      throw new Error(`content.lock: "${name}" is not a full commit id`);
  return lock as ContentLock;
}

/** Every file of every root. Throws on the first thing that cannot be read. */
export function readTrees(roots: Roots, lock: ContentLock): Trees {
  const site = workingTree(roots.site, (file) => ['site', file]);
  const divelog = workingTree(roots.divelog, (file) => {
    const match = /^packages\/(kit|server)\/(.+)$/.exec(file);
    return match ? [match[1] as RootName, match[2]!] : ['divelog', file];
  });
  const trees: Partial<Trees> = {
    divelog: new Map(),
    ...site,
    ...divelog,
    content: pinnedTree(roots.content, lock.content),
    commons: pinnedTree(roots.commons, lock.commons),
  };
  for (const root of ['site', 'kit', 'server', 'content', 'commons'] as const)
    if (!trees[root]?.size) throw new Error(`no files found for ${root}`);
  return trees as Trees;
}

const TOKEN = '[[:alnum:]_.@-]+\\.[[:alpha:]][[:alnum:]]{1,4}';
const stem = (file: string): string =>
  path.basename(file, path.extname(file)).replace(/-(?:thumb|w\d+)$/, '');

/**
 * Size and date of the media the pinned content uses. All map tiles count; an upload counts when
 * the content names it, in any size, so a photo added to the live log changes nothing.
 */
export function readMedia(roots: Roots, lock: ContentLock): Record<string, string> {
  const named = new Set(
    (['content', 'commons'] as const).flatMap((root) =>
      git(roots[root], ['grep', '-hoIE', TOKEN, lock[root]], [0, 1]).split('\n').map(stem),
    ),
  );
  const media: Record<string, string> = {};
  for (const file of (readdirSync(roots.media, { recursive: true }) as string[]).sort()) {
    if (path.basename(file) === '.DS_Store' || file.startsWith('.git/')) continue;
    const unreadableName = !/^[\w.@-]+$/.test(path.basename(file));
    if (!file.startsWith('tiles/') && !unreadableName && !named.has(stem(file))) continue;
    const stat = statSync(path.join(roots.media, file));
    if (stat.isFile()) media[file] = `${stat.size}@${Math.floor(stat.mtimeMs)}`;
  }
  return media;
}

/** The commit of `@blog/kit` in the site's lock file: the one kit that is not a working tree. */
export function blogKitCommit(site: string): string {
  const lock = readFileSync(path.join(site, 'pnpm-lock.yaml'), 'utf8');
  const commit = /\/blog\/tar\.gz\/([0-9a-f]{40})/.exec(lock)?.[1];
  if (!commit) throw new Error('no locked commit of @blog/kit in pnpm-lock.yaml');
  return commit;
}

/** Commits under test, with a mark for uncommitted work. */
export function readVersions(roots: Roots, lock: ContentLock): Record<string, string> {
  const head = (dir: string) =>
    git(dir, ['rev-parse', '--short=12', 'HEAD']).trim() +
    (git(dir, ['status', '--porcelain']).trim() ? '-dirty' : '');
  return { site: head(roots.site), divelog: head(roots.divelog), ...lock };
}
