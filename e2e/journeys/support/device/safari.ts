import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { countAction } from '../actions.ts';
import { SITE_URL } from '../paths.ts';
import { IosPage, type WebKitSession } from './iosPage.ts';
import { pointOf } from './chrome.ts';
import { ownerSession } from './session.ts';
import type { Device, Hand, Point, Target } from './types.ts';

/**
 * Desktop Safari through safaridriver, over plain WebDriver. The page is the adapter of the ios
 * lane; clicks are real mouse clicks, which Safari only takes when it is in front. So this lane
 * runs only when Dennis has said the Mac is free. Once per Mac: Safari > Settings > Developer >
 * "Allow remote automation", and `sudo safaridriver --enable`.
 *
 * Ported from VoetLink, with a full hand added: every gesture is a mouse, wheel or key action that
 * Safari itself carries out.
 */

const PORT = 4446;
const SAFARI = 'com.apple.Safari';
const PRESS_WAIT_MS = 1_500;

type Source = 'mouse' | 'wheel' | 'keys';

interface WebDriverPort {
  closed: boolean;
  version: string;
  execute(script: string): Promise<unknown>;
  click(x: number, y: number): Promise<void>;
  /** Carry out what one input device does, step by step; what it holds down stays down. */
  perform(source: Source, steps: object[]): Promise<void>;
  screenshot(): Promise<string>;
  focus(): Promise<void>;
  open(url: string): Promise<void>;
  setCookie(cookie: { name: string; value: string }): Promise<void>;
  close(): Promise<void>;
}

/** WebDriver has no events, so the page notes its own console errors and API traffic; every call collects them. */
function installRecorder(): void {
  const events: { method: string; params: object }[] = [];
  Object.defineProperty(window, '__journeyEvents', { value: events, configurable: true });
  const add = (method: string, params: object) => events.push({ method, params });
  let count = 0;
  const known = new Map<string, string>();
  const started = (method: string, url: string) => {
    const requestId = `${Date.now()}-${(count += 1)}`;
    known.set(requestId, new URL(url, location.href).href);
    add('Network.requestWillBeSent', {
      requestId,
      request: { method: method.toUpperCase(), url: known.get(requestId) },
    });
    return requestId;
  };
  const answered = (requestId: string, status: number, body: string) => {
    add('Network.responseReceived', {
      requestId,
      response: { status, url: known.get(requestId) },
      body,
    });
    add('Network.loadingFinished', { requestId });
  };
  const failed = (requestId: string, errorText: string, canceled: boolean) =>
    add('Network.loadingFailed', { requestId, errorText, canceled });

  const error = console.error.bind(console);
  console.error = (...values: unknown[]) => {
    add('Console.messageAdded', {
      message: {
        level: 'error',
        source: 'console-api',
        text: values.map(String).join(' ').slice(0, 1_000),
        url: '',
      },
    });
    error(...values);
  };
  window.addEventListener('error', (event) =>
    add('Console.messageAdded', {
      message: { level: 'error', source: 'javascript', text: event.message, url: event.filename },
    }),
  );
  window.addEventListener('unhandledrejection', (event) =>
    add('Console.messageAdded', {
      message: {
        level: 'error',
        source: 'javascript',
        text: `Unhandled rejection: ${String(event.reason)}`,
        url: '',
      },
    }),
  );

  const { open, send } = XMLHttpRequest.prototype;
  const targets = new WeakMap<XMLHttpRequest, { method: string; url: string }>();
  XMLHttpRequest.prototype.open = function (
    this: XMLHttpRequest,
    method: string,
    url: string | URL,
    ...rest: unknown[]
  ) {
    targets.set(this, { method, url: String(url) });
    return (open as (...all: unknown[]) => void).call(this, method, url, ...rest);
  } as typeof open;
  XMLHttpRequest.prototype.send = function (this: XMLHttpRequest, body) {
    const { method, url } = targets.get(this) ?? { method: 'GET', url: '' };
    const requestId = started(method, url);
    this.addEventListener('load', () => {
      const text =
        this.status >= 400 && ['', 'text'].includes(this.responseType) ? this.responseText : '';
      answered(requestId, this.status, text.slice(0, 2_000));
    });
    this.addEventListener('error', () => failed(requestId, 'network error', false));
    this.addEventListener('timeout', () => failed(requestId, 'timeout', false));
    this.addEventListener('abort', () => failed(requestId, 'aborted', true));
    return send.call(this, body);
  };
}

interface Answer {
  value?: unknown;
  error?: string;
  events?: { method: string; params: Record<string, unknown> }[];
}

/** One automation window in the shape the page adapter expects of an inspector session. */
class WebDriverSession implements WebKitSession {
  private open = true;
  private readonly port: WebDriverPort;
  private readonly bodies = new Map<string, string>();
  private listeners: ((method: string, params: Record<string, never>) => void)[] = [];

  constructor(port: WebDriverPort) {
    this.port = port;
  }

  get isOpen(): boolean {
    return this.open && !this.port.closed;
  }

  onEvent(listener: (method: string, params: Record<string, never>) => void): void {
    this.listeners.push(listener);
  }

  /** Only what the adapter asks for: enabling a domain does nothing, response bodies come from the recorder. */
  async send(
    method: string,
    params: Record<string, unknown> = {},
  ): Promise<{ result?: Record<string, unknown> }> {
    if (method === 'Network.getResponseBody')
      return { result: { body: this.bodies.get(String(params.requestId)) ?? '' } };
    if (method.endsWith('.enable')) return {};
    throw new Error(`${method} is not available over WebDriver`);
  }

  async evaluateAsync<T = unknown>(expression: string): Promise<T> {
    const answer = (await this.port.execute(
      `const done = arguments[arguments.length - 1];
       if (!window.__journeyEvents) (${installRecorder.toString()})();
       const finish = (answer) => done({ ...answer, events: window.__journeyEvents.splice(0) });
       Promise.resolve().then(() => (${expression})).then(
         (value) => finish({ value: value === undefined ? null : value }),
         (error) => finish({ error: String((error && error.message) || error) }),
       );`,
    )) as Answer | null;
    for (const event of answer?.events ?? []) {
      if (typeof event.params.body === 'string' && event.params.body)
        this.bodies.set(String(event.params.requestId), event.params.body);
      for (const listener of this.listeners)
        listener(event.method, event.params as Record<string, never>);
    }
    if (answer?.error) throw new Error(`evaluate threw: ${answer.error}`);
    return answer?.value as T;
  }

  close(): void {
    this.open = false;
    this.listeners = [];
  }
}

export class SafariPage extends IosPage {
  private readonly current: () => Promise<WebDriverPort>;
  private readonly restart: () => Promise<void>;
  private readonly front: () => Promise<void>;

  /**
   * `current` opens the automation window when there is none; `restart` drops it;
   * `front` brings Safari to the front before a click, a page load or a screenshot.
   */
  constructor(
    base: string,
    current: () => Promise<WebDriverPort>,
    restart: () => Promise<void>,
    front: () => Promise<void> = async () => undefined,
  ) {
    super({
      base,
      attach: async () => new WebDriverSession(await current()),
      capture: () => undefined,
      rewrite: (url) => url,
    });
    this.current = current;
    this.restart = restart;
    this.front = front;
  }

  /**
   * Finding the point and pressing it are two WebDriver calls, so a page that
   * still loads can move the element in between. A press that did not reach the
   * element is tried again at its new place.
   */
  private async clickAt(
    name: string,
    selector: string,
    arg: Record<string, unknown>,
    timeout: number,
  ): Promise<void> {
    const deadline = Date.now() + timeout;
    for (;;) {
      await this.front();
      const { x, y } = await super.retry<{ x: number; y: number }>(
        name,
        'point',
        selector,
        arg,
        Math.max(deadline - Date.now(), 1_000),
      );
      await (await this.current()).click(x, y);
      const { landed, elsewhere } = await super.retry<{ landed: boolean; elsewhere?: string }>(
        name,
        'clicked',
        selector,
        { waitMs: PRESS_WAIT_MS },
        PRESS_WAIT_MS + 5_000,
      );
      if (landed) return;
      const missed = elsewhere ? `it reached ${elsewhere}` : 'the page saw no press';
      if (Date.now() >= deadline)
        throw new Error(
          `${name}: the click at ${Math.round(x)},${Math.round(y)} missed the element: ${missed}`,
        );
      console.log(`safari: ${name} missed the element (${missed}); trying again`);
    }
  }

  override async retry<T>(
    name: string,
    operation: string,
    selector: string,
    arg: Record<string, unknown>,
    timeout: number,
  ): Promise<T> {
    if (operation === 'click') {
      await this.clickAt(name, selector, arg, timeout);
      return undefined as T;
    }
    if (operation === 'setChecked') {
      const checked = await super.retry<boolean>(
        name,
        'state',
        selector,
        { state: 'checked', wait: true },
        timeout,
      );
      if (checked !== arg.checked) await this.clickAt(name, selector, arg, timeout);
      return (checked === arg.checked) as T;
    }
    return super.retry<T>(name, operation, selector, arg, timeout);
  }

  override async goto(url: string): Promise<null> {
    await this.front();
    // The page adapter waits for a page of the site, and an empty page is none.
    if (url === 'about:blank') {
      await (await this.current()).open(url);
      return null;
    }
    return super.goto(url);
  }

  override async clearCookies(): Promise<void> {
    this.disconnect();
    await this.restart();
    await this.goto('/health');
  }

  private async keys(steps: object[]): Promise<void> {
    await this.front();
    await (await this.current()).perform('keys', steps);
  }

  override readonly keyboard = {
    press: (key: string) => this.keys(keySteps(key)),
    type: (text: string) => this.keys([...text].flatMap(keySteps)),
    down: (key: string) => this.keys([{ type: 'keyDown', value: KEYS[key] ?? key }]),
    up: (key: string) => this.keys([{ type: 'keyUp', value: KEYS[key] ?? key }]),
  };

  /** Every action of this adapter already waits the 15 seconds the journeys ask for. */
  setDefaultTimeout(): void {}

  /** What fades in has half its contrast on the way, so a look waits until nothing does. */
  private async faded(): Promise<void> {
    const deadline = Date.now() + 3_000;
    const fading = `[...document.querySelectorAll('[style*="opacity"]')].some((element) => {
      const { opacity } = getComputedStyle(element);
      return opacity > 0 && opacity < 1;
    })`;
    while (Date.now() < deadline && (await this.evaluate<boolean>(fading).catch(() => false)))
      await sleep(100);
  }

  /** The visible part of the page; Safari has no full-page capture. */
  override async screenshot(options: { path?: string } = {}): Promise<Buffer> {
    await this.front();
    await this.faded();
    const image = Buffer.from(await (await this.current()).screenshot(), 'base64');
    if (options.path) writeFileSync(options.path, image);
    return image;
  }
}

const DOWN = { type: 'pointerDown', button: 0 };
const UP = { type: 'pointerUp', button: 0 };
const move = ({ x, y }: Point, duration = 0) => ({
  type: 'pointerMove',
  x: Math.round(x),
  y: Math.round(y),
  duration,
});

const KEYS: Record<string, string> = {
  ControlOrMeta: '\uE03D',
  Meta: '\uE03D',
  Control: '\uE009',
  Shift: '\uE008',
  Alt: '\uE00A',
  Enter: '\uE007',
  '\n': '\uE007',
  Escape: '\uE00C',
  Tab: '\uE004',
  Space: ' ',
  Backspace: '\uE003',
  Delete: '\uE017',
  Home: '\uE011',
  End: '\uE010',
  PageUp: '\uE00E',
  PageDown: '\uE00F',
  ArrowLeft: '\uE012',
  ArrowUp: '\uE013',
  ArrowRight: '\uE014',
  ArrowDown: '\uE015',
};

/** Key actions of a shortcut as Playwright writes it, such as `ControlOrMeta+Shift+z`. */
export function keySteps(shortcut: string): { type: 'keyDown' | 'keyUp'; value: string }[] {
  const keys = (shortcut.length > 1 ? shortcut.split(/\+(?=.)/) : [shortcut]).map((name) => {
    const value = KEYS[name] ?? name;
    if ([...value].length !== 1) throw new Error(`the safari lane does not know the key ${name}`);
    return value;
  });
  return [
    ...keys.map((value) => ({ type: 'keyDown' as const, value })),
    ...keys.toReversed().map((value) => ({ type: 'keyUp' as const, value })),
  ];
}

function frontApp(): string | undefined {
  const run = (...args: string[]) =>
    spawnSync('lsappinfo', args, { encoding: 'utf8', timeout: 5_000 }).stdout ?? '';
  const asn = run('front').trim();
  return asn ? /bundleID="([^"]+)"/.exec(run('info', '-only', 'bundleid', asn))?.[1] : undefined;
}

async function command(method: string, pathname: string, body?: object): Promise<unknown> {
  const answer = await fetch(`http://localhost:${PORT}${pathname}`, {
    method,
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  const { value } = (await answer.json()) as { value: { error?: string; message?: string } | null };
  if (!answer.ok) throw new Error(`safaridriver: ${value?.error} ${value?.message ?? ''}`);
  return value;
}

async function startSafaridriver(): Promise<ChildProcess> {
  const child = spawn('safaridriver', ['-p', String(PORT)], { stdio: 'ignore' });
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (await command('GET', '/status').catch(() => undefined)) return child;
    await sleep(250);
  }
  child.kill();
  throw new Error(`safaridriver did not start on port ${PORT}`);
}

async function openWindow(): Promise<WebDriverPort> {
  const made = (await command('POST', '/session', {
    capabilities: { alwaysMatch: { browserName: 'Safari' } },
  })) as { sessionId: string; capabilities: { browserVersion?: string } };
  const at = (rest: string) => `/session/${made.sessionId}${rest}`;
  await command('POST', at('/timeouts'), { implicit: 0, pageLoad: 30_000, script: 30_000 });
  await command('POST', at('/window/rect'), { width: 1440, height: 900 });
  await command('POST', at('/url'), { url: `${SITE_URL}/health` });
  const port: WebDriverPort = {
    closed: false,
    version: made.capabilities.browserVersion ?? '(unknown version)',
    execute: (script) => command('POST', at('/execute/async'), { script, args: [] }),
    click: (x, y) => port.perform('mouse', [move({ x, y }), DOWN, UP]),
    async perform(source, steps) {
      const type = { mouse: 'pointer', wheel: 'wheel', keys: 'key' }[source];
      const parameters = source === 'mouse' ? { parameters: { pointerType: 'mouse' } } : {};
      await command('POST', at('/actions'), {
        actions: [{ type, id: source, ...parameters, actions: steps }],
      });
    },
    screenshot: async () => String(await command('GET', at('/screenshot'))),
    async focus() {
      await command('POST', at('/window'), { handle: await command('GET', at('/window')) });
    },
    async open(url) {
      await command('POST', at('/url'), { url });
    },
    async setCookie(cookie) {
      await command('POST', at('/cookie'), { cookie: { ...cookie, path: '/', httpOnly: true } });
    },
    async close() {
      port.closed = true;
      await command('DELETE', at(''));
    },
  };
  return port;
}

export async function openSafari(): Promise<Device> {
  const driver = await startSafaridriver();
  let opening: Promise<WebDriverPort> | undefined;
  const current = () => (opening ??= openWindow());
  const restart = async () => {
    const old = await opening?.catch(() => undefined);
    opening = undefined;
    await old?.close().catch(() => undefined);
  };
  const keepInFront = async () => {
    const front = frontApp();
    if (front === undefined || front === SAFARI) return;
    spawnSync('open', ['-b', SAFARI], { timeout: 10_000 });
    await (await current()).focus();
    await sleep(500);
  };
  const adapter = new SafariPage(SITE_URL, current, restart, keepInFront);
  const page = adapter.asPage();
  const { version } = await current().catch((error: unknown) => {
    driver.kill();
    throw error;
  });
  const unsupported = async (): Promise<never> => {
    throw new Error('this gesture is not part of the safari lane');
  };
  const perform = async (source: Source, steps: object[]) => {
    await keepInFront();
    await (await current()).perform(source, steps);
  };
  /** Where a target is. The page adapter scrolls it to the middle, so only when it is out of sight. */
  const spot = async (target: Target): Promise<Point> => {
    if ('x' in target) return target;
    const locator = 'in' in target ? target.in : target;
    const box = await locator.boundingBox();
    const height = await page.evaluate<number>('innerHeight');
    if (!box || box.y < 0 || box.y + box.height > height) return pointOf(target);
    return 'in' in target
      ? { x: box.x + target.at.x, y: box.y + target.at.y }
      : { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const hand: Hand = {
    async tap(target, { shift = false } = {}) {
      countAction();
      if (shift) await adapter.keyboard.down('Shift');
      if ('x' in target || 'in' in target)
        await perform('mouse', [move(await spot(target)), DOWN, UP]);
      else await target.click();
      if (shift) await adapter.keyboard.up('Shift');
    },
    async hold(target, ms = 700) {
      countAction();
      await perform('mouse', [move(await spot(target)), DOWN, { type: 'pause', duration: ms }, UP]);
    },
    async drag(from, to) {
      countAction();
      const start = await spot(from);
      const end = await spot(to);
      const steps = Array.from({ length: 12 }, (_, i) => {
        const part = (i + 1) / 12;
        return move(
          { x: start.x + (end.x - start.x) * part, y: start.y + (end.y - start.y) * part },
          16,
        );
      });
      await perform('mouse', [move(start), DOWN, ...steps, UP]);
    },
    async stroke([first, ...rest]) {
      countAction();
      await perform('mouse', [move(first!), DOWN, ...rest.map((point) => move(point, 16)), UP]);
    },
    async press(key) {
      countAction();
      await adapter.keyboard.press(key);
    },
    async hover(target) {
      const { x, y } = await spot(target);
      await perform('mouse', [move({ x: x - 3, y: y - 3 }), move({ x, y }, 50)]);
    },
    /** Safari's driver sends a wheel without the keys that are held, so no zoom; that is for a real hand. */
    async wheel(at, { dx = 0, dy = 0, zoom = false }) {
      if (zoom) return unsupported();
      countAction();
      const { x, y } = await spot(at);
      const step = {
        type: 'scroll',
        x: Math.round(x),
        y: Math.round(y),
        deltaX: Math.round(dx / 5),
        deltaY: Math.round(dy / 5),
        duration: 0,
      };
      for (let i = 0; i < 5; i += 1) await perform('wheel', [step]);
      await sleep(200);
    },
    pinch: unsupported,
    async scroll(dy) {
      countAction();
      await page.evaluate(`scrollBy(0, ${dy})`);
    },
    async type(field, text) {
      countAction(2);
      await field.click();
      await adapter.keyboard.press('ControlOrMeta+a');
      if (text) await adapter.keyboard.type(text);
      else await adapter.keyboard.press('Delete');
    },
    async typeOn(text) {
      countAction();
      await adapter.keyboard.type(text);
    },
    /** A laptop has no keyboard on its screen. */
    async done() {},
    async pick(select, value) {
      countAction(2);
      await select.selectOption(value);
    },
  };
  return {
    lane: 'safari',
    page,
    hand,
    phone: false,
    description: `Safari ${version}, desktop`,
    async signIn() {
      await (await current()).setCookie(await ownerSession('safari'));
    },
    signedOut: () => adapter.clearCookies(),
    upload: (input, files) => input.setInputFiles(files),
    screenshot: async (file) => void (await adapter.screenshot({ path: file })),
    rotate: unsupported,
    offline: async (off) => (off ? unsupported() : undefined),
    async close() {
      await adapter.close();
      await restart();
      driver.kill();
    },
  };
}
