import { spawnSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Locator } from '@playwright/test';
import { ensureCompanion, stopCompanion } from '../../ios/companion.ts';
import { HomeScreen } from '../../ios/homeScreen.ts';
import { listPages, PageSession, startInspector, stopInspector } from '../../ios/inspector.ts';
import {
  bootIphone,
  forgetTabs,
  DEVICE_MODEL,
  journeyIphone,
  otherSimulatorsRunning,
  screenshot,
  shutdownIphone,
  simctl,
} from '../../ios/simulator.ts';
import { countAction } from '../actions.ts';
import { SITE_URL } from '../paths.ts';
import { compose } from '../stack.ts';
import { IosPage } from './iosPage.ts';
import { clearStorage, ownerSession } from './session.ts';
import type { Device, Hand, Point, Target } from './types.ts';

/**
 * Safari on the journeys' own iPhone simulator. The page is read and clicked through the WebKit
 * inspector (iosPage.ts); the hand is idb, which gives the simulator real touches.
 */

const SAFARI = 'com.apple.mobilesafari';
const PORT = 9241;

async function attachTo(base: string): Promise<PageSession> {
  const deadline = Date.now() + 25_000;
  for (;;) {
    for (const candidate of (await listPages()).reverse()) {
      if (!candidate.url.startsWith(base)) continue;
      const session = await PageSession.attach(candidate).catch(() => undefined);
      if (!session) continue;
      const visible = await session
        .evaluateAsync<boolean>("document.visibilityState === 'visible'", 3_000)
        .catch(() => false);
      if (visible) return session;
      session.close();
    }
    if (Date.now() > deadline) throw new Error(`the simulator shows no Safari page on ${base}`);
    await sleep(700);
  }
}

export function openUrl(udid: string, url: string, fresh = true): void {
  if (!url.startsWith(`${SITE_URL}/`)) throw new Error(`the phone only opens ${SITE_URL}`);
  if (fresh) {
    spawnSync('xcrun', ['simctl', 'terminate', udid, SAFARI], {
      encoding: 'utf8',
      timeout: 30_000,
    });
    forgetTabs();
  }
  simctl('openurl', udid, url);
}

const LISTEN = `(() => {
  window.__journeyTouch = null;
  // The page itself must notice nothing of this touch.
  const kinds = ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click'];
  const swallow = (event) => {
    event.stopImmediatePropagation();
    if (event.cancelable) event.preventDefault();
    if (event.type !== 'touchstart') return;
    const touch = event.touches[0];
    window.__journeyTouch = { x: touch.clientX, y: touch.clientY };
    setTimeout(() => {
      for (const kind of kinds) removeEventListener(kind, swallow, true);
      window.__journeyTouchOver = true;
    }, 250);
  };
  window.__journeyTouchOver = false;
  for (const kind of kinds) addEventListener(kind, swallow, { capture: true, passive: false });
  return true;
})()`;

/** Return, or what stands there as next, search or a check mark, on an iPhone 15 Pro upright. */
const RETURN_KEY = { x: 341, y: 760 };

class Finger implements Hand {
  readonly screen: HomeScreen;
  readonly page: IosPage;
  private origin: Point | undefined;

  constructor(screen: HomeScreen, page: IosPage) {
    this.screen = screen;
    this.page = page;
  }

  /** Where the page's viewport starts on the screen; measured with one swallowed touch per orientation. */
  forgetOrigin(): void {
    this.origin = undefined;
  }

  private async toScreen(point: Point): Promise<Point> {
    const size = await this.page.evaluate<Point>(
      '({ x: innerWidth, y: Math.min(innerHeight, visualViewport.height) })',
    );
    // On its side Safari has its bar at the top and shrinks it when the page scrolls, so where
    // the page begins is asked again for every touch.
    const sideways = await this.page.evaluate<boolean>('innerWidth > innerHeight');
    // Not while the keyboard is open: the middle of what is left may be Safari's own bar.
    if (!this.origin || (sideways && size.y > 150)) {
      const probe = {
        x: Math.round(size.x / 2) + (sideways ? 59 : 0),
        y: Math.round(size.y / 2) + 40,
      };
      await this.page.evaluateRaw(LISTEN);
      this.screen.tapPoint(probe.x, probe.y);
      await this.page.waitForFunction(
        'Boolean(window.__journeyTouch && window.__journeyTouchOver)',
      );
      const seen = await this.page.evaluate<Point>('window.__journeyTouch');
      this.origin = { x: probe.x - seen.x, y: probe.y - seen.y };
    }
    return { x: this.origin.x + point.x, y: this.origin.y + point.y };
  }

  private async locate(target: Target): Promise<Point> {
    if ('x' in target) return target;
    const locator = 'in' in target ? target.in : target;
    await locator.waitFor();
    const inView = () =>
      locator.evaluate((element: Element) => {
        const box = element.getBoundingClientRect();
        const view = window.visualViewport!;
        // With the keyboard open Safari counts boxes from the visible part, not from the page:
        // something fixed at the top tells which.
        const probe = document.createElement('div');
        probe.style.cssText = 'position:fixed;top:0;height:0;width:0';
        document.body.append(probe);
        const top = view.offsetTop + probe.getBoundingClientRect().top;
        probe.remove();
        return {
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
          top,
          bottom: top + view.height,
          screen: view.width,
        };
      });
    // While the keyboard slides, everything moves: a person waits for that, too.
    const height = () => this.page.evaluate<number>('visualViewport.height');
    for (let last = -1, now = await height(); now !== last; now = await height()) {
      last = now;
      await sleep(80);
    }
    let box = await inView();
    const spot = (from: typeof box): Point =>
      'in' in target
        ? { x: from.x + target.at.x, y: from.y + target.at.y }
        : { x: from.x + from.width / 2, y: from.y + from.height / 2 };
    const outside = spot(box).x < 0 || spot(box).x > box.screen;
    if (outside || spot(box).y < box.top || spot(box).y > box.bottom) {
      throw new Error(`${locator} is off the screen: scroll to it first, as a person would`);
    }
    box = await inView();
    return spot(box);
  }

  private async touch(target: Target): Promise<Point> {
    const point = await this.toScreen(await this.locate(target));
    return { x: Math.round(point.x), y: Math.round(point.y) };
  }

  /** What the finger would hit, so a covered control fails here instead of doing nothing. */
  private async mustReach(target: Target): Promise<void> {
    if ('x' in target || 'in' in target) return;
    const covered = await target.evaluate((element: Element) => {
      const box = element.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      if (!hit || element.contains(hit) || hit.contains(element)) return null;
      // A label belongs to its field, and the parts of one drawn thing to each other.
      if (element.closest('label, button, a, [role=button]')?.contains(hit)) return null;
      return `${hit.tagName.toLowerCase()}.${hit.getAttribute('class') ?? ''}`;
    });
    if (covered) throw new Error(`${target} is covered by ${covered}`);
  }

  async tap(target: Target): Promise<void> {
    const at = await this.touch(target);
    await this.mustReach(target);
    countAction();
    this.screen.tapPoint(at.x, at.y);
    await sleep(120);
  }

  async hold(target: Target, ms = 700): Promise<void> {
    const at = await this.touch(target);
    countAction();
    this.screen.idb(['ui', 'tap', String(at.x), String(at.y), '--duration', String(ms / 1000)]);
    await sleep(120);
  }

  async stroke(points: Point[]): Promise<void> {
    const way: [number, number][] = [];
    for (const point of points) {
      const { x, y } = way.length ? this.shifted(point) : await this.toScreen(point);
      way.push([Math.round(x), Math.round(y)]);
    }
    countAction();
    this.screen.stroke(way);
    await sleep(200);
  }

  private shifted(point: Point): Point {
    return { x: this.origin!.x + point.x, y: this.origin!.y + point.y };
  }

  async press(key: string): Promise<void> {
    throw new Error(`an iPhone has no key ${key}`);
  }

  async hover(): Promise<void> {
    throw new Error('a finger cannot point without touching');
  }

  async wheel(): Promise<void> {
    throw new Error('an iPhone has no wheel');
  }

  async drag(from: Target, to: Target): Promise<void> {
    const start = await this.touch(from);
    const end = await this.touch(to);
    countAction();
    this.swipe(start, end, 0.6);
    await sleep(200);
  }

  private swipe(start: Point, end: Point, seconds: number): void {
    const points = [start.x, start.y, end.x, end.y].map((value) => String(Math.round(value)));
    this.screen.idb(['ui', 'swipe', ...points, '--duration', String(seconds), '--delta', '4']);
  }

  async scroll(dy: number): Promise<void> {
    countAction();
    const size = await this.page.evaluate<Point>('({ x: innerWidth, y: innerHeight })');
    const middle = size.y / 2;
    const reach = Math.min(Math.abs(dy), size.y * 0.7) * Math.sign(dy);
    const start = await this.toScreen({ x: size.x - 6, y: middle + reach / 2 });
    const end = await this.toScreen({ x: size.x - 6, y: middle - reach / 2 });
    this.swipe(start, end, 0.5);
    await sleep(700);
  }

  async pinch(at: Target, scale: number): Promise<void> {
    const { x, y } = await this.touch(at);
    countAction();
    this.screen.idb(['ui', 'pinch', String(x), String(y), String(scale), '--duration', '0.6']);
    await sleep(300);
  }

  async type(field: Locator, text: string): Promise<void> {
    await this.tap(field);
    await sleep(500);
    await field.evaluate((element: HTMLInputElement) => element.select());
    await this.typeOn(text);
  }

  /**
   * The keyboard opens on the tap; the text itself goes in as one input event, where the caret
   * is or over what is selected, as the keys of the phone would put it.
   */
  async typeOn(typed: string): Promise<void> {
    countAction();
    await sleep(500);
    const text = typed.replace(/\n$/, '');
    const enters = text !== typed;
    if (enters) await this.mustHaveReturn();
    const taken = await this.page.evaluate<boolean>(`(() => {
      const field = document.activeElement;
      if (!field || !field.matches('input, textarea')) return false;
      const proto = field.matches('input') ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
      const [from, to] = [field.selectionStart ?? 0, field.selectionEnd ?? field.value.length];
      const next = field.value.slice(0, from) + ${JSON.stringify(text)} + field.value.slice(to);
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(field, next);
      field.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText' }));
      return true;
    })()`);
    if (!taken) throw new Error('no field has the keyboard');
    if (!enters) return;
    this.screen.tapPoint(RETURN_KEY.x, RETURN_KEY.y);
    await sleep(300);
  }

  /** The digits-only keyboards have no Return key; an upright phone has it bottom right. */
  private async mustHaveReturn(): Promise<void> {
    const has = await this.page.evaluate<boolean>(`(() => {
      const field = document.activeElement;
      const keys = field?.getAttribute('inputmode') ?? '';
      const digits = ['decimal', 'numeric', 'tel', 'none'].includes(keys) || field?.type === 'tel';
      return !digits && innerWidth < 500;
    })()`);
    if (!has) throw new Error('this keyboard has no Return key that is known');
  }

  /** Only on its side: the check mark in the bar above the keyboard, which idb does not list. */
  async done(): Promise<void> {
    const at = await this.page.evaluate<Point>('({ x: innerWidth, y: visualViewport.height })');
    if (!this.origin || at.x < 600) throw new Error('only known for a phone on its side');
    countAction();
    this.screen.tapPoint(this.origin.x + at.x - 39, this.origin.y + at.y + 32);
    await this.page.waitForFunction(
      "!document.activeElement?.matches('input, textarea') && visualViewport.height > 200",
    );
    await sleep(300);
  }

  async pick(
    select: Locator,
    value: string | { label: string } | { index: number },
  ): Promise<void> {
    await this.touch(select);
    await this.mustReach(select);
    countAction(2);
    await select.selectOption(value);
  }
}

export async function openIos(): Promise<Device> {
  const others = otherSimulatorsRunning();
  if (others.length) throw new Error(`another simulator is in use: ${others.join(', ')}`);
  const iphone = journeyIphone();
  const { udid } = iphone;
  bootIphone(udid);
  await ensureCompanion(udid);
  const screen = new HomeScreen(udid);
  openUrl(udid, `${SITE_URL}/health`);
  await sleep(2_500);
  await startInspector(PORT, udid);
  const page = new IosPage({
    base: SITE_URL,
    rewrite: (url) => url,
    capture: (file) => void screenshot(udid, file),
    attach: () => attachTo(SITE_URL),
  });
  await page.waitForLoadState('load');
  const finger = new Finger(screen, page);
  let gatewayStopped = false;
  const setCookie = async (cookie: { name: string; value: string }) => {
    await page.sendProtocol('Page.setCookie', {
      cookie: {
        ...cookie,
        domain: 'localhost',
        path: '/',
        expires: Date.now() + 86_400_000,
        session: false,
        httpOnly: true,
        secure: false,
        sameSite: 'Lax',
      },
    });
  };
  return {
    lane: 'ios',
    page: page.asPage(),
    hand: finger,
    phone: true,
    description: `Safari, ${iphone.runtime.split('.').at(-1)!.replace('-', ' ').replaceAll('-', '.')}, ${DEVICE_MODEL}`,
    async signIn() {
      await setCookie(await ownerSession('ios'));
    },
    async signedOut() {
      await page.clearCookies();
      await clearStorage(page.asPage());
    },
    upload: (input, files) => input.setInputFiles(files),
    async screenshot(file) {
      screenshot(udid, file);
    },
    async rotate(to) {
      screen.idb(['ui', 'rotate', to === 'landscape' ? 'LANDSCAPE_LEFT' : 'PORTRAIT']);
      finger.forgetOrigin();
      await sleep(1_500);
    },
    /** The simulator shares this Mac's network, so the stack's front door closes instead. */
    async offline(off) {
      if (off === gatewayStopped) return;
      compose([off ? 'pause' : 'unpause', 'gateway']);
      gatewayStopped = off;
    },
    async close() {
      if (gatewayStopped) compose(['unpause', 'gateway']);
      await page.close();
      stopInspector();
      stopCompanion();
      if (process.env.JOURNEY_KEEP_PHONE !== '1') shutdownIphone();
    },
  };
}

export { openUrl as openOnPhone };
