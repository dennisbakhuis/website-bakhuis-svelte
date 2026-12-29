import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Lane } from '../types.ts';
import { type BrowserVersions, installedBrowsers, LANES } from './browsers.ts';
import {
  type EditorName,
  type FlowMap,
  MAP_FILE,
  matches,
  parseFlowMap,
  type SharedName,
  unclaimedFiles,
  usesLog,
} from './flowmap.ts';
import { ACTS, type JourneyTest, parseFlows, scanTests, testsOf } from './journeys.ts';
import {
  blogKitCommit,
  errorText,
  isMissing,
  readContentLock,
  readMedia,
  readTrees,
  readVersions,
  type RootName,
  type Roots,
  sha,
  type Tree,
} from './sources.ts';

/** One thing a result depends on. `files` makes it possible to name what changed. */
export interface Input {
  hash: string;
  files: Record<string, string>;
}
export type Inputs = Record<string, Input>;

/** Everything the selection knows about the code at one moment. */
export interface Snapshot {
  takenAt: string;
  /** Anything that could not be read or is ambiguous: with one of these, everything runs. */
  problems: string[];
  map?: FlowMap;
  /** Flow id to its section in the role docs. */
  flows: Map<string, string>;
  tests: JourneyTest[];
  unmapped: string[];
  versions: Record<string, string>;
  browsers: Record<Lane, { version?: string; problem?: string }>;
  /** Hash of all files that are not ignored, version stamps included: what the smoke test saw. */
  product: string;
  /** Fingerprint of the code of each map editor; missing when it cannot be worked out. */
  editors: Partial<Record<EditorName, string>>;
  docs: { exceptions: string; editors: string; jobs: string };
  /** The files of one area. Throws when it matches none. */
  areaInput(name: string): Input;
  /** Inputs of a flow in a lane. `problem` says why they cannot be trusted. */
  inputs(flow: string, lane: Lane): { inputs: Inputs; problem?: string };
}

const DOCS = 'docs/flows';

export function makeInput(files: Record<string, string>): Input {
  const sorted = Object.fromEntries(
    Object.entries(files).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
  return { hash: sha(JSON.stringify(sorted)), files: sorted };
}

const value = (version: string): Input => makeInput({ version });

function readOptional(file: string): string {
  try {
    return readFileSync(file, 'utf8');
  } catch (error) {
    if (isMissing(error)) return '';
    throw error;
  }
}

function globInput(name: string, tree: Tree, globs: string[]): Input {
  const files: Record<string, string> = {};
  for (const [file, { hash }] of tree)
    if (globs.some((glob) => matches(file, glob))) files[file] = hash;
  if (!Object.keys(files).length) throw new Error(`${name} matches no file`);
  return makeInput(files);
}

/** Read everything. Never throws: what fails becomes a problem, and a problem means run. */
export function takeSnapshot(
  roots: Roots,
  browsers: BrowserVersions = installedBrowsers,
  lanes: readonly Lane[] = LANES,
): Snapshot {
  const problems: string[] = [];
  const attempt = <T>(what: string, read: () => T): T | undefined => {
    try {
      return read();
    } catch (error) {
      problems.push(`${what}: ${errorText(error)}`);
      return undefined;
    }
  };

  const lock = attempt('content.lock', () => readContentLock(roots.site));
  const trees = lock && attempt('files', () => readTrees(roots, lock));
  const media = lock && attempt('media', () => makeInput(readMedia(roots, lock)));
  const blogKit = attempt('@blog/kit', () => value(blogKitCommit(roots.site)));
  const versions = (lock && attempt('versions', () => readVersions(roots, lock))) ?? {};
  const map = attempt('flow map', () => {
    const parsed = parseFlowMap(readFileSync(path.join(roots.site, MAP_FILE), 'utf8'));
    problems.push(...parsed.problems.map((problem) => `flow map: ${problem}`));
    return parsed.map;
  });

  const flows = new Map<string, string>();
  const tests: JourneyTest[] = [];
  const siteFiles = [...(trees?.site.keys() ?? [])];
  for (const file of siteFiles.filter((name) => /^docs\/flows\/\d{2}-[^/]+\.md$/.test(name)))
    attempt(file, () => {
      for (const [id, text] of parseFlows(readFileSync(path.join(roots.site, file), 'utf8'))) {
        if (flows.has(id)) throw new Error(`flow ${id} is described twice`);
        flows.set(id, text);
      }
    });
  if (!flows.size) problems.push(`no flows found in ${DOCS}`);
  for (const file of siteFiles.filter((name) => name.startsWith(ACTS) && name.endsWith('.ts')))
    attempt(file, () => {
      const source = readFileSync(path.join(roots.site, file), 'utf8');
      const scan = scanTests(path.posix.relative('e2e/journeys', file), source);
      tests.push(...scan.tests);
      problems.push(...scan.problems);
    });

  const journeyFiles = [...new Set(tests.map((test) => `e2e/journeys/${test.file}`))];
  const files = map && trees && unclaimedFiles(map, trees, journeyFiles);
  const product = sha(
    Object.entries(trees ?? {})
      .flatMap(([root, tree]) =>
        [...tree]
          .filter(([file]) => !files?.ignored.has(`${root}:${file}`))
          .map(([file, { raw }]) => `${root}:${file} ${raw}`),
      )
      .concat(media?.hash ?? '')
      .sort()
      .join('\n'),
  );

  const cache = new Map<string, Input>();
  const globbed = (name: string, root: RootName, globs: string[]): Input => {
    let input = cache.get(name);
    if (!input) cache.set(name, (input = globInput(name, trees![root], globs)));
    return input;
  };
  const areaInput = (name: string): Input => {
    const area = map?.areas[name];
    if (!area || !trees) throw new Error(`area ${name} cannot be read`);
    return globbed(name, area.root, area.globs);
  };

  const found = {} as Snapshot['browsers'];
  for (const lane of LANES)
    try {
      found[lane] = lanes.includes(lane)
        ? { version: browsers[lane]() }
        : { problem: 'not looked up' };
    } catch (error) {
      found[lane] = { problem: errorText(error) };
    }

  const inputsOf = (flow: string, lane: Lane): Inputs => {
    if (!map || !trees || !media || !blogKit) throw new Error(problems[0]);
    const mapped = map.flows[flow];
    if (!mapped) throw new Error('not in the flow map');
    const section = flows.get(flow);
    if (!section) throw new Error(`no section in ${DOCS}`);
    const own = tests.filter((test) => test.flows.includes(flow));
    if (!testsOf(tests, flow, lane).length) throw new Error('no journey test in this lane');
    const browser = found[lane].version;
    if (!browser) throw new Error(`browser version unknown (${found[lane].problem})`);

    const inputs: Inputs = {};
    for (const area of mapped.areas) inputs[area] = areaInput(area);
    const log = usesLog(map, flow);
    for (const [name, globs] of Object.entries(map.shared) as [SharedName, string[]][]) {
      const always = name === 'site' || name === 'harness';
      if (always || log)
        inputs[`shared ${name}`] = globbed(
          `shared ${name}`,
          name === 'harness' ? 'site' : name,
          globs,
        );
    }
    if (log) inputs.media = media;
    inputs['@blog/kit'] = blogKit;
    inputs.journey = makeInput(
      Object.fromEntries(
        own.map(({ file }) => [file, trees.site.get(`e2e/journeys/${file}`)!.hash]),
      ),
    );
    inputs['flow doc'] = makeInput({ [flow]: sha(section) });
    inputs.modes = value(JSON.stringify(mapped.modes ?? {}));
    inputs[`${lane} driver`] = globbed(`${lane} driver`, 'site', map.lanes[lane]);
    inputs.browser = value(browser);
    return inputs;
  };

  const editors: Snapshot['editors'] = {};
  if (map && trees)
    for (const name of ['map', 'route'] as const)
      attempt(`editors.${name}`, () => {
        const areas = map.editors[name].map((area) => [area, areaInput(area).hash]);
        editors[name] = makeInput(Object.fromEntries(areas)).hash;
      });

  const readDoc = (name: string): string =>
    attempt(name, () => readOptional(path.join(roots.site, DOCS, name))) ?? '';
  return {
    takenAt: new Date().toISOString(),
    docs: {
      exceptions: readDoc('coverage-exceptions.md'),
      editors: readDoc('07-editors.md'),
      jobs: readDoc('EDITOR-JOBS.md'),
    },
    problems,
    map,
    flows,
    tests,
    unmapped: files?.unmapped ?? [],
    versions,
    browsers: found,
    product,
    editors,
    areaInput,
    inputs(flow, lane) {
      try {
        return { inputs: inputsOf(flow, lane) };
      } catch (error) {
        return { inputs: {}, problem: errorText(error) };
      }
    },
  };
}

function nameFiles(before: Record<string, string>, after: Record<string, string>): string {
  if ('version' in before && 'version' in after) return `${before.version} -> ${after.version}`;
  const changed = [...new Set([...Object.keys(after), ...Object.keys(before)])].filter(
    (file) => before[file] !== after[file],
  );
  const short = (file: string): string => {
    const base = path.basename(file);
    return base.startsWith('+') ? file.split('/').slice(-2).join('/') : base;
  };
  const more = changed.length > 3 ? `, +${changed.length - 3} more` : '';
  return changed.slice(0, 3).map(short).join(', ') + more;
}

/**
 * What differs between recorded input hashes and the current inputs, for people to read; empty
 * when nothing does. An input that came or went counts as a change.
 */
export function describeChanges(
  before: Record<string, string>,
  after: Inputs,
  filesOf: (hash: string) => Record<string, string> | undefined,
): string[] {
  const changes = Object.entries(after)
    .filter(([name, input]) => before[name] !== input.hash)
    .map(([name, input]) => {
      if (!before[name]) return `${name} (new for this flow)`;
      const files = filesOf(before[name]);
      return files ? `${name} (${nameFiles(files, input.files)})` : name;
    });
  const gone = Object.keys(before).filter((name) => !after[name]);
  return [...changes, ...gone.map((name) => `${name} (no longer listed)`)];
}
