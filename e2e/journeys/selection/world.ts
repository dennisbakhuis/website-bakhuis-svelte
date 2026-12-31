import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { JourneyResult, Lane, LaneRun, Outcome } from '../types.ts';
import type { BrowserVersions } from './browsers.ts';
import { type Snapshot, takeSnapshot } from './fingerprint.ts';
import { type Decision, select, type SelectOptions, type Selection } from './select.ts';
import type { Roots } from './sources.ts';
import { readState, recordLane } from './state.ts';

/** A small copy of the five repositories in a temporary folder, for the tests. */

const COMMIT = 'a3c1814153f6e2087235c2080ec64163845f893c';

export const lockText = (tag: string): string => `importers:
  .:
    dependencies:
      '@blog/kit':
        specifier: github:x/blog#v1
        version: https://codeload.github.com/x/blog/tar.gz/${COMMIT}#path:packages/kit
      '@divelog/kit':
        specifier: github:x/divelog#${tag}
        version: https://codeload.github.com/x/divelog/tar.gz/${tag}#path:packages/kit
      zod:
        specifier: ^4.0.0
        version: 4.0.0
packages:
  '@divelog/kit@https://codeload.github.com/x/divelog/tar.gz/${tag}#path:packages/kit':
    resolution: {path: packages/kit, tarball: https://codeload.github.com/x/divelog/tar.gz/${tag}}
    version: ${tag}
    engines: {node: '>=26'}
`;
export const packageText = (tag: string, version: string, zod = '4'): string => `{
  "name": "site",
  "version": "${version}",
  "dependencies": {
    "@divelog/kit": "github:x/divelog#${tag}",
    "zod": "${zod}"
  }
}
`;

const tasks = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'R1', 'R2', 'R3', 'R4', 'R5'];

const SITE: Record<string, string> = {
  VERSION: '1.0.0\n',
  'package.json': packageText('v1', '1.0.0'),
  'pnpm-lock.yaml': lockText('v1'),
  'src/hooks.ts': 'hooks',
  'src/contact.ts': 'contact',
  'src/blog/[slug]/page.ts': 'blog',
  'README.md': 'read me',
  'docs/flows/01-visitor.md':
    '# 01\n\n## Flows\n\n### 01-1.1 Contact\n\ntext\n\n### 01-1.2 Blog\n\ntext\n',
  'docs/flows/03-diver.md':
    '# 03\n\n### 03-1.1 The site map\n\ntext\n\n### 03-1.2 A dive\n\ntext\n',
  'docs/flows/07-editors.md': `# 07\n\n## Tasks\n\n| Task | Record | Before |\n| --- | --- | --- |\n${tasks
    .map((task) => `| ${task} | x | 10 (8 taps) |`)
    .join('\n')}\n\n### 07-1.1 Draw a map\n\ntext\n\n### 07-1.2 Draw a route\n\ntext\n`,
  'docs/flows/EDITOR-JOBS.md':
    '# Jobs\n\n| ID | Job | Steps | Max | Today |\n| --- | --- | --- | --- | --- |\n| A1 | Open | tap | 2 | yes |\n| B1 | Go on | tap | 2 each | no |\n| G5 | Point | point | 0 | no |\n',
  'e2e/journeys/support/helper.ts': 'helper',
  'e2e/journeys/support/chrome.ts': 'chrome driver',
  'e2e/journeys/support/ios.ts': 'ios driver',
  'e2e/journeys/support/safari.ts': 'safari driver',
  'e2e/journeys/acts/00-smoke.spec.ts': "test('smoke', { tag: ['@smoke'] }, async () => {});\n",
  'e2e/journeys/acts/10-visitor.spec.ts': `test('contact', { tag: ['@01-1.1'] }, async () => {});
test('blog', { tag: '@01-1.2' }, async () => {});
`,
  'e2e/journeys/acts/30-diver.spec.ts': `test('map', { tag: ['@03-1.1'] }, async () => {});
test('dive', { tag: ['@03-1.2'] }, async () => {});
`,
  'e2e/journeys/acts/70-editors.spec.ts': `test('draw', { tag: ['@07-1.1'] }, async () => {});
test('route', { tag: ['@07-1.2'] }, async () => {});
`,
  'e2e/journeys/flow-map.yml': `areas:
  site-contact: { root: site, globs: ['src/contact.ts'], routes: ['/contact'] }
  site-blog: { root: site, globs: ['src/blog/[slug]/**'], routes: ['/blog/**'] }
  content-posts: { root: content, globs: ['posts/**'] }
  content-log: { root: content, globs: ['dives/**'] }
  kit-map: { root: kit, globs: ['src/map/**'], routes: ['/dive/map'] }
  kit-editor: { root: kit, globs: ['src/editor/**'], routes: ['/admin/map'] }
  kit-route: { root: kit, globs: ['src/route/**'], routes: ['/admin/route'] }
  server-dives: { root: server, globs: ['api/**'], routes: ['/api/dives'] }
shared:
  site: ['src/hooks.ts', 'package.json', 'pnpm-lock.yaml', 'VERSION']
  harness: ['e2e/journeys/support/helper.ts']
  kit: ['src/core/**', 'src/lib/version.ts', 'package.json']
  server: ['core/**', 'pyproject.toml']
  commons: ['sites/**']
lanes:
  chrome: ['e2e/journeys/support/chrome.ts']
  webkit: ['e2e/journeys/support/chrome.ts']
  ios: ['e2e/journeys/support/ios.ts']
  safari: ['e2e/journeys/support/safari.ts']
editors: { map: [kit-editor], route: [kit-route] }
ignore:
  - { root: site, globs: ['README.md', 'docs/**'], reason: text }
  - { root: site, globs: ['e2e/journeys/flow-map.yml', 'e2e/journeys/content.lock', 'e2e/journeys/acts/00-smoke.spec.ts'], reason: own rules }
  - { root: divelog, globs: ['README.md'], reason: text }
jobs:
  A1: { flow: 07-1.1 }
  B1: { flow: 07-1.2 }
  G5: { flow: 07-1.1, lanes: [chrome, webkit], why: a finger cannot point }
flows:
  01-1.1: { areas: [site-contact], lanes: [chrome, ios] }
  01-1.2: { areas: [site-blog, content-posts], lanes: [chrome, ios] }
  03-1.1: { areas: [kit-map, content-log], lanes: [chrome, ios] }
  03-1.2: { areas: [server-dives, content-log], lanes: [chrome, ios] }
  07-1.1: { areas: [kit-editor], lanes: [chrome, webkit, ios] }
  07-1.2: { areas: [kit-route], lanes: [chrome, webkit, ios] }
`,
};
const DIVELOG: Record<string, string> = {
  'README.md': 'read me',
  'packages/kit/package.json': '{\n  "version": "1.0.0"\n}\n',
  'packages/kit/src/lib/version.ts':
    "export const KIT_VERSION = '1.0.0';\nexport const SUPPORTED_API = 1;\n",
  'packages/kit/src/core/a.ts': 'core',
  'packages/kit/src/map/SiteMapView.svelte': 'map',
  'packages/kit/src/editor/Editor.svelte': 'editor',
  'packages/kit/src/route/Route.svelte': 'route',
  'packages/server/pyproject.toml': '[project]\nname = "server"\nversion = "1.0.0"\n',
  'packages/server/core/a.py': 'core',
  'packages/server/api/dives.py': 'dives',
};

/** What each test of the small site requests. */
const REQUESTS: Record<string, string> = {
  contact: '/contact',
  blog: '/blog/one',
  map: '/dive/map',
  dive: '/api/dives?page=2',
  draw: '/admin/map',
  route: '/admin/route',
};

export class World {
  readonly dir = mkdtempSync(path.join(tmpdir(), 'selection-'));
  readonly roots: Roots;
  readonly versions: Record<Lane, string> = {
    chrome: 'Chrome 1',
    webkit: 'WebKit 1 (1)',
    ios: 'iOS-1, iPhone, Xcode 1',
    safari: 'Safari 1, macOS 1',
  };
  private count = 0;

  /** A new world, or a copy of one: that is much faster than making its repositories again. */
  constructor(source?: World) {
    const at = (name: string) => path.join(this.dir, name);
    this.roots = {
      site: at('site'),
      divelog: at('divelog'),
      content: at('content'),
      commons: at('commons'),
      media: at('media'),
      state: at('state/state.json'),
    };
    if (source) {
      cpSync(source.dir, this.dir, { recursive: true, preserveTimestamps: true });
      return;
    }
    this.write('content', { 'posts/one.md': 'post', 'dives/1.md': 'key: scans/a.jpg' });
    this.write('commons', { 'sites/a.md': 'a site' });
    this.write('media', { 'scans/a.jpg': 'a', 'scans/a-w800.webp': 'a', 'scans/b.jpg': 'b' });
    this.write('site', SITE);
    this.write('divelog', DIVELOG);
    this.commit('content');
    this.commit('commons');
    this.pin();
    this.commit('site');
    this.commit('divelog');
  }

  write(root: keyof Roots, files: Record<string, string>): void {
    for (const [name, text] of Object.entries(files)) {
      const file = path.join(this.roots[root], name);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, text);
    }
  }

  read(root: keyof Roots, file: string): string {
    return readFileSync(path.join(this.roots[root], file), 'utf8');
  }

  edit(root: keyof Roots, file: string, from: string, to: string): void {
    const text = this.read(root, file);
    if (!text.includes(from)) throw new Error(`${file} does not hold "${from}"`);
    this.write(root, { [file]: text.replaceAll(from, to) });
  }

  git(root: keyof Roots, ...args: string[]): string {
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
    );
    const settings = ['user.name=Test', 'user.email=test@example.org', 'commit.gpgsign=false'];
    return execFileSync(
      'git',
      [...settings.flatMap((setting) => ['-c', setting]), '-C', this.roots[root], ...args],
      { encoding: 'utf8', env: { ...env, GIT_CONFIG_GLOBAL: '/dev/null' } },
    ).trim();
  }

  commit(root: keyof Roots): void {
    this.git(root, 'init', '--quiet');
    this.git(root, 'add', '-A');
    this.git(root, 'commit', '--quiet', '-m', 'state');
  }

  /** Point content.lock at what the two content repositories hold now. */
  pin(): void {
    const [content, commons] = [
      this.git('content', 'rev-parse', 'HEAD'),
      this.git('commons', 'rev-parse', 'HEAD'),
    ];
    this.write('site', {
      'e2e/journeys/content.lock': `content: '${content}'\ncommons: '${commons}'\n`,
    });
  }

  get browsers(): BrowserVersions {
    return {
      chrome: () => this.versions.chrome,
      webkit: () => this.versions.webkit,
      ios: () => this.versions.ios,
      safari: () => this.versions.safari,
    };
  }

  snap(): Snapshot {
    return takeSnapshot(this.roots, this.browsers);
  }

  /** A run of every test of a lane, all clean unless `outcomes` names a test by its title. */
  laneRun(lane: Lane, outcomes: Record<string, Outcome> = {}): LaneRun {
    this.count += 1;
    const tests = this.snap().tests.filter((test) => !test.skips.includes(lane));
    const date = new Date().toISOString();
    return {
      runId: `run-${this.count}`,
      lane,
      startedAt: date,
      finishedAt: date,
      browser: this.versions[lane],
      smokePassed: true,
      findings: [],
      results: tests.map((test): JourneyResult => ({
        title: test.title!,
        file: test.file,
        flows: test.flows,
        lane,
        outcome: outcomes[test.title!] ?? 'clean',
        screenshots: [],
        requests: [REQUESTS[test.title!] ?? '/contact'],
      })),
    };
  }

  record(run: LaneRun, before = this.snap(), after = this.snap()): void {
    recordLane(this.roots.state, run, before, after);
  }

  /** Record a clean pass of everything in chrome and ios. */
  recordAll(): void {
    this.record(this.laneRun('chrome'));
    this.record(this.laneRun('ios'));
  }

  select(options: SelectOptions = {}): Selection {
    return select(this.snap(), readState(this.roots.state), {
      lanes: ['chrome', 'ios'],
      ...options,
    });
  }

  /** What runs, as `<flow> <lane>` to the reason. */
  toRun(options: SelectOptions = {}): Record<string, string> {
    return Object.fromEntries(
      this.select(options)
        .decisions.filter((decision: Decision) => decision.run)
        .map(({ flow, lane, reason }) => [`${flow} ${lane}`, reason]),
    );
  }

  remove(): void {
    rmSync(this.dir, { recursive: true, force: true });
  }
}
