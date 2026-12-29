import { spawnSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { companionSocket } from './companion.ts';

const IDB = '/opt/homebrew/bin/idb';

/**
 * The simulator's native UI through idb: the home screen, SpringBoard alerts
 * and notification banners, found by accessibility label. The page itself is
 * driven through the WebKit inspector instead (inspector.ts).
 */

export interface UiNode {
  AXLabel?: string | null;
  AXValue?: string | null;
  type?: string;
  frame?: { x: number; y: number; width: number; height: number };
}

/** iOS ignores an instantaneous idb swipe and reads it as a tap on whatever icon is under it. */
const SWIPE_SECONDS = '0.5';

export class HomeScreen {
  readonly udid: string;

  constructor(udid: string) {
    this.udid = udid;
  }

  idb(args: string[]): string {
    const result = spawnSync('idb', [...args, '--udid', this.udid], {
      encoding: 'utf8',
      timeout: 30_000,
    });
    if (result.status !== 0)
      throw new Error(
        `idb ${args.slice(0, 2).join(' ')} failed: ${result.stderr.trim() || result.stdout.trim()}`,
      );
    return result.stdout;
  }

  describeAll(): UiNode[] {
    return JSON.parse(this.idb(['ui', 'describe-all', '--json'])) as UiNode[];
  }

  screenSize(): { width: number; height: number } {
    const root = this.describeAll().find((node) => node.type === 'Application' && node.frame);
    return { width: root?.frame?.width ?? 402, height: root?.frame?.height ?? 874 };
  }

  /** One finger along all points; the command line of idb draws straight swipes only. */
  stroke(points: [number, number][]): void {
    const python = readFileSync(realpathSync(IDB), 'utf8').split('\n')[0]!.slice(2);
    const done = spawnSync(
      python,
      [
        path.join(import.meta.dirname, 'stroke.py'),
        companionSocket(this.udid),
        JSON.stringify(points),
      ],
      { encoding: 'utf8', timeout: 30_000 },
    );
    if (done.status !== 0) throw new Error(`the stroke failed: ${done.stderr.trim()}`);
  }

  tapPoint(x: number, y: number): void {
    this.idb(['ui', 'tap', String(Math.round(x)), String(Math.round(y))]);
  }

  tapNode(node: UiNode): void {
    const frame = node.frame!;
    this.tapPoint(frame.x + frame.width / 2, frame.y + frame.height / 2);
  }

  findLabel(label: string | RegExp): UiNode | undefined {
    const matches = (value: string | null | undefined) =>
      Boolean(value) && (typeof label === 'string' ? value === label : label.test(value!));
    return this.describeAll().find((node) => matches(node.AXLabel) && node.frame);
  }

  async waitForLabel(
    label: string | RegExp,
    timeoutMs: number,
    pollMs = 1_000,
  ): Promise<UiNode | undefined> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const node = this.findLabel(label);
      if (node) return node;
      if (Date.now() > deadline) return undefined;
      await sleep(pollMs);
    }
  }

  swipeLeft(): void {
    const { width, height } = this.screenSize();
    this.idb([
      'ui',
      'swipe',
      String(Math.round(width * 0.85)),
      String(Math.round(height * 0.5)),
      String(Math.round(width * 0.15)),
      String(Math.round(height * 0.5)),
      '--duration',
      SWIPE_SECONDS,
    ]);
  }

  swipeRight(): void {
    const { width, height } = this.screenSize();
    this.idb([
      'ui',
      'swipe',
      String(Math.round(width * 0.15)),
      String(Math.round(height * 0.5)),
      String(Math.round(width * 0.85)),
      String(Math.round(height * 0.5)),
      '--duration',
      SWIPE_SECONDS,
    ]);
  }

  goHome(): void {
    this.idb(['ui', 'button', 'HOME']);
  }

  /**
   * After Safari was closed and opened a few times, `describe-all` can keep
   * answering with an empty Safari, whatever is on the screen. Restarting the
   * simulator's home screen process repairs it. Returns whether that was needed;
   * the simulator then shows its home screen.
   */
  async repairLabels(): Promise<boolean> {
    const listsElements = (): boolean => {
      try {
        return this.describeAll().length > 1;
      } catch {
        // idb gives an error while the home screen starts, and on a simulator's first start
        return false;
      }
    };
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (listsElements()) return false;
      await sleep(1_000);
    }
    spawnSync(
      'xcrun',
      [
        'simctl',
        'spawn',
        this.udid,
        'launchctl',
        'kickstart',
        '-k',
        'user/foreground/com.apple.SpringBoard',
      ],
      { encoding: 'utf8', timeout: 30_000 },
    );
    const deadline = Date.now() + 40_000;
    while (Date.now() < deadline) {
      await sleep(3_000);
      try {
        this.goHome();
      } catch {
        continue;
      }
      if (listsElements()) return true;
    }
    throw new Error(
      'the simulator lists no elements on its screen, also after restarting its home screen; restart the simulator',
    );
  }
}
