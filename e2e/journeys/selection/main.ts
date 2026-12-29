import { homedir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import type { Lane } from '../types.ts';
import { type BrowserVersions, installedBrowsers, isLane } from './browsers.ts';
import { checkCoverage } from './coverage.ts';
import { type Snapshot, takeSnapshot } from './fingerprint.ts';
import { formatSelection, select } from './select.ts';
import { errorText, git, LOCK_FILE, type Roots } from './sources.ts';
import { closeFinding, readState, writeAtomic } from './state.ts';
import { GOAL_LANES, workOutStatus } from './status.ts';

const repos = path.join(homedir(), 'repos');

export const DEFAULT_ROOTS: Roots = {
  site: path.resolve(import.meta.dirname, '../../..'),
  divelog: path.join(repos, 'divelog-journeys'),
  content: path.join(repos, 'website-bakhuis-content'),
  commons: path.join(repos, 'divelog-sites'),
  media: path.join(repos, 'divelog-media'),
  state: path.join(homedir(), '.divelog/journey-state/state.json'),
};

export interface Context {
  roots: Roots;
  browsers: BrowserVersions;
  print: (text: string) => void;
}

const DEFAULTS: Context = {
  roots: DEFAULT_ROOTS,
  browsers: installedBrowsers,
  print: (text) => console.log(text),
};

class UsageError extends Error {}

const USAGE = `select [--all] [--flow <id>]... [--lanes chrome,webkit,ios] [--max-age <days>]
status [--lanes chrome,webkit,ios]
coverage
content update
finding close <id> --reason <text>`;

function parseLanes(text: string | undefined): Lane[] | undefined {
  if (text === undefined) return undefined;
  const lanes = [...new Set(text.split(',').map((lane) => lane.trim()))];
  if (!lanes.every(isLane)) throw new UsageError(`unknown lane in "${text}"`);
  return lanes;
}

function runSelect(args: string[], { roots, browsers, print }: Context): number {
  const { values } = parseArgs({
    args,
    options: {
      all: { type: 'boolean' },
      flow: { type: 'string', multiple: true },
      lanes: { type: 'string' },
      'max-age': { type: 'string' },
    },
  });
  const lanes = parseLanes(values.lanes);
  const age = values['max-age'];
  if (age !== undefined && !/^\d+(\.\d+)?$/.test(age))
    throw new UsageError(`--max-age takes a number of days, not "${age}"`);
  const snapshot = takeSnapshot(roots, browsers, lanes);
  for (const flow of values.flow ?? [])
    if (!snapshot.flows.has(flow)) throw new UsageError(`unknown flow ${flow}`);
  const selection = select(snapshot, readState(roots.state), {
    lanes,
    all: values.all,
    flows: values.flow,
    maxAgeDays: age === undefined ? undefined : Number(age),
  });
  print(formatSelection(selection));
  return 0;
}

function runStatus(args: string[], { roots, browsers, print }: Context): number {
  try {
    const { values } = parseArgs({ args, options: { lanes: { type: 'string' } } });
    const lanes = parseLanes(values.lanes) ?? GOAL_LANES;
    // The editor tasks need the ios lane also when the goal leaves it out.
    const snapshot = takeSnapshot(roots, browsers, [...new Set<Lane>([...lanes, 'ios'])]);
    print(workOutStatus(snapshot, readState(roots.state), lanes).lines.join('\n'));
    return 0;
  } catch (error) {
    print(`the status cannot be worked out: ${errorText(error)}\nSTATUS: OPEN`);
    return 1;
  }
}

function runCoverage(args: string[], { roots, browsers, print }: Context): number {
  parseArgs({ args, options: {} });
  const snapshot: Snapshot = takeSnapshot(roots, browsers, []);
  const { problems, exceptions, tested } = checkCoverage(snapshot);
  print(
    [
      `${snapshot.flows.size} flows, ${tested} with a test, ${exceptions.length} exceptions`,
      ...problems.map((problem) => `PROBLEM  ${problem}`),
      problems.length ? `coverage fails: ${problems.length} problems` : 'coverage passes',
    ].join('\n'),
  );
  return problems.length ? 1 : 0;
}

/** Move the pinned test data to what the two repos have checked out now. Reads them only. */
function updateContent({ roots, print }: Context): number {
  const head = (root: string) => git(root, ['rev-parse', '--verify', 'HEAD^{commit}']).trim();
  const [content, commons] = [head(roots.content), head(roots.commons)];
  writeAtomic(
    path.join(roots.site, LOCK_FILE),
    '# Test data: the commits every run copies (docs/flows/SELECTION.md). Move with `pnpm journeys content update`.\n' +
      `content: '${content}'\ncommons: '${commons}'\n`,
  );
  print(`content.lock: content ${content}, commons ${commons}`);
  return 0;
}

function runClose(args: string[], { roots, print }: Context): number {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { reason: { type: 'string' } },
  });
  const [id, ...rest] = positionals;
  if (!id || rest.length || !values.reason?.trim())
    throw new UsageError('finding close needs one id and a --reason (only Dennis closes findings)');
  closeFinding(roots.state, id, values.reason);
  print(`finding ${id} closed; the result of its flow stays as it was`);
  return 0;
}

/**
 * Run `select`, `status`, `coverage`, `content update` or `finding close` and return the exit code:
 * 0 done, 1 failed, 2 wrong use. The verdict of `status` is its last line, not its exit code.
 */
export async function runSelectionCommand(
  command: string,
  args: string[],
  context: Partial<Context> = {},
): Promise<number> {
  const full = { ...DEFAULTS, ...context };
  const [name, ...rest] = [...command.split(' '), ...args];
  try {
    if (name === 'select') return runSelect(rest, full);
    if (name === 'status') return runStatus(rest, full);
    if (name === 'coverage') return runCoverage(rest, full);
    if (name === 'content' && rest.length === 1 && rest[0] === 'update') return updateContent(full);
    if (name === 'finding' && rest[0] === 'close') return runClose(rest.slice(1), full);
    throw new UsageError(`unknown command "${[command, ...args].join(' ')}"`);
  } catch (error) {
    const isUsage =
      error instanceof UsageError ||
      String((error as NodeJS.ErrnoException)?.code).startsWith('ERR_PARSE_ARGS');
    full.print(`${errorText(error)}${isUsage ? `\n\n${USAGE}` : ''}`);
    return isUsage ? 2 : 1;
  }
}
