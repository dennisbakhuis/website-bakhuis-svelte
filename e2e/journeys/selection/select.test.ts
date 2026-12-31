import assert from 'node:assert/strict';
import { chmodSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { after, afterEach, beforeEach, describe, test } from 'node:test';
import { formatSelection } from './select.ts';
import { readState } from './state.ts';
import { lockText, packageText, World } from './world.ts';

const clean = new World();
clean.recordAll();
after(() => clean.remove());

let world: World;
beforeEach(() => {
  world = new World(clean);
});
afterEach(() => world.remove());

const both = (flow: string, reason: string) => ({
  [`${flow} chrome`]: reason,
  [`${flow} ios`]: reason,
});
const ALL = 12;

const changeState = (change: (state: ReturnType<typeof readState>['state']) => void): void => {
  const { state } = readState(world.roots.state);
  change(state);
  writeFileSync(world.roots.state, JSON.stringify(state));
};

describe('what changed', () => {
  test('nothing changed: everything is reused, and the smoke test still runs in chrome', () => {
    assert.deepEqual(world.toRun(), {});
    const selection = world.select();
    assert.deepEqual(selection.problems, []);
    assert.equal(selection.decisions.length, ALL);
    assert.match(selection.decisions[0]!.reason, /^unchanged since \d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(
      selection.smoke.map(({ lane, run }) => [lane, run]),
      [
        ['chrome', true],
        ['ios', false],
      ],
    );
    assert.match(formatSelection(selection), /^run {3}smoke +chrome +smoke$/m);
  });

  test('without a state everything runs', () => {
    rmSync(world.roots.state);
    assert.equal(Object.keys(world.toRun()).length, ALL);
    assert.match(world.toRun()['01-1.1 chrome']!, /^no result/);
  });

  test('one uncommitted site file, named in the reason', () => {
    world.write('site', { 'src/contact.ts': 'other' });
    assert.deepEqual(world.toRun(), both('01-1.1', 'changed: site-contact (contact.ts)'));
    world.commit('site');
    assert.deepEqual(world.toRun(), both('01-1.1', 'changed: site-contact (contact.ts)'));
  });

  test('an untracked and a deleted file, also in a folder with brackets', () => {
    world.write('site', { 'src/blog/[slug]/new.ts': 'new' });
    assert.deepEqual(world.toRun(), both('01-1.2', 'changed: site-blog (new.ts)'));
    rmSync(path.join(world.roots.site, 'src/blog/[slug]/new.ts'));
    assert.deepEqual(world.toRun(), {});
    world.write('site', { 'src/blog/[slug]/other.ts': 'other' });
    rmSync(path.join(world.roots.site, 'src/blog/[slug]/page.ts'));
    assert.deepEqual(world.toRun(), both('01-1.2', 'changed: site-blog (other.ts, page.ts)'));
  });

  test('a file mode counts as content', () => {
    chmodSync(path.join(world.roots.site, 'src/contact.ts'), 0o755);
    assert.deepEqual(world.toRun(), both('01-1.1', 'changed: site-contact (contact.ts)'));
  });

  test('a site shared file changes every flow', () => {
    world.write('site', { 'src/hooks.ts': 'other' });
    assert.equal(Object.keys(world.toRun()).length, ALL);
  });

  test('the kit in one area', () => {
    world.write('divelog', { 'packages/kit/src/map/SiteMapView.svelte': 'other' });
    assert.deepEqual(world.toRun(), both('03-1.1', 'changed: kit-map (SiteMapView.svelte)'));
  });

  test('kit shared and server shared change every flow that reaches the log', () => {
    const log = ['03-1.1', '03-1.2', '07-1.1', '07-1.2'];
    for (const file of ['packages/kit/src/core/a.ts', 'packages/server/core/a.py']) {
      const old = world.read('divelog', file);
      world.write('divelog', { [file]: 'other' });
      assert.deepEqual([...new Set(Object.keys(world.toRun()).map((k) => k.slice(0, 6)))], log);
      world.write('divelog', { [file]: old });
    }
    assert.deepEqual(world.toRun(), {});
  });

  test('a server-only change', () => {
    world.write('divelog', { 'packages/server/api/dives.py': 'other' });
    assert.deepEqual(world.toRun(), both('03-1.2', 'changed: server-dives (dives.py)'));
  });

  test('a missing worktree runs everything', () => {
    renameSync(world.roots.divelog, `${world.roots.divelog}-gone`);
    const runs = world.toRun();
    assert.equal(Object.keys(runs).length, ALL);
    assert.match(runs['01-1.1 chrome']!, /^files: /);
  });

  test('a missing or damaged content.lock runs everything', () => {
    world.write('site', { 'e2e/journeys/content.lock': "content: 'abc'\ncommons: 'abc'\n" });
    assert.equal(Object.keys(world.toRun()).length, ALL);
    rmSync(path.join(world.roots.site, 'e2e/journeys/content.lock'));
    assert.equal(Object.keys(world.toRun()).length, ALL);
  });

  test('newer content counts only once content.lock moves, posts apart from the log', () => {
    world.write('content', { 'posts/two.md': 'post' });
    world.commit('content');
    assert.deepEqual(world.toRun(), {});
    world.pin();
    assert.deepEqual(world.toRun(), both('01-1.2', 'changed: content-posts (two.md)'));
    world.write('content', { 'dives/2.md': 'dive' });
    world.commit('content');
    world.pin();
    assert.deepEqual(Object.keys(world.toRun()), [
      ...Object.keys(both('01-1.2', '')),
      ...Object.keys(both('03-1.1', '')),
      ...Object.keys(both('03-1.2', '')),
    ]);
  });

  test('media: only files the pinned content uses, by size and date', () => {
    const touch = (file: string) =>
      utimesSync(path.join(world.roots.media, file), new Date(), new Date(1_000_000));
    world.write('media', { 'scans/new.jpg': 'new' });
    touch('scans/b.jpg');
    assert.deepEqual(world.toRun(), {});
    touch('scans/a-w800.webp');
    assert.equal(world.toRun()['03-1.1 ios'], 'changed: media (a-w800.webp)');
    assert.equal(world.toRun()['01-1.1 ios'], undefined);
    assert.ok(statSync(path.join(world.roots.media, 'scans/a.jpg')).isFile());
  });

  test('a harness helper changes everything, a lane driver its lane', () => {
    world.write('site', { 'e2e/journeys/support/ios.ts': 'other' });
    assert.deepEqual([...new Set(Object.keys(world.toRun()).map((key) => key.slice(7)))], ['ios']);
    assert.equal(world.toRun()['01-1.1 ios'], 'changed: ios driver (ios.ts)');
    world.write('site', { 'e2e/journeys/support/helper.ts': 'other' });
    assert.equal(Object.keys(world.toRun()).length, ALL);
  });

  test('a browser version changes its lane; an unknown one is never trusted', () => {
    world.versions.chrome = 'Chrome 2';
    assert.equal(world.toRun()['01-1.1 chrome'], 'changed: browser (Chrome 1 -> Chrome 2)');
    assert.equal(world.toRun()['01-1.1 ios'], undefined);
    world.versions.chrome = '';
    assert.match(world.toRun()['01-1.1 chrome']!, /^browser version unknown/);
  });

  test('the section of a flow, its modes and its journey file', () => {
    world.edit('site', 'docs/flows/01-visitor.md', '### 01-1.2 Blog', '### 01-1.2 The blog');
    assert.deepEqual(world.toRun(), both('01-1.2', 'changed: flow doc (01-1.2)'));
    world.edit('site', 'docs/flows/01-visitor.md', '### 01-1.2 The blog', '### 01-1.2 Blog');
    const map = 'e2e/journeys/flow-map.yml';
    world.edit('site', map, '[site-contact], ', '[site-contact], modes: { captcha: true }, ');
    assert.deepEqual(Object.keys(world.toRun()), Object.keys(both('01-1.1', '')));
    world.edit('site', map, 'modes: { captcha: true }, ', '');
    world.edit('site', 'e2e/journeys/acts/30-diver.spec.ts', '{});', '{ more(); });');
    assert.equal(world.toRun()['03-1.1 ios'], 'changed: journey (30-diver.spec.ts)');
  });

  test('version stamps and kit pins do not count, everything next to them does', () => {
    world.write('site', {
      VERSION: '2.0.0\n',
      'package.json': packageText('v2', '2.0.0'),
      'pnpm-lock.yaml': lockText('v2'),
    });
    for (const file of ['kit/package.json', 'kit/src/lib/version.ts', 'server/pyproject.toml'])
      world.edit('divelog', `packages/${file}`, '1.0.0', '2.0.0');
    assert.deepEqual(world.toRun(), {});
    world.edit('divelog', 'packages/kit/src/lib/version.ts', 'API = 1', 'API = 2');
    assert.equal(world.toRun()['03-1.1 ios'], 'changed: shared kit (version.ts)');
    world.write('site', { 'package.json': packageText('v2', '2.0.0', '5') });
    assert.equal(world.toRun()['01-1.1 ios'], 'changed: shared site (package.json)');
  });

  test('another commit of the blog kit changes every flow', () => {
    world.edit('site', 'pnpm-lock.yaml', 'a3c18141', 'b3c18141');
    assert.equal(Object.keys(world.toRun()).length, ALL);
    assert.match(world.toRun()['01-1.1 ios']!, /@blog\/kit \(a3c1.* -> b3c1/);
  });

  test('an area added to or taken from a flow', () => {
    const map = 'e2e/journeys/flow-map.yml';
    world.edit('site', map, '[site-blog, content-posts]', '[site-blog]');
    assert.deepEqual(world.toRun(), both('01-1.2', 'changed: content-posts (no longer listed)'));
    world.edit('site', map, '[site-blog]', '[site-blog, content-posts, site-contact]');
    assert.deepEqual(world.toRun(), both('01-1.2', 'changed: site-contact (new for this flow)'));
  });
});

describe('the last result', () => {
  test('anything but a clean pass runs again', () => {
    for (const outcome of ['failed', 'unstable', 'skipped', 'blocked', 'not-testable'] as const) {
      world.record(world.laneRun('chrome', { contact: outcome }));
      assert.deepEqual(world.toRun(), { '01-1.1 chrome': `last result: ${outcome}` });
    }
  });

  test('a flow is partial when one of its tests has no result', () => {
    world.edit(
      'site',
      'e2e/journeys/acts/10-visitor.spec.ts',
      "'@01-1.2' }",
      "['@01-1.2'] }, async () => {});\ntest('blog again', { tag: '@01-1.2' }",
    );
    const run = world.laneRun('chrome');
    run.results = run.results.filter((result) => result.title !== 'blog');
    world.record(run);
    assert.equal(world.toRun()['01-1.2 chrome'], 'last result: partial');
    assert.equal(world.toRun()['01-1.1 chrome'], undefined);
  });

  test('a failed smoke test makes the results of its lane worthless', () => {
    world.record({ ...world.laneRun('chrome'), smokePassed: false });
    assert.match(world.toRun()['01-1.1 chrome']!, /the smoke test did not pass/);
  });

  test('a change during the run', () => {
    const before = world.snap();
    const run = world.laneRun('chrome');
    world.write('site', { 'src/contact.ts': 'other' });
    world.record(run, before);
    assert.match(
      world.toRun()['01-1.1 chrome']!,
      /not reusable: changed during the run: site-contact \(contact\.ts\)/,
    );
    assert.equal(world.toRun()['01-1.2 chrome'], undefined);
    assert.equal(readState(world.roots.state).state.smoke.chrome!.product, '');
  });

  test('a request served by an area the flow does not list, or by none, is a map gap', () => {
    const run = world.laneRun('chrome');
    run.results.find((result) => result.title === 'contact')!.requests = ['/api/dives'];
    run.results.find((result) => result.title === 'blog')!.requests = ['/blog/', '/unknown'];
    run.results.find((result) => result.title === 'map')!.requests = [];
    world.record(run);
    const runs = world.toRun();
    assert.match(runs['01-1.1 chrome']!, /map gap: \/api\/dives is served by server-dives/);
    assert.match(runs['01-1.2 chrome']!, /map gap: \/unknown is served by no area/);
    assert.match(runs['03-1.1 chrome']!, /map gap: no requests recorded/);
    assert.equal(runs['03-1.2 chrome'], undefined);
  });

  test('a damaged state, or one of another version, runs everything', () => {
    const good = readState(world.roots.state).state;
    const bad = [
      '',
      '{"version": 1',
      '[]',
      JSON.stringify({ ...good, version: 2 }),
      JSON.stringify({ ...good, lanes: { chrome: {} } }),
      JSON.stringify({
        ...good,
        lanes: { ...good.lanes, ios: { '01-1.1': { outcome: 'clean' } } },
      }),
    ];
    for (const text of bad) {
      writeFileSync(world.roots.state, text);
      assert.equal(Object.keys(world.toRun()).length, ALL, text.slice(0, 40));
      assert.match(world.toRun()['01-1.1 ios']!, /^no result \(state/);
    }
  });
});

describe('flags', () => {
  const later = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

  test('--all and --flow force, --lanes limits', () => {
    assert.deepEqual(new Set(Object.values(world.toRun({ all: true }))), new Set(['forced']));
    assert.equal(Object.keys(world.toRun({ all: true })).length, ALL);
    assert.deepEqual(world.toRun({ flows: ['01-1.1'] }), both('01-1.1', 'forced'));
    assert.deepEqual(world.toRun({ flows: ['01-1.1'], lanes: ['ios'] }), {
      '01-1.1 ios': 'forced',
    });
  });

  test('--max-age expires results; without it old ones are reused and named', () => {
    assert.deepEqual(world.toRun({ maxAgeDays: 5, now: later(4) }), {});
    assert.deepEqual(
      new Set(Object.values(world.toRun({ maxAgeDays: 5, now: later(6) }))),
      new Set(['expired']),
    );
    const selection = world.select({ now: later(31) });
    assert.equal(selection.old.length, ALL);
    assert.match(formatSelection(selection), /older than 30 days.*force=all/);
  });

  test('a date that is missing or in the future is not trusted', () => {
    assert.match(world.toRun({ now: later(-1) })['01-1.1 ios']!, /no valid date/);
    changeState((state) => (state.lanes.ios['01-1.1']!.date = 'yesterday'));
    assert.match(world.toRun()['01-1.1 ios']!, /no valid date/);
  });
});

describe('the flow map', () => {
  test('an unmapped file runs everything and is listed first', () => {
    world.write('site', { 'src/new.ts': 'new' });
    const runs = world.toRun();
    assert.equal(Object.keys(runs).length, ALL);
    assert.equal(runs['01-1.1 ios'], 'unmapped: site:src/new.ts');
    assert.match(formatSelection(world.select()), /^unmapped.*\n {2}site:src\/new\.ts/);
  });

  test('unmapped files are found in the kit, server, worktree and content too', () => {
    world.write('divelog', {
      'packages/kit/x.ts': '',
      'packages/server/x.py': '',
      'x.toml': '',
    });
    world.write('content', { 'x.yaml': '' });
    world.commit('content');
    world.pin();
    assert.deepEqual(world.select().unmapped, [
      'kit:x.ts',
      'server:x.py',
      'divelog:x.toml',
      'content:x.yaml',
    ]);
  });

  test('an ignored file changes nothing', () => {
    world.write('site', { 'README.md': 'other' });
    world.write('divelog', { 'README.md': 'other' });
    assert.deepEqual(world.toRun(), {});
  });

  test('a file that is ignored and in an area counts for the area', () => {
    world.edit('site', 'e2e/journeys/flow-map.yml', "['README.md', ", "['README.md', 'src/**', ");
    assert.deepEqual(world.toRun(), {});
    world.write('site', { 'src/contact.ts': 'other' });
    assert.deepEqual(world.toRun(), both('01-1.1', 'changed: site-contact (contact.ts)'));
  });

  test('a map that is missing, broken or names an unknown area runs everything', () => {
    const map = 'e2e/journeys/flow-map.yml';
    const good = world.read('site', map);
    for (const bad of [
      'areas: [',
      '',
      good.replace('areas: [site-contact]', 'areas: [site-kontact]'),
    ]) {
      world.write('site', { [map]: bad });
      // Without a map no flow has lanes, so every flow runs in every lane asked for.
      assert.equal(Object.keys(world.toRun()).length, 12);
      assert.match(world.toRun()['01-1.1 ios']!, /^flow map: /);
    }
    rmSync(path.join(world.roots.site, map));
    assert.equal(Object.keys(world.toRun()).length, 12);
  });

  test('a flow without an entry always runs', () => {
    const line = '  01-1.1: { areas: [site-contact], lanes: [chrome, ios] }\n';
    world.edit('site', 'e2e/journeys/flow-map.yml', line, '');
    assert.deepEqual(world.toRun(), both('01-1.1', 'not in the flow map'));
  });

  test('an area that matches no file is not trusted', () => {
    world.edit('site', 'e2e/journeys/flow-map.yml', "globs: ['src/contact.ts']", "globs: ['x.ts']");
    world.edit('site', 'e2e/journeys/flow-map.yml', "['src/hooks.ts'", "['src/{hooks,contact}.ts'");
    assert.equal(world.toRun()['01-1.1 ios'], 'site-contact matches no file');
  });
});

describe('tests that cover several flows', () => {
  const file = 'e2e/journeys/acts/10-visitor.spec.ts';
  const text = `test('contact', { tag: ['@01-1.1', '@01-1.2'] }, async () => {});
test('blog', { tag: ['@01-1.2', '@03-1.1', '@skip:ios'] }, async () => {});
`;

  test('a flow that runs pulls in the flows of its tests, and theirs, per lane', () => {
    world.write('site', { [file]: text });
    const run = (lane: 'chrome' | 'ios') => {
      const made = world.laneRun(lane);
      made.results.find((result) => result.title === 'contact')!.requests = ['/contact'];
      return made;
    };
    world.record(run('chrome'));
    world.record(run('ios'));
    assert.deepEqual(world.toRun(), {});
    world.write('site', { 'src/contact.ts': 'other' });
    assert.deepEqual(world.toRun(), {
      '01-1.1 chrome': 'changed: site-contact (contact.ts)',
      '01-1.1 ios': 'changed: site-contact (contact.ts)',
      '01-1.2 chrome': 'same test as 01-1.1 (acts/10-visitor.spec.ts)',
      '01-1.2 ios': 'same test as 01-1.1 (acts/10-visitor.spec.ts)',
      '03-1.1 chrome': 'same test as 01-1.2 (acts/10-visitor.spec.ts)',
    });
  });

  test('tags that cannot be read run everything', () => {
    world.write('site', { [file]: text.replace("'@01-1.1', '@01-1.2'", '...FLOWS') });
    assert.equal(Object.keys(world.toRun()).length, ALL);
    assert.match(world.toRun()['03-1.2 ios']!, /not plain strings/);
  });
});
