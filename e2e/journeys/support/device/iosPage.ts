import { readFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Locator, Page } from '@playwright/test';
import { AGENT, agentScript, selectorTools, type AgentReply } from './engine.ts';

/**
 * A page on the iOS simulator that behaves like a Playwright page for the calls
 * the journeys use. Every call runs in the page through the WebKit inspector,
 * on Playwright's own engine (engine.ts), and retries until its timeout.
 * Clicks are synthetic pointer and mouse events after the same checks Playwright
 * does (visible, enabled, stable, not covered); `DeviceDriver.tap` is a real touch.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose = any;
type TextMatch = string | RegExp;
type Timeout = { timeout?: number };
type RoleOptions = {
  name?: TextMatch;
  exact?: boolean;
  checked?: boolean;
  disabled?: boolean;
  expanded?: boolean;
  includeHidden?: boolean;
  level?: number;
  pressed?: boolean;
  selected?: boolean;
};
type FilterOptions = {
  hasText?: TextMatch;
  hasNotText?: TextMatch;
  has?: unknown;
  hasNot?: unknown;
  visible?: boolean;
};
type FilePayload = { name: string; mimeType: string; buffer: Buffer };
type UrlMatch = string | RegExp | ((url: URL) => boolean);
type ExpectOptions = Record<string, unknown> & { isNot: boolean; timeout?: number };
/** The connection to a WebKit page: the simulator's inspector (ios/inspector.ts) or safaridriver (safari.ts). */
export interface WebKitSession {
  readonly isOpen: boolean;
  send(method: string, params?: Record<string, unknown>): Promise<{ result?: Loose }>;
  evaluateAsync<T = unknown>(expression: string, timeoutMs?: number): Promise<T>;
  onEvent(listener: (method: string, params: Record<string, Loose>) => void): void;
  close(): void;
}
export type UrlRewrite = (url: string) => string;

const ACTION_MS = () => 15_000;
const NAVIGATION_MS = () => 30_000;
/** A call gets at least this long, so a short timeout does not fail on the inspector's own latency. */
const MIN_CALL_MS = 2_000;
const POLL_MS = [50, 100, 250, 500];
const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.csv': 'text/csv',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

/** Read files from disk as upload payloads, which work without the phone seeing this Mac's disk. */
export function filePayloads(files: string[]): FilePayload[] {
  return files.map((file) => ({
    name: path.basename(file),
    mimeType: MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
    buffer: readFileSync(file),
  }));
}

function timeoutError(what: string, timeout: number, detail: string): Error {
  const error = new Error(`${what}: Timeout ${timeout}ms exceeded.\nCall log:\n  - ${detail}`);
  error.name = 'TimeoutError';
  return error;
}

function unsupported(what: string): never {
  throw new Error(`${what} is not available on the iOS lanes (support/device/iosPage.ts)`);
}

const attribute = (name: string, text: TextMatch, exact = false) =>
  `internal:attr=[${name}=${selectorTools.escapeForAttributeSelector(text, exact)}]`;

function roleSelector(role: string, options: RoleOptions): string {
  const properties = (['checked', 'disabled', 'selected', 'expanded'] as const)
    .filter((key) => options[key] !== undefined)
    .map((key) => `[${key}=${options[key]}]`);
  if (options.includeHidden !== undefined)
    properties.push(`[include-hidden=${options.includeHidden}]`);
  if (options.level !== undefined) properties.push(`[level=${options.level}]`);
  if (options.name !== undefined)
    properties.push(
      `[name=${selectorTools.escapeForAttributeSelector(options.name, Boolean(options.exact))}]`,
    );
  if (options.pressed !== undefined) properties.push(`[pressed=${options.pressed}]`);
  return `internal:role=${role}${properties.join('')}`;
}

function filterSelector(options: FilterOptions): string {
  const text = (value: TextMatch) => selectorTools.escapeForTextSelector(value, false);
  const inner = (value: unknown) => JSON.stringify((value as IosLocator).selector);
  return [
    options.hasText !== undefined ? ` >> internal:has-text=${text(options.hasText)}` : '',
    options.hasNotText !== undefined ? ` >> internal:has-not-text=${text(options.hasNotText)}` : '',
    options.has ? ` >> internal:has=${inner(options.has)}` : '',
    options.hasNot ? ` >> internal:has-not=${inner(options.hasNot)}` : '',
    options.visible !== undefined ? ` >> visible=${options.visible}` : '',
  ].join('');
}

/** The `getBy…` family, shared by the page and its locators. */
abstract class Finder {
  protected abstract child(selector: string): IosLocator;

  locator(selector: string | IosLocator, options: FilterOptions = {}): IosLocator {
    const inner =
      typeof selector === 'string'
        ? selector
        : `internal:chain=${JSON.stringify(selector.selector)}`;
    return this.child(inner + filterSelector(options));
  }

  or(other: IosLocator): IosLocator {
    return this.child(`internal:or=${JSON.stringify(other.selector)}`);
  }

  and(other: IosLocator): IosLocator {
    return this.child(`internal:and=${JSON.stringify(other.selector)}`);
  }

  getByRole(role: string, options: RoleOptions = {}): IosLocator {
    return this.child(roleSelector(role, options));
  }

  getByText(text: TextMatch, options: { exact?: boolean } = {}): IosLocator {
    return this.child(
      `internal:text=${selectorTools.escapeForTextSelector(text, Boolean(options.exact))}`,
    );
  }

  getByLabel(text: TextMatch, options: { exact?: boolean } = {}): IosLocator {
    return this.child(
      `internal:label=${selectorTools.escapeForTextSelector(text, Boolean(options.exact))}`,
    );
  }

  getByPlaceholder(text: TextMatch, options: { exact?: boolean } = {}): IosLocator {
    return this.child(attribute('placeholder', text, options.exact));
  }

  getByTitle(text: TextMatch, options: { exact?: boolean } = {}): IosLocator {
    return this.child(attribute('title', text, options.exact));
  }

  getByAltText(text: TextMatch, options: { exact?: boolean } = {}): IosLocator {
    return this.child(attribute('alt', text, options.exact));
  }

  getByTestId(id: TextMatch): IosLocator {
    return this.child(
      `internal:testid=[data-testid=${selectorTools.escapeForAttributeSelector(id, true)}]`,
    );
  }

  frameLocator(): never {
    return unsupported('frameLocator');
  }
}

export class IosLocator extends Finder {
  /** Playwright's `expect` recognises a locator by this name and then calls `_expect`. */
  readonly _apiName = 'Locator';
  readonly owner: IosPage;
  readonly selector: string;

  constructor(owner: IosPage, selector: string) {
    super();
    this.owner = owner;
    this.selector = selector;
  }

  protected child(selector: string): IosLocator {
    return new IosLocator(this.owner, `${this.selector} >> ${selector}`);
  }

  toString(): string {
    return selectorTools.asLocator('javascript', this.selector);
  }

  page(): Page {
    return this.owner.asPage();
  }

  first = () => this.child('nth=0');
  last = () => this.child('nth=-1');
  nth = (index: number) => this.child(`nth=${index}`);
  filter = (options: FilterOptions = {}) =>
    new IosLocator(this.owner, this.selector + filterSelector(options));
  or = (other: IosLocator) => this.child(`internal:or=${JSON.stringify(other.selector)}`);
  and = (other: IosLocator) => this.child(`internal:and=${JSON.stringify(other.selector)}`);

  async all(): Promise<IosLocator[]> {
    return Array.from({ length: await this.count() }, (_, index) => this.nth(index));
  }

  private act<T = void>(
    name: string,
    operation: string,
    arg: Record<string, unknown> = {},
    options: Timeout = {},
  ): Promise<T> {
    return this.owner.retry<T>(
      `locator.${name}`,
      operation,
      this.selector,
      arg,
      options.timeout ?? ACTION_MS(),
    );
  }

  click = (options: Timeout = {}) => this.act('click', 'click', {}, options);
  tap = (options: Timeout = {}) => this.act('tap', 'click', {}, options);
  fill = (value: string, options: Timeout = {}) => this.act('fill', 'fill', { value }, options);
  clear = (options: Timeout = {}) => this.act('clear', 'fill', { value: '' }, options);
  press = (key: string, options: Timeout = {}) => this.act('press', 'press', { key }, options);
  pressSequentially = (text: string, options: Timeout = {}) =>
    this.act('pressSequentially', 'type', { text }, options);
  scrollIntoViewIfNeeded = (options: Timeout = {}) =>
    this.act('scrollIntoViewIfNeeded', 'scroll', {}, options);
  check = (options: Timeout = {}) => this.setChecked(true, options);
  uncheck = (options: Timeout = {}) => this.setChecked(false, options);

  async setChecked(checked: boolean, options: Timeout = {}): Promise<void> {
    if (await this.act<boolean>('setChecked', 'setChecked', { checked }, options)) return;
    await sleep(100);
    if ((await this.isChecked(options)) !== checked)
      throw new Error(`locator.setChecked: clicking ${this} did not change its state`);
  }

  selectOption(
    value: string | object | (string | object)[],
    options: Timeout = {},
  ): Promise<string[]> {
    const wanted = [value]
      .flat()
      .map((item) => (typeof item === 'string' ? { valueOrLabel: item } : item));
    return this.act('selectOption', 'selectOption', { options: wanted }, options);
  }

  setInputFiles(
    files: string | string[] | FilePayload | FilePayload[],
    options: Timeout = {},
  ): Promise<void> {
    const payloads = [files]
      .flat()
      .flatMap((file) => (typeof file === 'string' ? filePayloads([file]) : [file]));
    return this.act(
      'setInputFiles',
      'files',
      {
        files: payloads.map((file) => ({
          name: file.name,
          mimeType: file.mimeType,
          buffer: file.buffer.toString('base64'),
        })),
      },
      options,
    );
  }

  count = () => this.act<number>('count', 'count');
  isVisible = () => this.act<boolean>('isVisible', 'state', { state: 'visible' });
  isHidden = () => this.act<boolean>('isHidden', 'state', { state: 'hidden' });
  isEnabled = (options: Timeout = {}) =>
    this.act<boolean>('isEnabled', 'state', { state: 'enabled', wait: true }, options);
  isDisabled = (options: Timeout = {}) =>
    this.act<boolean>('isDisabled', 'state', { state: 'disabled', wait: true }, options);
  isEditable = (options: Timeout = {}) =>
    this.act<boolean>('isEditable', 'state', { state: 'editable', wait: true }, options);
  isChecked = (options: Timeout = {}) =>
    this.act<boolean>('isChecked', 'state', { state: 'checked', wait: true }, options);
  inputValue = (options: Timeout = {}) =>
    this.act<string>('inputValue', 'read', { what: 'value' }, options);
  innerText = (options: Timeout = {}) =>
    this.act<string>('innerText', 'read', { what: 'innerText' }, options);
  textContent = (options: Timeout = {}) =>
    this.act<string | null>('textContent', 'read', { what: 'textContent' }, options);
  getAttribute = (name: string, options: Timeout = {}) =>
    this.act<string | null>('getAttribute', 'read', { what: 'attribute', name }, options);
  boundingBox = (options: Timeout = {}) =>
    this.act<{ x: number; y: number; width: number; height: number }>(
      'boundingBox',
      'read',
      { what: 'box' },
      options,
    );
  allInnerTexts = () => this.act<string[]>('allInnerTexts', 'readAll', { what: 'innerText' });
  allTextContents = () => this.act<string[]>('allTextContents', 'readAll', { what: 'textContent' });
  waitFor = (options: Timeout & { state?: string } = {}) =>
    this.act('waitFor', 'waitState', { state: options.state ?? 'visible' }, options);
  hover = () => unsupported('locator.hover');
  dragTo = () => unsupported('locator.dragTo');

  async evaluate<R>(
    body: ((element: Loose, arg: Loose) => R) | string,
    arg?: unknown,
  ): Promise<Awaited<R>> {
    await this.waitFor({ state: 'attached' });
    const call = `(${String(body)})(window.${AGENT}.one(${JSON.stringify(this.selector)}), ${JSON.stringify(arg) ?? 'undefined'})`;
    return this.owner.evaluate<Awaited<R>>(call) as Promise<Awaited<R>>;
  }

  _expect(expression: string, options: ExpectOptions): Promise<object> {
    return this.owner.poll(expression, this.selector, options);
  }
}

type Listener = (payload: Loose) => void;

export class IosPage extends Finder {
  readonly _apiName = 'Page';
  readonly base: string;
  private readonly attach: () => Promise<WebKitSession>;
  private readonly capture: (file: string) => void;
  private readonly rewrite: UrlRewrite;
  private readonly listeners = new Map<string, Set<Listener>>();
  private readonly requests = new Map<string, { method: string; url: string }>();
  private readonly cancelled = new Map<string, number>();
  private navigatedAt = 0;
  private session: WebKitSession | undefined;
  private lastUrl = 'about:blank';
  private closed = false;
  private calls = 0;

  constructor(options: {
    base: string;
    attach: () => Promise<WebKitSession>;
    capture: (file: string) => void;
    rewrite: UrlRewrite;
  }) {
    super();
    this.base = options.base;
    this.attach = options.attach;
    this.capture = options.capture;
    this.rewrite = options.rewrite;
  }

  /** The adapter typed as the Playwright page it stands in for. */
  asPage(): Page {
    return this as unknown as Page;
  }

  protected child(selector: string): IosLocator {
    return new IosLocator(this, selector);
  }

  // --- connection -----------------------------------------------------------

  private async connected(): Promise<WebKitSession> {
    if (this.closed) throw new Error('Target page, context or browser has been closed');
    if (this.session?.isOpen) return this.session;
    const session = await this.attach();
    session.onEvent((method, params) => this.receive(session, method, params));
    for (const domain of ['Runtime', 'Page', 'Network', 'Console'])
      await session.send(`${domain}.enable`);
    this.session = session;
    return session;
  }

  /** One command of the WebKit inspector protocol. */
  async sendProtocol(method: string, params: Record<string, unknown>): Promise<void> {
    const reply = (await (await this.connected()).send(method, params)) as { error?: unknown };
    if (reply.error) throw new Error(`${method}: ${JSON.stringify(reply.error)}`);
  }

  /** Drop the inspector session; the next call attaches again (after the app was reopened, for example). */
  disconnect(): void {
    this.session?.close();
    this.session = undefined;
  }

  /** Whether a session is open; without one the next call first has to find the page. */
  get attached(): boolean {
    return Boolean(this.session?.isOpen);
  }

  /** For a page that stopped answering (stall.ts): a new session, without the requests the old one was still waiting for. */
  reattach(): void {
    this.disconnect();
    this.requests.clear();
  }

  /** Evaluate one expression (not a series of statements: safaridriver cannot run those). */
  async evaluateRaw<T>(expression: string, timeoutMs?: number): Promise<T> {
    return (await this.connected()).evaluateAsync<T>(expression, timeoutMs);
  }

  private async callOnce(
    operation: string,
    selector: string,
    arg: unknown,
    timeoutMs: number,
  ): Promise<AgentReply> {
    const call = `window.${AGENT} ? window.${AGENT}.run(${JSON.stringify(operation)}, ${JSON.stringify(selector)}, ${JSON.stringify(arg)}) : null`;
    let raw = await this.evaluateRaw<string | null>(call, timeoutMs);
    if (raw === null || raw === undefined) {
      await this.evaluateRaw(agentScript());
      raw = await this.evaluateRaw<string | null>(call, timeoutMs);
    }
    if (!raw) return { url: this.lastUrl, retry: 'the page is loading' };
    const reply = JSON.parse(raw) as AgentReply;
    this.seen(reply.url);
    return reply;
  }

  /** One call; a lost page (navigation, reconnect) counts as "try again". */
  private async attempt(
    operation: string,
    selector: string,
    arg: unknown,
    deadline: number,
  ): Promise<AgentReply> {
    try {
      return await this.callOnce(
        operation,
        selector,
        arg,
        Math.max(deadline - Date.now(), MIN_CALL_MS),
      );
    } catch (error) {
      if (this.closed) throw error;
      return {
        url: this.lastUrl,
        retry: `the page did not answer (${(error as Error).message.split('\n')[0]})`,
      };
    }
  }

  async retry<T>(
    name: string,
    operation: string,
    selector: string,
    arg: Record<string, unknown>,
    timeout: number,
  ): Promise<T> {
    const deadline = Date.now() + timeout;
    const call = `${name}-${(this.calls += 1)}`;
    for (let attempt = 0; ; attempt += 1) {
      const reply = await this.attempt(operation, selector, { ...arg, attempt, call }, deadline);
      if (reply.error) throw new Error(`${name}: ${reply.error}`);
      if (!reply.retry) return reply.value as T;
      if (Date.now() >= deadline)
        throw timeoutError(
          name,
          timeout,
          `waiting for ${selectorTools.asLocator('javascript', selector)}: ${reply.retry}`,
        );
      await sleep(POLL_MS[Math.min(attempt, POLL_MS.length - 1)]!);
    }
  }

  /** Poll one of Playwright's expect expressions, answering in the shape its matchers read. */
  async poll(expression: string, selector: string, options: ExpectOptions): Promise<object> {
    const { timeout = 10_000, ...rest } = options;
    delete rest.signal;
    delete rest.title;
    const deadline = Date.now() + timeout;
    let received: { value: unknown } | undefined;
    let log: string[] = [];
    for (let attempt = 0; ; attempt += 1) {
      const reply = await this.attempt('expect', selector, { ...rest, expression }, deadline);
      if (reply.error)
        return { matches: options.isNot, errorMessage: `Error: ${reply.error}`, received, log };
      const result = reply.value as { matches: boolean; received?: { value: unknown } } | undefined;
      if (result && result.matches !== options.isNot)
        return { matches: result.matches, received: result.received };
      if (result) received = result.received;
      else log = [reply.retry ?? 'no answer'];
      if (Date.now() >= deadline) return { matches: options.isNot, received, log, timedOut: true };
      await sleep(POLL_MS[Math.min(attempt, POLL_MS.length - 1)]!);
    }
  }

  // --- page API -------------------------------------------------------------

  url(): string {
    return this.lastUrl;
  }

  async goto(url: string): Promise<null> {
    const target = new URL(this.rewrite(url), this.base).href;
    await this.load(`location.assign(${JSON.stringify(target)})`, `page.goto(${target})`, () =>
      this.sameDocument(target),
    );
    return null;
  }

  async reload(): Promise<null> {
    await this.load('location.reload()', 'page.reload');
    return null;
  }

  async goBack(): Promise<null> {
    const before = await this.currentUrl();
    await this.evaluateRaw('history.back()');
    await this.waitForURL((url) => url.href !== before);
    return null;
  }

  private sameDocument(target: string): boolean {
    const [path, hash] = target.split('#');
    return hash !== undefined && this.lastUrl.split('#')[0] === path;
  }

  /** Run a navigating script and wait until a new document has finished loading. */
  private async load(
    script: string,
    name: string,
    staysOnPage: () => boolean = () => false,
  ): Promise<void> {
    await this.currentUrl();
    if (staysOnPage()) {
      await this.evaluateRaw(`void ${script}`);
      return;
    }
    await this.evaluateRaw(
      `(window.__journeyLeaving = true, setTimeout(() => { ${script} }, 0), true)`,
    );
    const deadline = Date.now() + NAVIGATION_MS();
    for (;;) {
      const ready = await this.evaluateRaw<boolean>(
        "!window.__journeyLeaving && document.readyState === 'complete' && location.href !== 'about:blank'",
      ).catch(() => false);
      if (ready) break;
      if (Date.now() > deadline)
        throw timeoutError(name, NAVIGATION_MS(), 'waiting for the page to load');
      await sleep(100);
    }
    await this.currentUrl();
  }

  private async currentUrl(): Promise<string> {
    const url = await this.evaluateRaw<string>('location.href').catch(() => undefined);
    if (url) this.seen(url);
    return this.lastUrl;
  }

  async waitForURL(match: UrlMatch, options: Timeout = {}): Promise<void> {
    const timeout = options.timeout ?? NAVIGATION_MS();
    const deadline = Date.now() + timeout;
    const wanted = typeof match === 'string' ? new URL(this.rewrite(match), this.base).href : match;
    for (;;) {
      const url = await this.currentUrl();
      if (
        typeof wanted === 'string'
          ? url === wanted
          : wanted instanceof RegExp
            ? wanted.test(url)
            : wanted(new URL(url))
      )
        return;
      if (Date.now() >= deadline)
        throw timeoutError(
          'page.waitForURL',
          timeout,
          `waiting for ${String(match)}, the page is on ${url}`,
        );
      await sleep(100);
    }
  }

  async waitForLoadState(state: string = 'load', options: Timeout = {}): Promise<void> {
    const timeout = options.timeout ?? NAVIGATION_MS();
    const deadline = Date.now() + timeout;
    while (
      (await this.evaluateRaw<string>('document.readyState').catch(() => 'loading')) !==
        'complete' ||
      (state === 'networkidle' && this.requests.size > 0)
    ) {
      if (Date.now() >= deadline)
        throw timeoutError('page.waitForLoadState', timeout, `waiting for ${state}`);
      await sleep(150);
    }
  }

  waitForTimeout(ms: number): Promise<void> {
    return sleep(ms);
  }

  async waitForFunction(
    body: ((arg: Loose) => unknown) | string,
    arg?: unknown,
    options: Timeout = {},
  ): Promise<void> {
    const timeout = options.timeout ?? ACTION_MS();
    const deadline = Date.now() + timeout;
    while (!(await this.evaluate(body, arg).catch(() => false))) {
      if (Date.now() >= deadline)
        throw timeoutError('page.waitForFunction', timeout, 'the condition stayed false');
      await sleep(150);
    }
  }

  async evaluate<R>(body: ((arg: Loose) => R) | string, arg?: unknown): Promise<Awaited<R>> {
    const expression =
      typeof body === 'string'
        ? body
        : `(${body.toString()})(${JSON.stringify(arg) ?? 'undefined'})`;
    const raw = await this.evaluateRaw<string | null>(
      `Promise.resolve(${expression}).then((value) => JSON.stringify({ value }))`,
    );
    return (raw ? (JSON.parse(raw) as { value?: unknown }).value : undefined) as Awaited<R>;
  }

  title = () => this.evaluate<string>('document.title');
  content = () => this.evaluate<string>('document.documentElement.outerHTML');
  viewportSize = () => null;
  isClosed = () => this.closed;
  bringToFront = () => Promise.resolve();
  readonly keyboard = {
    press: async (key: string): Promise<void> =>
      this.retry('keyboard.press', 'pressActive', 'body', { key }, ACTION_MS()),
    type: async (text: string): Promise<void> => {
      for (const character of text) await this.keyboard.press(character);
    },
  };

  /** The simulator's screen: always the visible part, also when `fullPage` is asked for. */
  async screenshot(options: { path?: string } = {}): Promise<Buffer> {
    if (!options.path) return unsupported('page.screenshot without a path');
    this.capture(options.path);
    return readFileSync(options.path);
  }

  async close(): Promise<void> {
    this.closed = true;
    this.disconnect();
  }

  mainFrame() {
    return this;
  }

  context() {
    return { _options: { baseURL: this.base }, clearCookies: () => this.clearCookies() };
  }

  get request(): never {
    return unsupported('page.request');
  }

  waitForResponse = () => unsupported('page.waitForResponse');
  waitForRequest = () => unsupported('page.waitForRequest');
  waitForEvent = () => unsupported('page.waitForEvent');
  route = () => unsupported('page.route');

  _expect(expression: string, options: ExpectOptions): Promise<object> {
    return this.poll(expression, '', options);
  }

  async clearCookies(): Promise<void> {
    const session = await this.connected();
    const reply = await session.send('Page.getCookies');
    for (const cookie of (reply.result?.cookies ?? []) as {
      name: string;
      domain: string;
      path: string;
    }[]) {
      await session.send('Page.deleteCookie', {
        cookieName: cookie.name,
        url: new URL(cookie.path, this.base).href,
      });
    }
  }

  // --- events ---------------------------------------------------------------

  on(event: string, listener: Listener): this {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(listener);
    return this;
  }

  off(event: string, listener: Listener): this {
    this.listeners.get(event)?.delete(listener);
    return this;
  }

  private emit(event: string, payload: unknown): void {
    for (const listener of this.listeners.get(event) ?? []) listener(payload);
  }

  private seen(url: string): void {
    if (url === this.lastUrl) return;
    this.lastUrl = url;
    this.navigatedAt = Date.now();
    this.emit('framenavigated', this);
  }

  /**
   * WebKit reports a request that a navigation cancels as "XMLHttpRequest cannot load … due to
   * access control checks", also on the app's own origin. Such a message counts as a page error
   * only when the request was not cancelled and the page did not move to another URL around it;
   * the cancel event can come just after the message, and a full page load reports none at all.
   */
  private pageError(text: string): void {
    const blocked = /cannot load (\S+) due to access control checks/.exec(text)?.[1];
    if (!blocked) {
      this.emit('pageerror', new Error(text));
      return;
    }
    setTimeout(() => {
      const at = this.cancelled.get(blocked);
      const cancelled = at !== undefined && Date.now() - at <= 5_000;
      const navigated = Date.now() - this.navigatedAt <= 5_000;
      if (!cancelled && !navigated) this.emit('pageerror', new Error(text));
    }, 1_500);
  }

  private receive(session: WebKitSession, method: string, params: Record<string, Loose>): void {
    if (method === 'Console.messageAdded') {
      const { level, text = '', source, url = '' } = params.message;
      if (source === 'javascript' && level === 'error') this.pageError(text);
      else this.emit('console', { type: () => level, text: () => text, location: () => ({ url }) });
    } else if (method === 'Network.requestWillBeSent') {
      this.requests.set(params.requestId, {
        method: params.request.method,
        url: params.request.url,
      });
    } else if (method === 'Network.responseReceived') {
      const known = this.requests.get(params.requestId);
      const { status, url } = params.response;
      const text = async () => {
        const reply = await session.send('Network.getResponseBody', {
          requestId: params.requestId,
        });
        return String(reply.result?.body ?? '');
      };
      this.emit('response', {
        status: () => status,
        url: () => url,
        ok: () => status < 400,
        headers: () => lowerKeys(params.response.headers),
        fromServiceWorker: () => params.response.source === 'service-worker',
        text,
        request: () => ({ method: () => known?.method ?? 'GET', url: () => url }),
      });
    } else if (method === 'Network.loadingFinished') {
      this.requests.delete(params.requestId);
    } else if (method === 'Network.loadingFailed') {
      const known = this.requests.get(params.requestId);
      this.requests.delete(params.requestId);
      if (known && params.canceled) this.cancelled.set(known.url, Date.now());
      const errorText = params.canceled ? 'cancelled' : params.errorText;
      if (known)
        this.emit('requestfailed', {
          url: () => known.url,
          method: () => known.method,
          failure: () => ({ errorText }),
        });
    }
  }
}

/** Locators of the iOS page are typed as Playwright's; this gives the adapter back. */
export function iosLocator(locator: Locator): IosLocator {
  if (!((locator as unknown) instanceof IosLocator))
    throw new Error('not a locator of the iOS page');
  return locator as unknown as IosLocator;
}

/** Response headers with lower-case names, as Playwright gives them. */
function lowerKeys(headers: Record<string, string> | undefined): Record<string, string> {
  return Object.fromEntries(
    Object.entries(headers ?? {}).map(([name, value]) => [name.toLowerCase(), value]),
  );
}
