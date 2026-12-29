import path from 'node:path';
import { parse } from 'yaml';
import type { Lane } from '../types.ts';
import { isLane, LANES } from './browsers.ts';
import { JOB_ID, type MappedJob } from './jobs.ts';
import { FLOW_ID } from './journeys.ts';
import { errorText, ROOT_NAMES, type RootName, type Trees } from './sources.ts';

/**
 * `flow-map.yml`: which code each flow depends on. All keys below; `sharedRoutes`, `jobs`
 * and `retired` may be left out. Any mistake makes the whole map invalid, and then everything runs.
 *
 * ```yaml
 * areas:                     # kebab-case name: root, globs and, if it serves requests, routes
 *   kit-sites:
 *     root: kit              # site | kit | server | divelog | content | commons
 *     globs: ['src/lib/sites/**']
 *     routes: ['/dive/sites/**']   # paths it serves, or `true` when they cannot be named
 * shared:                    # what everything depends on
 *   site: [...]              # with every flow (paths in the site repo)
 *   harness: [...]           # with every flow (paths in the site repo)
 *   kit: [...]               # kit, server, divelog, content and commons: with every flow that
 *   server: [...]            # has a kit or server area, or a content area beyond `posts/`
 *   divelog: [...]           # the last three are optional
 * lanes:                     # driver code per lane (paths in the site repo)
 *   chrome: [...]
 *   webkit: [...]
 *   ios: [...]
 *   safari: [...]
 * editors:                   # areas that hold the code of the two map editors
 *   map: [kit-map-editor]
 *   route: [kit-route-editor]
 * sharedRoutes: ['/media/**']      # paths any test may request
 * ignore:
 *   - { root: site, globs: ['README.md'], reason: text for people }
 * flows:
 *   01-2.1: { areas: [site-contact], lanes: [chrome, ios], modes: { captcha: false } }
 * jobs:                      # editor job: its flow; lanes and why only when it leaves one out
 *   G5: { flow: 07-2.6, lanes: [chrome, webkit], why: a finger cannot point }
 * retired:
 *   01-9.9: 2026-12-28
 * ```
 *
 * Globs are relative to their root; kit is `packages/kit` and server `packages/server` of the
 * divelog worktree, and divelog is everything else in it. `[` and `]` are plain characters, as in
 * `src/routes/blog/[slug]/**`. A `*` does not match a name that starts with a dot: write those out.
 * Journey files with a tagged test need no entry. A file that is in an area and in `ignore` counts
 * for the area; `**` + `/!(*.test).ts` keeps unit tests out of one.
 */
export interface FlowMap {
  areas: Record<string, Area>;
  shared: Partial<Record<SharedName, string[]>>;
  lanes: Record<Lane, string[]>;
  editors: Record<EditorName, string[]>;
  sharedRoutes: string[];
  ignore: { root: RootName; globs: string[]; reason: string }[];
  flows: Record<string, MappedFlow>;
  /** Editor job to the flow that proves it. */
  jobs: Record<string, MappedJob>;
  retired: Record<string, string>;
}
export interface Area {
  root: RootName;
  globs: string[];
  routes?: true | string[];
}
export interface MappedFlow {
  areas: string[];
  lanes: Lane[];
  modes?: Record<string, unknown>;
}
export type SharedName = 'harness' | RootName;
export type EditorName = 'map' | 'route';

export const MAP_FILE = 'e2e/journeys/flow-map.yml';
const SHARED: readonly SharedName[] = ['harness', ...ROOT_NAMES];
const EDITORS: readonly EditorName[] = ['map', 'route'];
/** Names of other inputs of a fingerprint. */
const RESERVED = ['media', 'journey', 'modes', 'browser'];

type Loose = Record<string, unknown>;
const isObject = (value: unknown): value is Loose =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isTexts = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every((item) => item && typeof item === 'string');

/** Read and check the map. With any problem there is no map. */
export function parseFlowMap(text: string): { map?: FlowMap; problems: string[] } {
  let data: unknown;
  try {
    data = parse(text);
  } catch (error) {
    return { problems: [errorText(error)] };
  }
  if (!isObject(data)) return { problems: ['the file holds no map'] };
  const problems: string[] = [];
  const check = (fine: unknown, problem: string): void => {
    if (!fine) problems.push(problem);
  };
  const only = (value: Loose, keys: readonly string[], where: string): void =>
    Object.keys(value).forEach((key) =>
      check(keys.includes(key), `${where}: unknown key "${key}"`),
    );
  const section = (name: string, required = true): Loose => {
    const value = (data as Loose)[name];
    check(isObject(value) || (!required && value === undefined), `"${name}" is missing or no map`);
    return isObject(value) ? value : {};
  };

  only(
    data,
    ['areas', 'shared', 'lanes', 'editors', 'sharedRoutes', 'ignore', 'flows', 'jobs', 'retired'],
    'flow map',
  );
  const areas = section('areas');
  for (const [name, area] of Object.entries(areas)) {
    if (!isObject(area)) {
      check(false, `area ${name} is no map`);
      continue;
    }
    only(area, ['root', 'globs', 'routes'], `area ${name}`);
    check(/^[a-z][a-z0-9-]*$/.test(name), `area ${name}: use a kebab-case name`);
    check(!RESERVED.includes(name), `area ${name}: this name is taken`);
    check(ROOT_NAMES.includes(area.root as RootName), `area ${name}: unknown root`);
    check(isTexts(area.globs), `area ${name}: no globs`);
    check(
      area.routes === undefined || area.routes === true || isTexts(area.routes),
      `area ${name}: routes is true or a list of paths`,
    );
  }
  const areaList = (value: unknown, where: string): void => {
    check(isTexts(value), `${where}: no areas`);
    if (isTexts(value))
      value.forEach((name) =>
        check(Object.hasOwn(areas, name), `${where}: unknown area "${name}"`),
      );
  };

  const shared = section('shared');
  only(shared, SHARED, 'shared');
  for (const name of SHARED)
    check(
      isTexts(shared[name]) ||
        (shared[name] === undefined && ['divelog', 'content', 'commons'].includes(name)),
      `shared.${name}: no globs`,
    );
  const lanes = section('lanes');
  only(lanes, LANES, 'lanes');
  LANES.forEach((lane) => check(isTexts(lanes[lane]), `lanes.${lane}: no globs`));
  const editors = section('editors');
  only(editors, EDITORS, 'editors');
  EDITORS.forEach((name) => areaList(editors[name], `editors.${name}`));
  check(
    data.sharedRoutes === undefined || isTexts(data.sharedRoutes),
    'sharedRoutes is no list of paths',
  );

  check(Array.isArray(data.ignore), '"ignore" is missing or no list');
  for (const entry of Array.isArray(data.ignore) ? data.ignore : []) {
    const where = `ignore ${JSON.stringify(entry)}`;
    if (!isObject(entry)) {
      check(false, `${where} is no map`);
      continue;
    }
    only(entry, ['root', 'globs', 'reason'], where);
    check(ROOT_NAMES.includes(entry.root as RootName), `${where}: unknown root`);
    check(typeof entry.reason === 'string' && entry.reason.trim(), `${where}: no reason`);
    check(isTexts(entry.globs), `${where}: no globs`);
    if (isTexts(entry.globs))
      check(!entry.globs.some((glob) => /^[*/]+$/.test(glob)), `${where}: ignores everything`);
  }

  const flows = section('flows');
  for (const [id, flow] of Object.entries(flows)) {
    check(FLOW_ID.test(id), `flow ${id}: not a flow id`);
    if (!isObject(flow)) {
      check(false, `flow ${id} is no map`);
      continue;
    }
    only(flow, ['areas', 'lanes', 'modes'], `flow ${id}`);
    areaList(flow.areas, `flow ${id}`);
    check(isTexts(flow.lanes) && flow.lanes.every(isLane), `flow ${id}: no or unknown lanes`);
    check(flow.modes === undefined || isObject(flow.modes), `flow ${id}: modes is no map`);
  }
  const jobs: Record<string, MappedJob> = {};
  for (const [id, job] of Object.entries(section('jobs', false))) {
    const flow = isObject(job) ? flows[String(job.flow)] : undefined;
    if (!isObject(job) || !isObject(flow) || !isTexts(flow.lanes)) {
      check(false, `job ${id}: no known flow`);
      continue;
    }
    only(job, ['flow', 'lanes', 'why'], `job ${id}`);
    check(JOB_ID.test(id), `job ${id}: not a job id`);
    const lanes = job.lanes ?? flow.lanes;
    const own = flow.lanes;
    const known = isTexts(lanes) && lanes.every((lane) => own.includes(lane));
    check(known, `job ${id}: a lane its flow does not have`);
    check(
      job.lanes === undefined || (typeof job.why === 'string' && job.why.trim()),
      `job ${id}: say why it leaves out a lane`,
    );
    jobs[id] = { flow: String(job.flow), lanes: lanes as Lane[], why: job.why as string };
  }
  for (const [id, date] of Object.entries(section('retired', false))) {
    check(/^\d{4}-\d{2}-\d{2}$/.test(String(date)), `retired ${id}: no date`);
    check(!Object.hasOwn(flows, id), `flow ${id} is retired and mapped`);
  }
  if (problems.length) return { problems };
  return { map: { sharedRoutes: [], retired: {}, ...data, jobs } as unknown as FlowMap, problems };
}

/** Match a path with a glob in which `[` and `]` are plain characters. */
export const matches = (file: string, glob: string): boolean =>
  path.matchesGlob(file, glob.replaceAll('[', '[[]'));

const matchesAny = (file: string, globs: string[]): boolean =>
  globs.some((glob) => matches(file, glob));

/** Every glob list that claims files, except `ignore`. */
export function claims(map: FlowMap): { root: RootName; globs: string[] }[] {
  return [
    ...Object.values(map.areas),
    ...Object.entries(map.shared).map(([name, globs]) => ({
      root: name === 'harness' ? ('site' as const) : (name as RootName),
      globs,
    })),
    ...LANES.map((lane) => ({ root: 'site' as const, globs: map.lanes[lane] })),
  ];
}

/** Files no entry of the map matches, and files only `ignore` matches, as `<root>:<path>`. */
export function unclaimedFiles(
  map: FlowMap,
  trees: Trees,
  journeyFiles: string[],
): { unmapped: string[]; ignored: Set<string> } {
  const unmapped: string[] = [];
  const ignored = new Set<string>();
  const claimed = claims(map);
  const globsOf = (list: { root: RootName; globs: string[] }[], root: RootName): string[] =>
    list.filter((entry) => entry.root === root).flatMap((entry) => entry.globs);
  for (const root of ROOT_NAMES) {
    const mapped = globsOf(claimed, root);
    const left = globsOf(map.ignore, root);
    for (const file of trees[root].keys()) {
      if (matchesAny(file, mapped) || (root === 'site' && journeyFiles.includes(file))) continue;
      if (matchesAny(file, left)) ignored.add(`${root}:${file}`);
      else unmapped.push(`${root}:${file}`);
    }
  }
  return { unmapped, ignored };
}

/** Whether a flow reaches the dive log, and with it the kit and the server. */
export const usesLog = (map: FlowMap, flow: string): boolean =>
  (map.flows[flow]?.areas ?? []).some((name) => {
    const { root, globs } = map.areas[name]!;
    if (root === 'content') return !globs.every((glob) => glob.startsWith('posts/'));
    return root !== 'site';
  });

const servedBy = (url: string, globs: string[]): boolean =>
  globs.some(
    (glob) => matches(url, glob) || (glob.endsWith('/**') && matches(url, glob.slice(0, -3))),
  );

/** Requests of a test served by an area none of its flows lists, or by no known area. */
export function requestGaps(map: FlowMap, flows: string[], requests: unknown): string[] {
  if (!Array.isArray(requests) || !requests.length) return ['no requests recorded'];
  const listed = new Set(flows.flatMap((flow) => map.flows[flow]?.areas ?? []));
  const gaps = new Set<string>();
  for (const request of requests.map(String)) {
    // SvelteKit asks for the data of a page next to its address.
    const url = request
      .replace(/[?#].*$/, '')
      .replace(/\/__data\.json$/, '/')
      .replace(/(?<=.)\/$/, '');
    if (servedBy(url, map.sharedRoutes)) continue;
    const serving = Object.entries(map.areas)
      .filter(([, area]) => Array.isArray(area.routes) && servedBy(url, area.routes))
      .map(([name]) => name);
    if (!serving.length) gaps.add(`${url} is served by no area`);
    for (const name of serving) if (!listed.has(name)) gaps.add(`${url} is served by ${name}`);
  }
  return [...gaps];
}
