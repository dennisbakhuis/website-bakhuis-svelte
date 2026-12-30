import {
  closeSync,
  fsyncSync,
  linkSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { STORIES as USED_FIRST } from '../first-use-stories.ts';
import type { Finding, JourneyResult, Lane, LaneRun, Outcome } from '../types.ts';
import { isLane, LANES } from './browsers.ts';
import { describeChanges, type Input, type Inputs, type Snapshot } from './fingerprint.ts';
import { type EditorName, requestGaps } from './flowmap.ts';
import type { Counted } from './jobs.ts';
import { isSmoke, testsOf } from './journeys.ts';
import { errorText, isMissing, sha } from './sources.ts';

/** Raise this when the meaning of the state or of a fingerprint changes: everything runs again. */
export const SCHEMA_VERSION = 1;

/** `partial`: some of the flow's tests have no result in this run. */
export type FlowOutcome = Outcome | 'partial';

export interface FlowRecord {
  outcome: FlowOutcome;
  date: string;
  runId: string;
  /** False when the code changed during the run or the flow map has a gap; `note` says which. */
  reusable: boolean;
  note?: string;
  /** Input name to hash; `State.files` holds the files behind a hash. */
  inputs: Record<string, string>;
  versions: Record<string, string>;
}

export interface SmokeRecord {
  passed: boolean;
  date: string;
  runId: string;
  product: string;
  browser: string;
}

export interface TaskRecord {
  outcome: FlowOutcome;
  actions: number;
  /** The baseline of the first recorded run, to show when the doc's table changes later. */
  firstBaseline?: number;
  flows: string[];
  date: string;
  runId: string;
  /** Fingerprint of the editor's code; empty when it changed during the run. */
  code: string;
}

/** The counted runs of one task, job or story in one lane. */
export interface CountRecord {
  outcome: FlowOutcome;
  runs: Counted[];
  flows: string[];
  date: string;
  runId: string;
}

export type Hand = 'phone' | 'mac';

export interface FirstUse {
  /** An editor task or a story. */
  task: string;
  /** Results from before 29 December 2026 have none: they were done on the phone. */
  device?: Hand;
  /** The agent that tried it: two different ones must pass. */
  agent: string;
  /** Finished the task without a hint. */
  passed: boolean;
  actions: number;
  notes?: string;
}

export interface DesignReview {
  agent: string;
  /** Major problems still there. */
  major: string[];
  notes?: string;
}

export interface Cycle {
  clean: number;
  toRun: number;
  bugs: number;
  waiting: number;
  fixed: number;
  editorTasks: number;
}

type Recorded<T> = T & { date: string; code: string };
export type ClosedFinding = Finding & { reason: string; closedAt: string };

export interface State {
  version: number;
  lanes: Record<Lane, Record<string, FlowRecord>>;
  smoke: Partial<Record<Lane, SmokeRecord>>;
  files: Record<string, Record<string, string>>;
  findings: Finding[];
  closed: ClosedFinding[];
  docChecks: Record<string, { date: string; inputs: Record<string, string> }>;
  editors: {
    tasks: Record<string, TaskRecord>;
    /** Per lane, everything that was counted in it. */
    counts: Partial<Record<Lane, Record<string, CountRecord>>>;
    firstUse: Recorded<FirstUse>[];
    review?: Recorded<DesignReview>;
  };
  cycles: (Cycle & { date: string })[];
  stages: Record<string, string>;
}

export const TASKS = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'R1', 'R2', 'R3', 'R4', 'R5'] as const;
/** The stories under "First-use test" in `EDITORS.md`, in their order. */
export const STORIES = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7'] as const;
/** The lane whose shortest path a first-use test on that device is measured against. */
export const HAND_LANES: Record<Hand, Lane> = { phone: 'ios', mac: 'chrome' };
export const STAGES = [1, 2, 3, 4] as const;
/** The editors are tested by touch: only this lane counts for their tasks. */
export const EDITOR_LANE: Lane = 'ios';

export const editorOf = (task: string): EditorName => (task.startsWith('M') ? 'map' : 'route');

export const emptyState = (): State => ({
  version: SCHEMA_VERSION,
  lanes: { chrome: {}, webkit: {}, ios: {}, safari: {} },
  smoke: {},
  files: {},
  findings: [],
  closed: [],
  docChecks: {},
  editors: { tasks: {}, counts: {}, firstUse: [] },
  cycles: [],
  stages: {},
});

type Loose = Record<string, unknown>;
const isObject = (value: unknown): value is Loose =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isTexts = (value: unknown): boolean =>
  isObject(value) && Object.values(value).every((item) => typeof item === 'string');
const has = (value: unknown, kinds: Record<string, string>): boolean =>
  isObject(value) && Object.entries(kinds).every(([key, kind]) => typeof value[key] === kind);
const all = (value: unknown, fine: (item: unknown) => boolean): boolean =>
  (Array.isArray(value) || isObject(value)) && Object.values(value).every(fine);

const RECORD = { outcome: 'string', date: 'string', runId: 'string' };

const isFinding = (item: unknown): boolean =>
  has(item, { id: 'string', lane: 'string', severity: 'string', status: 'string' }) &&
  Array.isArray((item as Loose).flows);

function isState(value: unknown): value is State {
  if (!isObject(value) || !isObject(value.lanes) || !isObject(value.editors)) return false;
  const { lanes, editors } = value;
  return (
    LANES.every((lane) =>
      all(
        lanes[lane],
        (item) =>
          has(item, { ...RECORD, reusable: 'boolean' }) &&
          isTexts((item as Loose).inputs) &&
          isTexts((item as Loose).versions),
      ),
    ) &&
    isObject(value.smoke) &&
    all(value.smoke, (item) => has(item, { passed: 'boolean', product: 'string' })) &&
    isObject(value.files) &&
    all(value.files, isTexts) &&
    Array.isArray(value.findings) &&
    value.findings.every(isFinding) &&
    Array.isArray(value.closed) &&
    isObject(value.docChecks) &&
    all(value.docChecks, (item) => isObject(item) && isTexts(item.inputs)) &&
    isObject(editors.tasks) &&
    all(
      editors.tasks,
      (item) =>
        has(item, { ...RECORD, actions: 'number', code: 'string' }) &&
        Array.isArray((item as Loose).flows),
    ) &&
    isObject(editors.counts) &&
    all(editors.counts, (lane) =>
      all(
        lane,
        (item) =>
          has(item, RECORD) &&
          Array.isArray((item as Loose).flows) &&
          Array.isArray((item as Loose).runs) &&
          ((item as Loose).runs as unknown[]).every((run) => has(run, { actions: 'number' })),
      ),
    ) &&
    Array.isArray(editors.firstUse) &&
    editors.firstUse.every((item) =>
      has(item, {
        task: 'string',
        agent: 'string',
        passed: 'boolean',
        actions: 'number',
        code: 'string',
      }),
    ) &&
    (editors.review === undefined ||
      (has(editors.review, { code: 'string' }) &&
        Array.isArray((editors.review as unknown as Loose).major))) &&
    Array.isArray(value.cycles) &&
    isTexts(value.stages)
  );
}

/** What later versions of the script added, empty in an older state: nothing was tested there. */
function withNewParts(value: unknown): unknown {
  if (isObject(value) && isObject(value.lanes)) value.lanes.webkit ??= {};
  if (isObject(value) && isObject(value.editors)) value.editors.counts ??= {};
  return value;
}

/** Read the state. With a `problem` the state is empty and nothing may be reused. */
export function readState(file: string): { state: State; problem?: string; missing?: boolean } {
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    if (isMissing(error)) return { state: emptyState(), problem: 'no state yet', missing: true };
    return { state: emptyState(), problem: `state unreadable: ${errorText(error)}` };
  }
  try {
    const value: unknown = JSON.parse(text);
    if (isObject(value) && value.version !== SCHEMA_VERSION)
      return { state: emptyState(), problem: 'state is from another script version' };
    if (isState(withNewParts(value))) return { state: value as State };
  } catch {
    // Reported below, together with JSON of the wrong shape.
  }
  return { state: emptyState(), problem: 'state unreadable: it is damaged' };
}

/** Write through a temporary file, so that a reader sees the old text or the new, never a part. */
export function writeAtomic(file: string, text: string): void {
  mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  const handle = openSync(temporary, 'w');
  try {
    writeFileSync(handle, text);
    fsyncSync(handle);
  } finally {
    closeSync(handle);
  }
  renameSync(temporary, file);
}

const lockFile = (file: string): string => `${file}.lock`;

function lockOwner(file: string): number | undefined {
  try {
    const pid = Number(JSON.parse(readFileSync(lockFile(file), 'utf8')).pid);
    return Number.isInteger(pid) && pid > 0 ? pid : -1;
  } catch (error) {
    return isMissing(error) ? undefined : -1;
  }
}

function isAlive(pid: number): boolean {
  if (pid < 0) return true;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== 'ESRCH';
  }
}

/**
 * Take the lock of a cycle and return the function that releases it. Throws when another living
 * process has it. The lock of a dead process is taken over; an unreadable one never is.
 */
export function acquireLock(file: string): () => void {
  const lock = lockFile(file);
  const mine = `${lock}.${process.pid}`;
  mkdirSync(path.dirname(file), { recursive: true });
  writeAtomic(mine, JSON.stringify({ pid: process.pid, since: new Date().toISOString() }));
  try {
    const owner = lockOwner(file);
    if (owner !== undefined && !isAlive(owner)) {
      // Moved aside and looked at again: another process may have taken it over in between.
      const aside = `${mine}.stale`;
      renameSync(lock, aside);
      const moved = Number(JSON.parse(readFileSync(aside, 'utf8')).pid);
      if (moved !== owner) linkSync(aside, lock);
      rmSync(aside);
    }
    linkSync(mine, lock);
  } catch (error) {
    const owner = lockOwner(file);
    throw new Error(
      `another run holds ${lock}${owner && owner > 0 ? ` (process ${owner})` : ''}: ${errorText(error)}`,
      { cause: error },
    );
  } finally {
    rmSync(mine, { force: true });
  }
  return () => {
    if (lockOwner(file) === process.pid) rmSync(lock, { force: true });
  };
}

/** Change the state under the lock. A state that cannot be read is kept next to the new one. */
export function updateState(file: string, change: (state: State) => void): void {
  const release = lockOwner(file) === process.pid ? () => {} : acquireLock(file);
  try {
    const { state, problem, missing } = readState(file);
    if (problem && !missing) renameSync(file, `${file}.broken-${Date.now()}`);
    change(state);
    const used = new Set(
      [
        ...LANES.flatMap((lane) => Object.values(state.lanes[lane])),
        ...Object.values(state.docChecks),
      ]
        .map((record) => Object.values(record.inputs))
        .flat(),
    );
    state.files = Object.fromEntries(
      Object.entries(state.files).filter(([hash]) => used.has(hash)),
    );
    writeAtomic(file, `${JSON.stringify(state, null, 1)}\n`);
  } finally {
    release();
  }
}

const now = (): string => new Date().toISOString();

function remember(state: State, inputs: Inputs): Record<string, string> {
  const entries = Object.entries(inputs) as [string, Input][];
  for (const [, input] of entries) state.files[input.hash] = input.files;
  return Object.fromEntries(entries.map(([name, input]) => [name, input.hash]));
}

const WORST_FIRST: readonly FlowOutcome[] = [
  'failed',
  'blocked',
  'skipped',
  'partial',
  'not-testable',
  'unstable',
  'clean',
];

const worst = (outcomes: FlowOutcome[]): FlowOutcome =>
  outcomes.some((outcome) => !WORST_FIRST.includes(outcome))
    ? 'failed'
    : (WORST_FIRST.find((outcome) => outcomes.includes(outcome)) ?? 'partial');

const isResultOf = (result: JourneyResult, file: string, title?: string): boolean =>
  title !== undefined &&
  result.file === file &&
  (result.title === title || result.title.endsWith(`› ${title}`));

function flowOutcome(run: LaneRun, flow: string, snapshot: Snapshot): FlowOutcome {
  const results = run.results.filter((result) => result.flows.includes(flow));
  const outcomes: FlowOutcome[] = results.map((result) => result.outcome);
  const tests = testsOf(snapshot.tests, flow, run.lane);
  const complete =
    tests.length > 0 &&
    tests.every((test) => results.some((result) => isResultOf(result, test.file, test.title)));
  return worst(complete ? outcomes : [...outcomes, 'partial']);
}

/** Why the result of a flow may not be reused, or undefined. */
function reuseProblem(
  run: LaneRun,
  flow: string,
  before: Snapshot,
  after: Snapshot,
): string | undefined {
  const problem = before.problems[0] ?? after.problems[0];
  if (problem) return problem;
  const [first, second] = [before.inputs(flow, run.lane), after.inputs(flow, run.lane)];
  if (first.problem || second.problem) return first.problem ?? second.problem;
  const hashes = Object.fromEntries(
    Object.entries(first.inputs).map(([name, input]) => [name, input.hash]),
  );
  const changes = describeChanges(
    hashes,
    second.inputs,
    (hash) => Object.values(first.inputs).find((input) => input.hash === hash)?.files,
  );
  if (changes.length) return `changed during the run: ${changes.join(', ')}`;
  if (!run.smokePassed) return 'the smoke test did not pass';
  const gaps = run.results
    .filter((result) => result.flows.includes(flow))
    .flatMap((result) => requestGaps(after.map!, result.flows, result.requests));
  return gaps.length ? `map gap: ${[...new Set(gaps)].join(', ')}` : undefined;
}

/** Findings of the lane that the new results replace, and the new ones. */
function replaceFindings(state: State, run: LaneRun): void {
  const outcomeOf = (flow: string) => state.lanes[run.lane][flow];
  const isReplaced = (old: Finding): boolean =>
    old.lane === run.lane &&
    (run.findings.some((finding) => finding.id === old.id) ||
      (!old.flows.length && old.role === 'smoke' && run.smokePassed) ||
      (old.flows.length > 0 &&
        old.flows.every((flow) => {
          const record = outcomeOf(flow);
          if (record?.runId !== run.runId) return false;
          return (
            record.outcome === 'clean' ||
            (['failed', 'unstable'].includes(record.outcome) &&
              run.findings.some((finding) => finding.flows.includes(flow)))
          );
        })));
  const waiting = new Map(
    state.findings
      .filter((old) => old.lane === run.lane && old.status === 'waiting')
      .map((old) => [old.id, old]),
  );
  const fresh = new Map(
    run.findings
      .filter((finding) => finding.status !== 'closed')
      .map((finding) => {
        const old = waiting.get(finding.id);
        const kept = old && { status: old.status, recommendation: old.recommendation };
        return [finding.id, { ...finding, ...kept }];
      }),
  );
  state.findings = [...state.findings.filter((old) => !isReplaced(old)), ...fresh.values()];
}

/** The number of actions per task in the table under "Tasks" of `07-editors.md`. */
export function readBaselines(doc: string): Record<string, number> {
  const section = /^## Tasks\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(doc)?.[1] ?? '';
  const rows = [...section.matchAll(/^\| *([MR]\d) *\|[^|]*\| *(\d+)\b[^|]*\|/gm)];
  const baselines: Record<string, number> = {};
  for (const [, task, count] of rows) baselines[task!] ??= Number(count);
  return baselines;
}

/** The fingerprint of an editor, or an empty text when it changed in between. */
const sameCode = (before: Snapshot, after: Snapshot, editor: EditorName): string =>
  (before.editors[editor] === after.editors[editor] && after.editors[editor]) || '';

function recordTasks(state: State, run: LaneRun, before: Snapshot, after: Snapshot): void {
  const baselines = readBaselines(after.docs.editors);
  for (const task of TASKS) {
    const results = run.results.filter((result) => result.actions?.[task] !== undefined);
    if (!results.length) continue;
    state.editors.tasks[task] = {
      outcome: worst(results.map((result) => result.outcome)),
      actions: Math.max(...results.map((result) => result.actions![task]!)),
      firstBaseline: state.editors.tasks[task]?.firstBaseline ?? baselines[task],
      flows: [...new Set(results.flatMap((result) => result.flows))],
      date: run.finishedAt,
      runId: run.runId,
      code: sameCode(before, after, editorOf(task)),
    };
  }
}

/** Replace what was counted for the flows of this run; a count its test no longer makes goes. */
function recordCounts(state: State, run: LaneRun): void {
  const rerun = new Set(run.results.flatMap((result) => result.flows));
  const counts = Object.fromEntries(
    Object.entries(state.editors.counts[run.lane] ?? {}).filter(
      ([, record]) => !record.flows.some((flow) => rerun.has(flow)),
    ),
  );
  for (const id of new Set(run.results.flatMap((result) => Object.keys(result.actions ?? {})))) {
    const results = run.results.filter((result) => result.actions?.[id] !== undefined);
    counts[id] = {
      outcome: worst(results.map((result) => result.outcome)),
      runs: results.map((result) => ({ actions: result.actions![id]!, n: result.sizes?.[id] })),
      flows: [...new Set(results.flatMap((result) => result.flows))],
      date: run.finishedAt,
      runId: run.runId,
    };
  }
  state.editors.counts[run.lane] = counts;
}

/**
 * Record a finished lane, once. `before` is a snapshot from before the stack was built, `after`
 * one from after the last test. A result whose code changed in between is recorded, not reused.
 */
export function recordLane(file: string, run: LaneRun, before: Snapshot, after: Snapshot): void {
  if (!isLane(run.lane) || run.results.some((result) => result.lane !== run.lane))
    throw new Error(`run ${run.runId} mixes lanes or has an unknown one`);
  updateState(file, (state) => {
    const browser = after.browsers[run.lane].version ?? '';
    state.smoke[run.lane] = {
      passed: run.smokePassed === true && !before.problems.length && !after.problems.length,
      date: run.finishedAt,
      runId: run.runId,
      product: before.product === after.product ? after.product : '',
      browser: before.browsers[run.lane].version === browser ? browser : '',
    };
    const counted = run.results.filter(
      (result) => !isSmoke(result.file) || result.outcome !== 'clean',
    );
    for (const flow of new Set(counted.flatMap((result) => result.flows))) {
      const note = reuseProblem(run, flow, before, after);
      state.lanes[run.lane][flow] = {
        outcome: flowOutcome(run, flow, after),
        date: run.finishedAt,
        runId: run.runId,
        reusable: note === undefined,
        note,
        inputs: remember(state, after.inputs(flow, run.lane).inputs),
        versions: { ...after.versions, browser },
      };
    }
    recordCounts(state, run);
    if (run.lane === EDITOR_LANE) recordTasks(state, run, before, after);
    replaceFindings(state, run);
  });
}

/** Log a finding outside a run, for example a feature Dennis approved that is not built yet. */
export function openFinding(file: string, finding: Finding): void {
  if (!finding.flows.length) throw new Error('without a flow no run would ever replace it');
  updateState(file, (state) => {
    if (state.findings.some((old) => old.id === finding.id))
      throw new Error(`finding ${finding.id} exists already`);
    state.findings.push({ ...finding, status: 'open' });
  });
}

/** Mark a finding as reserved for Dennis, with what you would do. */
export function setWaiting(file: string, id: string, recommendation: string): void {
  if (!recommendation.trim()) throw new Error('a waiting finding needs a recommendation');
  updateState(file, (state) => {
    const found = state.findings.filter((finding) => finding.id === id);
    if (!found.length) throw new Error(`no open finding ${id}`);
    for (const finding of found) Object.assign(finding, { status: 'waiting', recommendation });
  });
}

/** Close a finding by hand. Only for Dennis; the result of its flow stays what it was. */
export function closeFinding(file: string, id: string, reason: string): void {
  if (!reason.trim()) throw new Error('closing a finding needs a reason');
  updateState(file, (state) => {
    const found = state.findings.filter((finding) => finding.id === id);
    if (!found.length) throw new Error(`no open finding ${id}`);
    state.findings = state.findings.filter((finding) => finding.id !== id);
    for (const finding of found)
      state.closed.push({ ...finding, status: 'closed', reason, closedAt: now() });
  });
}

/** Add a finished cycle and return its number. */
export function recordCycle(file: string, cycle: Cycle): number {
  let count = 0;
  updateState(file, (state) => {
    count = state.cycles.push({ ...cycle, date: now() });
  });
  return count;
}

/** Mark a setup stage of `SETUP.md` as finished. */
export function recordStage(file: string, stage: (typeof STAGES)[number]): void {
  if (!STAGES.includes(stage)) throw new Error(`no setup stage ${stage}`);
  updateState(file, (state) => {
    state.stages[stage] = now();
  });
}

/** What a tester is asked and how it is judged: a change here needs new testers as well. */
export function storyPrint(id: string): string {
  const story = USED_FIRST.find((item) => item.id === id);
  if (!story) return '';
  const { words, start, check, shortest } = story;
  return sha([words, start, check, shortest(true), shortest(false)].map(String).join('\n'));
}

/** Fingerprint of the editor a task needs and of the task itself; a story may use both editors. */
export function codeOf(snapshot: Snapshot, task: string): string {
  const editor = task.startsWith('S')
    ? bothEditors(snapshot.editors)
    : (snapshot.editors[editorOf(task)] ?? '');
  return editor && sha(`${editor} ${storyPrint(task)}`);
}

/** Record a first-use test, with snapshots from before and after it. */
export function recordFirstUse(
  file: string,
  test: FirstUse,
  before: Snapshot,
  after: Snapshot,
): void {
  if (![...TASKS, ...STORIES].some((task) => task === test.task))
    throw new Error(`no task ${test.task}`);
  if (!test.agent.trim()) throw new Error('a first-use test needs the name of its agent');
  if (!Number.isInteger(test.actions) || test.actions < 1)
    throw new Error('a first-use test needs its number of actions');
  updateState(file, (state) => {
    const [first, code] = [codeOf(before, test.task), codeOf(after, test.task)];
    state.editors.firstUse.push({ ...test, date: now(), code: first === code ? code : '' });
  });
}

/** Fingerprint of both editors, or an empty text when one is unknown. */
export const bothEditors = ({ map, route }: Snapshot['editors']): string =>
  map && route ? sha(`${map} ${route}`) : '';

/** Record a design review of both editors, with snapshots from before and after it. */
export function recordDesignReview(
  file: string,
  review: DesignReview,
  before: Snapshot,
  after: Snapshot,
): void {
  const code = bothEditors(after.editors);
  updateState(file, (state) => {
    const same = bothEditors(before.editors) === code;
    state.editors.review = { ...review, date: now(), code: same ? code : '' };
  });
}

/** The areas with routes a flow lists, as they are now: what its doc is checked against. */
export function routeInputs(flow: string, snapshot: Snapshot): Inputs {
  const { map } = snapshot;
  const areas = (map?.flows[flow]?.areas ?? []).filter((name) => map!.areas[name]!.routes);
  return Object.fromEntries(areas.map((name) => [name, snapshot.areaInput(name)]));
}

/** Record that the doc of a flow was compared with the code of `snapshot`. */
export function recordDocCheck(file: string, flow: string, snapshot: Snapshot): void {
  if (!snapshot.flows.has(flow)) throw new Error(`no flow ${flow} in the docs`);
  if (snapshot.problems.length) throw new Error(snapshot.problems[0]);
  updateState(file, (state) => {
    state.docChecks[flow] = { date: now(), inputs: remember(state, routeInputs(flow, snapshot)) };
  });
}
