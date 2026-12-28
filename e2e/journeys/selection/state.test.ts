import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { after, afterEach, beforeEach, describe, test } from 'node:test';
import type { Finding, Outcome } from '../types.ts';
import {
  acquireLock,
  closeFinding,
  openFinding,
  readBaselines,
  readState,
  recordCycle,
  recordDocCheck,
  recordStage,
  setWaiting,
  TASKS,
  updateState,
} from './state.ts';
import { World } from './world.ts';

const clean = new World();
after(() => clean.remove());

let world: World;
let file: string;
beforeEach(() => {
  world = new World(clean);
  file = world.roots.state;
});
afterEach(() => world.remove());

const finding = (id: string, flows: string[], extra: Partial<Finding> = {}): Finding => ({
  id,
  lane: 'chrome',
  role: 'visitor',
  flows,
  step: 'step',
  severity: 'bug',
  category: 'functional',
  title: id,
  detail: '',
  status: 'open',
  foundIn: 'run-0',
  ...extra,
});
const ids = () => readState(file).state.findings.map((item) => item.id);

describe('findings', () => {
  const run = (outcomes: Record<string, Outcome>, findings: Finding[] = []) =>
    world.record({ ...world.laneRun('chrome', outcomes), findings });

  test('a finding stays until its flow and lane are tested again', () => {
    run({ contact: 'failed', blog: 'failed' }, [
      finding('F1', ['01-1.1']),
      finding('F2', ['01-1.2']),
      finding('F3', []),
    ]);
    world.record(world.laneRun('ios'));
    assert.deepEqual(ids(), ['F1', 'F2', 'F3']);
    const only = world.laneRun('chrome');
    only.results = only.results.filter((result) => result.title === 'contact');
    world.record(only);
    assert.deepEqual(ids(), ['F2', 'F3']);
  });

  test('blocked or failing again without a new finding does not lose the old one', () => {
    run({ contact: 'failed' }, [finding('F1', ['01-1.1'])]);
    run({ contact: 'blocked' });
    run({ contact: 'failed' });
    assert.deepEqual(ids(), ['F1']);
    run({ contact: 'failed' }, [finding('F9', ['01-1.1'])]);
    assert.deepEqual(ids(), ['F9']);
  });

  test('waiting survives the same finding in a later run; closing needs a reason', () => {
    run({ contact: 'failed' }, [finding('F1', ['01-1.1'])]);
    setWaiting(file, 'F1', 'do this');
    run({ contact: 'failed' }, [finding('F1', ['01-1.1'])]);
    assert.equal(readState(file).state.findings[0]!.status, 'waiting');
    assert.equal(readState(file).state.findings[0]!.recommendation, 'do this');
    assert.throws(() => closeFinding(file, 'F1', ' '), /reason/);
    assert.throws(() => closeFinding(file, 'F2', 'because'), /no open finding/);
    closeFinding(file, 'F1', 'because');
    const { state } = readState(file);
    assert.deepEqual(state.findings, []);
    assert.equal(state.closed[0]!.reason, 'because');
    assert.equal(state.lanes.chrome['01-1.1']!.outcome, 'failed');
  });

  test('a finding of the smoke test goes when the smoke test passes', () => {
    const run = { ...world.laneRun('chrome'), smokePassed: false };
    world.record({ ...run, findings: [finding('F1', [], { role: 'smoke' })] });
    world.record({ ...run, runId: 'again' });
    assert.deepEqual(ids(), ['F1']);
    world.record(world.laneRun('chrome'));
    assert.deepEqual(ids(), []);
  });

  test('a finding logged by hand opens once', () => {
    openFinding(file, finding('F1', ['01-1.1'], { status: 'closed' }));
    assert.equal(readState(file).state.findings[0]!.status, 'open');
    assert.throws(() => openFinding(file, finding('F1', ['01-1.1'])), /exists/);
    assert.throws(() => openFinding(file, finding('F2', [])), /without a flow/);
  });
});

describe('the file', () => {
  test('a run that mixes lanes is refused and changes nothing', () => {
    const run = world.laneRun('chrome');
    run.results[0]!.lane = 'ios';
    assert.throws(() => world.record(run), /mixes lanes/);
    assert.equal(existsSync(file), false);
  });

  test('the lock of a living process holds, that of a dead one is taken over', () => {
    recordStage(file, 1);
    writeFileSync(`${file}.lock`, JSON.stringify({ pid: process.ppid }));
    assert.throws(() => recordStage(file, 2), /another run holds/);
    assert.throws(() => acquireLock(file), /another run holds/);
    writeFileSync(`${file}.lock`, 'half a lo');
    assert.throws(() => acquireLock(file), /another run holds/);
    const dead = spawnSync(process.execPath, ['-e', '']).pid;
    writeFileSync(`${file}.lock`, JSON.stringify({ pid: dead }));
    const release = acquireLock(file);
    assert.throws(() => acquireLock(file), /another run holds/);
    recordStage(file, 2);
    assert.ok(existsSync(`${file}.lock`), 'recording inside a run keeps the lock of the run');
    release();
    assert.deepEqual(readdirSync(path.dirname(file)), ['state.json']);
    assert.deepEqual(Object.keys(readState(file).state.stages), ['1', '2']);
  });

  test('a failed change writes nothing and frees the lock', () => {
    recordStage(file, 1);
    const old = world.read('site', '../state/state.json');
    assert.throws(() =>
      updateState(file, (state) => {
        state.stages['2'] = 'now';
        throw new Error('no');
      }),
    );
    assert.equal(world.read('site', '../state/state.json'), old);
    assert.equal(existsSync(`${file}.lock`), false);
  });

  test('a damaged state is kept aside before a new one is written', () => {
    recordStage(file, 1);
    writeFileSync(file, '{');
    recordStage(file, 2);
    assert.deepEqual(Object.keys(readState(file).state.stages), ['2']);
    assert.ok(readdirSync(path.dirname(file)).some((name) => name.includes('.broken-')));
  });

  test('file lists no result uses any more are dropped', () => {
    world.recordAll();
    const before = Object.keys(readState(file).state.files).length;
    for (const text of ['b', 'c', 'd']) {
      world.write('site', { 'src/hooks.ts': text });
      world.recordAll();
    }
    assert.equal(Object.keys(readState(file).state.files).length, before);
  });
});

test('cycles are numbered', () => {
  const cycle = { clean: 1, toRun: 0, bugs: 0, waiting: 0, fixed: 0, editorTasks: 0 };
  assert.equal(recordCycle(file, cycle), 1);
  assert.equal(recordCycle(file, cycle), 2);
});

test('docs-check lists the flows whose routes changed since the check', () => {
  const listed = () => world.select().docsCheck.map(({ flow, reason }) => `${flow} ${reason}`);
  assert.equal(listed().length, 6);
  for (const flow of ['01-1.1', '01-1.2', '03-1.1', '03-1.2', '07-1.1', '07-1.2'])
    recordDocCheck(file, flow, world.snap());
  assert.deepEqual(listed(), []);
  world.write('divelog', { 'packages/kit/src/map/SiteMapView.svelte': 'other' });
  assert.deepEqual(listed(), ['03-1.1 kit-map (SiteMapView.svelte)']);
  assert.throws(() => recordDocCheck(file, '09-9.9', world.snap()), /no flow/);
});

test('the baselines are read from the table', () => {
  const doc = `## Tasks

| M1 | site \`a\` (none) | 12 (7 taps, 3 drags) - code only | No |
| M2 | x | not measured | |
| R1 | x | 19 (24) | |

## Journeys

| M2 | Cave line map | 07-1.1 |
`;
  assert.deepEqual(readBaselines(doc), { M1: 12, R1: 19 });
});

test('the real document has a baseline for every task', () => {
  const doc = readFileSync(
    path.join(import.meta.dirname, '../../../docs/flows/07-editors.md'),
    'utf8',
  );
  assert.deepEqual(Object.keys(readBaselines(doc)), [...TASKS]);
});
