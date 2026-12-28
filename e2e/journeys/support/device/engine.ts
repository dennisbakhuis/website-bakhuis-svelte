import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

/**
 * Playwright's in-page engine (selectors, accessible roles and names, element
 * states, expect matchers), taken from the installed playwright-core so the
 * iOS adapter resolves `getByRole` and friends exactly like the other lanes.
 * playwright-core does not export it: an upgrade that moves it fails here with
 * a clear message.
 */

const require = createRequire(import.meta.url);

interface SelectorTools {
  escapeForTextSelector(text: string | RegExp, exact: boolean): string;
  escapeForAttributeSelector(value: string | RegExp, exact: boolean): string;
  asLocatorDescription?(language: string, selector: string): string;
  asLocator(language: string, selector: string): string;
}

export const selectorTools = (require('playwright-core/lib/coreBundle') as { iso: SelectorTools })
  .iso;

let cached: string | undefined;

function engineSource(): string {
  const bundle = readFileSync(require.resolve('playwright-core/lib/coreBundle'), 'utf8');
  const marker = bundle.indexOf('src/generated/injectedScriptSource.ts"()');
  const start = marker < 0 ? -1 : bundle.indexOf("= '", marker);
  if (start < 0)
    throw new Error(
      'playwright-core no longer carries its injected script where support/device/engine.ts looks for it',
    );
  const literal = bundle.slice(start + 2, bundle.indexOf('\n', start)).replace(/;\s*$/, '');
  return new Function(`return ${literal}`)() as string;
}

/** What one agent call returns: the page's URL plus a value, a reason to try again, or a final error. */
export interface AgentReply {
  url: string;
  value?: unknown;
  retry?: string;
  error?: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- runs in the page against Playwright's untyped engine */
/** Runs inside the page (serialized with toString): element actions on top of the engine. */
function createAgent(engine: any) {
  const all = (selector: string): Element[] =>
    engine.querySelectorAll(engine.parseSelector(selector), document);
  const one = (selector: string): Element | undefined => {
    const found = all(selector);
    if (found.length > 1)
      throw engine.strictModeViolationError(engine.parseSelector(selector), found);
    return found[0];
  };
  /** Focusing these opens a native picker over the page. */
  const PICKERS =
    'select, input[type=date], input[type=time], input[type=month], input[type=week], input[type=datetime-local], input[type=color], input[type=file]';
  const again = (retry: string) => ({ retry });
  const done = (value?: unknown) => ({ value });

  /** The "stable" check counts animation frames; a hidden or covered window draws none and would wait forever. */
  const FRAME_WAIT_MS = 2_000;
  const NO_FRAMES = 'no frames';
  const ready = async (
    element: Element | undefined,
    states: string[],
  ): Promise<{ retry: string } | undefined> => {
    if (!element) return again('element not found');
    const checking = engine.checkElementStates(element, states, true);
    const state: any = states.includes('stable')
      ? await Promise.race([
          checking,
          new Promise((resolve) => setTimeout(() => resolve(NO_FRAMES), FRAME_WAIT_MS)),
        ])
      : await checking;
    if (state === NO_FRAMES)
      return again(
        `the page draws no animation frames (document.visibilityState is ${document.visibilityState}), so the element cannot be checked for stability; is the window behind another one?`,
      );
    if (state === 'error:notconnected') return again('element was detached');
    return state?.missingState ? again(`element is not ${state.missingState}`) : undefined;
  };

  const pointOf = (element: Element, attempt: number) => {
    const align = (['center', 'end', 'start', 'nearest'] as const)[attempt % 4]!;
    const box = element.getBoundingClientRect();
    const inside =
      box.top >= 0 && box.left >= 0 && box.bottom <= innerHeight && box.right <= innerWidth;
    if (!inside || attempt > 0)
      element.scrollIntoView({ block: align, inline: align, behavior: 'instant' });
    const rect =
      [...element.getClientRects()].find((item) => item.width > 0 && item.height > 0) ??
      element.getBoundingClientRect();
    const middle = (from: number, to: number, limit: number) =>
      (Math.max(from, 0) + Math.min(to, limit)) / 2;
    return {
      x: middle(rect.left, rect.right, innerWidth),
      y: middle(rect.top, rect.bottom, innerHeight),
    };
  };

  /** The point to touch, once the element is actionable and nothing covers it. */
  const target = async (element: Element | undefined, attempt: number) => {
    const waiting = await ready(element, ['visible', 'enabled', 'stable']);
    if (waiting) return waiting;
    const point = pointOf(element!, attempt);
    const hit = engine.expectHitTarget(point, engine.retarget(element, 'button-link'));
    return hit === 'done'
      ? { point }
      : again(`${hit.hitTargetDescription} intercepts pointer events`);
  };

  /** What a real mouse click did, for the lanes whose browser clicks by itself (`point`, then `clicked`). */
  let press: { landed: boolean; elsewhere?: string; stop: () => void } | undefined;
  const watchPress = (element: Element) => {
    press?.stop();
    const wanted = [element, engine.retarget(element, 'button-link') as Element];
    const types = ['pointerdown', 'mousedown', 'click'];
    const seen = (event: Event) => {
      if (!event.isTrusted) return;
      const path = event.composedPath();
      if (wanted.some((item) => path.includes(item))) watch.landed = true;
      else watch.elsewhere ??= engine.previewNode(path[0] as Node);
    };
    const watch: NonNullable<typeof press> = {
      landed: false,
      stop: () => types.forEach((type) => window.removeEventListener(type, seen, true)),
    };
    types.forEach((type) => window.addEventListener(type, seen, true));
    press = watch;
  };

  const touch = (point: { x: number; y: number }) => {
    const node = document.elementFromPoint(point.x, point.y)!;
    const init = {
      bubbles: true,
      cancelable: true,
      composed: true,
      clientX: point.x,
      clientY: point.y,
      button: 0,
      detail: 1,
    };
    const pointer = { ...init, pointerId: 1, pointerType: 'touch', isPrimary: true };
    node.dispatchEvent(new PointerEvent('pointerdown', { ...pointer, buttons: 1 }));
    node.dispatchEvent(new PointerEvent('pointerup', pointer));
    const active = document.activeElement as HTMLElement | null;
    if (
      node.isConnected &&
      node.dispatchEvent(new MouseEvent('mousedown', { ...init, buttons: 1 }))
    ) {
      const field =
        node.closest<HTMLElement>('input, textarea, select, [contenteditable=true]') ??
        (node.closest('label') as HTMLLabelElement | null)?.control;
      if (field && !field.matches(PICKERS)) field.focus();
      else if (active?.matches('input, textarea, [contenteditable=true]')) active.blur();
    }
    if (node.isConnected) node.dispatchEvent(new MouseEvent('mouseup', init));
    if (node.isConnected) node.dispatchEvent(new MouseEvent('click', init));
  };

  const setText = (
    element: HTMLInputElement | HTMLTextAreaElement | HTMLElement,
    value: string,
    data: string | null,
  ) => {
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
      const prototype =
        element instanceof HTMLInputElement
          ? HTMLInputElement.prototype
          : HTMLTextAreaElement.prototype;
      Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(element, value);
    } else element.textContent = value;
    element.dispatchEvent(
      new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data }),
    );
  };

  /** A key press with the browser's default action, which untrusted key events do not trigger themselves. */
  const pressKey = (node: Element, combination: string) => {
    const parts = combination.split('+');
    const key = parts.pop() || '+';
    const modifiers = {
      shiftKey: parts.includes('Shift'),
      ctrlKey: parts.includes('Control'),
      metaKey: parts.includes('Meta') || parts.includes('ControlOrMeta'),
      altKey: parts.includes('Alt'),
    };
    const name = key === 'Space' ? ' ' : key;
    const init = {
      bubbles: true,
      cancelable: true,
      composed: true,
      key: name,
      code: key === ' ' ? 'Space' : key.length === 1 ? `Key${key.toUpperCase()}` : key,
      ...modifiers,
    };
    const allowed = node.dispatchEvent(new KeyboardEvent('keydown', init));
    const field = node.matches('input, textarea') ? (node as HTMLInputElement) : undefined;
    const toggles = field && /^(checkbox|radio|submit|button)$/.test(field.type);
    if (allowed && name === 'Enter') {
      if (node.matches('button, a[href], summary') || field?.type === 'submit')
        (node as HTMLElement).click();
      else if (field?.matches('textarea')) setText(field, `${field.value}\n`, '\n');
      else if (field?.form) {
        const submit = field.form.querySelector<HTMLElement>('button:not([type]), [type=submit]');
        if (submit) submit.click();
        else field.form.requestSubmit();
      }
    } else if (allowed && name === 'Tab') {
      const stops = [
        ...document.querySelectorAll<HTMLElement>(
          'a[href], button, input, select, textarea, [tabindex]',
        ),
      ].filter(
        (item) =>
          item.tabIndex >= 0 &&
          !(item as HTMLButtonElement).disabled &&
          item.getClientRects().length > 0,
      );
      stops[
        (stops.indexOf(node as HTMLElement) + (modifiers.shiftKey ? -1 : 1) + stops.length) %
          stops.length
      ]?.focus();
    } else if (allowed && name === 'Backspace' && field)
      setText(field, field.value.slice(0, -1), null);
    else if (
      allowed &&
      name.length === 1 &&
      field &&
      !toggles &&
      !modifiers.ctrlKey &&
      !modifiers.metaKey
    )
      setText(field, field.value + name, name);
    node.dispatchEvent(new KeyboardEvent('keyup', init));
    if (allowed && name === ' ' && (node.matches('button') || toggles))
      (node as HTMLElement).click();
  };

  // A phone and Safari have the real internet: a tap that lands on a link away is stopped here.
  window.addEventListener(
    'click',
    (event) => {
      const link = (event.composedPath()[0] as Element).closest?.<HTMLAnchorElement>('a[href]');
      if (!link || !/^https?:/.test(link.href)) return;
      const away = new URL(link.href);
      if (away.origin === location.origin && !away.pathname.startsWith('/go/')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      console.error(`A tap on a link to another site was stopped: ${link.href}`);
    },
    true,
  );

  const operations: Record<string, (selector: string, arg: any) => Promise<object> | object> = {
    async click(selector, arg) {
      const spot = await target(one(selector), arg.attempt);
      if ('retry' in spot) return spot;
      touch(spot.point);
      return done();
    },
    async point(selector, arg) {
      const spot = await target(one(selector), arg.attempt);
      if ('retry' in spot) return spot;
      watchPress(one(selector)!);
      return done({ ...spot.point, width: innerWidth, height: innerHeight });
    },
    /** Whether the click after `point` reached its element; a page that loaded since then has no watch, so there it did. */
    async clicked(_selector, arg) {
      const watch = press;
      const until = Date.now() + arg.waitMs;
      while (watch && !watch.landed && Date.now() < until)
        await new Promise((resolve) => setTimeout(resolve, 25));
      watch?.stop();
      return done({ landed: !watch || watch.landed, elsewhere: watch?.elsewhere });
    },
    async fill(selector, arg) {
      const element = one(selector);
      const waiting = await ready(element, ['visible', 'enabled', 'editable']);
      if (waiting) return waiting;
      const field = engine.retarget(element, 'follow-label') as HTMLInputElement;
      // React watches `value` with a property on the element itself and would miss what the engine sets for dates.
      const watched = Object.getOwnPropertyDescriptor(field, 'value');
      if (watched?.configurable) delete (field as { value?: string }).value;
      let outcome: string;
      try {
        outcome = engine.fill(element, arg.value);
      } finally {
        if (watched?.configurable) Object.defineProperty(field, 'value', watched);
      }
      if (outcome !== 'needsinput') {
        field.blur();
        return done();
      }
      field.focus();
      setText(field, arg.value, arg.value);
      field.dispatchEvent(new Event('change', { bubbles: true }));
      return done();
    },
    async type(selector, arg) {
      const element = one(selector);
      const waiting = await ready(element, ['visible', 'enabled']);
      if (waiting) return waiting;
      (element as HTMLElement).focus();
      for (const character of arg.text as string)
        pressKey(document.activeElement ?? element!, character);
      return done();
    },
    async press(selector, arg) {
      const element = one(selector);
      const waiting = await ready(element, ['visible']);
      if (waiting) return waiting;
      (element as HTMLElement).focus();
      pressKey(element!, arg.key);
      return done();
    },
    pressActive(_selector, arg) {
      pressKey(document.activeElement ?? document.body, arg.key);
      return done();
    },
    async selectOption(selector, arg) {
      const element = one(selector);
      const waiting = await ready(element, ['visible', 'enabled']);
      if (waiting) return waiting;
      const chosen = engine.selectOptions(element, arg.options);
      return typeof chosen === 'string' ? again(chosen.replace('error:', '')) : done(chosen);
    },
    async setChecked(selector, arg) {
      const element = one(selector);
      if (!element) return again('element not found');
      if (engine.elementState(element, 'checked', true).matches === arg.checked) return done(true);
      const spot = await target(element, arg.attempt);
      if ('retry' in spot) return spot;
      touch(spot.point);
      return done(false);
    },
    async files(selector, arg) {
      const element = one(selector);
      if (!element) return again('element not found');
      const problem = engine.setInputFiles(engine.retarget(element, 'follow-label'), arg.files);
      if (problem) throw new Error(problem);
      return done();
    },
    state(selector, arg) {
      const element = one(selector);
      if (!element) return arg.wait ? again('element not found') : done(arg.state === 'hidden');
      return done(engine.elementState(element, arg.state, true).matches);
    },
    waitState(selector, arg) {
      const element = one(selector);
      const visible = Boolean(element) && engine.elementState(element, 'visible', true).matches;
      const reached = { attached: Boolean(element), detached: !element, visible, hidden: !visible }[
        arg.state as 'attached'
      ];
      return reached ? done() : again(`element is not ${arg.state}`);
    },
    count: (selector) => done(all(selector).length),
    read(selector, arg) {
      const element = one(selector);
      if (!element) return again('element not found');
      if (arg.what === 'attribute') return done(element.getAttribute(arg.name));
      if (arg.what === 'box') {
        const { x, y, width, height } = element.getBoundingClientRect();
        return done({ x, y, width, height });
      }
      const source = arg.what === 'value' ? engine.retarget(element, 'follow-label') : element;
      return done(source[arg.what]);
    },
    readAll: (selector, arg) => done(all(selector).map((element: any) => element[arg.what])),
    scroll(selector) {
      const element = one(selector);
      if (!element) return again('element not found');
      element.scrollIntoView({ block: 'center', behavior: 'instant' });
      return done();
    },
    async expect(selector, options) {
      const { expression, isNot } = options;
      const lists = expression === 'to.have.count' || expression.endsWith('.array');
      const page = expression === 'to.have.url' || expression === 'to.have.title';
      const elements = selector ? all(selector) : [];
      if (!lists && !page) {
        if (elements.length > 1)
          throw engine.strictModeViolationError(engine.parseSelector(selector), elements);
        if (!elements.length) {
          if (!isNot && (expression === 'to.be.hidden' || expression === 'to.be.detached'))
            return done({ matches: true });
          if (
            isNot &&
            ['to.be.visible', 'to.be.attached', 'to.be.in.viewport'].includes(expression)
          )
            return done({ matches: false });
          return done({ matches: isNot, received: { value: '<element(s) not found>' } });
        }
      }
      const result = await engine.expect(
        elements[0] ?? document.documentElement,
        options,
        elements,
        true,
      );
      return done({
        matches: result.matches,
        received: result.received && { value: result.received.value },
      });
    },
  };

  let last: { call?: string; reply: Promise<object> } | undefined;
  const carryOut = async (operation: string, selector: string, arg: any): Promise<object> => {
    try {
      return await operations[operation]!(selector, arg);
    } catch (error) {
      return { error: (error as Error)?.message ?? String(error) };
    }
  };

  return {
    one,
    /** A call asked again under the same `call` id, because its reply got lost, is not carried out twice. */
    async run(operation: string, selector: string, arg: any): Promise<string> {
      let reply: object | undefined =
        arg?.call && arg.call === last?.call ? await last!.reply : undefined;
      if (!reply || 'retry' in reply) {
        const running = carryOut(operation, selector, arg);
        if (arg?.call) last = { call: arg.call, reply: running };
        reply = await running;
      }
      return JSON.stringify({ url: location.href, ...reply });
    },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Name of the page global that holds the agent; it disappears with every page load. */
export const AGENT = '__journeyAgent';

/** The script that installs the agent in a page. */
export function agentScript(): string {
  cached ??= `(() => {
    const module = {};
    ${engineSource()}
    const engine = new (module.exports.InjectedScript())(globalThis, ${JSON.stringify({
      isUnderTest: false,
      sdkLanguage: 'javascript',
      frameSeq: 0,
      testIdAttributeName: 'data-testid',
      stableRafCount: 1,
      browserName: 'webkit',
      shouldPrependErrorPrefix: false,
      isUtilityWorld: false,
      customEngines: [],
    })});
    Object.defineProperty(window, ${JSON.stringify(AGENT)}, { value: (${createAgent.toString()})(engine), configurable: true });
    return true;
  })()`;
  return cached;
}
