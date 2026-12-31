/** What the parts of the harness hand to each other. */

export type Lane = 'chrome' | 'webkit' | 'safari' | 'ios';

/** `unstable`: failed first and passed when repeated. Only `clean` is ever reused. */
export type Outcome = 'clean' | 'unstable' | 'failed' | 'skipped' | 'blocked' | 'not-testable';

export interface Finding {
  id: string;
  lane: Lane;
  role: string;
  flows: string[];
  step: string;
  severity: 'bug' | 'polish';
  category: 'functional' | 'visual' | 'accessibility' | 'copy' | 'performance';
  title: string;
  detail: string;
  screenshot?: string;
  /** `waiting`: reserved for Dennis (docs/flows/FIXING.md), with a recommendation. */
  status: 'open' | 'waiting' | 'closed';
  recommendation?: string;
  foundIn: string;
}

/** One journey test, as the Playwright reporter writes it to `<run dir>/<lane>/results.json`. */
export interface JourneyResult {
  title: string;
  /** Relative to `e2e/journeys`, for example `acts/10-visitor.spec.ts`. */
  file: string;
  flows: string[];
  lane: Lane;
  outcome: Outcome;
  error?: string;
  screenshots: string[];
  /** Actions counted per editor task, job or story, for example `{ M1: 12, B3: 4 }`. */
  actions?: Record<string, number>;
  /** For a job whose Max depends on how much is drawn (`1 + n`): that n. */
  sizes?: Record<string, number>;
  /** Paths requested during the test: site routes and `/api` paths, without query strings. */
  requests: string[];
}

export interface LaneRun {
  runId: string;
  lane: Lane;
  startedAt: string;
  finishedAt: string;
  browser: string;
  smokePassed: boolean;
  results: JourneyResult[];
  findings: Finding[];
}
