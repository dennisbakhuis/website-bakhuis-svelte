import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { after, afterEach, beforeEach, describe, test } from 'node:test';
import { deviceVersion } from './browsers.ts';
import { checkCoverage } from './coverage.ts';
import { matches, parseFlowMap, requestGaps } from './flowmap.ts';
import { parseFlows, scanTests } from './journeys.ts';
import { World } from './world.ts';

const clean = new World();
after(() => clean.remove());

describe('coverage', () => {
  let world: World;
  beforeEach(() => {
    world = new World(clean);
  });
  afterEach(() => world.remove());

  const problems = () => checkCoverage(world.snap()).problems;
  const except = (text: string) =>
    world.write('site', { 'docs/flows/coverage-exceptions.md': text });
  const acts = 'e2e/journeys/acts/10-visitor.spec.ts';

  test('passes when every flow has a test in each of its lanes', () => {
    assert.deepEqual(problems(), []);
  });

  test('a flow without a test needs an exception with a reason', () => {
    const doc = world.read('site', 'docs/flows/01-visitor.md');
    world.write('site', { 'docs/flows/01-visitor.md': `${doc}\n### 01-9.1 New\n` });
    const map = 'e2e/journeys/flow-map.yml';
    world.write('site', {
      [map]: `${world.read('site', map)}  01-9.1: { areas: [site-contact], lanes: [chrome, ios] }\n`,
    });
    assert.deepEqual(problems(), ['01-9.1: no test and no exception in chrome, ios']);
    except('# Exceptions\n\nSome prose.\n\n01-9.1 | chrome | cannot be tested\n');
    assert.deepEqual(problems(), ['01-9.1: no test and no exception in ios']);
    except('01-9.1 | all | \n');
    assert.equal(problems().length, 2);
    except('- 01-9.1 | all | cannot be tested\n');
    assert.deepEqual(problems(), []);
    assert.equal(world.toRun()['01-9.1 chrome'], undefined);
    assert.equal(world.select().exceptions.length, 2);
  });

  test('a lane that every test skips is a gap', () => {
    world.edit('site', acts, "['@01-1.1']", "['@01-1.1', '@skip:ios']");
    assert.deepEqual(problems(), ['01-1.1: no test and no exception in ios']);
    assert.equal(world.toRun()['01-1.1 ios'], 'no journey test in this lane');
  });

  test('a disabled test and the smoke test cover nothing', () => {
    world.edit('site', acts, "test('contact'", "test.fixme('contact'");
    world.write('site', {
      'e2e/journeys/acts/00-smoke.spec.ts': "test('smoke', { tag: '@01-1.1' }, async () => {});",
    });
    assert.deepEqual(problems(), ['01-1.1: no test and no exception in chrome, ios']);
  });

  test('unknown tags, flows and lanes are named', () => {
    world.edit('site', acts, "['@01-1.1']", "['@01-1.1', '@01-7.7', '@skip:android', '@slow']");
    except('09-1.1 | all | gone\n01-1.1 | android | no\n');
    const found = problems().join('\n');
    assert.match(found, /exception for unknown flow 09-1\.1/);
    assert.match(found, /01-1\.1: unknown lane "android"/);
    assert.match(found, /unknown tag @skip:android, @slow, @01-7\.7/);
  });

  test('an exception cannot hide a flow that has a test', () => {
    except('01-1.1 | all | it fails\n');
    assert.deepEqual(problems(), ['01-1.1: has a test and an exception (all)']);
    assert.equal(world.toRun()['01-1.1 chrome'] !== undefined, true);
  });

  test('a mapped flow without a doc section, and the other way round', () => {
    world.edit('site', 'docs/flows/01-visitor.md', '### 01-1.2 Blog', '### 01-1.3 Blog');
    const found = problems().join('\n');
    assert.match(found, /01-1\.3: not in the flow map/);
    assert.match(found, /01-1\.2: in the flow map, not in the docs/);
    assert.match(found, /unknown tag @01-1\.2/);
  });
});

describe('reading journey files', () => {
  const scan = (source: string) => scanTests('acts/10-a.spec.ts', source);

  test('tags in all their forms', () => {
    const { tests, problems } = scan(`
// test('old', { tag: ['@01-1.9'] }, async () => {});
test('a (one), {two}', { tag: ['@01-1.1', "@01-1.2"] }, async ({ page }) => {});
journey(
  "it's b",
  {
    annotation: [],
    tag: [
      '@01-1.3',
      '@skip:ios',
    ],
  },
  async () => {},
);`);
    assert.deepEqual(problems, []);
    assert.deepEqual(
      tests.map(({ title, flows, skips }) => [title, flows, skips]),
      [
        ['a (one), {two}', ['01-1.1', '01-1.2'], []],
        ["it's b", ['01-1.3'], ['ios']],
      ],
    );
  });

  test('what cannot be read for certain is a problem', () => {
    for (const source of [
      "test('a', { tag: TAGS }, async () => {});",
      "test('a', { tag: ['@01-1.1', ...MORE] }, async () => {});",
      'test("a", { tag: [`@01-${n}`] }, async () => {});',
      "test.describe('a', { tag: ['@01-1.1'] }, () => {});",
      "const FLOWS = ['@01-1.1'];",
      "test('a @01-1.1', async () => {});",
      "test('a', async () => {});",
    ])
      assert.notEqual(scan(source).problems.length, 0, source);
  });

  test('a title that is not plain text is not matched', () => {
    const [found] = scan("test(`a ${n}`, { tag: ['@01-1.1'] }, async () => {});").tests;
    assert.equal(found!.title, undefined);
  });

  test('flow sections end at the next heading of their level', () => {
    const flows = parseFlows(
      '### 01-1.1 A\na\n#### more\n```\n# no heading\n```\n## B\nb\n### Other\nc\n### 01-1.2 C\n',
    );
    assert.deepEqual(
      [...flows],
      [
        ['01-1.1', '### 01-1.1 A\na\n#### more\n```\n# no heading\n```\n'],
        ['01-1.2', '### 01-1.2 C\n\n'],
      ],
    );
    assert.throws(() => parseFlows('### 01-1.1 A\n### 01-1.1 B\n'), /two sections/);
  });
});

describe('the flow map', () => {
  const example = readFileSync(path.join(import.meta.dirname, 'flow-map.example.yml'), 'utf8');

  test('the example is valid', () => {
    const { map, problems } = parseFlowMap(example);
    assert.deepEqual(problems, []);
    assert.equal(Object.keys(map!.flows).length, 3);
  });

  test('mistakes make it invalid', () => {
    const mistakes: [string, string][] = [
      ['root: site\n', 'root: sight\n'],
      ['lanes: [chrome, ios]\n', 'lanes: [chrome, android]\n'],
      ['areas: [site-contact]', 'areas: []'],
      ['map: [kit-map-editor, kit-map]', 'map: [kit-nothing]'],
      ['    reason: Unit tests.\n', ''],
      ["['README.md', 'docs/**']", "['**']"],
      ['01-9.9: 2026-12-28', '01-2.1: 2026-12-28'],
      ['retired:', 'retried:'],
      ['  site-blog:', '  site-contact:'],
      ['  kit-map:', '  media:'],
      ["  chrome: ['e2e/journeys/support/chrome/**']\n", ''],
    ];
    for (const [from, to] of mistakes) {
      assert.ok(example.includes(from), from);
      const { map, problems } = parseFlowMap(example.replace(from, to));
      assert.equal(map, undefined, to);
      assert.notEqual(problems.length, 0);
    }
  });

  test('brackets in a glob are plain characters', () => {
    assert.ok(matches('src/[...path]/+page.svelte', 'src/[...path]/**'));
    assert.ok(!matches('src/s/+page.svelte', 'src/[slug]/**'));
    assert.ok(matches('a/b.ts', 'a/**/!(*.test).ts'));
    assert.ok(!matches('a/b.test.ts', 'a/**/!(*.test).ts'));
  });

  test('requests are checked against the areas of all flows of the test', () => {
    const map = parseFlowMap(example).map!;
    const gaps = (requests: unknown) => requestGaps(map, ['01-2.1', '02-1.1'], requests);
    assert.deepEqual(gaps(['/contact/?a=1', '/blog', '/blog/x', '/media/a.jpg']), []);
    assert.deepEqual(gaps(['/api/v1/sites/a']), ['/api/v1/sites/a is served by server-sites']);
    assert.deepEqual(gaps(['/dive']), ['/dive is served by no area']);
    assert.deepEqual(gaps(undefined), ['no requests recorded']);
  });
});

test('the simulator is found by its name', () => {
  const listing = (names: string[]) =>
    JSON.stringify({
      devices: {
        'com.apple.CoreSimulator.SimRuntime.iOS-27-2': names.map((name) => ({
          name,
          isAvailable: true,
          deviceTypeIdentifier: 'com.apple.CoreSimulator.SimDeviceType.iPhone-15-Pro',
        })),
      },
    });
  assert.equal(deviceVersion(listing(['Other', 'Divelog test iPhone'])), 'iOS-27-2, iPhone-15-Pro');
  assert.throws(() => deviceVersion(listing(['Other'])), /0 simulators/);
});
