import type { Locator, Page } from '@playwright/test';
import type { Lane } from '../../types.ts';

export interface Point {
  x: number;
  y: number;
}

/** An element, optionally a spot inside it (from its top left corner), or a point of the page's viewport. */
export type Target = Locator | { in: Locator; at: Point } | Point;

/**
 * Input as a hand gives it: real touches on the iPhone, the mouse in Chrome. Every call counts as
 * one action (docs/flows/07-editors.md, "How actions are counted").
 */
export interface Hand {
  /** `shift` on the Mac: one more thing for the selection. */
  tap(target: Target, options?: { shift?: boolean }): Promise<void>;
  /** Press and hold for `ms`, 700 by default. */
  hold(target: Target, ms?: number): Promise<void>;
  drag(from: Target, to: Target): Promise<void>;
  /** One stroke through all points, as a hand draws. */
  stroke(points: Point[]): Promise<void>;
  /** Press one key, for example `ControlOrMeta+z`: one action. The Mac only. */
  press(key: string): Promise<void>;
  /** Point at something without pressing: no action. The Mac only. */
  hover(target: Target): Promise<void>;
  /** Two fingers on the trackpad, or the wheel; with `zoom` as a trackpad pinch. The Mac only. */
  wheel(at: Target, by: { dx?: number; dy?: number; zoom?: boolean }): Promise<void>;
  /** Swipe the page up or down by `dy` points: positive scrolls down. */
  scroll(dy: number): Promise<void>;
  pinch(at: Target, scale: number): Promise<void>;
  /** Tap the field and type; replaces what was there. Two actions, as the docs count them. */
  type(field: Locator, text: string): Promise<void>;
  /** Type in the field that already has the keyboard: one action, also with Return (\n) at its end. */
  typeOn(text: string): Promise<void>;
  /** Put the keyboard away with its own button: one action. */
  done(): Promise<void>;
  /** Pick from a select: two actions. */
  pick(select: Locator, value: string | { label: string } | { index: number }): Promise<void>;
}

/** The browser a lane drives: one page, one user at a time. */
export interface Device {
  readonly lane: Lane;
  readonly page: Page;
  readonly hand: Hand;
  /** Whether the hand is a finger on a small screen. */
  readonly phone: boolean;
  /** Browser, version and device, for the report. */
  readonly description: string;
  /** Sign the owner in through the mailed link, or keep the session of this lane. */
  signIn(): Promise<void>;
  /** A visitor: no cookies, no storage. The lane's session is kept for the next `signIn`. */
  signedOut(): Promise<void>;
  upload(input: Locator, files: string[]): Promise<void>;
  screenshot(file: string): Promise<void>;
  rotate(to: 'portrait' | 'landscape'): Promise<void>;
  /** Cut or restore the connection between the browser and the stack. */
  offline(off: boolean): Promise<void>;
  close(): Promise<void>;
}
