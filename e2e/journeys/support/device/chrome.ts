import { setTimeout as sleep } from 'node:timers/promises';
import type { Browser, BrowserContextOptions, Locator, Page } from '@playwright/test';
import { countAction } from '../actions.ts';
import { SITE_URL } from '../paths.ts';
import { frontDoor } from '../stack.ts';
import { clearStorage, ownerSession } from './session.ts';
import type { Device, Hand, Point, Target } from './types.ts';

/**
 * A desktop browser with mouse, wheel and keyboard: Chrome, or the WebKit of Playwright, which is
 * close to Safari but not the same (docs/flows/EDITORS.md, "Platforms"). Requests that would leave this Mac are
 * refused before they are sent.
 */

export type DesktopLane = 'chrome' | 'webkit';

export async function pointOf(target: Target): Promise<Point> {
  if ('x' in target) return target;
  const locator = 'in' in target ? target.in : target;
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${locator} is not on the screen`);
  return 'in' in target
    ? { x: box.x + target.at.x, y: box.y + target.at.y }
    : { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function mouseHand(page: Page, lane: DesktopLane): Hand {
  return {
    async tap(target, { shift = false } = {}) {
      countAction();
      if ('x' in target || 'in' in target) {
        const { x, y } = await pointOf(target);
        if (shift) await page.keyboard.down('Shift');
        await page.mouse.click(x, y);
        if (shift) await page.keyboard.up('Shift');
      } else await target.click(shift ? { modifiers: ['Shift'] } : {});
    },
    async stroke(points) {
      countAction();
      const [first, ...rest] = points;
      await page.mouse.move(first!.x, first!.y);
      await page.mouse.down();
      for (const { x, y } of rest) await page.mouse.move(x, y, { steps: 2 });
      await page.mouse.up();
    },
    async press(key) {
      countAction();
      await page.keyboard.press(key);
    },
    async hover(target) {
      const { x, y } = await pointOf(target);
      await page.mouse.move(x - 3, y - 3);
      await page.mouse.move(x, y, { steps: 3 });
    },
    async wheel(at, { dx = 0, dy = 0, zoom = false }) {
      countAction();
      const { x, y } = await pointOf(at);
      await page.mouse.move(x, y);
      if (zoom) await page.keyboard.down('Control');
      for (let step = 0; step < 5; step += 1) await page.mouse.wheel(dx / 5, dy / 5);
      if (zoom) await page.keyboard.up('Control');
      await sleep(200);
    },
    async hold(target, ms = 700) {
      countAction();
      const { x, y } = await pointOf(target);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await sleep(ms);
      await page.mouse.up();
    },
    async drag(from, to) {
      countAction();
      const start = await pointOf(from);
      const end = await pointOf(to);
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(end.x, end.y, { steps: 12 });
      await page.mouse.up();
    },
    async scroll(dy) {
      countAction();
      await page.mouse.wheel(0, dy);
      await sleep(200);
    },
    async pinch(at, scale) {
      if (lane !== 'chrome') throw new Error('only Chrome can be sent a real pinch');
      countAction();
      const { x, y } = await pointOf(at);
      const session = await page.context().newCDPSession(page);
      const touch = (type: string, half: number) =>
        session.send('Input.dispatchTouchEvent', {
          type: type as 'touchStart',
          touchPoints:
            type === 'touchEnd'
              ? []
              : [
                  { x: x - half, y, id: 0 },
                  { x: x + half, y, id: 1 },
                ],
        });
      const from = scale > 1 ? 30 : 30 / scale;
      await touch('touchStart', from);
      for (let step = 1; step <= 10; step += 1)
        await touch('touchMove', from * (1 + ((scale - 1) * step) / 10));
      await touch('touchEnd', 0);
      await session.detach();
    },
    async type(field, text) {
      countAction(2);
      await field.click();
      await page.keyboard.press('ControlOrMeta+a');
      if (text) await page.keyboard.type(text);
      else await page.keyboard.press('Delete');
    },
    async typeOn(text) {
      countAction();
      await page.keyboard.type(text);
    },
    /** A laptop has no keyboard on its screen. */
    async done() {},
    async pick(select, value) {
      countAction(2);
      await select.selectOption(value);
    },
  };
}

/** WebKit knows no permission to write the clipboard: a tap on "Copy" is enough there. */
const known = (permissions: string[]) => permissions.filter((name) => name !== 'clipboard-write');

/**
 * WebKit writes an error for every script that is still loading when the test goes on to another
 * page, and nobody opens a page to leave it within a tenth of a second.
 */
function waitForScripts(page: Page): void {
  const goto = page.goto.bind(page);
  page.goto = async (url, options) => {
    const response = await goto(url, options);
    await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});
    return response;
  };
}

export async function openDesktop(
  lane: DesktopLane,
  browser: Browser,
  options: BrowserContextOptions = {},
): Promise<Device> {
  const context = await browser.newContext({
    baseURL: SITE_URL,
    viewport: { width: 1440, height: 900 },
    locale: 'en-GB',
    timezoneId: 'Europe/Amsterdam',
    ...options,
    ...(lane === 'webkit' && options.permissions
      ? { permissions: known(options.permissions) }
      : {}),
  });
  await context.route(
    (url) => /^https?:$/.test(url.protocol) && url.origin !== SITE_URL,
    (route) => route.abort('blockedbyclient'),
  );
  const page = await context.newPage();
  if (lane === 'webkit') waitForScripts(page);
  const door = frontDoor();
  return {
    lane,
    page,
    hand: mouseHand(page, lane),
    phone: Boolean(options.hasTouch),
    description: `${lane === 'chrome' ? 'Chrome' : 'WebKit'} ${browser.version()}`,
    async signIn() {
      const session = await ownerSession(lane);
      await context.addCookies([{ ...session, url: SITE_URL, httpOnly: true, sameSite: 'Lax' }]);
    },
    async signedOut() {
      await context.clearCookies();
      if (page.url().startsWith(SITE_URL)) await clearStorage(page);
    },
    upload: (input: Locator, files) => input.setInputFiles(files),
    async screenshot(file) {
      await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
    },
    async rotate(to) {
      const size = page.viewportSize()!;
      const [long, short] = [Math.max(size.width, size.height), Math.min(size.width, size.height)];
      await page.setViewportSize(
        to === 'landscape' ? { width: long, height: short } : { width: short, height: long },
      );
    },
    /** Playwright's switch makes WebKit speak of an "internal error", which Safari never does. */
    async offline(off) {
      if (lane === 'webkit') door.shut(off);
      else await context.setOffline(off);
    },
    async close() {
      door.shut(false);
      await context.close();
    },
  };
}
