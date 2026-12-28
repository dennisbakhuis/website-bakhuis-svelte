import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { takeSnapshot } from '../selection/fingerprint.ts';
import { DEFAULT_ROOTS } from '../selection/main.ts';
import { formatSelection, select } from '../selection/select.ts';
import { acquireLock, readState, recordLane } from '../selection/state.ts';
import type { Lane, LaneRun } from '../types.ts';
import { assertOnlyTestAddresses } from './mailpit.ts';
import { HARNESS, REPORTS_DIR, runDir } from './paths.ts';
import type { Written } from './reporter.ts';
import { sh } from './shell.ts';

/** One lane of a cycle: a fresh stack, the smoke gate, the selected journeys, the record. */

const SMOKE = '00-smoke';
/** A public dive with the test buddy that no journey signs. */
const MAIL_DIVE = '639';

function playwright(lane: Lane, out: string, args: string[], env: Record<string, string>): Written {
  spawnSync('npx', ['playwright', 'test', ...args], {
    cwd: HARNESS,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: {
      ...process.env,
      JOURNEY_LANE: lane,
      JOURNEY_RESULTS: out,
      JOURNEY_KEEP_PHONE: '1',
      ...env,
    },
  });
  if (!existsSync(out)) throw new Error('Playwright wrote no results');
  return JSON.parse(readFileSync(out, 'utf8')) as Written;
}

function mailWorks(): boolean {
  const done = spawnSync('node', [path.join(HARNESS, 'mail-check.ts')], {
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, JOURNEY_DIVE: MAIL_DIVE },
  });
  return done.status === 0;
}

/** VoetLink's journeys use the same Mac, Chrome and simulator tools. */
function assertNobodyElseRuns(): void {
  const running = sh('ps', ['-axo', 'command'])
    .split('\n')
    .filter((line) => /voetlink-app/.test(line) && /playwright|e2e\/journeys|e2e:/.test(line));
  if (running.length) throw new Error('a VoetLink journey run is going');
}

export async function runLane(
  lane: Lane,
  runId: string,
  stack: { up: () => string; down: () => void },
  options: { all?: boolean; flows?: string[] } = {},
): Promise<number> {
  assertNobodyElseRuns();
  const release = acquireLock(DEFAULT_ROOTS.state);
  const report = path.join(REPORTS_DIR, runId);
  const folder = path.join(report, lane);
  mkdirSync(folder, { recursive: true });
  process.env.JOURNEY_REPORT = report;
  process.env.JOURNEY_RUN_ID = runId;
  try {
    const before = takeSnapshot(DEFAULT_ROOTS);
    const loaded = readState(DEFAULT_ROOTS.state);
    const selection = select(before, loaded, { lanes: [lane], ...options });
    writeFileSync(path.join(folder, 'selection.txt'), formatSelection(selection));
    writeFileSync(
      path.join(folder, 'before.json'),
      JSON.stringify(loaded.state.findings.filter((finding) => finding.lane === lane)),
    );
    const flows = selection.decisions.filter((item) => item.run).map((item) => item.flow);
    if (!flows.length && lane !== 'chrome') {
      console.log(`${lane}: nothing to run`);
      return 0;
    }
    stack.up();
    const run: LaneRun = {
      runId,
      lane,
      startedAt: new Date().toISOString(),
      finishedAt: '',
      browser: '',
      smokePassed: false,
      results: [],
      findings: [],
    };
    const keep = (written: Written) => {
      run.browser ||= written.browser;
      run.results.push(...written.results);
      run.findings.push(...written.findings);
    };
    try {
      const mail = mailWorks();
      const smoke = playwright(lane, path.join(folder, 'smoke.json'), [SMOKE], {});
      keep(smoke);
      run.smokePassed =
        mail && smoke.results.length > 0 && smoke.results.every((item) => item.outcome === 'clean');
      if (run.smokePassed && flows.length)
        keep(
          playwright(lane, path.join(folder, 'journeys.json'), [], {
            JOURNEY_FLOWS: flows.join(','),
          }),
        );
      if (!run.smokePassed) console.log(`${lane}: the smoke test failed, the lane is blocked`);
      console.log(`${await assertOnlyTestAddresses()} mails, all to example.org`);
      sh('cp', ['-R', path.join(runDir(), 'logs'), path.join(folder, 'logs')]);
      const { compose } = await import('./stack.ts');
      writeFileSync(
        path.join(folder, 'server.log'),
        compose(['logs', '--no-color', 'server', 'site']),
      );
    } finally {
      stack.down();
      const { shutdownIphone } = await import('../ios/simulator.ts');
      if (lane === 'ios') shutdownIphone();
    }
    run.finishedAt = new Date().toISOString();
    writeFileSync(path.join(folder, 'lane.json'), JSON.stringify(run, undefined, 2));
    recordLane(DEFAULT_ROOTS.state, run, before, takeSnapshot(DEFAULT_ROOTS));
    const count = (outcome: string) =>
      run.results.filter((item) => item.outcome === outcome).length;
    console.log(
      `${lane}: ${count('clean')} clean, ${count('failed')} failed, ${count('unstable')} unstable, ${count('skipped')} skipped`,
    );
    return count('failed') + count('unstable') + Number(!run.smokePassed) ? 1 : 0;
  } finally {
    release();
  }
}

/** Run journeys against the stack that is up, for writing them; nothing is recorded. */
export async function tryLane(lane: Lane, args: string[]): Promise<number> {
  const lock = path.join(REPORTS_DIR, `try-${lane}.lock`);
  if (lane === 'ios') {
    for (;;) {
      try {
        writeFileSync(lock, String(process.pid), { flag: 'wx' });
        break;
      } catch {
        const owner = Number(readFileSync(lock, 'utf8').trim() || 0);
        try {
          process.kill(owner, 0);
        } catch {
          writeFileSync(lock, '');
          const { rmSync } = await import('node:fs');
          rmSync(lock);
          continue;
        }
        console.log('waiting for the phone');
        await sleep(5_000);
      }
    }
  }
  const report = path.join(runDir(), 'try', `${process.pid}`);
  process.env.JOURNEY_REPORT = report;
  const out = path.join(report, lane, 'results.json');
  try {
    const written = playwright(lane, out, args, { JOURNEY_RETRIES: '0' });
    for (const finding of written.findings)
      console.log(
        `${finding.severity} [${finding.step}] ${finding.title}: ${finding.detail.slice(0, 600)}`,
      );
    console.log(`details and screenshots: ${path.dirname(out)}`);
    return written.results.every((item) => item.outcome === 'clean') ? 0 : 1;
  } finally {
    if (lane === 'ios') (await import('node:fs')).rmSync(lock, { force: true });
  }
}
