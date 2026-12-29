import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { countAction } from '../actions.ts';
import { SITE_URL } from '../paths.ts';
import { IosPage, type WebKitSession } from './iosPage.ts';
import { ownerSession } from './session.ts';
import type { Device, Hand } from './types.ts';

/**
 * Desktop Safari through safaridriver, over plain WebDriver. The page is the adapter of the ios
 * lane; clicks are real mouse clicks, which Safari only takes when it is in front. So this lane
 * runs only when Dennis has said the Mac is free. Once per Mac: Safari > Settings > Developer >
 * "Allow remote automation", and `sudo safaridriver --enable`.
 *
 * Ported from VoetLink; not yet run here (docs/flows/SAFETY.md keeps the lane for a free Mac).
 */

const PORT = 4446;
const SAFARI = 'com.apple.Safari';
const PRESS_WAIT_MS = 1_500;

interface WebDriverPort {
  closed: boolean;
  version: string;
  execute(script: string): Promise<unknown>;
  click(x: number, y: number): Promise<void>;
  screenshot(): Promise<string>;
  focus(): Promise<void>;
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
    return super.goto(url);
  }

  override async clearCookies(): Promise<void> {
    this.disconnect();
    await this.restart();
    await this.goto('/health');
  }

  /** The visible part of the page; Safari has no full-page capture. */
  override async screenshot(options: { path?: string } = {}): Promise<Buffer> {
    await this.front();
    const image = Buffer.from(await (await this.current()).screenshot(), 'base64');
    if (options.path) writeFileSync(options.path, image);
    return image;
  }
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
    async click(x, y) {
      const button = (type: string) => ({ type, button: 0 });
      await command('POST', at('/actions'), {
        actions: [
          {
            type: 'pointer',
            id: 'mouse',
            parameters: { pointerType: 'mouse' },
            actions: [
              { type: 'pointerMove', x: Math.round(x), y: Math.round(y), duration: 0 },
              button('pointerDown'),
              button('pointerUp'),
            ],
          },
        ],
      });
    },
    screenshot: async () => String(await command('GET', at('/screenshot'))),
    async focus() {
      await command('POST', at('/window'), { handle: await command('GET', at('/window')) });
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
  const hand: Hand = {
    async tap(target) {
      if ('x' in target || 'in' in target) return unsupported();
      countAction();
      await target.click();
    },
    hold: unsupported,
    drag: unsupported,
    stroke: unsupported,
    press: unsupported,
    hover: unsupported,
    wheel: unsupported,
    pinch: unsupported,
    async scroll(dy) {
      countAction();
      await page.evaluate(`scrollBy(0, ${dy})`);
    },
    async type(field, text) {
      countAction(2);
      await field.fill(text);
    },
    typeOn: unsupported,
    done: unsupported,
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
