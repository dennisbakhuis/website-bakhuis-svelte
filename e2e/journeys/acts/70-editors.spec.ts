import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { journeyIphone, simctl } from '../ios/simulator.ts';
import { countAction } from '../support/actions.ts';
import type { Device } from '../support/device/types.ts';
import {
  admin,
  begin,
  comfortable,
  editorOf,
  type Editor,
  type Station,
  type StoredMap,
} from '../support/editor.ts';
import { expect, lane, test, type Journey } from '../support/journey.ts';

/**
 * The two editors, one test per task of docs/flows/EDITORS.md, with a real hand in each lane.
 * `journey.count` holds the shortest path; docs/flows/07-editors.md lists its steps. The maps
 * made here are named J70 or are removed again.
 */

const api = admin(lane);
const POOL = 'nld-zwembad';
const CAVE = 'fra-cabouy';
const TOWER = 'nld-diveworld';
const LARGE = 'mex-fenomeno';
const COMMONS = 'egy-shaab-samadai';

// ── What is stored ──

/** Take away what an earlier run left on a site, with the drawing of the dive on it. */
async function removeLeftovers(site: string, titles: RegExp, dive?: number): Promise<void> {
  if (dive !== undefined) await api.setOverlay(dive, null);
  for (const map of await api.mapsOf(site))
    if (titles.test(map.title)) await api.api('DELETE', `maps/${map.id}`);
}

/** Run with what is on the site now, and remove every map that was added. */
async function removingNewMaps(
  site: string,
  run: (before: StoredMap[]) => Promise<void>,
): Promise<void> {
  const before = await api.mapsOf(site);
  try {
    await run(before);
  } finally {
    for (const map of await api.mapsOf(site))
      if (!before.some((old) => old.id === map.id))
        await api.api('DELETE', `maps/${map.id}`).catch(() => undefined);
  }
}

/** A cave line of eight stations with a side passage, 20 m apart. */
const caveLine = (site: string, title: string) =>
  api.makeMap(site, title, {
    nodes: [0, 1, 2, 3, 4, 5, 6, 7].map((at) => ({
      id: `n${at + 1}`,
      x: at * 20,
      y: at % 2 ? 15 : 0,
      type: at ? 'station' : 'entrance',
      depth: 3 + at,
    })),
    edges: [1, 2, 3, 4, 5, 6, 7].map((at) => ({ from: `n${at}`, to: `n${at + 1}` })),
  });

/** The stations along the line from the entrance, nearest first. */
function wayIn(map: StoredMap, steps: number): Station[] {
  const node = (id: string) => map.nodes.find((item) => item.id === id)!;
  const way = [map.nodes.find((item) => item.type === 'entrance' || item.type === 'entry')!];
  while (way.length <= steps) {
    const at = way.at(-1)!;
    const next = map.edges
      .filter((edge) => edge.from === at.id || edge.to === at.id)
      .map((edge) => node(edge.from === at.id ? edge.to : edge.from))
      .find((item) => !way.includes(item));
    if (!next) break;
    way.push(next);
  }
  return way.slice(1);
}

const caveOfDives = async (): Promise<StoredMap> =>
  (await api.mapsOf(CAVE)).find((map) => map.title === 'Cabouy sump 1')!;

/** What is stored of a drawing, with the fields of the old format beside the parts. */
const drawingOf = async (number: number) =>
  (await api.dive(number)).map_annotation as unknown as {
    map_id: string;
    revision: number;
    route: { from: string; to: string }[];
    turn: string | null;
    parts?: { id: string; points: { x: number; y: number; node?: string }[] }[];
    turned?: { part: string; point: number } | null;
    pins: { id: string; x: number; y: number; note: string }[];
  } | null;

// ── Hands ──

/** The frame fills the screen and the page behind stands still; on the phone, fingers fit. */
async function sound(
  device: Device,
  editor: Editor,
  options: { typingOnItsSide?: boolean } = {},
): Promise<void> {
  const wrong = await editor.frame.evaluate((dialog: Element) => {
    const view = window.visualViewport!;
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0';
    dialog.append(probe);
    // Where the visible part begins: Safari counts boxes from there while the keyboard is open.
    const top = view.offsetTop + probe.getBoundingClientRect().top;
    probe.remove();
    const found: string[] = [];
    const cover = dialog.getBoundingClientRect();
    if (cover.top > top + 1 || cover.bottom < top + view.height - 1)
      found.push(`the page shows behind the drawing: ${cover.top} to ${cover.bottom}`);
    if (getComputedStyle(document.body).position !== 'fixed') found.push('the page can move');
    return found;
  });
  expect(wrong).toEqual([]);
  if (device.phone) await comfortable(editor, options);
}

/** The keyboard goes, as with the check mark above it; not a step of any task. */
async function away(device: Device): Promise<void> {
  if (!device.phone) return;
  await device.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect
    .poll(() => device.page.evaluate(() => window.visualViewport!.height))
    .toBeGreaterThan(300);
  await device.page.waitForTimeout(400);
}

const tapWord = (device: Device) => (device.phone ? 'Tap' : 'Click');

/** The depth of the station just placed: digits go to it on the Mac. */
async function depthOfNew(device: Device, editor: Editor, depth: string): Promise<void> {
  if (device.phone) await device.hand.type(editor.field('Depth, m'), depth);
  else await device.hand.typeOn(depth);
}

async function save(device: Device, editor: Editor): Promise<void> {
  await device.hand.tap(editor.button('Save'));
  await editor.saved();
}

/** Cmd+S on the Mac, the button on the phone. */
async function keepIt(device: Device, editor: Editor): Promise<void> {
  if (device.phone) await device.hand.tap(editor.button('Save'));
  else await device.hand.press('ControlOrMeta+s');
  await editor.saved();
}

async function openMaps(device: Device, site: string): Promise<void> {
  await begin(device);
  await device.page.goto(`/admin/sites/${site}/maps`);
  await expect(device.page.getByRole('heading', { name: 'Drawn maps' })).toBeVisible();
}

async function reach(device: Device, target: Locator): Promise<void> {
  const top = () => target.evaluate((element: Element) => element.getBoundingClientRect().top);
  for (let swipe = 0; swipe < 10; swipe += 1) {
    // A page that still slides after a swipe, or grows while it loads, gives a wrong answer.
    for (let last = NaN, now = await top(); now !== last; now = await top()) {
      last = now;
      await device.page.waitForTimeout(100);
    }
    const gap = await target.evaluate((element: Element) => {
      const box = element.getBoundingClientRect();
      const save = document.querySelector('.save-bar')?.getBoundingClientRect();
      const bottom = Math.min(window.visualViewport!.height, save?.top ?? Infinity);
      const bar =
        parseFloat(document.documentElement.style.getPropertyValue('--dl-admin-bar-h')) || 0;
      if (box.bottom > bottom - 4) return box.bottom - bottom + 60;
      return box.top < bar + 4 ? box.top - bar - 60 : 0;
    });
    if (!gap) return;
    await device.hand.scroll(Math.abs(gap) < 60 ? Math.sign(gap) * 60 : gap);
  }
}

/** The dive form, with "On the map" open: Dennis uses it for every dive. */
async function openDive(device: Device, number: number): Promise<void> {
  await begin(device);
  await device.page.evaluate(() => localStorage.setItem('dl-disclosure:dive-form-map', '1'));
  await device.page.goto(`/admin/dives/${number}`);
  await expect(device.page.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
}

const drawButton = (page: Page) =>
  page.getByRole('button', { name: 'Draw on the map', exact: true });

async function openRoute(device: Device, number: number): Promise<Editor> {
  const { page, hand } = device;
  const draw = drawButton(page);
  await reach(device, draw);
  await hand.tap(draw);
  const editor = editorOf(page, 'Overlay editor');
  await expect(editor.art, `the map of dive ${number}`).toBeVisible();
  return editor;
}

/** Someone looks something up in another app and comes back to the same page. */
async function otherAppAndBack(page: Page): Promise<void> {
  const { udid } = journeyIphone();
  await page.evaluate(() => void Object.assign(window, { journeyStayed: true }));
  simctl('launch', udid, 'com.apple.Preferences');
  await page.waitForTimeout(3_000);
  simctl('launch', udid, 'com.apple.mobilesafari');
  await page.waitForTimeout(2_000);
  expect(await page.evaluate(() => 'journeyStayed' in window), 'the page was not reloaded').toBe(
    true,
  );
}

/** A point of the line between two stations, part of the way along, moved by so many points. */
async function onLeg(editor: Editor, id: string, part = 0.5, beside = { x: 0, y: 0 }) {
  const art = (await editor.art.boundingBox())!;
  const at = await editor.frame
    .locator(`.edge[data-id="${id}"] .line`)
    .evaluate((line: SVGLineElement, part: number) => {
      const matrix = line.getScreenCTM()!;
      const end = (x: SVGAnimatedLength, y: SVGAnimatedLength) =>
        new DOMPoint(x.baseVal.value, y.baseVal.value).matrixTransform(matrix);
      const [from, to] = [end(line.x1, line.y1), end(line.x2, line.y2)];
      return { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part };
    }, part);
  return editor.at(at.x - art.x + beside.x, at.y - art.y + beside.y);
}

const viewOf = (editor: Editor) =>
  editor.frame
    .locator('g.view')
    .evaluate(
      (drawn: Element) =>
        `${drawn.closest('svg')!.getAttribute('viewBox')} ${drawn.getAttribute('transform')}`,
    );

// ── Map editor ──

test(
  'M1 a new map from OpenStreetMap with the entry and two depths',
  { tag: ['@07-1.1', '@07-1.2', '@07-2.1', '@07-4.1', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page, hand } = device;
    await removingNewMaps('nld-vinkeveen', async (before) => {
      await openMaps(device, 'nld-vinkeveen');
      const editor = editorOf(page, 'Map editor');
      await journey.count('M1', async () => {
        await journey.step('start from OpenStreetMap', async () => {
          await hand.tap(page.getByRole('button', { name: 'Start from OpenStreetMap' }));
          await expect(editor.art).toBeVisible({ timeout: 20_000 });
          await expect(editor.hint).toContainText(`${tapWord(device)} where it is.`);
          await journey.look('starter map');
          await sound(device, editor);
        });
        await journey.step('the entry and two depths', async () => {
          await hand.tap(editor.at(60, 200));
          await hand.tap(editor.at(150, 150));
          await depthOfNew(device, editor, '5');
          await journey.look('typing a depth', { axe: false });
          await sound(device, editor);
          // The keyboard is open: only the upper part of the drawing is on the screen.
          await hand.tap(editor.at(230, 110));
          await hand.typeOn('9,5');
        });
        await journey.step('save', async () => {
          await keepIt(device, editor);
          await journey.look('saved');
        });
      });
      const map = await api.newestMap('nld-vinkeveen', before);
      const way = map.nodes.filter((node) => node.type !== 'object');
      expect(map.kind).toBe('sitemap');
      expect(way.map((node) => node.type)).toEqual(['entry', 'station', 'station']);
      expect(way.map((node) => node.depth)).toEqual([null, 5, 9.5]);
      expect(map.edges).toEqual([]);
      expect(map.lines.length + map.areas.length).toBeGreaterThan(0);
    });
  },
);

/** Eight stations and a side passage in the part of the screen the keyboard leaves. */
const LINE: [number, number, string][] = [
  [40, 60, '3'],
  // On the depth written beside the first one.
  [75, 60, '5'],
  [130, 70, '8'],
  [175, 120, '11'],
  [220, 80, '11,5'],
  [265, 130, '14'],
  // A level line, long enough to tap between its stations.
  [290, 90, '12'],
  [360, 90, '9'],
];

test(
  'M2 a cave line of eight stations with depths and a side passage',
  { tag: ['@07-1.1', '@07-1.3', '@07-2.1', '@07-4.1', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { page, hand } = device;
    await removingNewMaps(POOL, async (before) => {
      await openMaps(device, POOL);
      const editor = editorOf(page, 'Map editor');
      await journey.count('M2', async () => {
        await journey.step('an empty stick map says how to begin', async () => {
          await hand.tap(page.getByRole('button', { name: 'Blank stick map' }));
          await expect(editor.hint).toContainText(`${tapWord(device)} where the entrance is`);
          await journey.look('empty map');
        });
        await journey.step('eight stations with their depths', async () => {
          let still: string | null = null;
          for (const [index, [x, y, depth]] of LINE.entries()) {
            await hand.tap(editor.at(x, y));
            await hand.typeOn(depth);
            still ??= await viewOf(editor);
            expect(await viewOf(editor), `the view after station ${index + 1}`).toBe(still);
          }
          await journey.look('eight stations', { axe: false });
          await sound(device, editor);
        });
        await journey.step('a side passage from the fourth', async () => {
          await hand.tap(editor.at(175, 120));
          await hand.tap(editor.at(170, 190));
        });
        await journey.step('save', () => keepIt(device, editor));
      });
      await journey.step('a finger beside a level line picks it', async () => {
        await away(device);
        await hand.tap(editor.tool('Select'));
        // The depth of the seventh station is written over the middle of this line, and the
        // words take the tap: a finger goes just under them, a mouse, which reaches less far
        // from a line, just past them.
        const beside = device.phone ? { x: 0, y: 13 } : { x: 21, y: 3 };
        await hand.tap(await onLeg(editor, 'n7|n8', 0.5, beside));
        await expect(editor.button('Delete')).toBeVisible();
        await expect(editor.button('Station here')).toBeVisible();
        await expect(editor.frame.locator('.edge[data-id="n7|n8"]')).toHaveClass(/selected/);
      });
      const map = await api.newestMap(POOL, before);
      expect(map.kind).toBe('stickmap');
      expect(map.nodes.map((node) => node.depth)).toEqual([3, 5, 8, 11, 11.5, 14, 12, 9, null]);
      expect(map.edges).toHaveLength(8);
      expect(map.edges.at(-1)).toMatchObject({ from: map.nodes[3]!.id, to: map.nodes[8]!.id });
      // Drawn where it was tapped.
      const metres = (map.nodes[7]!.x - map.nodes[0]!.x) / (360 - 40);
      for (const [index, [x, y]] of LINE.entries()) {
        const off = [
          map.nodes[index]!.x - map.nodes[0]!.x - (x - 40) * metres,
          map.nodes[index]!.y - map.nodes[0]!.y - (y - 60) * metres,
        ];
        // Points snap to whole metres.
        expect(Math.max(...off.map(Math.abs)), `station ${index + 1}`).toBeLessThan(1.6);
      }
    });
  },
);

test(
  'M3 trace over a picture: place it, scale it, draw five points',
  { tag: ['@07-1.3', '@07-3.1', '@07-2.1', '@07-4.1', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { page, hand } = device;
    await removingNewMaps(POOL, async (before) => {
      await openMaps(device, POOL);
      const editor = editorOf(page, 'Map editor');
      const picture = editor.frame.locator('svg image');
      let metresPerPixel = 0;
      await journey.count('M3', async () => {
        await journey.step('a picture under a blank site map', async () => {
          await hand.tap(page.getByRole('button', { name: 'Blank site map' }));
          await hand.tap(editor.tool('More'));
          await journey.look('the More sheet');
          await sound(device, editor);
          // The tap on the button and the choice in the picker, which no test can open.
          countAction(2);
          await device.upload(editor.frame.locator('input[type="file"]'), [
            path.join(import.meta.dirname, 'files', 'phone-photo.jpg'),
          ]);
          await expect(editor.hint).toContainText('Drag the picture to its place', {
            timeout: 20_000,
          });
          await expect(picture).toBeVisible();
          await journey.look('the picture', { axe: false });
        });
        await journey.step('place and scale it', async () => {
          const placed = (await picture.boundingBox())!;
          await hand.drag(editor.at(180, 200), editor.at(200, 230));
          const moved = (await picture.boundingBox())!;
          expect(moved.x - placed.x, 'the picture follows the finger').toBeCloseTo(20, -1);
          expect(moved.y - placed.y).toBeCloseTo(30, -1);
          const natural = await picture.evaluate(async (element: Element) => {
            const image = new Image();
            image.src = element.getAttribute('href')!;
            await image.decode();
            return image.naturalWidth;
          });
          metresPerPixel = 40 / ((160 / moved.width) * natural);
          await hand.tap(editor.at(120, 120));
          await hand.tap(editor.at(280, 120));
          if (device.phone) {
            await journey.look('the scale', { axe: false });
            await sound(device, editor);
            // The keyboard covers the "Done" button: its Return does the same.
            await hand.typeOn('40\n');
          } else {
            await hand.typeOn('40');
            await journey.look('the scale', { axe: false });
            await hand.tap(editor.button('Done'));
          }
          await expect(editor.button('Done')).toHaveCount(0);
          await expect
            .poll(async () => {
              const box = (await picture.boundingBox())!;
              return Math.max(
                Math.abs(box.x - moved.x),
                Math.abs(box.y - moved.y),
                Math.abs(box.width - moved.width),
              );
            }, 'how far the picture moved')
            .toBeLessThan(5);
        });
        await journey.step('five points and save', async () => {
          await hand.tap(editor.tool('Point'));
          for (const [x, y] of [
            [100, 100],
            [160, 140],
            [220, 110],
            [260, 170],
            [200, 210],
          ] as const)
            await hand.tap(editor.at(x, y));
          await keepIt(device, editor);
          await journey.look('traced', { axe: false });
        });
      });
      const map = await api.newestMap(POOL, before);
      expect(map.nodes).toHaveLength(5);
      // The two spots tapped 160 points apart are 40 m apart.
      expect(map.underlay!.scale / metresPerPixel).toBeGreaterThan(0.97);
      expect(map.underlay!.scale / metresPerPixel).toBeLessThan(1.03);
    });
  },
);

/** A phone on its side, and on a Mac a window that is as wide and as low. */
async function lowScreen(device: Device, low: boolean): Promise<void> {
  if (device.phone) return device.rotate(low ? 'landscape' : 'portrait');
  const { page } = device;
  if (low) fullSizes.set(page, page.viewportSize()!);
  await page.setViewportSize(low ? { width: 852, height: 393 } : fullSizes.get(page)!);
}
const fullSizes = new WeakMap<Page, { width: number; height: number }>();

/** Two fingers that spread on the trackpad of a Mac: Safari tells it in events of its own. */
const trackpadPinch = (art: Locator, scale: number): Promise<void> =>
  art.evaluate((element: Element, to: number) => {
    const box = element.getBoundingClientRect();
    const at = { clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, rotation: 0 };
    const send = (type: string, now: number) =>
      element.dispatchEvent(
        Object.assign(new Event(type, { bubbles: true, cancelable: true }), { ...at, scale: now }),
      );
    send('gesturestart', 1);
    for (let step = 1; step <= 10; step += 1) send('gesturechange', 1 + ((to - 1) * step) / 10);
    send('gestureend', to);
  }, scale);

async function correctAMap(
  { device, journey }: { device: Device; journey: Journey },
  way: 'portrait' | 'landscape',
) {
  test.setTimeout(240_000);
  const { page, hand } = device;
  const title = `J70 correct ${way} ${lane} ${Date.now()}`;
  await removeLeftovers(POOL, new RegExp(`^J70 correct ${way} ${lane} `));
  const made = await caveLine(POOL, title);
  await openMaps(device, POOL);
  const editor = editorOf(page, 'Map editor');
  if (way === 'landscape') await lowScreen(device, true);
  try {
    const edit = page.getByRole('button', { name: `Edit ${title}` });
    await reach(device, edit);
    const correct = async () => {
      await hand.tap(edit);
      await expect(editor.art).toBeVisible();
      await expect(editor.status).toHaveText('Saved');
      await journey.step('move a point and change its depth', async () => {
        // The phone takes hold of what is selected; a mouse drags at once.
        if (device.phone) await hand.tap(await editor.node('n3'));
        const box = await editor.art.boundingBox();
        const at = await editor.station('n3').locator('.hit').boundingBox();
        const from = { x: at!.x + at!.width / 2 - box!.x, y: at!.y + at!.height / 2 - box!.y };
        await hand.drag(editor.at(from.x, from.y), editor.at(from.x, from.y + 45));
        await depthOfNew(device, editor, '7,5');
        await journey.look(`a moved point, ${way}`, { axe: way === 'landscape' });
        await sound(device, editor);
      });
      await journey.step('delete a line, then undo two steps', async () => {
        // On its side the keyboard leaves no room for the map: a person puts it away.
        if (way === 'landscape' && device.phone) await hand.done();
        // Where a length is written on the middle it opens its field instead, and upright the
        // depth of the sixth station is written beside its end.
        const part = device.phone && way === 'portrait' ? 0.5 : 0.25;
        await hand.tap(await onLeg(editor, 'n6|n7', part));
        await hand.tap(editor.button('Delete'));
        await expect(editor.frame.locator('.edge[data-id="n6|n7"]')).toHaveCount(0);
        await hand.tap(editor.button('Undo'));
        await hand.tap(editor.button('Undo'));
        await expect(editor.frame.locator('.edge[data-id="n6|n7"]')).toHaveCount(1);
      });
      await journey.step('save', () => keepIt(device, editor));
    };
    if (way === 'portrait') await journey.count('M4', correct);
    else await correct();
    const map = await api.map(POOL, made.id);
    expect(map.edges).toEqual(made.edges);
    const moved = map.nodes.find((node) => node.id === 'n3')!;
    expect(moved.depth).toBe(5);
    expect(moved.y).toBeGreaterThan(5);
    for (const node of map.nodes.filter((item) => item.id !== 'n3'))
      expect(node).toMatchObject(made.nodes.find((item) => item.id === node.id)!);
  } finally {
    if (way === 'landscape') await lowScreen(device, false);
    await api.api('DELETE', `maps/${made.id}`);
  }
}

test(
  'M4 correct a map, portrait',
  { tag: ['@07-1.4', '@07-2.2', '@07-2.5', '@07-4.1', '@skip:safari'] },
  async ({ device, journey }) => correctAMap({ device, journey }, 'portrait'),
);

test(
  'M4 correct a map, landscape',
  { tag: ['@07-1.4', '@07-2.2', '@07-2.5', '@07-4.1', '@skip:safari'] },
  async ({ device, journey }) => {
    await correctAMap({ device, journey }, 'landscape');
  },
);

test(
  'M5 an area, a line and an object with a name',
  { tag: ['@07-1.3', '@07-2.3', '@07-2.4', '@07-4.1', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { page, hand } = device;
    await removingNewMaps(POOL, async (before) => {
      await openMaps(device, POOL);
      const editor = editorOf(page, 'Map editor');
      await journey.count('M5', async () => {
        await hand.tap(page.getByRole('button', { name: 'Blank site map' }));
        await journey.step('an area', async () => {
          await hand.tap(editor.tool('Area'));
          for (const [x, y] of [
            [80, 100],
            [300, 110],
            [200, 330],
          ] as const)
            await hand.tap(editor.at(x, y));
          await expect(editor.hint).toContainText('3 points');
          await expect(editor.button('Finish')).toBeEnabled();
        });
        // Choosing the next tool finishes the shape, and no field takes the keyboard.
        await journey.step('a line across it', async () => {
          await hand.tap(editor.tool('Line'));
          for (const [x, y] of [
            [60, 160],
            [200, 180],
            [330, 220],
          ] as const)
            await hand.tap(editor.at(x, y));
          await expect(editor.button('Finish')).toBeEnabled();
          await journey.look('an area and a line');
        });
        await journey.step('an object with a name', async () => {
          await hand.tap(editor.tool('Object'));
          const before = await viewOf(editor);
          await hand.tap(editor.at(200, 300));
          await hand.typeOn('The old bus');
          // The keyboard would cover it: the map moves so that it stays in sight.
          if (device.phone) await expect.poll(() => viewOf(editor)).not.toBe(before);
          else expect(await viewOf(editor)).toBe(before);
          const [art, bus] = [
            (await editor.art.boundingBox())!,
            (await editor.frame.locator('g.node.selected').boundingBox())!,
          ];
          expect(bus.y).toBeGreaterThanOrEqual(art.y);
          expect(bus.y + bus.height).toBeLessThanOrEqual(art.y + art.height);
          await journey.look('a named object', { axe: false });
          await sound(device, editor);
          await keepIt(device, editor);
          await away(device);
          await expect.poll(() => viewOf(editor), 'the map is back where it was').toBe(before);
        });
      });
      const map = await api.newestMap(POOL, before);
      expect(map.areas.map((area) => area.points.length)).toEqual([3]);
      expect(map.lines.map((line) => line.points.length)).toEqual([3]);
      expect(map.nodes).toMatchObject([
        { type: 'object', label: 'The old bus', object_kind: 'boat' },
      ]);
    });
  },
);

/** "Find", the name, and the first answer. */
async function find(device: Device, editor: Editor, words: string): Promise<void> {
  if (device.phone) {
    await device.hand.tap(editor.button('Find'));
    await device.hand.typeOn(words);
  } else {
    await device.hand.press('ControlOrMeta+f');
    await device.hand.typeOn(words);
  }
}

test(
  'M6 find a point on the largest map and change it',
  { tag: ['@07-1.4', '@07-2.2', '@07-2.6', '@07-4.1', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { page, hand } = device;
    const [before] = await api.mapsOf(LARGE);
    await openMaps(device, LARGE);
    const editor = editorOf(page, 'Map editor');
    const depth = before!.nodes.find((node) => node.label === 'Breakdown Room')!.depth;
    const next = depth === 14.5 ? '15.5' : '14.5';
    await journey.count('M6', async () => {
      const shown = page.getByRole('button', { name: /^Edit / }).first();
      await reach(device, shown);
      await hand.tap(shown);
      await expect(editor.art).toBeVisible();
      await journey.look('the largest map');
      await journey.step('find the point', async () => {
        await find(device, editor, 'breakdown');
        if (device.phone) await hand.tap(editor.frame.getByRole('option').first());
        else await hand.press('Enter');
        await expect(editor.field('Name')).toHaveValue('Breakdown Room');
        await journey.look('found', { axe: false });
        await sound(device, editor);
      });
      await journey.step('change and save it', async () => {
        await depthOfNew(device, editor, next);
        await expect(editor.frame.locator('.node.selected')).toContainText(`${next} m`);
        await keepIt(device, editor);
      });
    });
    const [after] = await api.mapsOf(LARGE);
    expect(after!.revision).toBe(before!.revision + 1);
    expect(after!.nodes.filter((node, i) => node.depth !== before!.nodes[i]!.depth)).toMatchObject([
      { label: 'Breakdown Room', depth: Number(next) },
    ]);
  },
);

test(
  'find a point on the largest map with the phone on its side',
  { tag: ['@07-2.6', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(180_000);
    const { page, hand } = device;
    await openMaps(device, LARGE);
    await lowScreen(device, true);
    try {
      const editor = editorOf(page, 'Map editor');
      const edit = page.getByRole('button', { name: /^Edit / }).first();
      await reach(device, edit);
      await hand.tap(edit);
      await find(device, editor, 'breakdown');
      // The keyboard of a phone on its side leaves room for the best match only.
      const best = device.phone
        ? editor.frame.locator('.find .best')
        : editor.frame.getByRole('option').first();
      await expect(best).toBeVisible();
      await expect(best).toContainText('Breakdown Room');
      await journey.look('the best match beside the field', { axe: false });
      await hand.tap(best);
      await expect(editor.field('Name')).toHaveValue('Breakdown Room');
      await expect(editor.art).toBeVisible();
      await expect(editor.status).toHaveText('Saved');
    } finally {
      // Turned while the keyboard slides away, Safari keeps the room of the keyboard, on the next
      // page too. A person does not turn the phone that fast.
      await page.waitForTimeout(1_000);
      await lowScreen(device, false);
    }
  },
);

test(
  'M7 keep house: first, order, delete, a commons map, and work that was not saved',
  { tag: ['@07-1.5', '@07-1.6', '@07-4.2', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(300_000);
    const { page, hand } = device;
    const stamp = Date.now();
    await removeLeftovers(POOL, new RegExp(`^J70 (first|second) ${lane} `));
    const names = [`J70 first ${lane} ${stamp}`, `J70 second ${lane} ${stamp}`];
    // A deleted map stays chosen as the first one, a new map may get its id, and the choice
    // cannot be cleared: so it is left on a map that is not there.
    const unchosen = () => api.api('PATCH', `sites/${POOL}`, { default_map: 'drawn:j70-none' });
    await unchosen();
    for (const name of names) await caveLine(POOL, name);
    await openMaps(device, POOL);
    const row = (name: string) => page.getByRole('listitem').filter({ hasText: name });
    const second = async () => (await api.mapsOf(POOL)).find((map) => map.title === names[1])!;
    await journey.step('a map one place up, and down again', async () => {
      const order = async () =>
        (await api.mapsOf(POOL)).map((map) => map.title).filter((title) => names.includes(title));
      const before = await order();
      const moved = before[1]!;
      for (const [way, after] of [
        ['up', before.toReversed()],
        ['down', before],
      ] as const) {
        const arrow = page.getByRole('button', { name: `Move ${moved} ${way}` });
        await reach(device, arrow);
        await hand.tap(arrow);
        await expect.poll(order).toEqual(after);
        await expect
          .poll(async () =>
            (await page.locator('.map-title').allTextContents()).filter((title) =>
              names.includes(title),
            ),
          )
          .toEqual(after);
      }
      if (!device.phone) return;
      const small = await row(names[1]!).evaluate((item: Element) =>
        [...item.querySelectorAll('button, label')]
          .map((control) => [control.textContent!.trim(), control.getBoundingClientRect()] as const)
          .filter(([, box]) => box.width < 43.5 || box.height < 43.5)
          .map(([name, box]) => `${name}: ${box.width} x ${box.height}`),
      );
      expect(small).toEqual([]);
    });
    await journey.step('the second map is shown first', async () => {
      const first = row(names[1]!).getByRole('radio');
      await reach(device, first);
      await hand.tap(first);
      await expect(
        page.locator('.toast-message', { hasText: `${names[1]} is shown first on the site page` }),
      ).toBeVisible();
      const { default_map: shown } = await api.api<{ default_map: string }>('GET', `sites/${POOL}`);
      expect(shown).toBe(`drawn:${(await second()).id}`);
      await expect(page.getByRole('button', { name: `Move ${names[1]} down` })).toBeDisabled();
      await journey.look('several maps');
      await expect(page.locator('.toast-message')).toHaveCount(0, { timeout: 15_000 });
    });
    await journey.step('delete one', async () => {
      const remove = row(names[0]!).getByRole('button', { name: /Delete/ });
      await reach(device, remove);
      await hand.tap(remove);
      const asked = page.getByRole('dialog');
      await expect(asked).toContainText('No dive is drawn on it.');
      await hand.tap(asked.getByRole('button', { name: 'Delete' }));
      await expect(row(names[0]!)).toHaveCount(0);
      expect((await api.mapsOf(POOL)).map((map) => map.title)).not.toContain(names[0]);
    });
    const editor = editorOf(page, 'Map editor');
    await journey.step('unsaved work is back after a reload', async () => {
      const edit = page.getByRole('button', { name: `Edit ${names[1]}` });
      await reach(device, edit);
      await hand.tap(edit);
      await hand.tap(await editor.node('n2'));
      await hand.type(editor.field('Name'), 'Kept');
      await expect(editor.status).toHaveText('Not saved yet');
      await page.reload();
      await expect(page.getByText('Your unsaved drawing from')).toBeVisible();
      await journey.look('unsaved work is back');
    });
    await journey.step('another app comes in front', async () => {
      const draw = drawButton(page);
      await reach(device, draw);
      await hand.tap(draw);
      if (device.phone) await otherAppAndBack(page);
      await expect(editor.status).toHaveText('Not saved yet');
      await sound(device, editor);
    });
    await journey.step('the session has ended: kept, and there after signing in', async () => {
      journey.expectErrors(/status of 401/);
      await page.context().clearCookies();
      await hand.tap(editor.button('Save'));
      await expect(editor.frame.getByRole('alert')).toContainText('You are signed out');
      await expect(editor.status).toHaveText('Log in again to save');
      await expect(editor.frame.getByRole('link', { name: 'Log in again' })).toBeVisible();
      await journey.look('signed out while drawing');
      await device.signIn();
      await page.goto(`/admin/sites/${POOL}/maps`);
      await expect(page.getByText('Your unsaved drawing from')).toBeVisible();
    });
    await journey.step('no connection: kept, and saved later', async () => {
      const draw = drawButton(page);
      await reach(device, draw);
      await hand.tap(draw);
      journey.expectErrors(
        /network connection|Load failed|timed out|could not connect|ERR_INTERNET_DISCONNECTED/i,
      );
      await device.offline(true);
      await hand.tap(editor.button('Save'));
      await expect(editor.frame.getByRole('alert')).toContainText('kept in this browser', {
        // The phone gives up on a silent server after a minute.
        timeout: 75_000,
      });
      // Soft, so that saving later and the rest are still proven.
      await expect
        .soft(editor.status)
        .toHaveText(`No connection, kept on this ${device.phone ? 'phone' : 'Mac'}`);
      await device.offline(false);
      await save(device, editor);
      expect((await second()).nodes[1]!.label).toBe('Kept');
    });
    await journey.step('opening a map and looking around changes nothing', async () => {
      await hand.tap(editor.button('Close'));
      const stored = await second();
      await page.goto(`/admin/sites/${POOL}/maps`);
      const edit = page.getByRole('button', { name: `Edit ${names[1]}` });
      await reach(device, edit);
      await hand.tap(edit);
      await hand.tap(await editor.node('n4'));
      await hand.tap(editor.button('Zoom in'));
      await expect(editor.status).toHaveText('Saved');
      await expect(editor.button('Save')).toBeDisabled();
      await hand.tap(editor.button('Close'));
      expect(await api.map(POOL, stored.id)).toEqual(stored);
    });
    await journey.step('a commons map is copied before it is changed', async () => {
      await removingNewMaps(COMMONS, async (shared) => {
        const original = shared.find((map) => map.from_commons)!;
        await page.goto(`/admin/sites/${COMMONS}/maps`);
        const shown = page
          .getByRole('listitem')
          .filter({ hasText: 'from the commons' })
          .getByRole('button', { name: /^Edit / })
          .first();
        await reach(device, shown);
        await hand.tap(shown);
        await expect(page.getByText('This map belongs to the commons')).toBeVisible();
        await journey.look('a commons map');
        await hand.tap(page.getByRole('button', { name: 'Make my own copy' }));
        await expect(editor.art).toBeVisible({ timeout: 20_000 });
        const copy = await api.newestMap(COMMONS, shared);
        expect(copy.areas).toEqual(original.areas);
      });
    });
    await removeLeftovers(POOL, new RegExp(`^J70 (first|second) ${lane} `));
    await unchosen();
  },
);

test(
  'a finger beside a station, a drag across the map, undo and redo, on the largest map',
  { tag: ['@07-2.1', '@07-2.2', '@07-2.5', '@07-2.6', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { page, hand } = device;
    const [stored] = await api.mapsOf(LARGE);
    await openMaps(device, LARGE);
    const editor = editorOf(page, 'Map editor');
    const shown = page.getByRole('button', { name: /^Edit / }).first();
    await reach(device, shown);
    await hand.tap(shown);
    await expect(editor.art).toBeVisible();
    const view = () => editor.frame.locator('g.view').getAttribute('transform');
    const nodes = () => editor.frame.locator('.node').count();

    /** A station on the screen, and a spot 12 points beside it with no other station nearer. */
    const station = () =>
      editor.art.evaluate((art: Element) => {
        const frame = art.getBoundingClientRect();
        const all = [...art.querySelectorAll('.node')].map((node) => {
          const box = node.querySelector('.hit')!.getBoundingClientRect();
          return {
            id: node.getAttribute('data-id')!,
            chosen: node.classList.contains('selected'),
            x: box.x + box.width / 2 - frame.x,
            y: box.y + box.height / 2 - frame.y,
          };
        });
        return all
          .filter((one) => !one.chosen && one.x > 60 && one.x < frame.width - 80)
          .filter((one) => one.y > 80 && one.y < frame.height - 200)
          .flatMap((one) =>
            [0, 1, 2, 3, 4, 5, 6, 7].map((turn) => {
              const beside = {
                x: one.x + 12 * Math.cos((turn * Math.PI) / 4),
                y: one.y + 12 * Math.sin((turn * Math.PI) / 4),
              };
              const others = all.filter((other) => other !== one);
              const room = Math.min(
                ...others.map((other) => Math.hypot(other.x - beside.x, other.y - beside.y)),
              );
              // On written words the tap takes the words, not the station.
              const written = [...art.querySelectorAll('text')].some((text) => {
                const box = text.getBoundingClientRect();
                const [x, y] = [beside.x + frame.x, beside.y + frame.y];
                return (
                  x > box.left - 4 && x < box.right + 4 && y > box.top - 4 && y < box.bottom + 4
                );
              });
              return { ...one, beside, room: written ? 0 : room };
            }),
          )
          .sort((a, b) => b.room - a.room)[0]!;
      });

    /** A spot of empty water: no station, line or writing within 30 points. */
    const water = () =>
      editor.art.evaluate((art: Element) => {
        const frame = art.getBoundingClientRect();
        const boxes = [...art.querySelectorAll('.node .hit, text')].map((item) =>
          item.getBoundingClientRect(),
        );
        const lines = [...art.querySelectorAll<SVGLineElement>('.edge line')].map((line) => {
          const matrix = line.getScreenCTM()!;
          const end = (x: SVGAnimatedLength, y: SVGAnimatedLength) =>
            new DOMPoint(x.baseVal.value, y.baseVal.value).matrixTransform(matrix);
          return [end(line.x1, line.y1), end(line.x2, line.y2)] as const;
        });
        const toLine = (x: number, y: number, [a, b]: (typeof lines)[number]) => {
          const [dx, dy] = [b.x - a.x, b.y - a.y];
          const along = ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1);
          const at = Math.min(1, Math.max(0, along));
          return Math.hypot(x - a.x - at * dx, y - a.y - at * dy);
        };
        for (let top = 60; top < frame.height - 200; top += 10)
          for (let left = 40; left < frame.width - 60; left += 10) {
            const [x, y] = [frame.x + left, frame.y + top];
            const taken =
              boxes.some(
                (box) =>
                  x > box.left - 30 &&
                  x < box.right + 30 &&
                  y > box.top - 30 &&
                  y < box.bottom + 30,
              ) || lines.some((line) => toLine(x, y, line) < 30);
            if (!taken) return { x: left, y: top };
          }
        return null;
      });

    /** From the finger leaving the glass until the change is painted, by the page's own clock. */
    const timed = async (act: () => Promise<void>): Promise<number> => {
      await page.evaluate(() => {
        const clock = { from: 0, to: 0 };
        Object.assign(window, { journeyClock: clock });
        window.addEventListener('pointerup', (event) => (clock.from = event.timeStamp), {
          capture: true,
          once: true,
        });
        const seen = new MutationObserver(() => {
          if (!clock.from) return;
          seen.disconnect();
          requestAnimationFrame(() => setTimeout(() => (clock.to = performance.now())));
        });
        seen.observe(document.querySelector('dialog.map-frame')!, {
          subtree: true,
          childList: true,
          attributes: true,
          characterData: true,
        });
      });
      await act();
      await page.waitForFunction(
        () => (window as unknown as { journeyClock: { to: number } }).journeyClock.to > 0,
      );
      return page.evaluate(() => {
        const { journeyClock: clock } = window as unknown as {
          journeyClock: { from: number; to: number };
        };
        return clock.to - clock.from;
      });
    };
    const waits: Record<string, number> = {};

    await journey.step('12 points beside a station still picks it, near and far', async () => {
      for (const zoom of ['as it opens', 'zoomed in', 'zoomed out']) {
        if (zoom === 'zoomed in') await hand.tap(editor.button('Zoom in'));
        if (zoom === 'zoomed out')
          for (let tap = 0; tap < 3; tap += 1) await hand.tap(editor.button('Zoom out'));
        const one = await station();
        expect(one.room, 'no other station is nearer').toBeGreaterThan(14);
        // A mouse reaches 10 points, a finger 22.
        const beside = device.phone
          ? one.beside
          : { x: one.x + (one.beside.x - one.x) / 2, y: one.y + (one.beside.y - one.y) / 2 };
        waits[`choosing a station, ${zoom}`] = await timed(() =>
          hand.tap(editor.at(beside.x, beside.y)),
        );
        await expect(editor.frame.locator(`.node[data-id="${one.id}"]`), zoom).toHaveClass(
          /selected/,
        );
      }
      await expect(editor.status).toHaveText('Saved');
    });
    await journey.step('a drag moves the map and changes nothing', async () => {
      // A finger on a station that was not chosen pans; a mouse would move it, so it starts beside.
      const one = await station();
      const start = device.phone ? one : one.beside;
      const before = await view();
      await hand.drag(editor.at(start.x, start.y), editor.at(start.x - 50, start.y + 60));
      expect(await view()).not.toBe(before);
      await expect(editor.status).toHaveText('Saved');
      await expect(editor.button('Undo')).toBeDisabled();
      expect(await nodes()).toBe(stored!.nodes.length);
    });
    await journey.step('a new point leaves the map where it is; undo and redo', async () => {
      await hand.tap(editor.tool('Station'));
      const before = await view();
      const spot = (await water())!;
      waits['placing a station'] = await timed(() => hand.tap(editor.at(spot.x, spot.y)));
      expect(await view()).toBe(before);
      expect(await nodes()).toBe(stored!.nodes.length + 1);
      waits.undo = await timed(() => hand.tap(editor.button('Undo')));
      expect(await nodes()).toBe(stored!.nodes.length);
      waits.redo = await timed(() => hand.tap(editor.button('Redo')));
      expect(await nodes()).toBe(stored!.nodes.length + 1);
      await hand.tap(editor.button('Undo'));
      await expect(editor.status).toHaveText('Saved');
      await journey.look('after undo and redo', { axe: false });
      await sound(device, editor);
    });
    await journey.step('nothing keeps the finger waiting', () => {
      expect(Object.entries(waits).filter(([, wait]) => wait > 100)).toEqual([]);
      return Promise.resolve();
    });
  },
);

// ── Overlay editor ──

const NOTE = 'found the jump';

async function drawARoute(
  { device, journey }: { device: Device; journey: Journey },
  way: 'portrait' | 'landscape',
) {
  test.setTimeout(240_000);
  const { page, hand } = device;
  await removeLeftovers(CAVE, /^(Act 74|J7\d) /, 640);
  const map = await caveOfDives();
  const six = wayIn(map, 6);
  const entrance = map.nodes.find((node) => node.type === 'entrance')!;
  await openDive(device, 640);
  if (way === 'landscape') {
    // Safari leaves the least when the keyboard was used upright before, as in a form filled in
    // on the way here. Without this the height depends on the test that ran before.
    const field = page.getByLabel('Section / line');
    await reach(device, field);
    await hand.tap(field);
    if (device.phone)
      await page.waitForFunction(
        'visualViewport.height < document.documentElement.clientHeight - 100',
      );
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await lowScreen(device, true);
  }
  try {
    const draw = async () => {
      const editor = await openRoute(device, 640);
      await journey.look(`the route editor, ${way}`);
      await sound(device, editor);
      await journey.step('six stations and the turn', async () => {
        // Upright one tap on the sixth draws the way there; on its side each is tapped.
        const tapped = way === 'portrait' ? six.slice(-1) : six;
        for (const { id } of tapped) await hand.tap(await editor.node(id));
        await hand.tap(editor.button('Turned here'));
      });
      await journey.step('a note', async () => {
        await hand.tap(editor.tool('Mark'));
        await hand.tap(editor.at(120, 60));
        await hand.typeOn(NOTE);
        await journey.look(`writing a note, ${way}`, { axe: false });
        await sound(device, editor, { typingOnItsSide: way === 'landscape' });
        if (way === 'landscape' && device.phone) await hand.done();
      });
      await journey.step('save', () => save(device, editor));
    };
    if (way === 'portrait') await journey.count('R1', draw);
    else await draw();
    const stored = (await drawingOf(640))!;
    const ids = [entrance.id, ...six.map(({ id }) => id)];
    expect(stored.map_id).toBe(map.id);
    expect(stored.parts).toHaveLength(1);
    expect(stored.parts![0]!.points.map((point) => point.node)).toEqual(ids);
    expect(stored.turned).toEqual({ part: stored.parts![0]!.id, point: 6 });
    expect(stored.route.map((leg) => leg.to)).toEqual(six.map(({ id }) => id));
    expect(stored.turn).toBe(six.at(-1)!.id);
    expect(stored.pins).toMatchObject([{ note: NOTE }]);
  } finally {
    if (way === 'landscape') await lowScreen(device, false);
  }
  await journey.step('the public page shows it', async () => {
    await page.goto('/dive/640');
    await expect(page.getByText(NOTE).first()).toBeAttached();
    await expect(page.getByText(/Turned /).first()).toBeAttached();
  });
}

test(
  'R1 a route along six stations with a turn and a note, portrait',
  { tag: ['@07-5.1', '@07-6.1', '@07-6.2', '@07-7.1', '@skip:safari'] },
  async ({ device, journey }) => drawARoute({ device, journey }, 'portrait'),
);

test(
  'R1 a route along six stations with a turn and a note, landscape',
  { tag: ['@07-5.1', '@07-6.1', '@07-6.2', '@07-7.1', '@skip:safari'] },
  async ({ device, journey }) => {
    await drawARoute({ device, journey }, 'landscape');
  },
);

test(
  'R2 a free route on open water',
  { tag: ['@07-5.1', '@07-6.1', '@07-7.1', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(180_000);
    const { hand } = device;
    await removeLeftovers('nld-grasbroek', /^(Act 7\d|J7\d) /, 641);
    await openDive(device, 641);
    const spots = [
      [100, 120],
      [180, 90],
      [260, 140],
      [230, 220],
      [140, 230],
    ] as const;
    await journey.count('R2', async () => {
      const editor = await openRoute(device, 641);
      for (const [x, y] of spots) await hand.tap(editor.at(x, y));
      await expect(editor.hint).toContainText(new RegExp(`\\d+ m\\. ${tapWord(device)} on\\.`));
      await journey.look('a free route');
      await sound(device, editor);
      await save(device, editor);
    });
    const stored = (await drawingOf(641))!;
    expect(stored.parts).toHaveLength(1);
    const { points } = stored.parts![0]!;
    expect(points).toHaveLength(spots.length);
    // In the shape that was tapped, whatever the scale of the view.
    const scale = (points[2]!.x - points[0]!.x) / (spots[2][0] - spots[0][0]);
    expect(scale).toBeGreaterThan(0);
    points.forEach((point, at) => {
      expect(
        Math.hypot(
          point.x - points[0]!.x - (spots[at]![0] - spots[0][0]) * scale,
          point.y - points[0]!.y - (spots[at]![1] - spots[0][1]) * scale,
        ),
        `point ${at + 1}`,
      ).toBeLessThan(6 * scale);
    });
  },
);

test(
  'R3 correct a saved route',
  { tag: ['@07-5.1', '@07-6.3', '@07-6.2', '@07-7.1', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { hand } = device;
    await removeLeftovers(CAVE, /^(Act 74|J7\d) /, 640);
    const map = await caveOfDives();
    const entrance = map.nodes.find((node) => node.type === 'entrance')!;
    const six = wayIn(map, 6);
    // An overlay as it was stored before 29 December 2026: it opens and can be corrected.
    await api.setOverlay(640, {
      map_id: map.id,
      revision: map.revision,
      route: six.map((node, at) => ({ from: at ? six[at - 1]!.id : entrance.id, to: node.id })),
      turn: six[5]!.id,
      path: [],
      turn_at: null,
      pins: [{ id: 'p1', x: six[2]!.x, y: six[2]!.y + 30, note: NOTE }],
      note: '',
    });
    const before = (await drawingOf(640))!;
    await openDive(device, 640);
    await journey.count('R3', async () => {
      const editor = await openRoute(device, 640);
      await journey.look('a saved route');
      await journey.step('take the last part off', async () => {
        await hand.tap(await editor.node(six[3]!.id));
        await hand.tap(editor.button('End here'));
      });
      await journey.step('move the pin and change its note', async () => {
        const box = (await editor.art.boundingBox())!;
        const head = (await editor.frame.locator('.pin[data-id="p1"] .pin-shape').boundingBox())!;
        const from = { x: head.x + head.width / 2 - box.x, y: head.y + head.height / 3 - box.y };
        if (device.phone) await hand.tap(editor.at(from.x, from.y));
        await hand.drag(editor.at(from.x, from.y), editor.at(from.x + 40, from.y + 50));
        await hand.type(editor.field('1. Text'), 'the jump, on the left');
        await journey.look('a corrected note', { axe: false });
        await sound(device, editor);
      });
      await save(device, editor);
    });
    const after = (await drawingOf(640))!;
    expect(after.parts![0]!.points.map((point) => point.node)).toEqual([
      entrance.id,
      ...six.slice(0, 4).map(({ id }) => id),
    ]);
    expect(after.route).toEqual(before.route.slice(0, 4));
    expect(after.turn).toBeNull();
    expect(after.turned ?? null).toBeNull();
    expect(after.pins[0]!.note).toBe('the jump, on the left');
    expect(after.pins[0]!.x).toBeGreaterThan(before.pins[0]!.x);
    expect(after.pins[0]!.y).toBeGreaterThan(before.pins[0]!.y);
  },
);

test(
  'R4 pick a map, change your mind, choose none',
  { tag: ['@07-5.2', '@07-7.1', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { page, hand } = device;
    await removeLeftovers(TOWER, /^(J7\d|Cave line) /, 645);
    const [first] = await api.mapsOf(TOWER);
    const second = await caveLine(TOWER, `J70 second map ${lane}`);
    try {
      await openDive(device, 645);
      const editor = editorOf(page, 'Overlay editor');
      const draw = drawButton(page);
      const tile = (title: string) =>
        editor.frame.locator('button.tile').filter({ hasText: title });
      const other = editor.frame.locator('button.tile').filter({ hasNotText: second.title });
      const remove = page.getByRole('button', { name: 'Remove route' });
      const saveDive = page.getByRole('button', { name: 'Save', exact: true });
      const saved = () => expect(page.getByText('Dive #645 saved')).toBeVisible();

      await journey.count('R4', async () => {
        await reach(device, draw);
        await hand.tap(draw);
        await expect(editor.frame.locator('button.tile')).toHaveCount(2);
        await journey.look('which map');
        await sound(device, editor);
        await hand.tap(other);
        await expect(editor.art).toBeVisible();
        await hand.tap(editor.tool('More'));
        await hand.tap(tile(second.title));
        await expect(editor.station('n8')).toBeVisible();
        await journey.look('a chosen map');
        await hand.tap(editor.button('Close'));
        await expect(remove).toHaveCount(0);
        await hand.tap(saveDive);
      });
      await saved();
      expect(await drawingOf(645)).toBeNull();

      await journey.step('choosing a map again brings its route back', async () => {
        await reach(device, draw);
        await hand.tap(draw);
        await hand.tap(other);
        await hand.tap(editor.at(150, 150));
        await hand.tap(editor.at(200, 220));
        const drawn = await editor.hint.textContent();
        await save(device, editor);
        const stored = (await drawingOf(645))!;
        expect(stored.map_id).toBe(first!.id);
        expect(stored.parts![0]!.points).toHaveLength(2);
        await hand.tap(editor.tool('More'));
        await hand.tap(tile(second.title));
        await expect(editor.station('n8')).toBeVisible();
        await hand.tap(editor.tool('More'));
        await hand.tap(other);
        await expect(editor.station('n8')).toHaveCount(0);
        await hand.tap(editor.tool('Route'));
        await expect(editor.button('Clear')).toBeEnabled();
        await expect(editor.hint).toHaveText(drawn!);
        if (await editor.button('Save').isEnabled()) await save(device, editor);
        const again = (await drawingOf(645))!;
        expect(again.map_id).toBe(stored.map_id);
        expect(again.parts).toEqual(stored.parts);
      });

      const drawTwoPoints = async () => {
        await reach(device, draw);
        await hand.tap(draw);
        await hand.tap(other);
        await hand.tap(editor.at(150, 150));
        await hand.tap(editor.at(200, 220));
        await save(device, editor);
      };
      await journey.step('a drawing is chosen away with "Remove route"', async () => {
        await hand.tap(editor.button('Close'));
        await reach(device, remove);
        await hand.tap(remove);
        await expect(remove).toHaveCount(0);
        await hand.tap(saveDive);
        // The words of the save before this one may still be on the screen.
        await expect.poll(() => drawingOf(645)).toBeNull();
      });
      await journey.step('after removing it, a new route is drawn and saved', async () => {
        await drawTwoPoints();
        expect((await drawingOf(645))!.parts![0]!.points).toHaveLength(2);
      });
    } finally {
      await removeLeftovers(TOWER, /^J70 /, 645);
    }
  },
);

test(
  'R5 a route on the largest map, with zooming and panning',
  { tag: ['@07-5.1', '@07-6.1', '@07-6.4', '@07-7.1', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { hand } = device;
    await api.setOverlay(602, null);
    const map = (await api.mapsOf(LARGE))[0]!;
    const [first, second] = wayIn(map, 2);
    const entrance = map.nodes.find((node) => node.type === 'entrance')!;
    await openDive(device, 602);
    await journey.count('R5', async () => {
      const editor = await openRoute(device, 602);
      await journey.look('the largest map, at the entrance');
      await hand.tap(await editor.node(first!.id));
      await expect(editor.button('Clear')).toBeEnabled();
      const view = () => editor.frame.locator('g.view').getAttribute('transform');
      const before = await view();
      await hand.tap(editor.button('Zoom out'));
      await expect.poll(view).not.toBe(before);
      const zoomed = await view();
      await hand.drag(editor.at(300, 80), editor.at(240, 130));
      await expect.poll(view, 'the drag moved the map').not.toBe(zoomed);
      await hand.tap(await editor.node(second!.id));
      await expect(editor.hint).toContainText(new RegExp(`\\d+ m\\. ${tapWord(device)} on`));
      await sound(device, editor);
      await save(device, editor);
    });
    // Panning over the stations added nothing, and the tap after it found its station.
    const stored = (await drawingOf(602))!;
    expect(stored.route.map((leg) => leg.to)).toEqual([first!.id, second!.id]);
    expect(stored.parts![0]!.points.map((point) => point.node)).toEqual([
      entrance.id,
      first!.id,
      second!.id,
    ]);
  },
);

test(
  'R6 a route that was not saved is back after a reload and a new sign-in',
  { tag: ['@07-7.2', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { page, hand } = device;
    await removeLeftovers(CAVE, /^(Act 74|J7\d) /, 640);
    const map = await caveOfDives();
    const [first] = wayIn(map, 1);
    await openDive(device, 640);
    let editor = await openRoute(device, 640);
    await hand.tap(await editor.node(first!.id));
    await expect(editor.status).toHaveText('Not saved yet');
    await page.waitForTimeout(600);
    await journey.step('the session has ended', async () => {
      journey.expectErrors(/status of 401/, /Not signed in/);
      await page.context().clearCookies();
      await hand.tap(editor.button('Save'));
      await expect(editor.frame.getByRole('alert')).toContainText('You are signed out');
      await expect(editor.status).toHaveText('Log in again to save');
      await expect(editor.frame.getByRole('link', { name: 'Log in' })).toBeVisible();
      await journey.look('signed out while drawing on the map');
      await device.signIn();
    });
    await journey.step('reload', async () => {
      await page.reload();
      await expect(drawButton(page)).toBeVisible();
      editor = await openRoute(device, 640);
      await expect(editor.frame.getByText('Not saved yet, from')).toBeVisible();
      await expect(editor.status).toHaveText('Not saved yet');
      await journey.look('a restored route');
      await expect(editor.art.locator('.route-layer circle.end')).toHaveCount(1);
    });
    await journey.step('Discard gives the restored route up', async () => {
      await hand.tap(editor.button('Discard'));
      await expect(editor.frame.getByText('Not saved yet, from')).toHaveCount(0);
      await expect(editor.status).toHaveText('Nothing drawn yet');
      await expect(editor.art.locator('.route-layer circle.end')).toHaveCount(0);
      await page.reload();
      editor = await openRoute(device, 640);
      await expect(editor.status).toHaveText('Nothing drawn yet');
      await expect(editor.frame.getByText('Not saved yet, from')).toHaveCount(0);
    });
    expect(await drawingOf(640)).toBeNull();
  },
);

// ── Two fingers ──

test.describe('two fingers', () => {
  test.use({
    chromeOptions: { viewport: { width: 393, height: 695 }, hasTouch: true, isMobile: true },
  });

  test(
    'a pinch zooms the drawing, not the page, and changes nothing',
    { tag: ['@07-2.6', '@07-6.4', '@skip:safari'] },
    async ({ device, journey }: { device: Device; journey: Journey }) => {
      const { page, hand } = device;
      await openMaps(device, LARGE);
      const editor = editorOf(page, 'Map editor');
      const edit = page.getByRole('button', { name: /^Edit / }).first();
      if (lane === 'ios') {
        await reach(device, edit);
        await hand.tap(edit);
      } else await edit.tap();
      await expect(editor.art).toBeVisible();
      const transform = () => editor.frame.locator('g.view').getAttribute('transform');
      const before = await transform();
      await journey.step('spread two fingers', async () => {
        if (lane === 'webkit') await trackpadPinch(editor.art, 3);
        else await hand.pinch(editor.at(200, 250), 3);
        await expect.poll(transform).not.toBe(before);
        expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1);
        await expect(editor.button('Undo')).toBeDisabled();
        await expect(editor.status).toHaveText('Saved');
        await journey.look('zoomed with two fingers');
      });
    },
  );
});
