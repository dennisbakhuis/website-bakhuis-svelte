import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

/**
 * WebKit inspector for the iOS Simulator through ios_webkit_debug_proxy:
 * list pages (Safari tabs and installed home-screen apps), evaluate JS and
 * record the console. The proxy needs the simulator's webinspectord socket,
 * whose path changes on every boot.
 */

export interface InspectorPage {
  title: string;
  url: string;
  webSocketDebuggerUrl: string;
}

export interface ConsoleEntry {
  at: string;
  level: string;
  text: string;
  source?: string;
}

export interface RecordedConsole {
  entries: ConsoleEntry[];
  exceptions: string[];
  navigations: string[];
}

const PORT_RANGE = 'null:9240,:9241-9341';
let proxy: ChildProcess | undefined;
let proxyPort = 9222;

/**
 * Path of a simulator's inspector unix socket, or undefined when none is found.
 * Each booted simulator has its own socket, owned by its `launchd_sim`; with a
 * UDID the socket of that simulator is picked, otherwise the first one.
 */
export function inspectorSocket(udid?: string): string | undefined {
  const lsof = spawnSync('sh', ['-c', 'lsof -U 2>/dev/null | grep webinspectord_sim'], {
    encoding: 'utf8',
  }).stdout;
  const sockets = lsof
    .split('\n')
    .map((line) => ({
      pid: line.trim().split(/\s+/)[1],
      path: line.match(/\/[^ ]*webinspectord_sim\.socket/)?.[0],
    }))
    .filter((entry): entry is { pid: string; path: string } => Boolean(entry.pid && entry.path));
  if (!udid) return sockets[0]?.path;
  const owner = (pid: string) =>
    spawnSync('ps', ['-o', 'command=', '-p', pid], { encoding: 'utf8' }).stdout;
  return sockets.find((entry) => owner(entry.pid).includes(udid))?.path;
}

async function listing(port: number): Promise<InspectorPage[] | undefined> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/json`, {
      signal: AbortSignal.timeout(2_000),
    });
    return (await response.json()) as InspectorPage[];
  } catch {
    return undefined;
  }
}

/** Start the proxy against a booted simulator (the given UDID, else the first one found). */
export async function startInspector(port = 9222, udid?: string): Promise<void> {
  proxyPort = port;
  if (proxy && !proxy.killed) stopInspector();
  const socket = inspectorSocket(udid);
  if (!socket)
    throw new Error(
      'no simulator inspector socket (webinspectord_sim): boot a simulator and open Safari or a web app first',
    );
  proxy = spawn('ios_webkit_debug_proxy', ['-s', `unix:${socket}`, '-c', PORT_RANGE], {
    stdio: 'ignore',
  });
  proxy.on('error', (error) => console.error(`ios_webkit_debug_proxy: ${error.message}`));
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await sleep(500);
    if (await listing(port)) return;
  }
  stopInspector();
  throw new Error(`ios_webkit_debug_proxy did not answer on port ${port}`);
}

export function stopInspector(): void {
  proxy?.kill();
  proxy = undefined;
}

/** Inspectable pages; the proxy lists a page only once the app has loaded it. */
export async function listPages(): Promise<InspectorPage[]> {
  const pages = await listing(proxyPort);
  if (!pages) throw new Error('the inspector proxy is not running (startInspector first)');
  return pages.filter((page) => page.webSocketDebuggerUrl);
}

export async function findPage(urlPart: string, timeoutMs = 20_000): Promise<InspectorPage> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const page = (await listPages()).filter((candidate) => candidate.url.includes(urlPart)).at(-1);
    if (page) return page;
    if (Date.now() > deadline) throw new Error(`no inspectable page matching "${urlPart}"`);
    await sleep(1_000);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose = any;
type Message = {
  id?: number;
  method?: string;
  params?: Record<string, Loose>;
  result?: Loose;
  error?: Loose;
};

/** One inspector session on a page; commands are wrapped in Target.sendMessageToTarget. */
export class PageSession {
  private socket!: WebSocket;
  private targetId: string | undefined;
  private id = 0;
  private evaluations = 0;
  private pending = new Map<number, (message: Message) => void>();
  private listeners: ((message: Message) => void)[] = [];

  static async attach(page: InspectorPage): Promise<PageSession> {
    const session = new PageSession();
    session.socket = new WebSocket(page.webSocketDebuggerUrl);
    session.socket.onmessage = (event) =>
      session.receive(JSON.parse(String(event.data)) as Message);
    await new Promise<void>((resolve, reject) => {
      session.socket.onopen = () => resolve();
      session.socket.onerror = () => reject(new Error('inspector socket failed to open'));
    });
    await sleep(500);
    return session;
  }

  private receive(message: Message): void {
    if (message.method === 'Target.targetCreated') {
      this.targetId ??= message.params?.targetInfo?.targetId;
      return;
    }
    if (message.method === 'Target.didCommitProvisionalTarget')
      this.targetId = message.params?.newTargetId;
    if (message.method === 'Target.dispatchMessageFromTarget') {
      this.dispatch(JSON.parse(message.params!.message) as Message);
      return;
    }
    this.dispatch(message);
  }

  private dispatch(message: Message): void {
    if (message.id !== undefined && this.pending.has(message.id)) {
      this.pending.get(message.id)!(message);
      this.pending.delete(message.id);
      return;
    }
    for (const listener of this.listeners) listener(message);
  }

  send(method: string, params: Record<string, unknown> = {}, timeoutMs = 10_000): Promise<Message> {
    const inner = { id: ++this.id, method, params };
    const outer = this.targetId
      ? {
          id: ++this.id,
          method: 'Target.sendMessageToTarget',
          params: { targetId: this.targetId, message: JSON.stringify(inner) },
        }
      : inner;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error(`inspector command ${method} timed out`)),
        timeoutMs,
      );
      this.pending.set(inner.id, (message) => {
        clearTimeout(timer);
        resolve(message);
      });
      this.socket.send(JSON.stringify(outer));
    });
  }

  /** Evaluate a synchronous expression and return its value; for promises use `evaluateAsync`. */
  async evaluate<T = unknown>(expression: string): Promise<T> {
    const response = await this.send('Runtime.evaluate', { expression, returnByValue: true });
    const result = response.result?.result;
    if (response.result?.wasThrown)
      throw new Error(`evaluate threw: ${result?.description ?? JSON.stringify(result)}`);
    return result?.value as T;
  }

  /**
   * Evaluate an expression that yields a promise and return what it resolves to.
   * No user gesture is emulated: with one, focusing a date field or a select
   * opens the native picker, and the page then stops answering.
   */
  async evaluateAsync<T = unknown>(expression: string, timeoutMs = 15_000): Promise<T> {
    // A group of its own: calls overlap, and releasing a shared group drops the promise another call still waits for.
    const objectGroup = `journey-${(this.evaluations += 1)}`;
    const started = await this.send('Runtime.evaluate', { expression, objectGroup }, timeoutMs);
    const handle = started.result?.result;
    if (started.error || started.result?.wasThrown)
      throw new Error(
        `evaluate threw: ${handle?.description ?? JSON.stringify(started.error ?? handle)}`,
      );
    if (!handle?.objectId) return handle?.value as T;
    const settled = await this.send(
      'Runtime.awaitPromise',
      { promiseObjectId: handle.objectId, returnByValue: true },
      timeoutMs,
    );
    void this.send('Runtime.releaseObjectGroup', { objectGroup }).catch(() => undefined);
    const result = settled.result?.result;
    if (settled.error || settled.result?.wasThrown)
      throw new Error(
        `promise rejected: ${result?.description ?? JSON.stringify(settled.error ?? result)}`,
      );
    return result?.value as T;
  }

  /** Call `listener` with every protocol event of this page. */
  onEvent(listener: (method: string, params: Record<string, Loose>) => void): void {
    this.listeners.push((message) => {
      if (message.method) listener(message.method, message.params ?? {});
    });
  }

  get isOpen(): boolean {
    return this.socket.readyState === WebSocket.OPEN;
  }

  async waitFor<T>(
    expression: string,
    accept: (value: T) => boolean,
    timeoutMs = 20_000,
  ): Promise<T> {
    const deadline = Date.now() + timeoutMs;
    let last: T | undefined;
    for (;;) {
      last = await this.evaluate<T>(expression).catch(() => undefined);
      if (last !== undefined && accept(last)) return last;
      if (Date.now() > deadline)
        throw new Error(
          `condition not met in ${timeoutMs} ms (last value: ${JSON.stringify(last)})`,
        );
      await sleep(500);
    }
  }

  /** Record console output, exceptions and navigations for `seconds`. */
  async recordConsole(seconds: number): Promise<RecordedConsole> {
    const recorded = await this.startRecording();
    await sleep(seconds * 1000);
    return recorded.stop();
  }

  /** Begin recording; `stop()` returns what was captured. Survives page reloads inside one session. */
  async startRecording(): Promise<{ stop: () => RecordedConsole }> {
    const out: RecordedConsole = { entries: [], exceptions: [], navigations: [] };
    const listener = (message: Message) => {
      const params = message.params ?? {};
      if (message.method === 'Console.messageAdded') {
        const entry = params.message;
        out.entries.push({
          at: new Date().toISOString(),
          level: entry.level,
          text: String(entry.text ?? '').slice(0, 500),
          source: entry.url ? `${String(entry.url).split('/').pop()}:${entry.line}` : undefined,
        });
      } else if (message.method === 'Runtime.exceptionThrown')
        out.exceptions.push(JSON.stringify(params).slice(0, 500));
      else if (message.method === 'Page.frameNavigated')
        out.navigations.push(String(params.frame?.url ?? ''));
    };
    this.listeners.push(listener);
    await this.send('Console.enable');
    await this.send('Runtime.enable');
    await this.send('Page.enable').catch(() => undefined);
    return {
      stop: () => {
        this.listeners = this.listeners.filter((item) => item !== listener);
        return out;
      },
    };
  }

  close(): void {
    this.socket.close();
  }
}

/* A crashed run must not leave its proxy behind. */
process.once('exit', stopInspector);
