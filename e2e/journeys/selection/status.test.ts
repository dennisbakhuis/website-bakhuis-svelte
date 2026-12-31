import assert from 'node:assert/strict';
import { rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { after, afterEach, beforeEach, describe, test } from 'node:test';
import { STORIES as USED_FIRST } from '../first-use-stories.ts';
import type { Finding, Lane, Outcome } from '../types.ts';
import { allowed, readJobs, withinMax } from './jobs.ts';
import { runSelectionCommand } from './main.ts';
import {
  openFinding,
  readState,
  recordDesignReview,
  recordFirstUse,
  recordStage,
  setWaiting,
  STAGES,
  STORIES,
  TASKS,
  type State,
  updateState,
} from './state.ts';
import { workOutStatus } from './status.ts';
import { World } from './world.ts';

/** Both editor tests of the small world, with the actions of every task. */
function recordEditors(
  world: World,
  actions = 10,
  outcomes: Record<string, Outcome> = {},
  lane: Lane = 'ios',
): void {
  const run = world.laneRun(lane, outcomes);
  for (const [title, letter] of Object.entries({ draw: 'M', route: 'R' }))
    run.results.find((result) => result.title === title)!.actions = Object.fromEntries(
      [...TASKS, ...STORIES]
        .filter((task) => task.startsWith(letter) || (letter === 'M' && task.startsWith('S')))
        .map((task) => [task, actions]),
    );
  const named = (title: string) => run.results.find((result) => result.title === title)!;
  Object.assign(named('draw').actions!, { A1: 2 }, lane === 'ios' ? {} : { G5: 0 });
  Object.assign(named('route'), { sizes: { B1: 3 } }).actions!.B1 = 6;
  world.record(run);
}

function finish(world: World): void {
  const file = world.roots.state;
  const now = world.snap();
  STAGES.forEach((stage) => recordStage(file, stage));
  recordEditors(world, 10, {}, 'chrome');
  recordEditors(world, 10, {}, 'webkit');
  recordEditors(world);
  for (const task of [...TASKS, ...STORIES])
    for (const device of ['phone', 'mac'] as const)
      for (const agent of ['a', 'b'])
        recordFirstUse(file, { task, device, agent, passed: true, actions: 15 }, now, now);
  recordDesignReview(file, { agent: 'c', major: [] }, now, now);
}

const done = new World();
finish(done);
after(() => done.remove());

let world: World;
beforeEach(() => {
  world = new World(done);
});
afterEach(() => world.remove());

const status = () => workOutStatus(world.snap(), readState(world.roots.state));
const bug = (extra: Partial<Finding> = {}): Finding => ({
  id: 'F1',
  lane: 'chrome',
  role: 'visitor',
  flows: ['01-1.1'],
  step: '',
  severity: 'bug',
  category: 'functional',
  title: 'broken',
  detail: '',
  status: 'open',
  foundIn: 'run-1',
  ...extra,
});

describe('MET', () => {
  test('when everything is there', () => {
    const { lines, verdict, open } = status();
    assert.deepEqual(open, []);
    assert.equal(verdict, 'MET');
    assert.equal(lines.at(-1), 'STATUS: MET');
  });

  test('also with open polish items', () => {
    openFinding(world.roots.state, bug({ severity: 'polish' }));
    assert.equal(status().verdict, 'MET');
  });

  test('a story no journey counts is held against the shortest path written with it', () => {
    const tried = (phone: number, mac: number) => {
      updateState(world.roots.state, (state) => {
        for (const counts of Object.values(state.editors.counts)) delete counts!.S3;
        for (const item of state.editors.firstUse)
          if (item.task === 'S3') item.actions = item.device === 'phone' ? phone : mac;
      });
      return status().open;
    };
    assert.deepEqual(tried(9, 7), []);
    assert.deepEqual(tried(10, 8), [
      'first use of S3 on the phone: not passed by two agents',
      'first use of S3 on the mac: not passed by two agents',
    ]);
  });

  const edits: Record<string, (state: State) => void> = {
    'a setup stage': (state) => delete state.stages['3'],
    'a flow result': (state) => delete state.lanes.ios['01-1.2'],
    'a clean result': (state) => (state.lanes.ios['01-1.2']!.outcome = 'unstable'),
    'a reusable result': (state) => (state.lanes.ios['01-1.2']!.reusable = false),
    'an input of a result': (state) => delete state.lanes.ios['01-1.2']!.inputs.browser,
    'the chrome smoke test': (state) => delete state.smoke.chrome,
    'the ios smoke test': (state) => delete state.smoke.ios,
    'a passed smoke test': (state) => (state.smoke.ios!.passed = false),
    'a smoke test on this version': (state) => (state.smoke.chrome!.product = 'x'),
    'an editor task': (state) => delete state.editors.tasks.M3,
    'the flows of a task': (state) => (state.editors.tasks.M3!.flows = []),
    'a clean task': (state) => (state.editors.tasks.M3!.outcome = 'failed'),
    'an action count within the baseline': (state) => (state.editors.tasks.R1!.actions = 11),
    'any actions': (state) => (state.editors.tasks.R1!.actions = 0),
    'a second first-use pass': (state) => {
      state.editors.firstUse = state.editors.firstUse.filter(
        (item) => item.task !== 'M2' || item.agent === 'a',
      );
    },
    'a second agent': (state) => state.editors.firstUse.forEach((item) => (item.agent = 'a')),
    'first-use passes within 1.5 times the actions': (state) =>
      (state.editors.firstUse[0]!.actions = 16),
    'a passed first-use test': (state) => (state.editors.firstUse[0]!.passed = false),
    'first-use tests on this code': (state) => (state.editors.firstUse[0]!.code = ''),
    'a first-use pass on the Mac': (state) => {
      state.editors.firstUse = state.editors.firstUse.filter((item) => item.device !== 'mac');
    },
    'a first-use pass of a story': (state) => {
      state.editors.firstUse = state.editors.firstUse.filter((item) => item.task !== 'S3');
    },
    'a job in one lane': (state) => delete state.editors.counts.webkit!.A1,
    'the counts of a lane': (state) => delete state.editors.counts.webkit,
    'a clean pass of a job': (state) => (state.editors.counts.chrome!.A1!.outcome = 'unstable'),
    'a job within its Max': (state) => (state.editors.counts.chrome!.A1!.runs[0]!.actions = 3),
    'the n of a job that needs one': (state) => delete state.editors.counts.chrome!.B1!.runs[0]!.n,
    'a job counted in the test of its flow': (state) =>
      (state.editors.counts.ios!.A1!.flows = ['07-1.2']),
    'a Mac at most one action above the phone': (state) =>
      (state.editors.counts.ios!.B1!.runs[0]!.actions = 4),
    'the design review': (state) => delete state.editors.review,
    'a design review on this code': (state) => (state.editors.review!.code = ''),
    'a design review without major problems': (state) => (state.editors.review!.major = ['one']),
  };
  for (const [what, edit] of Object.entries(edits))
    test(`never without ${what}`, () => {
      const { state } = readState(world.roots.state);
      edit(state);
      writeFileSync(world.roots.state, JSON.stringify(state));
      assert.equal(status().verdict, 'OPEN');
    });

  const files: Record<string, () => void> = {
    'the state': () => rmSync(world.roots.state),
    'a readable state': () => writeFileSync(world.roots.state, '{'),
    'the flow map': () => rmSync(path.join(world.roots.site, 'e2e/journeys/flow-map.yml')),
    'the docs': () => rmSync(path.join(world.roots.site, 'docs'), { recursive: true }),
    'the journeys': () =>
      rmSync(path.join(world.roots.site, 'e2e/journeys/acts/10-visitor.spec.ts')),
    'the worktree': () => rmSync(world.roots.divelog, { recursive: true }),
    'the media': () => rmSync(world.roots.media, { recursive: true }),
    'a mapped place for each file': () => world.write('site', { 'new.ts': '' }),
    'a retest after a fix': () => world.write('site', { 'src/contact.ts': 'fixed' }),
    'a smoke test after a new version': () => world.write('site', { VERSION: '2.0.0\n' }),
    'the list of jobs': () => rmSync(path.join(world.roots.site, 'docs/flows/EDITOR-JOBS.md')),
    'a readable list of jobs': () =>
      world.edit('site', 'docs/flows/EDITOR-JOBS.md', '| 2 each |', '| some |'),
    'a flow for each job': () =>
      world.edit('site', 'e2e/journeys/flow-map.yml', '  A1: { flow: 07-1.1 }\n', ''),
    'a stricter Max that still holds': () =>
      world.edit('site', 'docs/flows/EDITOR-JOBS.md', '| tap | 2 |', '| tap | 1 |'),
    'the baselines': () => world.edit('site', 'docs/flows/07-editors.md', '10 (8 taps)', 'unknown'),
    'the browser': () => (world.versions.ios = ''),
  };
  for (const [what, change] of Object.entries(files))
    test(`never without ${what}`, () => {
      change();
      assert.equal(status().verdict, 'OPEN');
      assert.equal(status().lines.at(-1), 'STATUS: OPEN');
    });

  test('never with an open bug, with a coverage gap, or for no lanes', () => {
    assert.equal(workOutStatus(world.snap(), readState(world.roots.state), []).verdict, 'OPEN');
    assert.equal(
      workOutStatus(world.snap(), readState(world.roots.state), [
        'chrome',
        'webkit',
        'ios',
        'safari',
      ]).verdict,
      'OPEN',
    );
    openFinding(world.roots.state, bug());
    assert.equal(status().verdict, 'OPEN');
  });

  test('a change to one editor drops its own first-use passes and the review', () => {
    world.write('divelog', { 'packages/kit/src/route/Route.svelte': 'other' });
    const text = status().lines.join('\n');
    assert.match(text, /M1: clean;/);
    assert.match(text, /M1: phone 2 of 2 agents .*mac 2 of 2 agents/);
    assert.match(text, /R1: not clean \(editor code changed\);/);
    assert.match(text, /R1: phone 0 of 2 agents .*mac 0 of 2 agents/);
    assert.match(text, /S1: phone 0 of 2 agents/);
    assert.match(text, /design review: on older code/);
  });

  test('a story that is asked or judged in another way needs new testers', () => {
    const story = USED_FIRST.find(({ id }) => id === 'S3')!;
    const { words } = story;
    story.words = 'Draw something else.';
    try {
      const text = status().lines.join('\n');
      assert.match(text, /S3: phone 0 of 2 agents .*mac 0 of 2 agents/);
      assert.match(text, /S4: phone 2 of 2 agents/);
    } finally {
      story.words = words;
    }
  });
});

describe('jobs', () => {
  test('a line per job and platform, with its Max', () => {
    const text = status().lines.join('\n');
    assert.match(text, /^ {2}A1 webkit: works; actions 2; Max 2$/m);
    assert.match(text, /^ {2}B1 ios: works; actions 6 for n=3; Max 2 each = 6$/m);
    assert.match(text, /^ {2}G5 ios: not for this lane \(a finger cannot point\)$/m);
    assert.match(text, /jobs done: 8\/8 \(3 jobs, per lane\)/);
  });

  test('a state from before the jobs keeps its results and has none of them', () => {
    const { state } = readState(world.roots.state);
    const old = structuredClone(state) as unknown as Record<string, Record<string, unknown>>;
    delete old.lanes!.webkit;
    delete old.editors!.counts;
    writeFileSync(world.roots.state, JSON.stringify(old));
    const read = readState(world.roots.state);
    assert.equal(read.problem, undefined);
    assert.equal(read.state.lanes.chrome['01-1.1']!.outcome, 'clean');
    assert.match(status().lines.join('\n'), /A1 chrome: not tested/);
  });

  test('a rerun that no longer counts a job drops the old count', () => {
    world.record(world.laneRun('webkit'));
    assert.match(status().lines.join('\n'), /A1 webkit: not tested/);
  });

  test('the forms of a Max', () => {
    assert.equal(allowed('4 each', 3), 12);
    assert.equal(allowed('2 + n', 5), 7);
    assert.equal(allowed('n', 5), 5);
    assert.equal(allowed('-'), Infinity);
    assert.equal(allowed('1 + n'), undefined);
    assert.ok(withinMax('0', { actions: 0 }));
    assert.ok(!withinMax('n', { actions: 1 }));
    assert.equal(readJobs('| A1 | x | tap | lots | yes |').problems.length, 1);
  });
});

describe('WAITING', () => {
  const fail = (findings: Finding[]) => {
    const run = world.laneRun('chrome', { contact: 'failed' });
    world.record({
      ...run,
      findings,
      results: run.results.filter(({ flows }) => !flows[0]?.startsWith('07')),
    });
  };

  test('when only Dennis can go on', () => {
    fail([bug()]);
    assert.equal(status().verdict, 'OPEN');
    setWaiting(world.roots.state, 'F1', 'do this');
    const { verdict, lines } = status();
    assert.equal(verdict, 'WAITING');
    assert.equal(lines.at(-1), 'STATUS: WAITING');
  });

  test('not when something else is open, or the failure has no waiting bug', () => {
    fail([bug(), bug({ id: 'F2' })]);
    setWaiting(world.roots.state, 'F1', 'do this');
    assert.equal(status().verdict, 'OPEN');
    fail([bug({ id: 'F3', flows: ['01-1.2'] })]);
    setWaiting(world.roots.state, 'F3', 'do this');
    assert.equal(status().verdict, 'OPEN');
  });

  test('not when the code of the failed flow changed since', () => {
    fail([bug()]);
    setWaiting(world.roots.state, 'F1', 'do this');
    world.write('site', { 'src/contact.ts': 'fixed' });
    world.record({ ...world.laneRun('chrome', { contact: 'failed' }), results: [] });
    assert.equal(status().verdict, 'OPEN');
  });

  test('an editor task that fails on a waiting bug waits too', () => {
    recordEditors(world, 10, { draw: 'failed' });
    openFinding(world.roots.state, bug({ lane: 'ios', flows: ['07-1.1'] }));
    assert.equal(status().verdict, 'OPEN');
    setWaiting(world.roots.state, 'F1', 'do this');
    assert.deepEqual(status().open, []);
    assert.equal(status().verdict, 'WAITING');
  });
});

describe('the commands', () => {
  const run = async (command: string, ...args: string[]): Promise<[number, string]> => {
    const printed: string[] = [];
    const code = await runSelectionCommand(command, args, {
      roots: world.roots,
      browsers: world.browsers,
      print: (text) => printed.push(text),
    });
    return [code, printed.join('\n')];
  };

  test('status and coverage', async () => {
    const [code, text] = await run('status');
    assert.equal(code, 0);
    assert.match(text, /\nSTATUS: MET$/);
    assert.match((await run('status', '--lanes', 'moon'))[1], /\nSTATUS: OPEN$/);
    assert.equal((await run('coverage'))[0], 0);
    rmSync(path.join(world.roots.site, 'e2e/journeys/acts/10-visitor.spec.ts'));
    assert.equal((await run('coverage'))[0], 1);
  });

  test('select with its options', async () => {
    assert.match((await run('select'))[1], /\n0 to run, 14 reused$/);
    const [code, text] = await run('select', '--flow', '01-1.1', '--lanes', 'ios');
    assert.equal(code, 0);
    assert.match(text, /^run {3}01-1\.1 +ios +forced$/m);
    assert.match((await run('select', '--all'))[1], /\n14 to run, 0 reused$/);
    for (const wrong of [['--flow', '09-9.9'], ['--max-age', 'x'], ['--lanes', 'moon'], ['--skip']])
      assert.equal((await run('select', ...wrong))[0], 2, wrong.join(' '));
  });

  test('content update moves the lock file only', async () => {
    world.write('content', { 'posts/two.md': 'post' });
    world.commit('content');
    const head = world.git('content', 'rev-parse', 'HEAD');
    assert.equal((await run('content update'))[0], 0);
    assert.ok(world.read('site', 'e2e/journeys/content.lock').includes(head));
    assert.deepEqual(Object.keys(world.toRun()), ['01-1.2 chrome', '01-1.2 ios']);
    assert.equal(world.git('content', 'status', '--porcelain'), '');
    assert.equal((await run('content'))[0], 2);
  });

  test('finding close needs an id and a reason', async () => {
    openFinding(world.roots.state, bug());
    assert.equal((await run('finding', 'close', 'F1'))[0], 2);
    assert.equal((await run('finding', 'close', 'F2', '--reason', 'x'))[0], 1);
    assert.equal((await run('finding', 'close', 'F1', '--reason', 'accepted'))[0], 0);
    assert.deepEqual(readState(world.roots.state).state.findings, []);
    assert.equal((await run('pass', '01-1.1'))[0], 2);
  });
});
