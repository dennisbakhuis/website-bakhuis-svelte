import type { Locator } from '@playwright/test';
import {
  admin,
  begin,
  comfortable,
  editorOf,
  openOverlay,
  type Editor,
  type Overlay,
  type StoredMap,
} from '../support/editor.ts';
import type { Device, Point } from '../support/device/types.ts';
import { expect, lane, test } from '../support/journey.ts';

/**
 * The overlay editor on open water, and its marks and notes: the jobs H, J and K of
 * docs/flows/EDITOR-JOBS.md. The maps made here are named J75 and removed again.
 */

const api = admin(lane);
const LAKE = 'nld-grasbroek';
const TOWER = 'nld-diveworld';
const BARE = 'nld-clipper-anna';

const object = (id: string, kind: string, label: string, x: number, y: number) => ({
  id,
  x,
  y,
  type: 'object',
  label,
  depth: null,
  object_kind: kind,
  left: null,
  right: null,
  color: null,
});

const ROPE = [
  { x: -24, y: 8 },
  { x: -8, y: 14 },
  { x: 8, y: 6 },
  { x: 24, y: 12 },
];

const lakeMap = {
  kind: 'sitemap',
  to_scale: true,
  nodes: [
    object('bus', 'bus', 'Bus', -20, -10),
    object('plane', 'plane', 'Plane', 0, -22),
    object('wreck', 'wreck', 'Wreck', 20, -10),
  ],
  lines: [
    { id: 'rope', kind: 'line', label: 'Rope', depth: null, closed: false, points: ROPE },
    {
      id: 'six',
      kind: 'depth',
      label: '',
      depth: 6,
      closed: false,
      points: [
        { x: -30, y: 26 },
        { x: 0, y: 32 },
        { x: 30, y: 26 },
      ],
    },
  ],
};

async function removeOurMaps(site: string, dive: number): Promise<void> {
  await api.setOverlay(dive, null);
  for (const map of await api.mapsOf(site))
    if (map.title.startsWith('J75')) await api.api('DELETE', `maps/${map.id}`);
}

const overlayOf = async (number: number): Promise<Overlay> =>
  (await api.dive(number)).map_annotation!;

const partsOf = async (number: number) => (await overlayOf(number)).parts ?? [];

/** The picture of a map in the question which one was dived, or under "More". */
const tile = (editor: Editor, title: string): Locator =>
  editor.frame.locator('button.tile').filter({ hasText: title });

async function openOnLake(device: Device, map: StoredMap): Promise<Editor> {
  const editor = await openOverlay(device, 641);
  await device.hand.tap(tile(editor, map.title));
  await expect(editor.station('bus')).toBeVisible();
  return editor;
}

/** The keyboard goes, as with the check mark above it; not a step of any job. */
async function putAway(device: Device): Promise<void> {
  if (!device.phone) return;
  await device.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

async function save(device: Device, editor: Editor): Promise<void> {
  await device.hand.tap(editor.button('Save'));
  await editor.saved();
}

async function reach(device: Device, target: Locator): Promise<void> {
  const top = () => target.evaluate((element: Element) => element.getBoundingClientRect().top);
  for (let swipe = 0; swipe < 10; swipe += 1) {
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

/** A choice in the strip; where it lies off to the side, a finger first swipes the strip. */
async function inStrip(device: Device, editor: Editor, choice: Locator): Promise<void> {
  await expect(choice).toBeAttached();
  if (device.phone) {
    for (let swipe = 0; swipe < 4; swipe += 1) {
      const gap = await choice.evaluate((element: Element) => {
        const box = element.getBoundingClientRect();
        let strip = element.parentElement!;
        while (strip.scrollWidth <= strip.clientWidth && strip.parentElement)
          strip = strip.parentElement;
        const view = strip.getBoundingClientRect();
        const past = box.right - Math.min(view.right, window.innerWidth);
        const before = Math.max(view.left, 0) - box.left;
        return { by: past > 1 ? past : before > 1 ? -before : 0, y: box.y + box.height / 2 };
      });
      if (!gap.by) break;
      const from = gap.by > 0 ? 300 : 80;
      await device.hand.drag(
        { x: from, y: gap.y },
        { x: from - Math.sign(gap.by) * Math.min(220, Math.abs(gap.by) + 60), y: gap.y },
      );
      await editor.frame.page().waitForTimeout(400);
    }
  }
  await device.hand.tap(choice);
}

/** A stroke through places of the map, as points of the page. */
async function strokeThrough(device: Device, editor: Editor, places: Point[]): Promise<void> {
  const box = (await editor.art.boundingBox())!;
  const way: Point[] = [];
  for (const [at, place] of places.entries()) {
    const spot = await editor.spot(place.x, place.y);
    const next = { x: box.x + spot.x, y: box.y + spot.y };
    const last = way.at(-1);
    if (last && at)
      for (let step = 1; step < 6; step += 1)
        way.push({
          x: last.x + ((next.x - last.x) * step) / 6,
          y: last.y + ((next.y - last.y) * step) / 6,
        });
    way.push(next);
  }
  await device.hand.stroke(way);
}

const near = (point: Point, x: number, y: number, within = 3) =>
  Math.hypot(point.x - x, point.y - y) <= within;

test(
  'H1 to H4 and J1: draw from the dive page, from the form and while logging',
  { tag: ['@07-5.1', '@07-5.3', '@07-6.1'] },
  async ({ device, journey }) => {
    test.setTimeout(420_000);
    const { page, hand } = device;
    await removeOurMaps(LAKE, 641);
    await begin(device);
    const editor = editorOf(page, 'Overlay editor');

    await journey.step('H1 draw from the public page of the dive', async () => {
      await page.goto('/dive/641');
      const link = page.getByRole('link', { name: 'Draw on the map' });
      await expect(link).toBeVisible();
      await journey.look('the public dive page of the owner');
      await journey.count('H1', async () => {
        await hand.tap(link);
        await expect(editor.art).toBeVisible();
      });
      await expect(editor.station('huis'), 'the map of the site itself').toBeVisible();
      await journey.look('the overlay editor from the dive page');
      if (device.phone) await comfortable(editor);
      await hand.tap(editor.button('Close'));
      await expect(page).toHaveURL(/\/dive\/641$/);
      await expect(link, 'the dive page is back').toBeVisible();
      await page.waitForLoadState();
    });

    const before = (await api.dive(641)) as Record<string, unknown>;
    const section = page.getByLabel('Section / line');
    const draw = page.getByRole('button', { name: 'Draw on the map' });

    await journey.step('H2 draw from the dive form', async () => {
      await page.goto('/admin/dives/641');
      await expect(section).toBeVisible();
      await reach(device, section);
      await hand.type(section, 'J75 typed, not saved');
      await putAway(device);
      const summary = page.locator('summary').filter({ hasText: 'On the map' });
      await reach(device, summary);
      await journey.count('H2', async () => {
        await hand.tap(summary);
        await hand.tap(draw);
        await expect(editor.art).toBeVisible();
      });
    });

    const spots = [
      [-20, 20],
      [-30, -5],
      [-25, -25],
      [5, -25],
    ] as const;
    await journey.step('J1 a free route with straight legs', () =>
      journey.count(
        'J1',
        async () => {
          for (const [x, y] of spots) await hand.tap(await editor.on(x, y));
        },
        spots.length,
      ),
    );

    await journey.step('H4 save only the overlay', async () => {
      await journey.count('H4', () => save(device, editor));
      const after = (await api.dive(641)) as Record<string, unknown>;
      expect(after.section, 'the typed field is not stored with it').toEqual(before.section);
      const parts = await partsOf(641);
      expect(parts).toHaveLength(1);
      expect(parts[0]!.points).toHaveLength(spots.length);
      parts[0]!.points.forEach((point, at) => {
        expect(
          near(point, spots[at]![0], spots[at]![1]),
          `point ${at} is where it was tapped`,
        ).toBe(true);
      });
      await journey.look('a route saved from the form', { axe: false });
      await hand.tap(editor.button('Close'));
      await expect(section, 'the form keeps what was typed').toHaveValue('J75 typed, not saved');
    });
    await api.setOverlay(641, null);

    await journey.step('H3 while logging a new dive', async () => {
      await page.evaluate(() => localStorage.clear());
      await page.goto(`/admin/dives/new?site=${LAKE}`);
      await expect(draw, 'one button, beside the site').toHaveCount(1);
      if (device.phone) await reach(device, draw);
      await journey.look('a new dive with its site', { axe: false });
      await journey.count('H3', async () => {
        await hand.tap(draw);
        await expect(editor.art).toBeVisible();
      });
      await hand.tap(await editor.on(-20, 20));
      await hand.tap(await editor.on(0, -5));
      await journey.look('drawing on a new dive', { axe: false });
      await hand.tap(editor.button('Done'));
      await expect(editor.frame).toBeHidden();
      await expect(page.getByRole('button', { name: 'Remove route' })).toBeVisible();
      await journey.look('the new dive with its drawing', { axe: false });
      await page.evaluate(() => localStorage.clear());
    });
  },
);

test(
  'H5 and H6: choose the map of the site, change to another and back',
  { tag: ['@07-5.2'] },
  async ({ device, journey }) => {
    test.setTimeout(300_000);
    const { hand } = device;
    await removeOurMaps(TOWER, 645);
    const second = await api.makeMap(TOWER, 'J75 second map', lakeMap);
    try {
      const editor = await openOverlay(device, 645);
      await journey.step('H5 choose which map was dived', async () => {
        await expect(editor.frame.locator('button.tile')).toHaveCount(2);
        await journey.look('which map did you dive');
        if (device.phone) await comfortable(editor);
        await journey.count('H5', () => hand.tap(tile(editor, second.title)));
        await expect(editor.station('bus')).toBeVisible();
      });

      const spots = [
        [-28, -3],
        [0, -3],
        [28, -3],
      ] as const;
      for (const [x, y] of spots) await hand.tap(await editor.on(x, y));

      await journey.step('H6 to the other map and back', async () => {
        await journey.count('H6', async () => {
          await hand.tap(editor.button('Other map'));
          await expect(editor.station('bus')).toHaveCount(0);
          await hand.tap(editor.button('Other map'));
          await expect(editor.station('bus')).toBeVisible();
        });
        await journey.look('back on the first choice', { axe: false });
        expect
          .soft(
            await editor.frame.getByText(/points are placed|not on this map/).count(),
            'back on the first choice nothing says that points are left out',
          )
          .toBe(0);
        await save(device, editor);
        const overlay = await overlayOf(645);
        expect(overlay.map_id).toBe(second.id);
        expect(overlay.parts).toHaveLength(1);
        expect(overlay.parts![0]!.points).toHaveLength(spots.length);
        overlay.parts![0]!.points.forEach((point, at) => {
          expect(
            near(point, spots[at]![0], spots[at]![1]),
            `point ${at} is still where it was`,
          ).toBe(true);
        });
      });
    } finally {
      await removeOurMaps(TOWER, 645);
    }
  },
);

test(
  'H7 and H8: a site without a map, and a map without lines or stations',
  { tag: ['@07-5.4'] },
  async ({ device, journey }) => {
    test.setTimeout(300_000);
    const { page, hand } = device;
    await removeOurMaps(BARE, 275);
    expect(await api.mapsOf(BARE), 'a site without a drawn map').toEqual([]);
    await begin(device);
    const editor = editorOf(page, 'Overlay editor');
    const link = page.getByRole('link', { name: 'Draw on the map' });
    try {
      await journey.step('H7 a site without a drawn map', async () => {
        await page.goto('/dive/275');
        await expect(link).toBeVisible();
        await journey.count('H7', async () => {
          await hand.tap(link);
          await expect(editor.art).toBeVisible();
        });
        await expect(editor.hint).toContainText('No map of this site yet. Draw on the chart.');
        await expect(editor.art.locator('image'), 'the chart lies under it').toHaveCount(1);
        await journey.look('the locator chart');
        if (device.phone) await comfortable(editor);
        const { width, height } = (await editor.art.boundingBox())!;
        await hand.tap(editor.at(width * 0.25, height * 0.3));
        await hand.tap(editor.at(width * 0.55, height * 0.45));
        await hand.tap(editor.at(width * 0.7, height * 0.65));
        await hand.tap(editor.tool('Mark'));
        await hand.tap(editor.at(width * 0.3, height * 0.7));
        await hand.typeOn('J75 on the chart');
        await journey.look('a route and a note on the chart', { axe: false });
        await save(device, editor);
        const overlay = await overlayOf(275);
        expect(overlay.map_id).toBe('locator');
        expect(overlay.locator, 'it says where the chart lies').toBeTruthy();
        expect(overlay.parts![0]!.points).toHaveLength(3);
        expect(overlay.pins).toMatchObject([{ note: 'J75 on the chart' }]);
        await page.goto('/dive/275');
        await expect(page.getByText('J75 on the chart').first()).toBeAttached();
        await expect(page.getByRole('heading', { name: 'On the map' })).toBeVisible();
        await journey.look('the public page of a dive on the chart');
        const drawing = (await page.locator('#dive-map svg.sitemap').boundingBox())!;
        const pin = (await page.locator('#dive-map .pin').boundingBox())!;
        expect
          .soft(
            pin.x > drawing.x &&
              pin.x < drawing.x + drawing.width &&
              pin.y > drawing.y &&
              pin.y < drawing.y + drawing.height,
            'the note lies in the part of the chart that the public page shows',
          )
          .toBe(true);
      });

      await journey.step('H8 a map without lines or stations', async () => {
        await api.setOverlay(275, null);
        await api.makeMap(BARE, 'J75 bare map', {
          kind: 'sitemap',
          to_scale: true,
          areas: [
            {
              id: 'reeds',
              kind: 'reeds',
              label: 'Reeds',
              depth: null,
              points: [
                { x: -30, y: -20 },
                { x: 30, y: -20 },
                { x: 30, y: 20 },
                { x: -30, y: 20 },
              ],
            },
          ],
        });
        await page.goto('/dive/275');
        await expect(link).toBeVisible();
        await journey.count('H8', async () => {
          await hand.tap(link);
          await expect(editor.art).toBeVisible();
        });
        await expect(editor.hint).toContainText('along the way you swam');
        await hand.tap(await editor.on(-20, -8));
        await hand.tap(await editor.on(18, 9));
        await save(device, editor);
        const [part] = await partsOf(275);
        expect(part!.points).toHaveLength(2);
        expect(near(part!.points[0]!, -20, -8)).toBe(true);
        expect(near(part!.points[1]!, 18, 9)).toBe(true);
      });
    } finally {
      await removeOurMaps(BARE, 275);
    }
  },
);

test(
  'J2 to J8: routes on open water',
  { tag: ['@07-6.1', '@07-6.6'] },
  async ({ device, journey }) => {
    test.setTimeout(480_000);
    const { page, hand } = device;
    await removeOurMaps(LAKE, 641);
    const map = await api.makeMap(LAKE, 'J75 lake', lakeMap);
    try {
      const editor = await openOnLake(device, map);
      const clear = async () => {
        await hand.tap(editor.tool('Route'));
        await inStrip(device, editor, editor.button('Clear'));
      };

      await journey.step('J3 from object to object', async () => {
        await journey.count(
          'J3',
          async () => {
            for (const { x, y } of lakeMap.nodes) await hand.tap(await editor.on(x, y));
          },
          3,
        );
        await save(device, editor);
        const [part] = await partsOf(641);
        expect(part!.points.map((p) => p.on?.[0])).toEqual(['bus', 'plane', 'wreck']);
      });

      await journey.step('J8 two loose parts', async () => {
        await journey.count(
          'J8',
          async () => {
            await inStrip(device, editor, editor.button('New part'));
            await hand.tap(await editor.on(-28, -28));
            await hand.tap(await editor.on(-10, -32));
          },
          2,
        );
        await save(device, editor);
        const parts = await partsOf(641);
        expect(parts.map((p) => p.points.length)).toEqual([3, 2]);
      });

      await journey.step('J7 start, end and direction are marked by themselves', async () => {
        await journey.count('J7', () => Promise.resolve());
        await expect(editor.art.locator('.route-layer circle.start')).toHaveCount(2);
        await expect(editor.art.locator('.route-layer circle.end')).toHaveCount(2);
        expect(await editor.art.locator('.route-layer path.arrow').count()).toBeGreaterThan(1);
        await journey.look('two parts with their ends');
      });

      await journey.step('J6 a leg by scooter', async () => {
        await journey.count('J6', async () => {
          await hand.tap(editor.tool('Select'));
          await hand.tap(await editor.on(-10, -16));
          await inStrip(device, editor, editor.frame.getByRole('radio', { name: 'Scooter' }));
        });
        await journey.look('a scooter leg', { axe: false });
        await save(device, editor);
        expect((await partsOf(641))[0]!.legs).toEqual([{ at: 0, kind: 'scooter' }]);
      });

      await journey.step('J6 a surface swim', async () => {
        await hand.tap(await editor.on(-19, -30));
        await inStrip(device, editor, editor.frame.getByRole('radio', { name: 'Surface' }));
        await save(device, editor);
        expect((await partsOf(641))[1]!.legs).toEqual([{ at: 0, kind: 'surface' }]);
      });

      await journey.step('the public page shows the parts and their kinds', async () => {
        await page.goto('/dive/641');
        await expect(
          page
            .getByText(/^\s*\d+ m swum, \d+ m by scooter, \d+ m at the surface, in 2 parts\./)
            .first(),
        ).toBeAttached();
        // An edge in metres hides the whole arrow on a small map.
        await expect(page.locator('.pieces .arrow').first()).toHaveCSS(
          'vector-effect',
          'non-scaling-stroke',
        );
        const key = page.locator('.legend');
        await expect(key.getByText('By scooter', { exact: true })).toBeAttached();
        await expect(key.getByText('At the surface', { exact: true })).toBeAttached();
        await page.getByRole('heading', { name: 'On the map' }).scrollIntoViewIfNeeded();
        await journey.look('two parts on the public page');
        await api.setOverlay(641, null);
        await openOnLake(device, map);
      });

      await journey.step('J2 draw the route by hand', async () => {
        await journey.count('J2', async () => {
          if (device.phone) await inStrip(device, editor, editor.button('By hand'));
          await strokeThrough(device, editor, [
            { x: -28, y: -2 },
            { x: -10, y: -6 },
            { x: 8, y: -1 },
            { x: 28, y: -4 },
          ]);
        });
        await journey.look('a route drawn by hand', { axe: false });
        await save(device, editor);
        const parts = await partsOf(641);
        expect(parts).toHaveLength(1);
        const { points } = parts[0]!;
        expect(points.length, 'a clean line, not every move of the hand').toBeLessThan(15);
        expect(points.length).toBeGreaterThan(2);
        expect(near(points[0]!, -28, -2)).toBe(true);
        expect(near(points.at(-1)!, 28, -4)).toBe(true);
        expect(points.some((p) => p.x > -16 && p.x < 2 && p.y < -3.5)).toBe(true);
      });

      await journey.step('J4 along the guide line of the map', async () => {
        await clear();
        await journey.count('J4', async () => {
          await hand.tap(await editor.on(-16, 11));
          await hand.tap(await editor.on(16, 9));
        });
        await expect(editor.hint).toContainText('It follows the line.');
        await journey.look('along the rope', { axe: false });
        await save(device, editor);
        const { points } = (await partsOf(641))[0]!;
        expect(points).toHaveLength(4);
        expect(near(points[1]!, -8, 14, 0.5)).toBe(true);
        expect(near(points[2]!, 8, 6, 0.5)).toBe(true);
      });

      await journey.step('J5 a round trip', async () => {
        await clear();
        await hand.tap(await editor.on(-24, -30));
        await hand.tap(await editor.on(24, -30));
        await hand.tap(await editor.on(12, -2));
        await journey.count('J5', async () => hand.tap(await editor.on(-24, -30)));
        await expect(editor.hint).toContainText('Back at the start');
        await journey.look('a round', { axe: false });
        await save(device, editor);
        const [part] = await partsOf(641);
        expect(part!.closed).toBe(true);
        expect(part!.points).toHaveLength(3);
      });
    } finally {
      await removeOurMaps(LAKE, 641);
    }
  },
);

test('K1 to K5: notes and the turning point', { tag: ['@07-6.2'] }, async ({ device, journey }) => {
  test.setTimeout(420_000);
  const { page, hand } = device;
  await removeOurMaps(LAKE, 641);
  const map = await api.makeMap(LAKE, 'J75 lake', lakeMap);
  try {
    const editor = await openOnLake(device, map);

    await journey.step('K1 a note at a spot, K5 without a route', async () => {
      await journey.count('K5', () =>
        journey.count('K1', async () => {
          await hand.tap(editor.tool('Mark'));
          await hand.tap(await editor.on(-12, -2));
          await hand.typeOn('J75 pike');
        }),
      );
      await journey.look('typing a note');
      if (device.phone) await comfortable(editor);
      await save(device, editor);
      const overlay = await overlayOf(641);
      expect(overlay.parts ?? []).toEqual([]);
      expect(overlay.pins).toMatchObject([{ note: 'J75 pike' }]);
      expect(near(overlay.pins[0]!, -12, -2)).toBe(true);
    });

    await journey.step('K2 the next note', async () => {
      await journey.count('K2', async () => {
        await hand.tap(await editor.on(14, -2));
        await hand.typeOn('J75 rope end');
      });
      await save(device, editor);
      const { pins } = await overlayOf(641);
      expect(pins.map((p) => p.note)).toEqual(['J75 pike', 'J75 rope end']);
      expect(near(pins[1]!, 14, -2)).toBe(true);
    });

    await hand.tap(editor.tool('Route'));
    for (const [x, y] of [
      [-28, 20],
      [-4, 20],
      [20, 20],
    ] as const)
      await hand.tap(await editor.on(x, y));
    await save(device, editor);
    await page.reload();
    await expect(editor.art).toBeVisible();

    await journey.step('K3 the turning point, later and somewhere else', async () => {
      await journey.count('K3', async () => {
        await hand.tap(await editor.on(8, 20));
        await hand.tap(editor.button('Turned here'));
      });
      await journey.look('turned halfway a leg', { axe: false });
      await save(device, editor);
      const overlay = await overlayOf(641);
      const turned = overlay.turned!;
      expect(near(overlay.parts![0]!.points[turned.point]!, 8, 20)).toBe(true);
    });

    const [one, two] = (await overlayOf(641)).pins;
    const pin = (id: string) => editor.frame.locator(`.pin[data-id="${id}"]`);
    const headOf = async (id: string) => {
      const box = (await editor.art.boundingBox())!;
      const head = (await pin(id).locator('.pin-shape').boundingBox())!;
      return { x: head.x + head.width / 2 - box.x, y: head.y + head.height / 3 - box.y };
    };

    await journey.step('K4 change a note', async () => {
      const box = (await editor.art.boundingBox())!;
      const label = (await pin(one!.id).locator('.pin-note').boundingBox())!;
      const words = {
        x: label.x + label.width / 2 - box.x,
        y: label.y + label.height / 2 - box.y,
      };
      await journey.count('K4', async () => {
        await hand.tap(editor.at(words.x, words.y));
        await hand.typeOn(' big one');
      });
      await save(device, editor);
      const [changed, other] = (await overlayOf(641)).pins;
      expect(changed!.note, 'the iPhone replaces the text, the Mac adds to it').toContain(
        'big one',
      );
      expect(other!.note).toBe('J75 rope end');
    });

    await journey.step('K4 move a note', async () => {
      const from = await headOf(two!.id);
      await journey.count('K4 move', async () => {
        if (device.phone) await hand.tap(editor.at(from.x, from.y));
        await hand.drag(editor.at(from.x, from.y), editor.at(from.x - 30, from.y - 60));
      });
      await save(device, editor);
      const moved = (await overlayOf(641)).pins[1]!;
      expect(moved.x).toBeLessThan(two!.x - 2);
      expect(moved.y).toBeLessThan(two!.y - 3);
      expect(moved.note).toBe('J75 rope end');
    });

    await journey.step('K4 remove a note', async () => {
      const at = await headOf(two!.id);
      await journey.count('K4 remove', async () => {
        if (!(await editor.button('Delete').isVisible())) await hand.tap(editor.at(at.x, at.y));
        await hand.tap(editor.button('Delete'));
      });
      await save(device, editor);
      expect((await overlayOf(641)).pins.map((p) => p.id)).toEqual([one!.id]);
    });

    await journey.step('the public page reads the note and the turn', async () => {
      await page.goto('/dive/641');
      await expect(page.getByText(/1 note is on the map/).first()).toBeAttached();
      await expect(page.getByText(/Turned \d+ m from the start/).first()).toBeAttached();
      await page.getByRole('heading', { name: 'On the map' }).scrollIntoViewIfNeeded();
      await journey.look('a note and a turn on the public page');
    });
  } finally {
    await removeOurMaps(LAKE, 641);
  }
});

test(
  'K6 to K8: what was left, laid and seen',
  { tag: ['@07-6.7'] },
  async ({ device, journey }) => {
    test.setTimeout(420_000);
    const { page, hand } = device;
    await removeOurMaps(LAKE, 641);
    const map = await api.makeMap(LAKE, 'J75 lake', lakeMap);
    try {
      const editor = await openOnLake(device, map);
      const kind = (name: string) => editor.frame.getByRole('radio', { name, exact: true });
      const marks = async () => (await overlayOf(641)).pins;
      const mark = async (name: string, x: number, y: number) => {
        await hand.tap(editor.tool('Mark'));
        await inStrip(device, editor, kind(name));
        await hand.tap(await editor.on(x, y));
      };

      await journey.step('K6 the scooter left and picked up', async () => {
        await journey.count('K6', () => mark('Scooter', -20, 2));
        await journey.look('the scooter is left');
        if (device.phone) await comfortable(editor);
        await expect(kind('Picked up')).toBeVisible();
        await hand.tap(await editor.on(16, 2));
        await save(device, editor);
        const pins = await marks();
        expect(pins.map((p) => p.kind)).toEqual(['scooter_left', 'scooter_picked_up']);
        expect(near(pins[0]!, -20, 2)).toBe(true);
        expect(near(pins[1]!, 16, 2)).toBe(true);
      });

      await journey.step('K7 a cylinder left behind', async () => {
        await journey.count('K7', () => mark('Cylinder', -28, 20));
      });
      await journey.step('K7 a jump, a cookie and a stop', async () => {
        await mark('Jump', -10, 20);
        await mark('Cookie', 8, 20);
        await mark('Stop', 26, 20);
        await journey.look('every mark on the map', { axe: false });
        await save(device, editor);
        expect((await marks()).map((p) => p.kind).slice(2)).toEqual([
          'cylinder_left',
          'jump',
          'cookie',
          'stop',
        ]);
      });

      await journey.step('K8 what was seen', async () => {
        await journey.count('K8', async () => {
          await mark('Seen', -12, -28);
          await inStrip(device, editor, editor.button('Pike'));
        });
        await journey.look('a pike was seen', { axe: false });
        await save(device, editor);
        expect((await marks()).at(-1)).toMatchObject({ kind: 'seen', ref: 'pike' });
      });

      await journey.step('K8 where a photo was taken', async () => {
        await hand.tap(await editor.on(14, -28));
        await mark('Photo', 26, -28);
        await save(device, editor);
        expect((await marks()).at(-1)).toMatchObject({ kind: 'photo' });
      });

      await journey.step('the public page shows the marks', async () => {
        await page.goto('/dive/641');
        await expect(page.getByText(/marks are on the map/).first()).toBeAttached();
        await page.getByRole('heading', { name: 'On the map' }).scrollIntoViewIfNeeded();
        await journey.look('marks on the public page');
        const outside = await page.locator('#dive-map').evaluate((card: HTMLElement) => {
          const flags = [...card.querySelectorAll('.pin .mark')];
          const map = flags[0]!.closest('svg')!.getBoundingClientRect();
          return flags.filter((flag) => {
            const at = flag.getBoundingClientRect();
            return at.top < map.top || at.left < map.left || at.right > map.right;
          }).length;
        });
        expect(outside, 'marks that are cut off by the edge of the map').toBe(0);
        await expect
          .soft(page.locator('#dive-map'), 'a visitor reads what each mark is')
          .toContainText('Scooter left');
      });
    } finally {
      await removeOurMaps(LAKE, 641);
    }
  },
);
