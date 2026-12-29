import type { Lane } from '../types.ts';

/** The jobs of `docs/flows/EDITOR-JOBS.md` and the most actions each may take. */

export interface Job {
  id: string;
  name: string;
  /** As written in the doc: `2`, `4 each`, `n`, `1 + n`, or `-` for a job without a count. */
  max: string;
}

/** Where a job is shown to work, from `flow-map.yml`. */
export interface MappedJob {
  flow: string;
  lanes: Lane[];
  /** Why the job has no journey in the other lanes of its flow. */
  why?: string;
}

/** One counted run of a job, task or story. `n` belongs to a Max such as `1 + n`. */
export interface Counted {
  actions: number;
  n?: number;
}

export const JOB_ID = /^[A-Z]\d{1,2}$/;
const MAX = /^(?:-|\d+|\d+ each|n|\d+ \+ n)$/;

/** Every row of the job tables. A row that cannot be read is a problem, never left out. */
export function readJobs(doc: string): { jobs: Job[]; problems: string[] } {
  const jobs: Job[] = [];
  const problems: string[] = [];
  for (const line of doc.split('\n').filter((text) => /^\|\s*[A-Z]\d{1,2}\s*\|/.test(text))) {
    const cells = line.split('|').map((cell) => cell.trim());
    const [, id = '', name = '', , max = ''] = cells;
    if (cells.length !== 7 || !MAX.test(max)) problems.push(`job ${id}: its row cannot be read`);
    if (jobs.some((job) => job.id === id)) problems.push(`job ${id} is listed twice`);
    jobs.push({ id, name, max });
  }
  if (!jobs.length) problems.push('no jobs found in EDITOR-JOBS.md');
  return { jobs, problems };
}

/** The most actions a run may take, or undefined when that cannot be said. */
export function allowed(max: string, n?: number): number | undefined {
  if (max === '-') return Infinity;
  if (/^\d+$/.test(max)) return Number(max);
  if (n === undefined || !Number.isInteger(n) || n < 1) return undefined;
  if (max === 'n') return n;
  const each = /^(\d+) each$/.exec(max);
  if (each) return Number(each[1]) * n;
  const plus = /^(\d+) \+ n$/.exec(max);
  return plus ? Number(plus[1]) + n : undefined;
}

export const withinMax = (max: string, run: Counted): boolean =>
  run.actions <= (allowed(max, run.n) ?? -1);
