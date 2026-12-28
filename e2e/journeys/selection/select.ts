import type { Lane } from '../types.ts';
import { LANES } from './browsers.ts';
import { type CoverageException, exceptionFor, parseExceptions } from './coverage.ts';
import { describeChanges, type Snapshot } from './fingerprint.ts';
import { testsOf } from './journeys.ts';
import { type FlowRecord, routeInputs, type State } from './state.ts';

export interface SelectOptions {
  lanes?: readonly Lane[];
  all?: boolean;
  /** Flows that must run whatever their state; the others are decided as usual. */
  flows?: readonly string[];
  maxAgeDays?: number;
  now?: Date;
}

export interface Decision {
  flow: string;
  lane: Lane;
  run: boolean;
  /** For a skip: since when the result stands. For a run: why. */
  reason: string;
  /** False when only a test it shares with another flow makes it run. */
  own: boolean;
  record?: FlowRecord;
}

export interface Selection {
  decisions: Decision[];
  smoke: { lane: Lane; run: boolean; reason: string }[];
  /** Flows whose routes changed since their doc was last checked. */
  docsCheck: { flow: string; reason: string }[];
  exceptions: (CoverageException & { lane: Lane })[];
  unmapped: string[];
  problems: string[];
  /** Reused results older than 30 days. */
  old: Decision[];
}

const DAY = 24 * 60 * 60 * 1000;
const ageInDays = (date: string, now: Date): number => (now.getTime() - Date.parse(date)) / DAY;

/** Why a flow must run in a lane, or undefined when its last result can be reused. */
function reasonToRun(
  snapshot: Snapshot,
  loaded: { state: State; problem?: string },
  flow: string,
  lane: Lane,
  options: SelectOptions,
): string | undefined {
  if (options.all || options.flows?.includes(flow)) return 'forced';
  if (snapshot.unmapped.length) return `unmapped: ${snapshot.unmapped[0]}`;
  if (snapshot.problems.length) return snapshot.problems[0];
  const { inputs, problem } = snapshot.inputs(flow, lane);
  if (problem) return problem;
  if (loaded.problem) return `no result (${loaded.problem})`;
  const record = loaded.state.lanes[lane][flow];
  if (!record) return 'no result';
  if (record.outcome !== 'clean') return `last result: ${record.outcome}`;
  if (record.reusable !== true) return `last result not reusable: ${record.note ?? 'no reason'}`;
  const changes = describeChanges(record.inputs, inputs, (hash) => loaded.state.files[hash]);
  if (changes.length) return `changed: ${changes.join(', ')}`;
  const age = ageInDays(record.date, options.now ?? new Date());
  if (!(age >= 0)) return `last result has no valid date (${record.date})`;
  if (options.maxAgeDays !== undefined && !(age <= options.maxAgeDays)) return 'expired';
  return undefined;
}

/** A test runs as a whole, so each flow it covers runs too, with all of that flow's tests. */
function spread(snapshot: Snapshot, decisions: Decision[]): void {
  for (let changed = true; changed;) {
    changed = false;
    for (const decision of decisions.filter((item) => item.run))
      for (const test of testsOf(snapshot.tests, decision.flow, decision.lane))
        for (const other of decisions)
          if (!other.run && other.lane === decision.lane && test.flows.includes(other.flow)) {
            Object.assign(other, { run: true, own: false });
            other.reason = `same test as ${decision.flow} (${test.file})`;
            changed = true;
          }
  }
}

function selectSmoke(state: State, lanes: readonly Lane[], decisions: Decision[]) {
  return lanes.map((lane) => {
    const needed =
      lane === 'chrome' ||
      !lanes.includes('chrome') ||
      state.smoke[lane]?.passed !== true ||
      decisions.some((decision) => decision.lane === lane && decision.run);
    return { lane, run: needed, reason: needed ? 'smoke' : 'nothing to run in this lane' };
  });
}

/** Decide per flow and lane whether it runs. Any doubt means run. */
export function select(
  snapshot: Snapshot,
  loaded: { state: State; problem?: string },
  options: SelectOptions = {},
): Selection {
  const lanes = options.lanes ?? LANES;
  const now = options.now ?? new Date();
  const parsed = parseExceptions(snapshot.docs.exceptions, snapshot.flows);
  const decisions: Decision[] = [];
  const exceptions: Selection['exceptions'] = [];
  const mapped = snapshot.map?.flows ?? {};
  for (const flow of [...new Set([...snapshot.flows.keys(), ...Object.keys(mapped)])].sort(byFlow))
    for (const lane of lanes) {
      if (mapped[flow] && !mapped[flow].lanes.includes(lane)) continue;
      const exception = exceptionFor(snapshot, parsed.exceptions, flow, lane);
      if (exception) {
        exceptions.push({ ...exception, lane });
        continue;
      }
      const reason = reasonToRun(snapshot, loaded, flow, lane, options);
      const record = loaded.state.lanes[lane][flow];
      decisions.push({
        flow,
        lane,
        run: reason !== undefined,
        own: reason !== undefined,
        reason: reason ?? `unchanged since ${record!.date.slice(0, 10)}`,
        record,
      });
    }
  spread(snapshot, decisions);

  const docsCheck = [...snapshot.flows.keys()].sort(byFlow).flatMap((flow) => {
    let current;
    try {
      current = routeInputs(flow, snapshot);
    } catch {
      return [{ flow, reason: 'its routes cannot be read' }];
    }
    const checked = loaded.state.docChecks[flow];
    if (!checked) return Object.keys(current).length ? [{ flow, reason: 'never checked' }] : [];
    const changes = describeChanges(checked.inputs, current, (hash) => loaded.state.files[hash]);
    return changes.length ? [{ flow, reason: changes.join(', ') }] : [];
  });

  return {
    decisions,
    smoke: selectSmoke(loaded.state, lanes, decisions),
    docsCheck,
    exceptions,
    unmapped: snapshot.unmapped,
    problems: [...snapshot.problems, ...parsed.problems],
    old: decisions.filter(({ run, record }) => !run && record && ageInDays(record.date, now) > 30),
  };
}

const byFlow = (a: string, b: string): number => a.localeCompare(b, 'en', { numeric: true });

/** The selection as text: problems first, then a line per flow and lane, then the doc checks. */
export function formatSelection(selection: Selection): string {
  const { decisions, smoke, docsCheck, exceptions, unmapped, problems, old } = selection;
  const line = (run: boolean, flow: string, lane: Lane, reason: string): string =>
    `${run ? 'run ' : 'skip'}  ${flow.padEnd(8)} ${lane.padEnd(6)}  ${reason}`;
  const list = (title: string, items: string[]): string[] =>
    items.length ? ['', `${title}:`, ...items.map((item) => `  ${item}`)] : [];
  const runs = decisions.filter((decision) => decision.run).length;
  return [
    ...(unmapped.length
      ? ['unmapped (everything runs until these are mapped):', ...unmapped.map((f) => `  ${f}`), '']
      : []),
    ...(problems.length ? ['problems:', ...problems.map((text) => `  ${text}`), ''] : []),
    ...smoke.map((item) => line(item.run, 'smoke', item.lane, item.reason)),
    ...decisions.map((item) => line(item.run, item.flow, item.lane, item.reason)),
    ...list(
      'coverage exceptions',
      exceptions.map((item) => `${item.flow} ${item.lane}: ${item.reason}`),
    ),
    '',
    `docs-check: ${docsCheck.length ? '' : 'none'}`.trim(),
    ...docsCheck.map((item) => `  ${item.flow}  ${item.reason}`),
    ...list(
      'reused results older than 30 days (consider force=all, the flow map can be wrong)',
      old.map((item) => `${item.flow} ${item.lane}: ${item.record!.date.slice(0, 10)}`),
    ),
    '',
    `${runs} to run, ${decisions.length - runs} reused`,
  ].join('\n');
}
