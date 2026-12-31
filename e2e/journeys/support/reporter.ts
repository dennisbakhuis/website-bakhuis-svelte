import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import type { Finding, JourneyResult, Lane, Outcome } from '../types.ts';
import type { JourneyData } from './journey.ts';
import { HARNESS } from './paths.ts';

/** Writes `results.json` of one Playwright call: what every journey did, and its findings. */

const ROLES: Record<string, string> = {
  '00': 'smoke',
  '10': 'visitor',
  '20': 'reader',
  '30': 'diver',
  '40': 'buddy',
  '50': 'admin on a laptop',
  '60': 'admin on an iPhone',
  '70': 'editors',
};

function dataOf(result: TestResult): JourneyData | undefined {
  const body = result.attachments.find((item) => item.name === 'journey')?.body;
  return body && (JSON.parse(body.toString('utf8')) as JourneyData);
}

export interface Written {
  startedAt: string;
  finishedAt: string;
  browser: string;
  results: JourneyResult[];
  findings: Finding[];
}

export default class JourneyReporter implements Reporter {
  private readonly tests = new Set<TestCase>();
  private readonly startedAt = new Date().toISOString();
  private readonly errors: string[] = [];

  onTestEnd(test: TestCase, result: TestResult): void {
    this.tests.add(test);
    const mark =
      result.status === 'passed' ? 'ok  ' : result.status === 'skipped' ? 'skip' : 'FAIL';
    console.log(
      `${mark} ${path.basename(test.location.file)} ${test.title} (${Math.round(result.duration / 1000)} s${result.retry ? ', repeated' : ''})`,
    );
    if (result.status !== 'passed' && result.error)
      console.log(`     ${(result.error.message ?? '').split('\n').slice(0, 14).join('\n     ')}`);
  }

  onError(error: { message?: string }): void {
    this.errors.push(error.message ?? 'unknown error');
    console.log(`ERROR ${error.message}`);
  }

  async onEnd(run: FullResult): Promise<void> {
    const lane = (process.env.JOURNEY_LANE ?? 'chrome') as Lane;
    const out = process.env.JOURNEY_RESULTS;
    if (!out) return;
    const written: Written = {
      startedAt: this.startedAt,
      finishedAt: new Date().toISOString(),
      browser: '',
      results: [],
      findings: [],
    };
    for (const test of this.tests) {
      const outcome: Outcome = {
        expected: 'clean',
        flaky: 'unstable',
        skipped: 'skipped',
        unexpected: 'failed',
      }[test.outcome()] as Outcome;
      const flows = test.tags.filter((tag) => /^@\d\d-/.test(tag)).map((tag) => tag.slice(1));
      const file = path.relative(HARNESS, test.location.file);
      const last = test.results.at(-1)!;
      const failed = test.results.filter((result) => result.status !== 'passed');
      written.browser ||= dataOf(last)?.browser ?? '';
      written.results.push({
        title: test.title,
        file,
        flows,
        lane,
        outcome: run.status === 'interrupted' && outcome !== 'clean' ? 'blocked' : outcome,
        error: failed[0]?.error?.message,
        screenshots: dataOf(last)?.screenshots ?? [],
        actions: dataOf(last)?.actions,
        sizes: dataOf(last)?.sizes,
        requests: [
          ...new Set(test.results.flatMap((result) => dataOf(result)?.requests ?? [])),
        ].sort(),
      });
      const role = ROLES[path.basename(file).slice(0, 2)] ?? 'unknown';
      const add = (
        raw: Pick<Finding, 'severity' | 'category' | 'title' | 'detail' | 'step' | 'screenshot'>,
      ) => {
        const id = createHash('sha256')
          .update([lane, test.title, raw.title, raw.detail.split('\n')[0]].join('|'))
          .digest('hex')
          .slice(0, 8);
        if (!written.findings.some((finding) => finding.id === id))
          written.findings.push({
            id,
            lane,
            role,
            flows,
            status: 'open',
            foundIn: process.env.JOURNEY_RUN_ID ?? '',
            ...raw,
          });
      };
      for (const result of test.results) {
        const data = dataOf(result);
        data?.findings.forEach((finding) => add(finding));
        const own = data?.findings.some((finding) => finding.severity === 'bug');
        if (
          result.status !== 'passed' &&
          result.status !== 'skipped' &&
          !(own && !data?.failedStep)
        )
          add({
            severity: 'bug',
            category: 'functional',
            step: data?.failedStep ?? 'start',
            title: `${outcome === 'unstable' ? 'Unstable' : 'Failed'}: ${test.title}`,
            detail: result.error?.message?.slice(0, 3000) ?? result.status,
            screenshot: data?.screenshots.at(-1),
          });
      }
    }
    mkdirSync(path.dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify(written, undefined, 2));
  }

  printsToStdio(): boolean {
    return true;
  }
}
