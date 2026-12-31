import path from 'node:path';
import { defineConfig } from '@playwright/test';

/** Started by `pnpm journeys run`, which sets the lane, the flows and the folders. */

const lane = process.env.JOURNEY_LANE ?? 'chrome';
const flows = process.env.JOURNEY_FLOWS?.split(',').filter(Boolean);
const wanted = flows?.map((flow) => flow.replaceAll('.', '\\.')).join('|');

export default defineConfig({
  testDir: './acts',
  outputDir: path.join(process.env.JOURNEY_REPORT ?? './test-results', lane, 'pages'),
  preserveOutput: 'always',
  workers: 1,
  fullyParallel: false,
  retries: Number(process.env.JOURNEY_RETRIES ?? 1),
  forbidOnly: true,
  timeout: ['chrome', 'webkit'].includes(lane) ? 180_000 : 420_000,
  expect: { timeout: 10_000 },
  grep: wanted ? new RegExp(`@(${wanted})(?=\\s|$)`) : undefined,
  grepInvert: new RegExp(`@skip:${lane}(?=\\s|$)`),
  reporter: [['./support/reporter.ts']],
  use: {
    ...(lane === 'webkit'
      ? { browserName: 'webkit' as const }
      : { browserName: 'chromium' as const, channel: 'chrome' }),
    headless: process.env.JOURNEY_HEADED !== '1',
  },
});
