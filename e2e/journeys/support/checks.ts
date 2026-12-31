import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Page } from '@playwright/test';
import type { Finding, Lane } from '../types.ts';
import { SITE_URL } from './paths.ts';

/**
 * The checks on every page. What each lane can see:
 *
 * WebKit sees what Chrome sees.
 *
 * | Check                                | chrome | ios                                       | safari  |
 * | ------------------------------------ | ------ | ----------------------------------------- | ------- |
 * | console errors, uncaught exceptions  | all    | all while the inspector is attached       | in-page |
 * | CSP and permissions-policy refusals  | all    | those Safari writes to its console        | in-page |
 * | requests to other sites              | all    | all while the inspector is attached       | no      |
 * | axe, serious and critical            | all    | all                                       | all     |
 * | page wider than the screen           | all    | all                                       | all     |
 * | screenshot                           | page   | the visible screen, with Safari's bars    | screen  |
 */

export type RawFinding = Pick<Finding, 'severity' | 'category' | 'title' | 'detail'>;

const axeSource = readFileSync(
  createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
  'utf8',
);

interface AxeViolation {
  id: string;
  impact: string;
  help: string;
  nodes: { target: string[]; failureSummary?: string }[];
}

/** Serious and critical axe violations of the page as it is now. */
export async function accessibility(page: Page): Promise<RawFinding[]> {
  if (!(await page.evaluate('Boolean(window.axe)')))
    await page.evaluate(`(() => { ${axeSource}; return true; })()`);
  const violations = await page.evaluate<AxeViolation[]>(
    `window.axe.run(document, { resultTypes: ['violations'] }).then((result) => result.violations
      .filter((item) => item.impact === 'serious' || item.impact === 'critical')
      .map((item) => ({ id: item.id, impact: item.impact, help: item.help, nodes: item.nodes.slice(0, 5)
        .map((node) => ({ target: node.target.map(String), failureSummary: node.failureSummary })) })))`,
  );
  return violations.map((item) => ({
    severity: 'bug',
    category: 'accessibility',
    title: `${item.help} (${item.id})`,
    detail: item.nodes
      .map((node) => `${node.target.join(' ')}: ${node.failureSummary ?? ''}`)
      .join('\n'),
  }));
}

/** Content wider than the screen makes the whole page slide sideways. */
export async function overflow(page: Page): Promise<RawFinding[]> {
  const wide = await page.evaluate<{ page: number; screen: number }>(
    '({ page: document.documentElement.scrollWidth, screen: document.documentElement.clientWidth })',
  );
  if (wide.page <= wide.screen + 1) return [];
  return [
    {
      severity: 'bug',
      category: 'visual',
      title: 'The page is wider than the screen',
      detail: `${wide.page} px of content on a screen of ${wide.screen} px`,
    },
  ];
}

const REFUSED = /Content Security Policy|Permissions policy violation/i;

/** Watch console, exceptions and requests; `allowed` holds what a journey provokes on purpose. */
export function watch(page: Page, lane: Lane, allowed: RegExp[]): { found: RawFinding[] } {
  const found: RawFinding[] = [];
  const add = (title: string, detail: string) => {
    if (allowed.some((pattern) => pattern.test(detail))) return;
    if (found.some((item) => item.title === title && item.detail === detail)) return;
    found.push({ severity: 'bug', category: 'functional', title, detail });
  };
  page.on('console', (message) => {
    const text = `${message.text()} (${message.location().url})`;
    if (REFUSED.test(text)) add('The browser refused something by policy', text);
    else if (message.type() === 'error') add('Console error', text);
  });
  page.on('pageerror', (error) => add('Uncaught exception', error.message));
  const away = (url: string) => {
    if (/^https?:/.test(url) && new URL(url).origin !== SITE_URL)
      add('A request to another site', url);
  };
  if (lane === 'chrome' || lane === 'webkit') page.on('request', (request) => away(request.url()));
  else page.on('response', (response) => away(response.url()));
  return { found };
}
