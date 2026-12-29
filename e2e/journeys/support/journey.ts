import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { test as base, type BrowserContextOptions } from '@playwright/test';
import type { Lane } from '../types.ts';
import { actionsSoFar } from './actions.ts';
import { accessibility, overflow, watch, type RawFinding } from './checks.ts';
import { openDesktop } from './device/chrome.ts';
import type { Device } from './device/types.ts';
import { requestsBetween } from './requests.ts';

/**
 * The `test` of every act.
 *
 *   test('a diver looks up a cave', { tag: ['@03-2.1', '@03-3.1'] }, async ({ device, journey }) => {
 *     await device.signedOut();
 *     await journey.step('open the site list', async () => {
 *       await device.page.goto('/dive/sites');
 *       await journey.look('site list');
 *     });
 *   });
 *
 * `device` is the browser of the lane: desktop Chrome or WebKit, or Safari on the iPhone (one per run, so
 * start with `signIn` or `signedOut`). `journey.look` runs the page checks and takes the
 * screenshot. A finding of severity bug fails the test at its end, so later steps still run.
 */

export const lane = (process.env.JOURNEY_LANE ?? 'chrome') as Lane;

export interface JourneyData {
  findings: (RawFinding & { step: string; screenshot?: string })[];
  screenshots: string[];
  actions: Record<string, number>;
  sizes: Record<string, number>;
  requests: string[];
  browser: string;
  failedStep?: string;
}

export interface Journey {
  step<T>(name: string, run: () => Promise<T>): Promise<T>;
  /** Check the page and take its picture. `axe: false` only for a page looked at a moment before. */
  look(name: string, options?: { axe?: boolean }): Promise<void>;
  /**
   * Console errors this journey provokes on purpose, such as a 404 it asks for. Called in a step
   * it holds until the end of that step, else for the whole test.
   */
  expectErrors(...patterns: RegExp[]): void;
  /** Something seen that is not an assertion: polish, or a bug that need not stop the journey. */
  note(finding: RawFinding): void;
  /**
   * Count the hand's actions of one editor task (`M1`), job (`B3`) or story (`S1`). `n` is the n of
   * a Max such as `1 + n`: how many points, stations or parts were drawn.
   */
  count<T>(task: string, run: () => Promise<T>, n?: number): Promise<T>;
}

interface Worker {
  phone: Device | undefined;
}

export const test = base.extend<
  { device: Device; journey: Journey; chromeOptions: BrowserContextOptions },
  { worker: Worker }
>({
  chromeOptions: [{}, { option: true }],

  worker: [
    // eslint-disable-next-line no-empty-pattern -- Playwright requires the destructuring form
    async ({}, use) => {
      const phone =
        lane === 'ios'
          ? await (await import('./device/ios.ts')).openIos()
          : lane === 'safari'
            ? await (await import('./device/safari.ts')).openSafari()
            : undefined;
      await use({ phone });
      await phone?.close();
    },
    { scope: 'worker', timeout: 240_000 },
  ],

  device: async ({ worker, browser, chromeOptions }, use) => {
    if (worker.phone) {
      await use(worker.phone);
      await worker.phone.offline(false);
      return;
    }
    const device = await openDesktop(
      lane === 'webkit' ? 'webkit' : 'chrome',
      browser,
      chromeOptions,
    );
    await use(device);
    await device.close();
  },

  journey: async ({ device }, use, testInfo) => {
    const started = Date.now();
    const allowed: RegExp[] = [];
    const data: JourneyData = {
      findings: [],
      screenshots: [],
      actions: {},
      sizes: {},
      requests: [],
      browser: device.description,
    };
    const seen = watch(device.page, lane, allowed);
    let step = 'start';
    const add = (finding: RawFinding, screenshot?: string) => {
      if (
        !data.findings.some(
          (item) => item.title === finding.title && item.detail === finding.detail,
        )
      )
        data.findings.push({ ...finding, step, screenshot });
    };
    const collect = () => seen.found.splice(0).forEach((finding) => add(finding));

    const journey: Journey = {
      async step(name, run) {
        step = name;
        const known = allowed.length;
        try {
          return await base.step(name, run);
        } catch (error) {
          data.failedStep ??= name;
          throw error;
        } finally {
          if (allowed.length > known) {
            await new Promise((resolve) => setTimeout(resolve, 200));
            allowed.length = known;
          }
          collect();
        }
      },
      async look(name, { axe = true } = {}) {
        const file = `${String(data.screenshots.length + 1).padStart(2, '0')}-${name.replaceAll(/[^a-z0-9]+/gi, '-')}.png`;
        const target = testInfo.outputPath(file);
        mkdirSync(path.dirname(target), { recursive: true });
        await device.screenshot(target);
        data.screenshots.push(target);
        for (const finding of await overflow(device.page)) add(finding, target);
        if (axe)
          for (const finding of await accessibility(device.page))
            add({ ...finding, detail: `${name}\n${finding.detail}` }, target);
        collect();
      },
      expectErrors: (...patterns) => void allowed.push(...patterns),
      note: (finding) => add(finding, data.screenshots.at(-1)),
      async count(task, run, n) {
        const before = actionsSoFar();
        const result = await run();
        data.actions[task] = actionsSoFar() - before;
        if (n !== undefined) data.sizes[task] = n;
        return result;
      },
    };
    await use(journey);

    collect();
    if (testInfo.status !== testInfo.expectedStatus) {
      const target = testInfo.outputPath('at-the-failure.png');
      mkdirSync(path.dirname(target), { recursive: true });
      await device.screenshot(target).then(
        () => data.screenshots.push(target),
        () => undefined,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
    data.requests = requestsBetween(started, Date.now());
    await testInfo.attach('journey', {
      body: JSON.stringify(data),
      contentType: 'application/json',
    });
    const bugs = data.findings.filter((finding) => finding.severity === 'bug');
    if (bugs.length)
      throw new Error(
        `${bugs.length} finding(s):\n${bugs.map((bug) => `- [${bug.step}] ${bug.title}: ${bug.detail.slice(0, 400)}`).join('\n')}`,
      );
  },
});

export { expect } from '@playwright/test';
