import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { journeyIphone, simctl } from '../ios/simulator.ts';
import { countAction } from '../support/actions.ts';
import { ownerApi } from '../support/device/session.ts';
import type { Device, Target } from '../support/device/types.ts';
import { expect, test, type Journey } from '../support/journey.ts';

/**
 * The two editors on the iPhone, one test per task of docs/flows/EDITORS.md, with real touches.
 * `journey.count` holds the shortest path; docs/flows/07-editors.md lists its steps.
 */

interface Point {
  x: number;
  y: number;
}
interface Station extends Point {
  [field: string]: unknown;
  id: string;
  type: string;
  label: string;
  depth: number | null;
}
interface Shape {
  id: string;
  kind: string;
  points: Point[];
}
interface StoredMap {
  id: string;
  revision: number;
  title: string;
  nodes: Station[];
  edges: { from: string; to: string }[];
  areas: Shape[];
  lines: Shape[];
  underlay: { scale: number; dx: number; dy: number } | null;
}
interface Route {
  map_id: string;
  revision: number;
  route: { from: string; to: string }[];
  turn: string | null;
  path: Point[];
  turn_at: number | null;
  pins: { id: string; x: number; y: number; note: string }[];
  note: string;
}

// ── What is stored, asked beside the browser ──

async function api<T>(method: string, at: string, body?: unknown): Promise<T> {
  const { status, json } = await ownerApi('ios', method, `/api/v1/admin/${at}`, body);
  if (status >= 300) throw new Error(`${method} ${at}: ${status} ${JSON.stringify(json)}`);
  return json as T;
}

async function mapsOf(site: string): Promise<StoredMap[]> {
  const { maps } = await api<{ maps: { drawn?: StoredMap | null }[] }>('GET', `sites/${site}`);
  return maps.flatMap((map) => map.drawn ?? []);
}

async function newestMap(site: string, before: StoredMap[]): Promise<StoredMap> {
  const added = (await mapsOf(site)).filter((map) => !before.some((old) => old.id === map.id));
  expect(added).toHaveLength(1);
  return added[0]!;
}

const makeMap = (site: string, title: string, data: object) =>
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
  });

/** A cave line of eight stations with a side passage, 20 m apart. */
const caveLine = (site: string, title: string) =>
  makeMap(site, title, {
    nodes: [0, 1, 2, 3, 4, 5, 6, 7].map((at) => ({
      id: `n${at + 1}`,
      x: at * 20,
      y: at % 2 ? 15 : 0,
      type: at ? 'station' : 'entrance',
      depth: 3 + at,
    })),
    edges: [1, 2, 3, 4, 5, 6, 7].map((at) => ({ from: `n${at}`, to: `n${at + 1}` })),
  });

interface Dive {
  map_annotation: Route | null;
  people?: { id: string }[];
  [field: string]: unknown;
}
const dive = (number: number) => api<Dive>('GET', `dives/${number}`);

async function setRoute(number: number, annotation: Route | null): Promise<void> {
  const stored = await dive(number);
  await api('PUT', `dives/${number}`, {
    ...stored,
    people_ids: stored.people_ids ?? stored.people?.map((person) => person.id) ?? [],
    map_annotation: annotation,
  });
}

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

// ── The full-screen frame both editors share ──

function frameOf(page: Page, label: 'Map editor' | 'Route on the map') {
  const frame = page.locator(`dialog.map-frame[aria-label="${label}"]`);
  const art = frame.locator('svg.sitemap');
  const button = (name: string): Locator => frame.getByRole('button', { name, exact: true });
  return {
    frame,
    art,
    button,
    at: (x: number, y: number): Target => ({ in: art, at: { x, y } }),
    tool: (name: string): Locator => frame.locator('.tool').filter({ hasText: name }),
    station: (id: string): Locator => frame.locator(`.node[data-id="${id}"] .hit`),
    depth: frame.getByLabel('Depth (m)'),
    name: frame.getByLabel('Name'),
    status: frame.locator('.status'),
    savedText: label === 'Map editor' ? 'Saved' : 'Dive saved',
    hint: frame.locator('.hint'),
  };
}
type Frame = ReturnType<typeof frameOf>;

/**
 * Points 3 and 6 of EDITORS.md: big enough, on the screen, and the page behind stands still.
 *
 * `typingOnItsSide`: the phone lies on its side with the keyboard open. Safari then leaves 41 px,
 * or 37 px when the keyboard was last used upright. Dennis accepted both (28 December 2026)
 * for the note being typed; no other field is let through here.
 * It holds only when the screen has no 44 px left, and the field must then fill all there is.
 */
async function comfortable(editor: Frame, { typingOnItsSide = false } = {}): Promise<void> {
  const wrong = await editor.frame.evaluate((dialog: Element, typingOnItsSide: boolean) => {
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
    const controls = 'button, a, select, textarea, input:not([type=file])';
    for (const control of dialog.querySelectorAll(controls)) {
      // An open sheet scrolls: there only the size counts.
      const scrolls = Boolean(control.closest('.sheet-body'));
      const box = control.getBoundingClientRect();
      if (!box.width) continue;
      const name =
        control.getAttribute('aria-label') ?? control.textContent?.trim() ?? control.tagName;
      const noRoom =
        typingOnItsSide &&
        control === document.activeElement &&
        control.matches('.note > input') &&
        view.height < 43.5;
      const least = noRoom ? Math.max(36.5, view.height - 1) : 43.5;
      if (box.width < 43.5 || box.height < least)
        found.push(`${name} is ${Math.round(box.width)} x ${Math.round(box.height)}`);
      if (scrolls) continue;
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
  expect(wrong).toEqual([]);
}

/** Signed in, with nothing an earlier journey left in the browser. */
async function begin(device: Device): Promise<void> {
  await device.signIn();
  await device.page.goto('/admin');
  await device.page.evaluate(() => {
    localStorage.clear();
    // "On the map" stays open once it was opened: Dennis uses it for every dive.
    localStorage.setItem('dl-disclosure:dive-form-map', '1');
  });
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

async function openRoute(device: Device, number: number): Promise<Frame> {
  const { page, hand } = device;
  const draw = page.getByRole('button', { name: /^(Draw|Edit) on the map$/ });
  await reach(device, draw);
  await hand.tap(draw);
  const editor = frameOf(page, 'Route on the map');
  await expect(editor.art, `the map of dive ${number}`).toBeVisible();
  return editor;
}

async function openDive(device: Device, number: number): Promise<void> {
  await begin(device);
  await device.page.goto(`/admin/dives/${number}`);
  await expect(device.page.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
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

const saved = (editor: Frame) =>
  expect(editor.status).toHaveText(editor.savedText, { timeout: 15_000 });

// ── Map editor ──

test(
  'M1 a new map from OpenStreetMap with the entry and two depths',
  { tag: ['@07-1.1', '@07-1.2', '@07-2.1', '@07-4.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page, hand } = device;
    const before = await mapsOf('nld-vinkeveen');
    await openMaps(device, 'nld-vinkeveen');
    const editor = frameOf(page, 'Map editor');
    await journey.count('M1', async () => {
      await journey.step('start from OpenStreetMap', async () => {
        await hand.tap(page.getByRole('button', { name: 'Start from OpenStreetMap' }));
        await expect(editor.art).toBeVisible({ timeout: 20_000 });
        await expect(editor.hint).toContainText('Tap where the entry is');
        await journey.look('starter map');
        await comfortable(editor);
      });
      await journey.step('the entry and two depths', async () => {
        await hand.tap(editor.at(60, 200));
        await hand.tap(editor.at(150, 150));
        await hand.type(editor.depth, '5');
        await journey.look('typing a depth', { axe: false });
        await comfortable(editor);
        // The keyboard is open: only the upper part of the drawing is on the screen.
        await hand.tap(editor.at(230, 110));
        await hand.typeOn('9,5');
      });
      await journey.step('save', async () => {
        await hand.tap(editor.button('Save'));
        await saved(editor);
        await journey.look('saved');
      });
    });
    const map = await newestMap('nld-vinkeveen', before);
    const way = map.nodes.filter((node) => node.type !== 'object');
    expect(way.map((node) => node.type)).toEqual(['entry', 'station', 'station']);
    expect(way.map((node) => node.depth)).toEqual([null, 5, 9.5]);
    expect(map.lines.length + map.areas.length).toBeGreaterThan(0);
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
  { tag: ['@07-1.1', '@07-1.3', '@07-2.1', '@07-4.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { page, hand } = device;
    const before = await mapsOf('nld-zwembad');
    await openMaps(device, 'nld-zwembad');
    const editor = frameOf(page, 'Map editor');
    await journey.count('M2', async () => {
      await journey.step('an empty stick map says how to begin', async () => {
        await hand.tap(page.getByRole('button', { name: 'Blank stick map' }));
        await expect(editor.hint).toContainText('Tap where the entrance is');
        await journey.look('empty map');
      });
      await journey.step('eight stations with their depths', async () => {
        const view = () =>
          editor.frame
            .locator('g.view')
            .evaluate(
              (drawn: Element) =>
                `${drawn.closest('svg')!.getAttribute('viewBox')} ${drawn.getAttribute('transform')}`,
            );
        let still: string | null = null;
        for (const [index, [x, y, depth]] of LINE.entries()) {
          await hand.tap(editor.at(x, y));
          if (index) await hand.typeOn(depth);
          else await hand.type(editor.depth, depth);
          still ??= await view();
          expect(await view(), `the view after station ${index + 1}`).toBe(still);
        }
        await journey.look('eight stations', { axe: false });
        await comfortable(editor);
      });
      await journey.step('a side passage from the fourth', async () => {
        await hand.tap(editor.at(175, 120));
        await hand.tap(editor.at(170, 190));
      });
      await journey.step('save', async () => {
        await hand.tap(editor.button('Save'));
        await saved(editor);
      });
    });
    await journey.step('a finger beside a level line picks it', async () => {
      await hand.tap(editor.tool('Select'));
      // Its length stands on the line and would take the tap.
      await hand.tap(editor.button('Line lengths'));
      const line = editor.frame.locator('.edge[data-id="n7|n8"] .line');
      const [box, at] = [(await editor.art.boundingBox())!, (await line.boundingBox())!];
      const middle = { x: at.x + at.width / 2 - box.x, y: at.y + at.height / 2 - box.y };
      await hand.tap(editor.at(middle.x, middle.y + 7));
      await expect(editor.button('Delete line')).toBeVisible();
    });
    const map = await newestMap('nld-zwembad', before);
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
  },
);

test(
  'M3 trace over a picture: place it, scale it, draw five points',
  { tag: ['@07-1.3', '@07-3.1', '@07-2.1', '@07-4.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { page, hand } = device;
    const before = await mapsOf('nld-zwembad');
    await openMaps(device, 'nld-zwembad');
    const editor = frameOf(page, 'Map editor');
    const picture = editor.frame.locator('svg image');
    let metresPerPixel = 0;
    await journey.count('M3', async () => {
      await journey.step('a picture under a blank site map', async () => {
        await hand.tap(page.getByRole('button', { name: 'Blank site map' }));
        await hand.tap(editor.tool('More'));
        await journey.look('the More sheet');
        await comfortable(editor);
        // The tap on the button and the choice in the phone's own picker, which no test can open.
        countAction(2);
        await device.upload(editor.frame.locator('input[type="file"]'), [
          path.join(import.meta.dirname, 'files', 'phone-photo.jpg'),
        ]);
        await expect(editor.hint).toContainText('Drag the picture into place', { timeout: 20_000 });
        await expect(editor.frame.locator('svg image')).toBeVisible();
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
        await hand.tap(editor.button('Set the scale'));
        await hand.tap(editor.at(120, 120));
        await hand.tap(editor.at(280, 120));
        await hand.typeOn('40');
        await journey.look('the scale', { axe: false });
        await comfortable(editor);
        await hand.tap(editor.button('Set scale'));
        await expect(editor.button('Set scale')).toHaveCount(0);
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
        for (const [x, y] of [
          [100, 100],
          [160, 140],
          [220, 110],
          [260, 170],
          [200, 210],
        ] as const)
          await hand.tap(editor.at(x, y));
        await hand.tap(editor.button('Save'));
        await saved(editor);
        await journey.look('traced', { axe: false });
      });
    });
    const map = await newestMap('nld-zwembad', before);
    expect(map.nodes).toHaveLength(5);
    // The two spots tapped 160 points apart are 40 m apart.
    expect(map.underlay!.scale / metresPerPixel).toBeGreaterThan(0.97);
    expect(map.underlay!.scale / metresPerPixel).toBeLessThan(1.03);
  },
);

async function correctAMap(
  { device, journey }: { device: Device; journey: Journey },
  way: 'portrait' | 'landscape',
) {
  test.setTimeout(240_000);
  const { page, hand } = device;
  const title = `Correct me ${way} ${Date.now()}`;
  const made = await caveLine('nld-zwembad', title);
  await openMaps(device, 'nld-zwembad');
  const editor = frameOf(page, 'Map editor');
  if (way === 'landscape') await device.rotate('landscape');
  try {
    const edit = page.getByRole('button', { name: `Edit ${title}` });
    await reach(device, edit);
    const correct = async () => {
      await hand.tap(edit);
      await expect(editor.art).toBeVisible();
      await expect(editor.status).toHaveText('Saved');
      await journey.step('move a point and change its depth', async () => {
        await hand.tap(editor.station('n3'));
        const box = await editor.art.boundingBox();
        const at = await editor.station('n3').boundingBox();
        const from = { x: at!.x + at!.width / 2 - box!.x, y: at!.y + at!.height / 2 - box!.y };
        await hand.drag(editor.at(from.x, from.y), editor.at(from.x, from.y + 45));
        await hand.type(editor.depth, '7,5');
        await journey.look(`a moved point, ${way}`, { axe: way === 'landscape' });
        await comfortable(editor);
      });
      await journey.step('delete a line, then undo two steps', async () => {
        // On its side the keyboard leaves no room for the map: a person puts it away.
        if (way === 'landscape') await hand.done();
        await hand.tap(editor.frame.locator('.edge[data-id="n6|n7"]'));
        await hand.tap(editor.button('Delete line'));
        await expect(editor.frame.locator('.edge[data-id="n6|n7"]')).toHaveCount(0);
        await hand.tap(editor.button('Undo'));
        await hand.tap(editor.button('Undo'));
        await expect(editor.frame.locator('.edge[data-id="n6|n7"]')).toHaveCount(1);
      });
      await journey.step('save', async () => {
        await hand.tap(editor.button('Save'));
        await saved(editor);
      });
    };
    if (way === 'portrait') await journey.count('M4', correct);
    else await correct();
    const map = (await mapsOf('nld-zwembad')).find((item) => item.id === made.id)!;
    expect(map.edges).toEqual(made.edges);
    const moved = map.nodes.find((node) => node.id === 'n3')!;
    expect(moved.depth).toBe(5);
    expect(moved.y).toBeGreaterThan(5);
    for (const node of map.nodes.filter((item) => item.id !== 'n3'))
      expect(node).toMatchObject(made.nodes.find((item) => item.id === node.id)!);
  } finally {
    if (way === 'landscape') await device.rotate('portrait');
  }
}

test(
  'M4 correct a map, portrait',
  { tag: ['@07-1.4', '@07-2.2', '@07-2.5', '@07-4.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => correctAMap({ device, journey }, 'portrait'),
);

test(
  'M4 correct a map, landscape',
  { tag: ['@07-1.4', '@07-2.2', '@07-2.5', '@07-4.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => correctAMap({ device, journey }, 'landscape'),
);

test(
  'M5 an area, a line and an object with a name',
  { tag: ['@07-1.3', '@07-2.3', '@07-2.4', '@07-4.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { page, hand } = device;
    const before = await mapsOf('nld-zwembad');
    await openMaps(device, 'nld-zwembad');
    const editor = frameOf(page, 'Map editor');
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
        await hand.tap(editor.button('Finish'));
      });
      await journey.step('a line across it', async () => {
        await hand.tap(editor.tool('Line'));
        for (const [x, y] of [
          [60, 160],
          [200, 180],
          [330, 220],
        ] as const)
          await hand.tap(editor.at(x, y));
        await hand.tap(editor.button('Finish'));
        await journey.look('an area and a line');
      });
      await journey.step('an object with a name', async () => {
        await hand.tap(editor.tool('Object'));
        await hand.tap(editor.at(200, 300));
        const view = () => editor.frame.locator('g.view').getAttribute('transform');
        const before = await view();
        await hand.type(editor.name, 'The old bus');
        // The keyboard would cover it: the map moves so that it stays in sight.
        expect(await view()).not.toBe(before);
        const [art, bus] = [
          (await editor.art.boundingBox())!,
          (await editor.frame.locator('g.node.selected').boundingBox())!,
        ];
        expect(bus.y).toBeGreaterThanOrEqual(art.y);
        expect(bus.y + bus.height).toBeLessThanOrEqual(art.y + art.height);
        await journey.look('a named object', { axe: false });
        await comfortable(editor);
        await hand.tap(editor.button('Save'));
        await saved(editor);
        await expect.poll(view, 'the map is back where it was').toBe(before);
      });
    });
    const map = await newestMap('nld-zwembad', before);
    expect(map.areas.map((area) => area.points.length)).toEqual([3]);
    expect(map.lines.map((line) => line.points.length)).toEqual([3]);
    expect(map.nodes).toMatchObject([{ type: 'object', label: 'The old bus' }]);
  },
);

test(
  'M6 find a point on the largest map and change it',
  { tag: ['@07-1.4', '@07-2.2', '@07-2.6', '@07-4.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { page, hand } = device;
    const [before] = await mapsOf('mex-fenomeno');
    await openMaps(device, 'mex-fenomeno');
    const editor = frameOf(page, 'Map editor');
    const depth = before!.nodes.find((node) => node.label === 'Breakdown Room')!.depth;
    const next = depth === 14.5 ? '15.5' : '14.5';
    await journey.count('M6', async () => {
      const shown = page.getByRole('button', { name: /^Edit / }).first();
      await reach(device, shown);
      await hand.tap(shown);
      await expect(editor.art).toBeVisible();
      await journey.look('the largest map');
      await journey.step('find the point', async () => {
        await hand.type(editor.frame.getByLabel('Find a station'), 'breakdown');
        await hand.tap(editor.frame.locator('.find li button').first());
        await expect(editor.name).toHaveValue('Breakdown Room');
        await journey.look('found', { axe: false });
        await comfortable(editor);
      });
      await journey.step('change and save it', async () => {
        await hand.type(editor.depth, next);
        await expect(editor.frame.locator('.node.selected')).toContainText(`${next} m`);
        await hand.tap(editor.button('Save'));
        await saved(editor);
      });
    });
    const [after] = await mapsOf('mex-fenomeno');
    expect(after!.revision).toBe(before!.revision + 1);
    expect(after!.nodes.filter((node, i) => node.depth !== before!.nodes[i]!.depth)).toMatchObject([
      { label: 'Breakdown Room', depth: Number(next) },
    ]);
  },
);

test(
  'find a point on the largest map with the phone on its side',
  { tag: ['@07-2.6', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(180_000);
    const { page, hand } = device;
    await openMaps(device, 'mex-fenomeno');
    await device.rotate('landscape');
    try {
      const editor = frameOf(page, 'Map editor');
      const edit = page.getByRole('button', { name: /^Edit / }).first();
      await reach(device, edit);
      await hand.tap(edit);
      await hand.type(editor.frame.getByLabel('Find a station'), 'breakdown');
      const best = editor.frame.locator('.find li button').first();
      await expect(best).toContainText('Breakdown Room');
      await journey.look('the best match beside the field', { axe: false });
      await hand.tap(best);
      await expect(editor.name).toHaveValue('Breakdown Room');
      await expect(editor.art).toBeVisible();
      await expect(editor.status).toHaveText('Saved');
    } finally {
      // Turned while the keyboard slides away, Safari keeps the room of the keyboard, on the next
      // page too. A person does not turn the phone that fast.
      await page.waitForTimeout(1_000);
      await device.rotate('portrait');
    }
  },
);

test(
  'M7 keep house: first, order, delete, a commons map, and work that was not saved',
  { tag: ['@07-1.5', '@07-1.6', '@07-4.2', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(300_000);
    const { page, hand } = device;
    const site = 'nld-zwembad';
    const stamp = Date.now();
    const names = [`First ${stamp}`, `Second ${stamp}`];
    for (const name of names) await caveLine(site, name);
    await openMaps(device, site);
    const row = (name: string) => page.getByRole('listitem').filter({ hasText: name });
    await journey.step('a map one place up, and down again', async () => {
      const order = async () =>
        (await mapsOf(site)).map((map) => map.title).filter((title) => names.includes(title));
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
      const stored = (await mapsOf(site)).find((map) => map.title === names[1])!;
      const { default_map: shown } = await api<{ default_map: string }>('GET', `sites/${site}`);
      expect(shown).toBe(`drawn:${stored.id}`);
      await expect(page.getByRole('button', { name: `Move ${names[1]} down` })).toBeDisabled();
      await journey.look('several maps');
      await expect(page.locator('.toast-message')).toHaveCount(0, { timeout: 15_000 });
    });
    await journey.step('delete one', async () => {
      const remove = row(names[0]!).getByRole('button', { name: /Delete/ });
      await reach(device, remove);
      await hand.tap(remove);
      await hand.tap(page.getByRole('dialog').getByRole('button', { name: 'Delete' }));
      await expect(row(names[0]!)).toHaveCount(0);
    });
    const editor = frameOf(page, 'Map editor');
    await journey.step('unsaved work is back after a reload', async () => {
      const edit = page.getByRole('button', { name: `Edit ${names[1]}` });
      await reach(device, edit);
      await hand.tap(edit);
      await hand.tap(editor.station('n2'));
      await hand.type(editor.name, 'Kept');
      await expect(editor.status).toHaveText('Not saved yet');
      await page.reload();
      await expect(page.getByText('Your unsaved drawing from')).toBeVisible();
      await journey.look('unsaved work is back');
    });
    await journey.step('another app comes in front', async () => {
      const draw = page.getByRole('button', { name: 'Draw on the map' });
      await reach(device, draw);
      await hand.tap(draw);
      await otherAppAndBack(page);
      await expect(editor.status).toHaveText('Not saved yet');
      await comfortable(editor);
    });
    await journey.step('the session has ended: kept, and there after signing in', async () => {
      journey.expectErrors(/status of 401/);
      await page.context().clearCookies();
      await hand.tap(editor.button('Save'));
      await expect(editor.frame.getByRole('alert')).toContainText('You are signed out');
      await journey.look('signed out while drawing');
      await device.signIn();
      await page.goto(`/admin/sites/${site}/maps`);
      await expect(page.getByText('Your unsaved drawing from')).toBeVisible();
    });
    await journey.step('no connection: kept, and saved later', async () => {
      const draw = page.getByRole('button', { name: 'Draw on the map' });
      await reach(device, draw);
      await hand.tap(draw);
      journey.expectErrors(/network connection|Load failed|timed out|could not connect/i);
      await device.offline(true);
      await hand.tap(editor.button('Save'));
      await expect(editor.frame.getByRole('alert')).toContainText('kept in this browser', {
        // The phone gives up on a silent server after a minute.
        timeout: 75_000,
      });
      await device.offline(false);
      await hand.tap(editor.button('Save'));
      await saved(editor);
      const stored = (await mapsOf(site)).find((map) => map.title === names[1])!;
      expect(stored.nodes[1]!.label).toBe('Kept');
    });
    await journey.step('opening a map and looking around changes nothing', async () => {
      await hand.tap(editor.button('Close the drawing'));
      const stored = (await mapsOf(site)).find((map) => map.title === names[1])!;
      await page.goto(`/admin/sites/${site}/maps`);
      const edit = page.getByRole('button', { name: `Edit ${names[1]}` });
      await reach(device, edit);
      await hand.tap(edit);
      await hand.tap(editor.station('n4'));
      await hand.tap(editor.button('Zoom in'));
      await expect(editor.status).toHaveText('Saved');
      await expect(editor.button('Save')).toBeDisabled();
      await hand.tap(editor.button('Close the drawing'));
      expect((await mapsOf(site)).find((map) => map.id === stored.id)).toEqual(stored);
    });
    await journey.step('a commons map is copied before it is changed', async () => {
      const shared = await mapsOf('egy-shaab-samadai');
      await page.goto('/admin/sites/egy-shaab-samadai/maps');
      const shown = page.getByRole('button', { name: /^Edit / }).first();
      await reach(device, shown);
      await hand.tap(shown);
      await expect(page.getByText('This map belongs to the commons')).toBeVisible();
      await journey.look('a commons map');
      await hand.tap(page.getByRole('button', { name: 'Make my own copy' }));
      await expect(editor.art).toBeVisible({ timeout: 20_000 });
      const copy = await newestMap('egy-shaab-samadai', shared);
      expect(copy.areas).toEqual(shared[0]!.areas);
    });
  },
);

test(
  'a finger beside a station, a drag across the map, undo and redo, on the largest map',
  { tag: ['@07-2.1', '@07-2.2', '@07-2.5', '@07-2.6', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { page, hand } = device;
    const [stored] = await mapsOf('mex-fenomeno');
    await openMaps(device, 'mex-fenomeno');
    const editor = frameOf(page, 'Map editor');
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
              return { ...one, beside, room };
            }),
          )
          .sort((a, b) => b.room - a.room)[0]!;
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
        waits[`choosing a station, ${zoom}`] = await timed(() =>
          hand.tap(editor.at(one.beside.x, one.beside.y)),
        );
        await expect(editor.frame.locator(`.node[data-id="${one.id}"]`), zoom).toHaveClass(
          /selected/,
        );
      }
      await expect(editor.status).toHaveText('Saved');
    });
    await journey.step(
      'a drag that starts on a station moves the map, not the station',
      async () => {
        const one = await station();
        const before = await view();
        await hand.drag(editor.at(one.x, one.y), editor.at(one.x - 50, one.y + 60));
        expect(await view()).not.toBe(before);
        await expect(editor.status).toHaveText('Saved');
        await expect(editor.button('Undo')).toBeDisabled();
        expect(await nodes()).toBe(stored!.nodes.length);
      },
    );
    await journey.step('a new point leaves the map where it is; undo and redo', async () => {
      await hand.tap(editor.tool('Station'));
      const before = await view();
      waits['placing a station'] = await timed(() => hand.tap(editor.at(60, 90)));
      expect(await view()).toBe(before);
      expect(await nodes()).toBe(stored!.nodes.length + 1);
      waits.undo = await timed(() => hand.tap(editor.button('Undo')));
      expect(await nodes()).toBe(stored!.nodes.length);
      waits.redo = await timed(() => hand.tap(editor.button('Redo')));
      expect(await nodes()).toBe(stored!.nodes.length + 1);
      await hand.tap(editor.button('Undo'));
      await expect(editor.status).toHaveText('Saved');
      await journey.look('after undo and redo', { axe: false });
      await comfortable(editor);
    });
    await journey.step('nothing keeps the finger waiting', () => {
      expect(Object.entries(waits).filter(([, wait]) => wait > 100)).toEqual([]);
      return Promise.resolve();
    });
  },
);

// ── Route editor ──

const NOTE = 'found the jump';

async function drawARoute(
  { device, journey }: { device: Device; journey: Journey },
  way: 'portrait' | 'landscape',
) {
  test.setTimeout(240_000);
  const { page, hand } = device;
  const [map] = await mapsOf('fra-cabouy');
  const six = wayIn(map!, 6);
  await setRoute(640, null);
  await openDive(device, 640);
  if (way === 'landscape') {
    // Safari leaves the least when the keyboard was used upright before, as in a form filled in
    // on the way here. Without this the height depends on the test that ran before.
    const field = page.getByLabel('Section / line');
    await reach(device, field);
    await hand.tap(field);
    await page.waitForFunction(
      'visualViewport.height < document.documentElement.clientHeight - 100',
    );
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await device.rotate('landscape');
  }
  try {
    const draw = async () => {
      const editor = await openRoute(device, 640);
      await journey.look(`the route editor, ${way}`);
      await comfortable(editor);
      await journey.step('six stations and the turn', async () => {
        for (const { id } of six) await hand.tap(editor.station(id));
        await hand.tap(editor.button('Turned here'));
      });
      await journey.step('a note', async () => {
        await hand.tap(editor.tool('Note'));
        await hand.tap(editor.at(120, 60));
        await hand.typeOn(NOTE);
        await journey.look(`writing a note, ${way}`, { axe: false });
        await comfortable(editor, { typingOnItsSide: way === 'landscape' });
        if (way === 'landscape') await hand.done();
      });
      await journey.step('save', async () => {
        await hand.tap(editor.button('Save'));
        await saved(editor);
      });
    };
    if (way === 'portrait') await journey.count('R1', draw);
    else await draw();
    const { map_annotation: route } = await dive(640);
    expect(route!.route.map((leg) => leg.to)).toEqual(six.map(({ id }) => id));
    expect(route!.turn).toBe(six.at(-1)!.id);
    expect(route!.pins).toMatchObject([{ note: NOTE }]);
  } finally {
    if (way === 'landscape') await device.rotate('portrait');
  }
  await journey.step('the public page shows it', async () => {
    await page.goto('/dive/640');
    await expect(page.getByText(NOTE).first()).toBeAttached();
  });
}

test(
  'R1 a route along six stations with a turn and a note, portrait',
  { tag: ['@07-5.1', '@07-6.1', '@07-6.2', '@07-7.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => drawARoute({ device, journey }, 'portrait'),
);

test(
  'R1 a route along six stations with a turn and a note, landscape',
  { tag: ['@07-5.1', '@07-6.1', '@07-6.2', '@07-7.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => drawARoute({ device, journey }, 'landscape'),
);

test(
  'R2 a free route on open water',
  { tag: ['@07-5.1', '@07-6.1', '@07-7.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(180_000);
    const { hand } = device;
    await setRoute(641, null);
    await openDive(device, 641);
    await journey.count('R2', async () => {
      const editor = await openRoute(device, 641);
      for (const [x, y] of [
        [100, 120],
        [180, 90],
        [260, 140],
        [230, 220],
        [140, 230],
      ] as const)
        await hand.tap(editor.at(x, y));
      await expect(editor.hint).toContainText('5 points');
      await journey.look('a free route');
      await comfortable(editor);
      await hand.tap(editor.button('Save'));
      await saved(editor);
    });
    expect((await dive(641)).map_annotation!.path).toHaveLength(5);
  },
);

test(
  'R3 correct a saved route',
  { tag: ['@07-5.1', '@07-6.3', '@07-6.2', '@07-7.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { hand } = device;
    const [map] = await mapsOf('fra-cabouy');
    const [entrance] = map!.nodes.filter((node) => node.type === 'entrance');
    const six = wayIn(map!, 6);
    await setRoute(640, {
      map_id: map!.id,
      revision: map!.revision,
      route: six.map((node, at) => ({ from: at ? six[at - 1]!.id : entrance!.id, to: node.id })),
      turn: six[5]!.id,
      path: [],
      turn_at: null,
      pins: [{ id: 'p1', x: six[2]!.x, y: six[2]!.y + 30, note: NOTE }],
      note: '',
    });
    const before = (await dive(640)).map_annotation!;
    await openDive(device, 640);
    await journey.count('R3', async () => {
      const editor = await openRoute(device, 640);
      await journey.look('a saved route');
      await journey.step('take the last part off', async () => {
        await hand.tap(editor.button('Shorten'));
        await hand.tap(editor.station(six[3]!.id));
      });
      await journey.step('move the pin and change its note', async () => {
        const pin = editor.frame.locator('.pin .hit');
        await hand.tap(pin);
        const box = await editor.art.boundingBox();
        const at = await pin.boundingBox();
        const from = { x: at!.x + at!.width / 2 - box!.x, y: at!.y + at!.height / 2 - box!.y };
        await hand.drag(editor.at(from.x, from.y), editor.at(from.x + 40, from.y + 50));
        await hand.type(editor.frame.getByLabel('Note 1'), 'the jump, on the left');
        await journey.look('a corrected note', { axe: false });
        await comfortable(editor);
      });
      await hand.tap(editor.button('Save'));
      await saved(editor);
    });
    const after = (await dive(640)).map_annotation!;
    expect(after.route).toEqual(before.route.slice(0, 4));
    expect(after.turn).toBeNull();
    expect(after.pins[0]!.note).toBe('the jump, on the left');
    expect(after.pins[0]!.x).toBeGreaterThan(before.pins[0]!.x);
  },
);

test(
  'R4 pick a map, change your mind, choose none',
  { tag: ['@07-5.2', '@07-7.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { page, hand } = device;
    const site = 'nld-diveworld';
    while ((await mapsOf(site)).length < 2) await caveLine(site, `Cave line ${Date.now()}`);
    const [one, two] = await mapsOf(site);
    await setRoute(645, null);
    await openDive(device, 645);
    const editor = frameOf(page, 'Route on the map');
    await journey.count('R4', async () => {
      const choice = page.locator('.on-map select').first();
      await reach(device, choice);
      for (const map of [one!, two!]) {
        await hand.pick(choice, map.id);
        await expect(editor.art).toBeVisible();
        await hand.tap(editor.button('Close the drawing'));
        // A list that still has the focus does not open on an iPhone.
        await expect(choice).not.toBeFocused();
      }
      await journey.look('a chosen map');
      await hand.pick(choice, '');
      await expect(page.getByRole('button', { name: /on the map$/ })).toHaveCount(0);
      await hand.tap(page.getByRole('button', { name: 'Save', exact: true }));
    });
    await expect(page.getByText('Dive #645 saved')).toBeVisible();
    expect((await dive(645)).map_annotation).toBeNull();
    await journey.step('choosing a map again brings its route back', async () => {
      const choice = page.locator('.on-map select').first();
      await reach(device, choice);
      await hand.pick(choice, one!.id);
      await expect(editor.art).toBeVisible();
      await hand.tap(editor.at(150, 150));
      await hand.tap(editor.at(200, 220));
      const drawn = await editor.hint.textContent();
      await expect(editor.button('Clear')).toBeEnabled();
      await hand.tap(editor.button('Close the drawing'));
      await hand.pick(choice, two!.id);
      await expect(editor.button('Clear')).toBeDisabled();
      await hand.tap(editor.button('Close the drawing'));
      await hand.pick(choice, one!.id);
      await expect(editor.button('Clear')).toBeEnabled();
      await expect(editor.hint).toHaveText(drawn!);
    });
  },
);

test(
  'R5 a route on the largest map, with zooming and panning',
  { tag: ['@07-5.1', '@07-6.1', '@07-6.4', '@07-7.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { hand } = device;
    const [map] = await mapsOf('mex-fenomeno');
    const [first, second] = wayIn(map!, 2);
    await setRoute(602, null);
    await openDive(device, 602);
    await journey.count('R5', async () => {
      const editor = await openRoute(device, 602);
      await journey.look('the largest map, at the entrance');
      await hand.tap(editor.station(first!.id));
      await expect(editor.button('Clear')).toBeEnabled();
      const view = () => editor.frame.locator('g.view').getAttribute('transform');
      const before = await view();
      await hand.tap(editor.button('Zoom out'));
      expect(await view()).not.toBe(before);
      const zoomed = await view();
      await hand.drag(editor.at(300, 80), editor.at(240, 130));
      expect(await view(), 'the drag moved the map').not.toBe(zoomed);
      await hand.tap(editor.station(second!.id));
      await expect(editor.hint).toContainText('Ends at');
      await comfortable(editor);
      await hand.tap(editor.button('Save'));
      await saved(editor);
    });
    // Panning over the stations added nothing, and the tap after it found its station.
    const { map_annotation: route } = await dive(602);
    expect(route!.route.map((leg) => leg.to)).toEqual([first!.id, second!.id]);
  },
);

test(
  'R6 a route that was not saved is back after a reload and a new sign-in',
  { tag: ['@07-7.2', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { page, hand } = device;
    const [map] = await mapsOf('fra-cabouy');
    const [first] = wayIn(map!, 1);
    await setRoute(640, null);
    await openDive(device, 640);
    const editor = await openRoute(device, 640);
    await hand.tap(editor.station(first!.id));
    await expect(editor.status).toHaveText('Not saved yet');
    await page.waitForTimeout(600);
    await journey.step('the session has ended', async () => {
      journey.expectErrors(/status of 401/, /Not signed in/);
      await page.context().clearCookies();
      await hand.tap(editor.button('Save'));
      await expect(editor.frame.getByRole('alert')).toContainText('You are signed out');
      await expect(editor.frame.getByRole('link', { name: 'Sign in' })).toBeVisible();
      await journey.look('signed out while marking a route');
      await device.signIn();
    });
    await journey.step('reload', async () => {
      await page.reload();
      await expect(page.getByText(/Unsaved changes from .* were restored/)).toBeVisible();
      await journey.look('a restored route');
    });
    await journey.step('Discard gives the restored route up', async () => {
      const discard = page.getByRole('button', { name: 'Discard them' });
      await reach(device, discard);
      await hand.tap(discard);
      await expect(page.getByText(/were restored/)).toHaveCount(0);
    });
    expect((await dive(640)).map_annotation).toBeNull();
  },
);

// ── What the simulator cannot do: two fingers, in Chrome at phone size ──

test.describe('two fingers', () => {
  test.use({
    chromeOptions: { viewport: { width: 393, height: 695 }, hasTouch: true, isMobile: true },
  });

  test(
    'a pinch zooms the drawing, not the page, and changes nothing',
    { tag: ['@07-2.6', '@07-6.4', '@skip:ios', '@skip:safari'] },
    async ({ device, journey }: { device: Device; journey: Journey }) => {
      const { page, hand } = device;
      await openMaps(device, 'mex-fenomeno');
      const editor = frameOf(page, 'Map editor');
      await page
        .getByRole('button', { name: /^Edit / })
        .first()
        .tap();
      await expect(editor.art).toBeVisible();
      const transform = () => editor.frame.locator('g.view').getAttribute('transform');
      const before = await transform();
      await journey.step('spread two fingers', async () => {
        await hand.pinch(editor.at(200, 250), 3);
        expect(await transform()).not.toBe(before);
        expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1);
        await expect(editor.button('Undo')).toBeDisabled();
        await expect(editor.status).toHaveText('Saved');
        await journey.look('zoomed with two fingers');
      });
    },
  );
});
