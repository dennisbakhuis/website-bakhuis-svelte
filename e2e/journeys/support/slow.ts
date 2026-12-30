import type { Page } from '@playwright/test';

/** Holds back every script of the next page, as a slow line does, until the returned call. */
export async function holdScripts(page: Page): Promise<() => Promise<void>> {
  let free = () => {};
  const held = new Promise<void>((resolve) => (free = resolve));
  const scripts = /\/_app\/.*\.js(\?|$)/;
  await page.route(scripts, async (route) => {
    await held;
    await route.continue();
  });
  return async () => {
    free();
    await page.waitForLoadState('load');
    await page.unroute(scripts);
  };
}
