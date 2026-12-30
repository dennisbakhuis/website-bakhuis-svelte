import type { Locator, Page } from '@playwright/test';
import type { Lane } from '../types.ts';
import { ownerApi } from './device/session.ts';
import type { Device, Point, Target } from './device/types.ts';
import { expect } from './journey.ts';

/**
 * What the journeys of the map editor and the overlay editor share: the frame on the screen, a
 * place on the map in metres, and what is stored, asked beside the browser.
 */

export interface Station extends Point {
  [field: string]: unknown;
  id: string;
  type: string;
  label: string;
  depth: number | null;
}
export interface Shape {
  [field: string]: unknown;
  id: string;
  kind: string;
  points: Point[];
}
export interface StoredMap {
  [field: string]: unknown;
  id: string;
  revision: number;
  title: string;
  kind: string;
  north: number;
  nodes: Station[];
  edges: { [field: string]: unknown; from: string; to: string }[];
  areas: Shape[];
  lines: Shape[];
  underlay: { scale: number; dx: number; dy: number } | null;
}
export interface OverlayPoint extends Point {
  [field: string]: unknown;
  node?: string;
  edge?: [string, string];
  on?: string[];
}
export interface Overlay {
  [field: string]: unknown;
  map_id: string;
  revision: number;
  parts?: { [field: string]: unknown; id: string; points: OverlayPoint[]; closed?: boolean }[];
  turned?: { part: string; point: number } | null;
  pins: { [field: string]: unknown; id: string; x: number; y: number; note: string }[];
}
export interface Dive {
  [field: string]: unknown;
  number: number;
  map_annotation: Overlay | null;
  people?: { id: string }[];
}

// ── What is stored ──

export function admin(lane: Lane) {
  async function api<T>(method: string, at: string, body?: unknown): Promise<T> {
    const { status, json } = await ownerApi(lane, method, `/api/v1/admin/${at}`, body);
    if (status >= 300) throw new Error(`${method} ${at}: ${status} ${JSON.stringify(json)}`);
    return json as T;
  }
  const mapsOf = async (site: string): Promise<StoredMap[]> => {
    const { maps } = await api<{ maps: { drawn?: StoredMap | null }[] }>('GET', `sites/${site}`);
    return maps.flatMap((map) => map.drawn ?? []);
  };
  return {
    api,
    mapsOf,
    /** The one map that was added since `before`. */
    async newestMap(site: string, before: StoredMap[]): Promise<StoredMap> {
      const added = (await mapsOf(site)).filter((map) => !before.some((old) => old.id === map.id));
      expect(added).toHaveLength(1);
      return added[0]!;
    },
    async map(site: string, id: string): Promise<StoredMap> {
      return (await mapsOf(site)).find((map) => map.id === id)!;
    },
    makeMap: (site: string, title: string, data: object) =>
      api<StoredMap>('POST', `sites/${site}/maps`, {
        data: {
          version: 3,
          kind: 'stickmap',
          north: 0,
          nodes: [],
          edges: [],
          areas: [],
          lines: [],
          notes: '',
          origin: null,
          underlay: null,
          title,
          ...data,
        },
        note: 'Made for a journey',
      }),
    dive: (number: number) => api<Dive>('GET', `dives/${number}`),
    async setOverlay(number: number, annotation: Overlay | null): Promise<void> {
      const stored = await api<Dive>('GET', `dives/${number}`);
      await api('PUT', `dives/${number}`, {
        ...stored,
        people_ids: stored.people_ids ?? stored.people?.map((person) => person.id) ?? [],
        map_annotation: annotation,
      });
    },
  };
}

// ── The frame both editors share ──

export type EditorName = 'Map editor' | 'Overlay editor';

export function editorOf(page: Page, label: EditorName) {
  const frame = page.locator(`dialog.map-frame[aria-label="${label}"]`);
  const art = frame.locator('svg.sitemap');

  /** Where a place of the map is in the drawing now, in points from its top left corner. */
  async function spot(x: number, y: number): Promise<Point> {
    const found = await art.evaluate(
      (svg: SVGSVGElement, [x, y]: [number, number]) => {
        const matrix = (svg.querySelector('g.view') as SVGGElement).getScreenCTM()!;
        const at = new DOMPoint(x, y).matrixTransform(matrix);
        const box = svg.getBoundingClientRect();
        const top = document.elementFromPoint(at.x, at.y);
        return {
          x: at.x - box.x,
          y: at.y - box.y,
          covered: svg.contains(top) ? '' : (top?.outerHTML.slice(0, 120) ?? 'off the screen'),
        };
      },
      [x, y] as [number, number],
    );
    expect(found.covered, `the place ${x}, ${y} of the map can be reached`).toBe('');
    return { x: found.x, y: found.y };
  }

  const button = (name: string | RegExp): Locator =>
    frame.getByRole('button', typeof name === 'string' ? { name, exact: true } : { name });
  return {
    frame,
    art,
    button,
    spot,
    /** A place on the map, in metres; `beside` moves the hand by so many points. */
    async on(x: number, y: number, beside: Point = { x: 0, y: 0 }): Promise<Target> {
      const at = await spot(x, y);
      return { in: art, at: { x: at.x + beside.x, y: at.y + beside.y } };
    },
    /** The middle of a station or object, where a hand points: the drawing itself takes the tap. */
    async node(id: string): Promise<Target> {
      const at = await frame.locator(`.node[data-id="${id}"]`).evaluate((node: Element) => {
        const box = node.closest('svg')!.getBoundingClientRect();
        const { e, f } = (node as SVGGElement).getScreenCTM()!;
        return { x: e - box.x, y: f - box.y };
      });
      return { in: art, at };
    },
    /** A spot of the drawing, in points from its top left corner. */
    at: (x: number, y: number): Target => ({ in: art, at: { x, y } }),
    tool: (name: string): Locator => frame.locator('.tool').filter({ hasText: name }),
    station: (id: string): Locator => frame.locator(`.node[data-id="${id}"]`),
    field: (name: string): Locator => frame.getByLabel(name, { exact: true }),
    hint: frame.locator('.said').first(),
    status: frame.locator('.bar [role="status"]'),
    async saved(): Promise<void> {
      await expect(frame.locator('.bar [role="status"]')).toHaveText('Saved', { timeout: 15_000 });
    },
  };
}
export type Editor = ReturnType<typeof editorOf>;

// ── To the editor ──

/** Signed in, with nothing that an earlier journey left in the browser. */
export async function begin(device: Device): Promise<void> {
  // A click on something that is not there fails soon, instead of at the end of the test.
  if (!device.phone) device.page.setDefaultTimeout(8_000);
  await device.signIn();
  await device.page.goto('/admin');
  await device.page.evaluate(() => localStorage.clear());
}

/** The maps page of a site, and one of its maps in the editor. */
export async function openMap(device: Device, site: string, title?: string): Promise<Editor> {
  await begin(device);
  await device.page.goto(`/admin/sites/${site}/maps`);
  await expect(device.page.getByRole('heading', { name: 'Drawn maps' })).toBeVisible();
  const editor = editorOf(device.page, 'Map editor');
  if (title !== undefined) {
    await device.hand.tap(device.page.getByRole('button', { name: `Edit ${title}`, exact: true }));
    await expect(editor.art).toBeVisible();
  }
  return editor;
}

/** The overlay editor of a dive, on its own page. */
export async function openOverlay(device: Device, number: number): Promise<Editor> {
  await begin(device);
  await device.page.goto(`/admin/dives/${number}/map`);
  const editor = editorOf(device.page, 'Overlay editor');
  await expect(editor.frame).toBeVisible();
  return editor;
}

// ── The phone ──

/**
 * Every control of the frame is at least 44 x 44 and on the screen. What lies in a sheet or a
 * sideways strip is scrolled to, so there only the size counts.
 *
 * `typingOnItsSide`: the phone lies on its side with the keyboard open. Safari then leaves 41 px,
 * or 37 px when the keyboard was last used upright. Dennis accepted both (28 December 2026) for
 * the note being typed; no other field is let through here. It holds only when the screen has no
 * 44 px left, and the field must then fill all there is.
 */
export async function comfortable(editor: Editor, { typingOnItsSide = false } = {}): Promise<void> {
  const wrong = await editor.frame.evaluate((dialog: Element, typingOnItsSide: boolean) => {
    const view = window.visualViewport!;
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0';
    dialog.append(probe);
    const top = view.offsetTop + probe.getBoundingClientRect().top;
    probe.remove();
    const found: string[] = [];
    const controls = 'button, a, select, textarea, input:not([type=file])';
    const scrolled = (element: Element) => {
      for (let at = element.parentElement; at && at !== dialog; at = at.parentElement) {
        const style = getComputedStyle(at);
        if (/auto|scroll/.test(`${style.overflowX} ${style.overflowY}`)) return true;
      }
      return false;
    };
    for (const control of dialog.querySelectorAll(controls)) {
      // A field is as large as its label, which takes the tap for it.
      const box = (control.closest('label') ?? control).getBoundingClientRect();
      if (!box.width) continue;
      const name =
        control.getAttribute('aria-label') ?? control.textContent?.trim() ?? control.tagName;
      const noRoom =
        typingOnItsSide &&
        control === document.activeElement &&
        /Text$/.test(control.closest('label')?.textContent?.trim() ?? '') &&
        view.height < 43.5;
      const least = noRoom ? Math.max(36.5, view.height - 1) : 43.5;
      if (box.width < 43.5 || box.height < least)
        found.push(`${name} is ${Math.round(box.width)} x ${Math.round(box.height)}`);
      if (scrolled(control)) continue;
      if (
        box.top < top - 1 ||
        box.bottom > top + view.height + 1 ||
        box.left < -1 ||
        box.right > view.width + 1
      )
        found.push(`${name} is off the screen`);
    }
    return found;
  }, typingOnItsSide);
  // Soft for the note on its side, so that what comes after it is still proven.
  (typingOnItsSide ? expect.soft : expect)(wrong).toEqual([]);
}

// ── A saved map, straight to its drawing ──

/** A saved map in the editor by its own address, so that no list has to be scrolled first. */
export async function editMap(device: Device, site: string, id: string): Promise<Editor> {
  await begin(device);
  await device.page.goto(`/admin/sites/${site}/maps?edit=${id}`);
  const editor = editorOf(device.page, 'Map editor');
  await expect(editor.art).toBeVisible({ timeout: 20_000 });
  await expect(editor.status).toHaveText('Saved');
  return editor;
}

/** Where a place of the map is drawn, also when something lies over it or it is out of view. */
export async function placeOf(editor: Editor, x: number, y: number): Promise<Point> {
  return editor.art.evaluate(
    (svg: SVGSVGElement, [x, y]: [number, number]) => {
      const matrix = (svg.querySelector('g.view') as SVGGElement).getScreenCTM()!;
      const at = new DOMPoint(x, y).matrixTransform(matrix);
      const box = svg.getBoundingClientRect();
      return { x: at.x - box.x, y: at.y - box.y };
    },
    [x, y] as [number, number],
  );
}

/** "Save" on the phone, Cmd+S on the Mac, and wait until it says so. */
export async function keep(device: Device, editor: Editor): Promise<void> {
  if (device.phone) await device.hand.tap(editor.button('Save'));
  else await device.hand.press('ControlOrMeta+s');
  await editor.saved();
}

// ── Getting to what is out of view ──

/**
 * Swipe until the target is on the screen and clear of the bars, in the page or in the panel that
 * holds it. Each swipe counts, as it does for a diver; on the Mac a click scrolls by itself.
 */
export async function reach(device: Device, target: Locator): Promise<void> {
  if (!device.phone) return;
  const top = () => target.evaluate((element: Element) => element.getBoundingClientRect().top);
  for (let swipe = 0; swipe < 14; swipe += 1) {
    for (let last = NaN, now = await top(); now !== last; now = await top()) {
      last = now;
      await device.page.waitForTimeout(120);
    }
    const found = await target.evaluate((element: Element) => {
      const box = element.getBoundingClientRect();
      let panel = element.parentElement;
      while (panel && panel !== document.body && panel !== document.documentElement) {
        const scrolls = /auto|scroll/.test(getComputedStyle(panel).overflowY);
        if (scrolls && panel.scrollHeight > panel.clientHeight + 1) break;
        panel = panel.parentElement;
      }
      const held = panel && panel !== document.body && panel !== document.documentElement;
      const area = held ? panel!.getBoundingClientRect() : null;
      const bars = [...document.querySelectorAll('header')]
        .filter((bar) => ['sticky', 'fixed'].includes(getComputedStyle(bar).position))
        .map((bar) => bar.getBoundingClientRect())
        .filter((bar) => bar.top <= 0 && bar.bottom < innerHeight / 2);
      const save = document.querySelector('.save-bar')?.getBoundingClientRect();
      const upper = area ? area.top : Math.max(0, ...bars.map((bar) => bar.bottom));
      const lower = Math.min(
        window.visualViewport!.height,
        area ? area.bottom : (save?.top ?? Infinity),
      );
      const gap =
        box.bottom > lower - 4
          ? box.bottom - lower + 60
          : box.top < upper + 4
            ? box.top - upper - 60
            : 0;
      // At its end a list gives no further, and what is on the screen can be tapped there.
      const rest = held
        ? gap < 0
          ? -panel!.scrollTop
          : panel!.scrollHeight - panel!.clientHeight - panel!.scrollTop
        : gap;
      const seen = box.top >= upper && box.bottom <= lower;
      if (seen && Math.abs(rest) < 1) return { gap: 0, panel: null };
      return { gap, panel: area && { x: area.x + area.width / 2, y: area.y, h: area.height } };
    });
    if (!found.gap) return;
    const by = Math.abs(found.gap) < 60 ? Math.sign(found.gap) * 60 : found.gap;
    if (!found.panel) {
      await device.hand.scroll(by);
      continue;
    }
    const { x, y, h } = found.panel;
    const run = Math.min(Math.abs(by), h - 40) * Math.sign(by);
    const middle = y + h / 2;
    await device.hand.drag({ x, y: middle + run / 2 }, { x, y: middle - run / 2 });
    await device.page.waitForTimeout(400);
  }
}
