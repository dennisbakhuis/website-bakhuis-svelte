import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { takeSnapshot } from '../selection/fingerprint.ts';
import { DEFAULT_ROOTS } from '../selection/main.ts';
import { LANES } from '../selection/browsers.ts';
import { select } from '../selection/select.ts';
import { readState } from '../selection/state.ts';
import type { Finding, LaneRun } from '../types.ts';
import { REPORTS_DIR } from './paths.ts';

/** `report.md`, `findings.jsonl` and `gallery.html` of one run. */

const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

export function writeReport(runId: string): string {
  const folder = path.join(REPORTS_DIR, runId);
  const lanes = LANES.filter((lane) => existsSync(path.join(folder, lane, 'lane.json')));
  const runs = lanes.map(
    (lane) => JSON.parse(readFileSync(path.join(folder, lane, 'lane.json'), 'utf8')) as LaneRun,
  );
  const known = lanes.flatMap(
    (lane) => JSON.parse(readFileSync(path.join(folder, lane, 'before.json'), 'utf8')) as Finding[],
  );
  const loaded = readState(DEFAULT_ROOTS.state);
  const now = loaded.state.findings;
  const has = (list: Finding[], finding: Finding) => list.some((item) => item.id === finding.id);
  const line = (finding: Finding) =>
    `- ${finding.id} ${finding.lane} ${finding.flows.join(', ')} [${finding.severity}, ${finding.category}, ${finding.status}] ${finding.title} (step: ${finding.step})`;
  const reused = select(takeSnapshot(DEFAULT_ROOTS), loaded).decisions.filter(
    (item) => !item.run && item.record && item.record.runId !== runId,
  );
  const section = (title: string, lines: string[]) => [
    `## ${title}`,
    '',
    ...(lines.length ? lines : ['None.']),
    '',
  ];
  const text = [
    `# Journey run ${runId}`,
    '',
    ...runs.flatMap((run) =>
      section(`Tested now: ${run.lane} (${run.browser})`, [
        `Smoke test: ${run.smokePassed ? 'passed' : 'failed'}`,
        '',
        ...run.results.map(
          (item) =>
            `- ${item.outcome}: ${item.title} (${item.flows.join(', ') || 'smoke'})${item.actions && Object.keys(item.actions).length ? ` actions ${JSON.stringify(item.actions)}` : ''}`,
        ),
      ]),
    ),
    ...section(
      'Reused',
      reused.map(
        (item) =>
          `- ${item.flow} ${item.lane}: ${item.reason}, ${JSON.stringify(item.record!.versions)}`,
      ),
    ),
    ...section('New findings', now.filter((finding) => !has(known, finding)).map(line)),
    ...section('Still open', now.filter((finding) => has(known, finding)).map(line)),
    ...section('Gone', known.filter((finding) => !has(now, finding)).map(line)),
  ].join('\n');
  writeFileSync(path.join(folder, 'report.md'), text);
  writeFileSync(
    path.join(folder, 'findings.jsonl'),
    runs.flatMap((run) => run.findings.map((finding) => `${JSON.stringify(finding)}\n`)).join(''),
  );
  const pictures = runs.flatMap((run) =>
    run.results.flatMap((item) =>
      item.screenshots.map((file) => {
        const source = escape(path.relative(folder, file));
        return `<figure><a href="${source}"><img loading="lazy" src="${source}" alt=""></a><figcaption>${run.lane}: ${escape(item.title)}<br>${escape(path.basename(file, '.png'))}</figcaption></figure>`;
      }),
    ),
  );
  writeFileSync(
    path.join(folder, 'gallery.html'),
    `<!doctype html><meta charset="utf-8"><title>${runId}</title><style>body{font:14px system-ui;display:flex;flex-wrap:wrap;gap:16px;margin:16px}figure{margin:0;width:260px}img{width:100%;max-height:420px;object-fit:cover;object-position:top;border:1px solid #ccc}</style>${pictures.join('\n')}`,
  );
  return path.join(folder, 'report.md');
}
