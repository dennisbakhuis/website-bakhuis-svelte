import type { Finding, Lane } from '../types.ts';
import { checkCoverage } from './coverage.ts';
import { describeChanges, type Snapshot } from './fingerprint.ts';
import { type Decision, select } from './select.ts';
import { STORIES as USED_FIRST } from '../first-use-stories.ts';
import { allowed, readJobs, withinMax } from './jobs.ts';
import {
  bothEditors,
  codeOf,
  EDITOR_LANE,
  editorOf,
  type Hand,
  HAND_LANES,
  readBaselines,
  STAGES,
  type State,
  STORIES,
  TASKS,
} from './state.ts';

export type Verdict = 'MET' | 'WAITING' | 'OPEN';

/** The lanes of the goal unless `--lanes` says otherwise (docs/flows/GOALS.md). */
export const GOAL_LANES: readonly Lane[] = ['chrome', 'webkit', 'ios'];

const FIRST_USE_FACTOR = 1.5;

/**
 * Whether a flow's bad result is only waiting for Dennis: it failed on the current code, and
 * every bug known for it is one he has to decide on.
 */
function waitsForDennis(decision: Decision, snapshot: Snapshot, state: State): boolean {
  const { record, flow, lane } = decision;
  if (!record?.reusable || !['failed', 'blocked'].includes(record.outcome)) return false;
  const { inputs, problem } = snapshot.inputs(flow, lane);
  if (problem || describeChanges(record.inputs, inputs, () => undefined).length) return false;
  const bugs = state.findings.filter(
    (finding) =>
      finding.lane === lane && finding.flows.includes(flow) && finding.severity === 'bug',
  );
  return bugs.length > 0 && bugs.every((finding) => finding.status === 'waiting');
}

/** Work out how far the goal is. Everything missing or unreadable counts as open. */
export function workOutStatus(
  snapshot: Snapshot,
  loaded: { state: State; problem?: string },
  lanes: readonly Lane[] = GOAL_LANES,
): { lines: string[]; open: string[]; waiting: string[]; verdict: Verdict } {
  const { state } = loaded;
  const lines: string[] = [];
  const open: string[] = [];
  const waiting: string[] = [];
  const need = (fine: boolean, missing: string): void => {
    if (!fine) open.push(missing);
  };
  need(lanes.length > 0, 'no lanes in the goal');
  if (loaded.problem) open.push(loaded.problem);
  open.push(...snapshot.problems);

  const stages = STAGES.filter((stage) => state.stages[stage]);
  lines.push(
    `setup: stages ${stages.join(', ') || 'none'} of ${STAGES.length} finished; cycles done: ${state.cycles.length}`,
  );
  need(stages.length === STAGES.length, 'the setup is not finished');

  const selection = select(snapshot, loaded, { lanes });
  const waitingFlows = new Set<string>();
  for (const lane of lanes) {
    const mine = selection.decisions.filter((decision) => decision.lane === lane);
    const notClean = mine.filter((decision) => decision.own);
    const held = notClean.filter((decision) => waitsForDennis(decision, snapshot, state));
    held.forEach(({ flow }) => waitingFlows.add(`${flow} ${lane}`));
    const toRun = notClean.filter((decision) => !held.includes(decision));
    const smoke = state.smoke[lane];
    const current =
      smoke?.product === snapshot.product && smoke.browser === snapshot.browsers[lane].version;
    lines.push(
      `lane ${lane}: clean ${mine.length - notClean.length}, to run ${toRun.length}, waiting ${held.length}; ` +
        `smoke ${!smoke ? 'never ran' : !smoke.passed ? 'failed' : current ? 'passed' : 'passed on an older version'}`,
      ...toRun.map(({ flow, reason }) => `  to run ${flow}: ${reason}`),
      ...held.map(({ flow }) => `  waiting ${flow}`),
    );
    need(mine.length > 0, `no flows in lane ${lane}`);
    need(!toRun.length, `${toRun.length} flows to run in lane ${lane}`);
    waiting.push(...held.map(({ flow }) => `${flow} in lane ${lane}`));
    need(smoke?.passed === true, `no passed smoke test in lane ${lane}`);
    // The other lanes skip the smoke test when they have nothing to run (CYCLE.md, step 4).
    if (lane === 'chrome' || !lanes.includes('chrome'))
      need(current, `the smoke test has not passed on this version in lane ${lane}`);
  }

  lines.push('editors:');
  const baselines = readBaselines(snapshot.docs.editors);
  const touch = select(snapshot, loaded, { lanes: [EDITOR_LANE] }).decisions;
  let tasksDone = 0;
  for (const task of TASKS) {
    const record = state.editors.tasks[task];
    const code = snapshot.editors[editorOf(task)];
    const baseline = baselines[task];
    const isCurrent = Boolean(code) && record?.code === code;
    const flowsClean =
      Boolean(record?.flows.length) &&
      record!.flows.every((flow) =>
        touch.some((decision) => decision.flow === flow && !decision.own),
      );
    const clean = isCurrent && record!.outcome === 'clean' && flowsClean;
    const efficient =
      isCurrent && record!.actions > 0 && baseline !== undefined && record!.actions <= baseline;
    const moved =
      record?.firstBaseline !== undefined && record.firstBaseline !== baseline
        ? `, was ${record.firstBaseline} at the first run`
        : '';
    lines.push(
      `  ${task}: ${clean ? 'clean' : record ? `not clean (${isCurrent ? record.outcome : 'editor code changed'})` : 'no result'}; ` +
        `actions ${record?.actions ?? '-'} (baseline ${baseline ?? 'missing'}${moved})`,
    );
    const isHeld =
      isCurrent &&
      !clean &&
      record!.flows.some((flow) => waitingFlows.has(`${flow} ${EDITOR_LANE}`));
    if (isHeld) waiting.push(`editor task ${task}`);
    else {
      need(clean, `editor task ${task}: no valid clean pass`);
      need(efficient, `editor task ${task}: more actions than the baseline, or not counted`);
      if (clean && efficient) tasksDone += 1;
    }
  }
  lines.push(`  tasks done: ${tasksDone}/${TASKS.length}`);

  lines.push('first use:');
  for (const task of [...TASKS, ...STORIES]) {
    const code = codeOf(snapshot, task);
    const results = (Object.keys(HAND_LANES) as Hand[]).map((device) => {
      const shortest = state.editors.counts[HAND_LANES[device]]?.[task];
      // No journey walks a whole story: its own shortest path is written with the story.
      const written = task.startsWith('S')
        ? USED_FIRST.find((story) => story.id === task)?.shortest(device === 'phone')
        : undefined;
      const most = shortest ? Math.max(...shortest.runs.map((run) => run.actions)) : (written ?? 0);
      const tries = state.editors.firstUse.filter(
        (test) =>
          test.task === task &&
          (test.device ?? 'phone') === device &&
          Boolean(code) &&
          test.code === code,
      );
      const passed = new Set(
        tries
          .filter((test) => test.passed && test.actions <= FIRST_USE_FACTOR * most)
          .map((test) => test.agent),
      );
      need(passed.size >= 2, `first use of ${task} on the ${device}: not passed by two agents`);
      const counts = tries.map((test) => `${test.passed ? '' : 'failed at '}${test.actions}`);
      return (
        `${device} ${passed.size} of 2 agents passed` +
        ` (shortest ${most || 'not counted'}; tried ${counts.join(', ') || 'none'})`
      );
    });
    lines.push(`  ${task}: ${results.join('; ')}`);
  }

  const { jobs, problems: unreadable } = readJobs(snapshot.docs.jobs);
  open.push(...unreadable);
  lines.push('jobs:');
  const byLane = new Map(
    lanes.map((lane) => [lane, select(snapshot, loaded, { lanes: [lane] }).decisions]),
  );
  let [works, wanted] = [0, 0];
  for (const job of jobs) {
    const mapped = snapshot.map?.jobs[job.id];
    if (!mapped) {
      lines.push(`  ${job.id}: no flow in the flow map (${job.name})`);
      open.push(`job ${job.id}: no flow in the flow map`);
      continue;
    }
    for (const lane of lanes) {
      if (!mapped.lanes.includes(lane)) {
        lines.push(`  ${job.id} ${lane}: not for this lane (${mapped.why ?? 'its flow is not'})`);
        if (!mapped.why) open.push(`job ${job.id} in lane ${lane}: left out without a reason`);
        continue;
      }
      wanted += 1;
      const record = state.editors.counts[lane]?.[job.id];
      const clean =
        record?.outcome === 'clean' &&
        record.flows.includes(mapped.flow) &&
        record.flows.every((flow) =>
          byLane.get(lane)!.some((decision) => decision.flow === flow && !decision.own),
        );
      const quick =
        Boolean(record?.runs.length) && record!.runs.every((run) => withinMax(job.max, run));
      const phone = state.editors.counts.ios?.[job.id]?.runs ?? [];
      const level =
        lane === 'ios' ||
        job.max === '-' ||
        !record ||
        record.runs.every((run) =>
          phone
            .filter((other) => other.n === run.n)
            .every((other) => run.actions <= other.actions + 1),
        );
      const counts = (record?.runs ?? []).map(
        (run) => `${run.actions}${run.n === undefined ? '' : ` for n=${run.n}`}`,
      );
      const limits = (record?.runs ?? [{ actions: 0 }]).map(
        (run) => allowed(job.max, run.n) ?? '?',
      );
      const fine = clean && quick && level;
      if (fine) works += 1;
      const why = !record
        ? 'not tested'
        : !clean
          ? 'no valid clean pass'
          : !quick
            ? 'too many actions'
            : level
              ? 'works'
              : 'more than one action above the phone';
      lines.push(
        `  ${job.id} ${lane}: ${why}; actions ${job.max === '-' ? 'not counted' : counts.join(', ') || '-'}` +
          `; Max ${job.max}${/n|each/.test(job.max) && record ? ` = ${limits.join(', ')}` : ''}`,
      );
      if (fine) continue;
      const held = !clean && record?.flows.some((flow) => waitingFlows.has(`${flow} ${lane}`));
      (held ? waiting : open).push(`job ${job.id} in lane ${lane}: ${why}`);
    }
  }
  lines.push(`  jobs done: ${works}/${wanted} (${jobs.length} jobs, per lane)`);

  const { review } = state.editors;
  const reviewed = Boolean(review?.code) && review!.code === bothEditors(snapshot.editors);
  lines.push(
    `design review: ${!review ? 'none' : `${reviewed ? '' : 'on older code, '}${review.major.length} major problems open`}`,
    ...(review?.major ?? []).map((problem) => `    ${problem}`),
  );
  need(reviewed, 'no design review of the current editor code');
  need(!review?.major.length, 'the design review has major problems open');

  const isBug = (finding: Finding): boolean => finding.severity !== 'polish';
  const bugs = state.findings.filter(isBug);
  const polish = state.findings.filter((finding) => !isBug(finding));
  const describe = (finding: Finding): string =>
    `  ${finding.id} ${finding.lane} ${finding.flows.join(', ')} [${finding.status}] ${finding.title}`;
  lines.push(`open bugs: ${bugs.length}`, ...bugs.map(describe));
  lines.push(`open polish items: ${polish.length}`, ...polish.map(describe));
  for (const bug of bugs)
    (bug.status === 'waiting' ? waiting : open).push(`bug ${bug.id}: ${bug.title}`);

  const coverage = checkCoverage(snapshot);
  lines.push(`coverage exceptions: ${coverage.exceptions.length}`);
  lines.push(...coverage.exceptions.map((e) => `  ${e.flow} | ${e.lane} | ${e.reason}`));
  const gaps = coverage.problems.filter((problem) => !snapshot.problems.includes(problem));
  lines.push(`coverage problems: ${gaps.length}`, ...gaps.map((problem) => `  ${problem}`));
  need(!coverage.problems.length, 'the coverage check does not pass');
  lines.push(`unmapped files: ${snapshot.unmapped.length}`);
  lines.push(...snapshot.unmapped.map((file) => `  ${file}`));
  need(!snapshot.unmapped.length, 'files are unmapped');

  const verdict = open.length ? 'OPEN' : waiting.length ? 'WAITING' : 'MET';
  lines.push(`lanes in the goal: ${lanes.join(', ')}`);
  if (open.length) lines.push('still open:', ...open.map((item) => `  ${item}`));
  if (waiting.length) lines.push('waiting for Dennis:', ...waiting.map((item) => `  ${item}`));
  lines.push(`STATUS: ${verdict}`);
  return { lines, open, waiting, verdict };
}
