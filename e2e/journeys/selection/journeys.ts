import path from 'node:path';
import type { Lane } from '../types.ts';
import { isLane } from './browsers.ts';

/** What the journey files and the flow docs say, read as text: nothing is loaded or run. */

export const ACTS = 'e2e/journeys/acts/';
export const FLOW_ID = /^\d{2}-\d+\.\d+$/;

export interface JourneyTest {
  /** Relative to `e2e/journeys`, as in `JourneyResult.file`. */
  file: string;
  /** Undefined when the title is not a plain string. */
  title?: string;
  flows: string[];
  skips: Lane[];
  unknown: string[];
  /** `test.skip`, `test.fixme` or `test.fail`: covers nothing. */
  disabled: boolean;
  smoke: boolean;
}

const STRING = String.raw`'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\x60(?:\\.|[^\x60\\])*\x60`;
const TAGGED = new RegExp(
  String.raw`([\w$.]+)\(\s*(${STRING}|[^,(){}'"]+)\s*,\s*\{\s*(?:[^{}]*?,\s*)?tag:\s*(\[[^\]]*\]|${STRING}|[^,}\s]+)`,
  'g',
);
const UNTAGGED = /(?<![\w.$])test(?:\.only)?\(\s*['"`]/g;
const COMMENTS = /^[ \t]*(?:\/\*[\s\S]*?\*\/|\/\/.*$)/gm;
const TAG_TEXT = /@(?:\d{2}-\d|skip:)/g;

/** The text of a string literal, or undefined when it holds an escape or a `${}`. */
const literal = (source: string): string | undefined =>
  /^['"`]/.test(source) && !/\\|\$\{/.test(source) ? source.slice(1, -1) : undefined;

export const isSmoke = (file: string): boolean => path.basename(file).startsWith('00-smoke');

/** The tagged tests of one journey file, and what in it cannot be read with certainty. */
export function scanTests(
  file: string,
  source: string,
): { tests: JourneyTest[]; problems: string[] } {
  const text = source.replace(COMMENTS, '');
  const tests: JourneyTest[] = [];
  const problems: string[] = [];
  const starts = new Set<number>();
  let tagTexts = 0;
  for (const match of text.matchAll(TAGGED)) {
    const [, call = '', title = '', value = ''] = match;
    starts.add(match.index);
    tagTexts += value.match(TAG_TEXT)?.length ?? 0;
    const strings = value.match(new RegExp(STRING, 'g')) ?? [];
    const tags = strings.map(literal);
    const rest = strings.reduce((left, string) => left.replace(string, ''), value);
    if (/[^[\],\s]/.test(rest) || tags.includes(undefined))
      problems.push(`${file}: tags of ${title} are not plain strings`);
    if (/\bdescribe\b/.test(call))
      problems.push(`${file}: ${title} tags a describe; tag its tests instead`);
    const known = tags.filter((tag) => tag !== undefined);
    const skips = known.map((tag) => tag.replace(/^@skip:/, '')).filter(isLane);
    const flows = known.map((tag) => tag.slice(1)).filter((id) => FLOW_ID.test(id));
    tests.push({
      file,
      title: literal(title),
      flows: [...new Set(flows)],
      skips,
      unknown: known.filter(
        (tag) =>
          !(tag.startsWith('@') && FLOW_ID.test(tag.slice(1))) &&
          !(tag.startsWith('@skip:') && isLane(tag.slice(6))) &&
          !(tag === '@smoke' && isSmoke(file)),
      ),
      disabled: /\.(?:skip|fixme|fail)$/.test(call),
      smoke: isSmoke(file),
    });
  }
  if ((text.match(TAG_TEXT)?.length ?? 0) !== tagTexts)
    problems.push(`${file}: a flow or skip tag stands outside the tag option of a test`);
  if (!isSmoke(file))
    for (const { index } of text.matchAll(UNTAGGED))
      if (!starts.has(index))
        problems.push(`${file}: untagged test near "${text.slice(index, index + 60).trim()}"`);
  return { tests, problems };
}

/** The flow sections of one role doc: the text from the heading to the next one of its level. */
export function parseFlows(markdown: string): Map<string, string> {
  const flows = new Map<string, string>();
  let current: string | undefined;
  let fence = false;
  for (const line of markdown.split('\n')) {
    if (/^\s*(?:```|~~~)/.test(line)) fence = !fence;
    if (!fence && /^#{1,3} /.test(line)) {
      current = /^### (\d{2}-\d+\.\d+) \S/.exec(line)?.[1];
      if (current && flows.has(current)) throw new Error(`two sections for flow ${current}`);
    }
    if (current) flows.set(current, `${flows.get(current) ?? ''}${line}\n`);
  }
  return flows;
}

/** The tests of a flow in a lane; the smoke test is a gate and does not count. */
export const testsOf = (tests: JourneyTest[], flow: string, lane: Lane): JourneyTest[] =>
  tests.filter(
    (test) =>
      test.flows.includes(flow) && !test.skips.includes(lane) && !test.disabled && !test.smoke,
  );
