import type { Lane } from '../types.ts';
import { isLane, LANES } from './browsers.ts';
import type { Snapshot } from './fingerprint.ts';
import { testsOf } from './journeys.ts';

export interface CoverageException {
  flow: string;
  lane: Lane | 'all';
  reason: string;
}

/** The lines `<flow id> | <lane or all> | <reason>`; all other text is prose. */
export function parseExceptions(
  markdown: string,
  flows: ReadonlyMap<string, string>,
): { exceptions: CoverageException[]; problems: string[] } {
  const exceptions: CoverageException[] = [];
  const problems: string[] = [];
  for (const line of markdown.split('\n')) {
    const match = /^(?:- )?(\d{2}-\S+)\s*\|([^|]*)\|(.*)$/.exec(line.trim());
    if (!match) continue;
    const [flow, lane, reason] = match.slice(1).map((text) => text.trim()) as [
      string,
      string,
      string,
    ];
    if (!flows.has(flow)) problems.push(`exception for unknown flow ${flow}`);
    else if (lane !== 'all' && !isLane(lane))
      problems.push(`exception ${flow}: unknown lane "${lane}"`);
    else if (!reason) problems.push(`exception ${flow} | ${lane}: no reason`);
    else exceptions.push({ flow, lane, reason });
  }
  return { exceptions, problems };
}

/** The exception that excuses a flow from a lane. A flow that has a test there gets none. */
export function exceptionFor(
  snapshot: Snapshot,
  exceptions: CoverageException[],
  flow: string,
  lane: Lane,
): CoverageException | undefined {
  if (testsOf(snapshot.tests, flow, lane).length) return undefined;
  return exceptions.find(
    (exception) => exception.flow === flow && (exception.lane === 'all' || exception.lane === lane),
  );
}

/** Check that every documented flow has a journey test or a reason in each of its lanes. */
export function checkCoverage(snapshot: Snapshot): {
  problems: string[];
  exceptions: CoverageException[];
  tested: number;
} {
  const { exceptions, problems } = parseExceptions(snapshot.docs.exceptions, snapshot.flows);
  problems.unshift(...snapshot.problems);
  for (const test of snapshot.tests) {
    const name = `${test.file}: ${test.title ?? 'a test'}`;
    const unknown = [
      ...test.unknown,
      ...test.flows.filter((flow) => !snapshot.flows.has(flow)).map((flow) => `@${flow}`),
    ];
    if (unknown.length) problems.push(`${name}: unknown tag ${unknown.join(', ')}`);
    if (test.title === undefined)
      problems.push(`${test.file}: a test title is not a plain string, so a gap would not show`);
    if (!test.flows.length && !test.smoke) problems.push(`${name}: no flow tag`);
  }
  let tested = 0;
  for (const flow of snapshot.flows.keys()) {
    const mapped = snapshot.map?.flows[flow];
    if (!mapped) problems.push(`${flow}: not in the flow map`);
    const lanes = mapped?.lanes ?? LANES;
    const covered = lanes.filter((lane) => testsOf(snapshot.tests, flow, lane).length);
    if (covered.length) tested += 1;
    for (const exception of exceptions.filter((item) => item.flow === flow))
      if (covered.some((lane) => exception.lane === 'all' || exception.lane === lane))
        problems.push(`${flow}: has a test and an exception (${exception.lane})`);
    const gaps = lanes.filter(
      (lane) => !covered.includes(lane) && !exceptionFor(snapshot, exceptions, flow, lane),
    );
    if (gaps.length) problems.push(`${flow}: no test and no exception in ${gaps.join(', ')}`);
  }
  for (const flow of Object.keys(snapshot.map?.flows ?? {}))
    if (!snapshot.flows.has(flow)) problems.push(`${flow}: in the flow map, not in the docs`);
  return { problems, exceptions, tested };
}
