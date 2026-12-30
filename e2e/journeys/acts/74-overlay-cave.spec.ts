import {
  admin,
  openOverlay,
  type Editor,
  type Overlay,
  type OverlayPoint,
  type StoredMap,
} from '../support/editor.ts';
import type { Device, Point } from '../support/device/types.ts';
import { expect, test } from '../support/journey.ts';

/**
 * The overlay editor on a cave: drawing a dive (I1 to I8) and correcting one (L1 to L10), on
 * fra-cabouy (dive 640) and the largest map (dive 602). docs/flows/07-editors.md, 07-6.
 */

const SITE = 'fra-cabouy';
const DIVE = 640;

// ── The maps ──

const node = (id: string, x: number, y: number, depth: number, type = 'station') => ({
  id,
  x,
  y,
  type,
  label: id.toUpperCase(),
  depth,
  object_kind: null,
  left: null,
  right: null,
  color: null,
});
const edge = ([from, to]: string[]) => ({
  from,
  to,
  distance: null,
  azimuth: null,
  note: '',
  style: 'line',
});

/**
 * An entrance, a loop (the upper way the shorter one), a side passage from `c` and a second
 * entrance that no line joins to the first.
 */
const CAVE = {
  nodes: [
    node('e', 0, 0, 3, 'entrance'),
    node('a', 12, 0, 6, 't'),
    node('u', 32, -18, 9),
    node('l1', 24, 16, 11),
    node('l2', 42, 16, 12),
    node('b', 52, 0, 10, 't'),
    node('c', 66, 0, 14, 't'),
    node('d', 80, 0, 16),
    node('s1', 66, 18, 13),
    node('s2', 80, 24, 15),
    node('f', 80, -24, 2, 'entrance'),
    node('f1', 62, -26, 5),
  ],
  edges: [
    ['e', 'a'],
    ['a', 'u'],
    ['u', 'b'],
    ['a', 'l1'],
    ['l1', 'l2'],
    ['l2', 'b'],
    ['b', 'c'],
    ['c', 'd'],
    ['c', 's1'],
    ['s1', 's2'],
    ['f', 'f1'],
  ].map(edge),
};

/** Open water with one object, so that every leg of a route is free. */
const BUS = {
  kind: 'sitemap',
  nodes: [{ ...node('bus', 70, 40, 8, 'object'), label: 'Bus', object_kind: 'other' }],
};
/** The same with a shore around it, so that the whole lake is inside what the map frames. */
const LAKE = {
  ...BUS,
  lines: [
    {
      id: 'shore',
      kind: 'shoreline',
      label: '',
      depth: null,
      closed: true,
      points: [
        { x: -30, y: -40 },
        { x: 100, y: -40 },
        { x: 100, y: 60 },
        { x: -30, y: 60 },
      ],
    },
  ],
};

async function makeMap(device: Device, what: string, data: object): Promise<StoredMap> {
  const title = `Act 74 ${what} ${device.lane} ${Date.now() % 1_000_000}`;
  return admin(device.lane).makeMap(SITE, title, data);
}

// ── Overlays ──

const at = (map: StoredMap, id: string): OverlayPoint => {
  const found = map.nodes.find((n) => n.id === id)!;
  return { x: found.x, y: found.y, node: id };
};

const drawing = (map: StoredMap, points: OverlayPoint[][]): Overlay => ({
  map_id: map.id,
  revision: map.revision,
  route: [],
  turn: null,
  path: [],
  turn_at: null,
  note: '',
  pins: [],
  parts: points.map((list, i) => ({ id: String(i + 1), points: list })),
});

const overlayOf = async (device: Device, number: number) =>
  (await admin(device.lane).dive(number)).map_annotation!;

/** A point as a word: its station, the line it lies on, or `*` for open water. */
const word = (p: OverlayPoint) => {
  const leg = p.edge as unknown as { from: string; to: string } | undefined;
  return p.node ?? (leg ? `${leg.from}-${leg.to}` : '*');
};
const stations = (overlay: Overlay) => (overlay.parts ?? []).map((part) => part.points.map(word));
const turnedAt = (overlay: Overlay) => {
  const { turned, parts = [] } = overlay;
  const part = parts.find((p) => p.id === turned?.part);
  return part ? word(part.points[turned!.point]!) : null;
};
const near = (p: Point | undefined, x: number, y: number, slack = 4) => {
  expect(Math.abs(p!.x - x), `x ${p!.x} is about ${x}`).toBeLessThanOrEqual(slack);
  expect(Math.abs(p!.y - y), `y ${p!.y} is about ${y}`).toBeLessThanOrEqual(slack);
};

// ── Hands ──

async function save(device: Device, editor: Editor): Promise<void> {
  await device.hand.tap(editor.button('Save'));
  await editor.saved();
}

/** The dive's editor with nothing drawn, on the map picked from the sheet. */
async function openOn(device: Device, number: number, map: StoredMap): Promise<Editor> {
  await admin(device.lane).setOverlay(number, null);
  const editor = await openOverlay(device, number);
  const tile = editor.frame.locator('.tile').filter({ hasText: map.title });
  // The sheet scrolls: a site with many maps has this one further down.
  await tile.scrollIntoViewIfNeeded();
  await device.hand.tap(tile);
  await expect(editor.art).toBeVisible();
  await expect(editor.tool('Route')).toHaveAttribute('aria-pressed', 'true');
  return editor;
}

/** The dive's editor with this drawing stored before it opens. */
async function openDrawn(device: Device, overlay: Overlay): Promise<Editor> {
  await admin(device.lane).setOverlay(DIVE, overlay);
  const editor = await openOverlay(device, DIVE);
  await expect(editor.art).toBeVisible();
  await expect(editor.tool('Select')).toHaveAttribute('aria-pressed', 'true');
  return editor;
}

/** Every control of the editor is a finger wide and on the screen; the strip may scroll. */
async function fingerSized(editor: Editor): Promise<void> {
  const wrong = await editor.frame.evaluate((dialog: Element) => {
    const found: string[] = [];
    for (const control of dialog.querySelectorAll('button, a, input')) {
      const box = control.getBoundingClientRect();
      if (!box.width) continue;
      const name = control.getAttribute('aria-label') ?? control.textContent?.trim();
      if (box.width < 43.5 || box.height < 43.5)
        found.push(`${name} is ${Math.round(box.width)} x ${Math.round(box.height)}`);
      if (control.closest('.strip')) continue;
      if (box.left < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1)
        found.push(`${name} is off the screen`);
    }
    return found;
  });
  expect(wrong).toEqual([]);
}

/** The controls of the strip that lie over the one beside them. */
const overlapping = (editor: Editor) =>
  editor.frame.evaluate((dialog: Element) => {
    const boxes = [...dialog.querySelectorAll('.overlay-strip button')].map((control) => ({
      name: control.textContent!.trim(),
      box: control.getBoundingClientRect(),
    }));
    return boxes
      .filter(({ box }, i) => i > 0 && box.left < boxes[i - 1]!.box.right - 1.5)
      .map(({ name }) => name);
  });

// ── Drawing ──

test(
  'a cave dive is drawn: there and back, a loop, halfway a line, side passages',
  { tag: ['@07-6.1', '@07-6.3', '@07-6.5', '@07-7.1'] },
  async ({ device, journey }) => {
    test.setTimeout(420_000);
    const { hand } = device;
    const map = await makeMap(device, 'drawing', CAVE);
    const editor = await openOn(device, DIVE, map);
    const clear = () => hand.tap(editor.button('Clear'));
    const tap = async (x: number, y: number) => hand.tap(await editor.on(x, y));
    const stored = () => overlayOf(device, DIVE);

    await journey.step('an empty cave says how to begin', async () => {
      await expect(editor.hint).toContainText('how far you went');
      await journey.look('cave before the first tap');
      if (device.phone) await fingerSized(editor);
    });

    await journey.step('I1 in along the line and back', () =>
      journey.count('I1', async () => {
        await tap(80, 0);
        await hand.tap(editor.button('Turned here'));
      }),
    );
    await journey.step('I1 is stored as the way from the entrance, turned at the end', async () => {
      await journey.look('there and back', { axe: false });
      await expect.soft(editor.hint).toContainText('and back');
      await save(device, editor);
      const overlay = await stored();
      expect(stations(overlay)).toEqual([['e', 'a', 'u', 'b', 'c', 'd']]);
      expect(turnedAt(overlay)).toBe('d');
      expect(overlay.turn).toBe('d');
      expect(overlay.map_id).toBe(map.id);
    });

    await journey.step('L9 begin again, and Undo brings it back', async () => {
      await journey.count('L9', () => clear());
      await expect(editor.hint).toContainText('how far you went');
      await hand.tap(editor.button('Undo'));
      await expect(editor.hint).not.toContainText('how far you went');
      await hand.tap(editor.button('Redo'));
      await expect(editor.hint).toContainText('how far you went');
    });

    await journey.step('I2 a certain way through a loop', () =>
      journey.count('I2', async () => {
        await tap(42, 16);
        await tap(80, 0);
      }),
    );
    await journey.step('I2 goes the longer way, the one tapped', async () => {
      await save(device, editor);
      expect(stations(await stored())).toEqual([['e', 'a', 'l1', 'l2', 'b', 'c', 'd']]);
      await clear();
    });

    await journey.step('I3 turn halfway a line', () =>
      journey.count('I3', async () => {
        await tap(73, 0);
        await hand.tap(editor.button('Turned here'));
      }),
    );
    await journey.step('I3 ends between two stations', async () => {
      await journey.look('turned halfway a line', { axe: false });
      await save(device, editor);
      const overlay = await stored();
      expect(stations(overlay)).toEqual([['e', 'a', 'u', 'b', 'c', 'c-d']]);
      expect(turnedAt(overlay)).toBe('c-d');
      near(overlay.parts![0]!.points.at(-1), 73, 0);
      await clear();
    });

    await journey.step('I4 several passages in one dive', () =>
      journey.count(
        'I4',
        async () => {
          await tap(80, 24);
          await tap(80, 0);
        },
        2,
      ),
    );
    await journey.step('I4 goes back to the junction and on', async () => {
      await journey.look('two passages', { axe: false });
      await save(device, editor);
      expect(stations(await stored())).toEqual([
        ['e', 'a', 'u', 'b', 'c', 's1', 's2', 's1', 'c', 'd'],
      ]);
      await clear();
    });

    await journey.step('I5 start somewhere else than the entrance', () =>
      journey.count('I5', async () => {
        await tap(52, 0);
        await hand.tap(editor.button('Start here'));
        await tap(80, 0);
      }),
    );
    await journey.step('I5 starts at the tapped station', async () => {
      await save(device, editor);
      expect(stations(await stored())).toEqual([['b', 'c', 'd']]);
    });
  },
);

test(
  'a dive leaves the line: a free piece, a second part, a new line for the map',
  { tag: ['@07-6.5', '@07-7.1'] },
  async ({ device, journey }) => {
    test.setTimeout(420_000);
    const { hand } = device;
    const map = await makeMap(device, 'off the line', CAVE);
    const editor = await openOn(device, DIVE, map);
    const tap = async (x: number, y: number) => hand.tap(await editor.on(x, y));
    const stored = () => overlayOf(device, DIVE);
    await tap(52, 0);

    await journey.step('I6 off the line and back to it', () =>
      journey.count(
        'I6',
        async () => {
          await hand.tap(editor.button('Free line'));
          await tap(56, -10);
          await tap(62, -12);
          await tap(66, 0);
        },
        2,
      ),
    );
    await journey.step('I6 keeps two loose points between two stations', async () => {
      await journey.look('a free piece', { axe: false });
      await expect(editor.button('Free line')).toBeVisible();
      await save(device, editor);
      const [part] = (await stored()).parts!;
      expect(part!.points.map(word)).toEqual(['e', 'a', 'u', 'b', '*', '*', 'c']);
      near(part!.points[4], 56, -10);
      near(part!.points[5], 62, -12);
    });

    await journey.step('I7 a second part from the other entrance', async () => {
      await journey.count(
        'I7',
        async () => {
          await hand.tap(editor.button('New part'));
          await tap(80, -24);
          await tap(62, -26);
        },
        2,
      );
      await save(device, editor);
      await journey.look('two parts', { axe: false });
      const overlay = await stored();
      expect(overlay.parts).toHaveLength(2);
      expect(stations(overlay)[1]).toEqual(['f', 'f1']);
    });

    await journey.step('a piece that nobody drew on the map yet', async () => {
      await hand.tap(editor.button('New part'));
      await tap(80, 0);
      await hand.tap(editor.button('Free line'));
      await tap(84, -10);
      await tap(74, -16);
      await save(device, editor);
      expect(stations(await stored())[2]).toEqual(['d', '*', '*']);
      await hand.tap(editor.tool('Select'));
    });

    await journey.step('I8 add it to the map', () =>
      journey.count('I8', async () => {
        await tap(79, -13);
        await journey.look('a free piece chosen');
        expect
          .soft(await overlapping(editor), 'nothing in the strip lies over the rest')
          .toEqual([]);
        await hand.tap(editor.button('Add to the map'));
      }),
    );
    await journey.step('I8 the map gets the line and the dive lies on it', async () => {
      await journey.look('added to the map');
      await save(device, editor);
      const after = await admin(device.lane).map(SITE, map.id);
      expect(after.nodes).toHaveLength(map.nodes.length + 2);
      expect(after.edges).toHaveLength(map.edges.length + 2);
      expect(after.revision).toBeGreaterThan(map.revision);
      const added = after.nodes.filter((n) => !map.nodes.some((old) => old.id === n.id));
      near(added[0], 84, -10);
      near(added[1], 74, -16);
      const overlay = await stored();
      expect(stations(overlay)[2]).toEqual(['d', added[0]!.id, added[1]!.id]);
      expect(overlay.revision).toBe(after.revision);
    });
  },
);

// ── Correcting ──

test(
  'a cave route is corrected: another way, undo, the start, the end',
  { tag: ['@07-6.8', '@07-6.1', '@07-6.3', '@07-6.5', '@07-7.1'] },
  async ({ device, journey }) => {
    test.setTimeout(420_000);
    const { hand } = device;
    const map = await makeMap(device, 'correcting', CAVE);
    const way = ['a', 'l1', 'l2', 'b', 'c'];
    const editor = await openDrawn(device, drawing(map, [way.map((id) => at(map, id))]));
    const tap = async (x: number, y: number) => hand.tap(await editor.on(x, y));
    const stored = async () => stations(await overlayOf(device, DIVE));

    await journey.step('L7 take the other passage of the loop', () =>
      journey.count('L7', async () => {
        await tap(29, 16);
        const dot = await editor.on(33, 16);
        await hand.drag(dot, await editor.on(32, -18));
      }),
    );
    await journey.step('L7 runs through the upper passage and nothing else changed', async () => {
      await journey.look('the other way');
      await save(device, editor);
      expect.soft(await stored()).toEqual([['a', 'u', 'b', 'c']]);
    });

    await journey.step('L10 one step back and forward', async () => {
      await journey.count('L10', () => hand.tap(editor.button('Undo')));
      await save(device, editor);
      expect(await stored()).toEqual([way]);
      await hand.tap(editor.button('Redo'));
      await save(device, editor);
      expect((await stored())[0]).toContain('u');
      await hand.tap(editor.button('Undo'));
      await save(device, editor);
    });

    await journey.step('L5 go on from the start', () =>
      journey.count(
        'L5',
        async () => {
          await tap(12, 0);
          await tap(0, 0);
        },
        1,
      ),
    );
    await journey.step('L5 puts the new piece before the start', async () => {
      await save(device, editor);
      expect(await stored()).toEqual([['e', ...way]]);
    });

    await journey.step('L4 go on from the end', async () => {
      await hand.tap(editor.tool('Select'));
      await journey.count(
        'L4',
        async () => {
          await tap(80, 0);
          await tap(66, 18);
        },
        2,
      );
      await save(device, editor);
      expect(await stored()).toEqual([['e', ...way, 'd', 'c', 's1']]);
    });

    await journey.step('L6 shorten to a station in the middle', async () => {
      await hand.tap(editor.tool('Select'));
      await journey.count('L6', async () => {
        await tap(52, 0);
        await expect.soft(editor.button('End here')).toBeVisible();
        if (await editor.button('End here').isVisible()) await hand.tap(editor.button('End here'));
      });
      await journey.look('a station in the middle of a route', { axe: false });
      await save(device, editor);
      expect.soft(await stored()).toEqual([['e', 'a', 'l1', 'l2', 'b']]);
    });
  },
);

test(
  'a free route is corrected: bends, the whole of it, clear and keys',
  { tag: ['@07-6.8', '@07-6.3', '@07-7.1'] },
  async ({ device, journey }) => {
    test.setTimeout(420_000);
    const { hand } = device;
    const map = await makeMap(device, 'lake', LAKE);
    const corners: [number, number][] = [
      [0, 0],
      [30, 0],
      [60, 0],
      [60, 30],
    ];
    const editor = await openDrawn(device, drawing(map, [corners.map(([x, y]) => ({ x, y }))]));
    const on = (x: number, y: number) => editor.on(x, y);
    const points = async () => (await overlayOf(device, DIVE)).parts![0]!.points;
    const expectPoints = async (want: [number, number][]) => {
      await save(device, editor);
      const got = await points();
      expect(got).toHaveLength(want.length);
      want.forEach(([x, y], i) => near(got[i], x, y));
    };

    await journey.step('L1 move a bend', () =>
      journey.count('L1', async () => {
        if (device.phone) await hand.tap(await on(15, 0));
        await hand.drag(await on(30, 0), await on(30, -15));
      }),
    );
    await journey.step('L1 only that point moved', async () => {
      await journey.look('a bend moved', { axe: false });
      await expectPoints([
        [0, 0],
        [30, -15],
        [60, 0],
        [60, 30],
      ]);
      await hand.tap(editor.tool('Select'));
    });

    await journey.step('L2 add a bend', () =>
      journey.count('L2', async () => {
        await hand.tap(await on(60, 8));
        await hand.drag(await on(60, 15), await on(75, 15));
      }),
    );
    await journey.step('L2 is a point between its neighbours', async () => {
      await journey.look('a bend added', { axe: false });
      if (device.phone) await fingerSized(editor);
      await expectPoints([
        [0, 0],
        [30, -15],
        [60, 0],
        [75, 15],
        [60, 30],
      ]);
      await hand.tap(editor.tool('Select'));
    });

    await journey.step('L3 remove a bend', () =>
      journey.count('L3', async () => {
        await hand.tap(await on(75, 15));
        await hand.tap(editor.button('Delete'));
      }),
    );
    await journey.step('L3 joins the neighbours', () =>
      expectPoints([
        [0, 0],
        [30, -15],
        [60, 0],
        [60, 30],
      ]),
    );

    await journey.step('L8 move the whole route', () =>
      journey.count('L8', async () => {
        await hand.tap(await on(60, 8));
        await hand.drag(await on(60, 8), await on(50, 18));
      }),
    );
    await journey.step('L8 moved every point as much', async () => {
      await journey.look('the route moved', { axe: false });
      await expectPoints([
        [-10, 10],
        [20, -5],
        [50, 10],
        [50, 40],
      ]);
    });

    if (!device.phone)
      await journey.step('the keys: undo, redo, Escape, Delete, save', async () => {
        await hand.press('ControlOrMeta+z');
        await expectPoints([
          [0, 0],
          [30, -15],
          [60, 0],
          [60, 30],
        ]);
        await hand.press('Shift+ControlOrMeta+z');
        await hand.tap(await on(20, -5));
        await expect(editor.button('Delete')).toBeVisible();
        await hand.press('Escape');
        await expect(editor.button('Delete')).toHaveCount(0);
        await hand.tap(await on(20, -5));
        await hand.press('Delete');
        await hand.press('ControlOrMeta+s');
        await editor.saved();
        expect(await points()).toHaveLength(3);
      });

    await journey.step('L9 clear, and undo', async () => {
      const before = await points();
      // "Clear" stands in the strip while nothing is selected.
      await hand.tap(editor.tool('Select'));
      await journey.count('L9', () => hand.tap(editor.button('Clear')));
      await save(device, editor);
      expect((await overlayOf(device, DIVE))?.parts ?? []).toEqual([]);
      await hand.tap(editor.button('Undo'));
      await save(device, editor);
      expect(await points()).toEqual(before);
    });
  },
);

test(
  'a route on a map with little on it is in view when it opens',
  { tag: ['@07-6.3', '@07-6.4'] },
  async ({ device, journey }) => {
    const map = await makeMap(device, 'one object', BUS);
    const route = [
      { x: 0, y: 0 },
      { x: 60, y: 0 },
      { x: 60, y: 30 },
    ];
    const editor = await openDrawn(device, drawing(map, [route]));

    await journey.step('every point of the saved route is on the screen', async () => {
      await journey.look('a route on a map with one object', { axe: false });
      const out = await editor.art.evaluate((svg: SVGSVGElement, points) => {
        const matrix = (svg.querySelector('g.view') as SVGGElement).getScreenCTM()!;
        const box = svg.getBoundingClientRect();
        return points.filter(({ x, y }) => {
          const p = new DOMPoint(x, y).matrixTransform(matrix);
          return p.x < box.x || p.x > box.right || p.y < box.y || p.y > box.bottom;
        });
      }, route);
      expect.soft(out, 'points of the route outside the view').toEqual([]);
    });
  },
);

// ── Seeing while drawing, on the real caves ──

test(
  'a real cave dive is drawn, saved and read on its page',
  { tag: ['@07-6.1', '@07-7.1'] },
  async ({ device, journey }) => {
    test.setTimeout(300_000);
    const { page, hand } = device;
    const cave = (await admin(device.lane).mapsOf(SITE)).find((m) => m.title === 'Cabouy sump 1')!;
    const editor = await openOn(device, DIVE, cave);
    let goal = '';

    await journey.step('the entrance is in view, stations a finger apart', async () => {
      await journey.look('cabouy opened');
      goal = await farthestInView(editor, cave);
    });
    await journey.step('draw and save', async () => {
      const found = cave.nodes.find((n) => n.id === goal)!;
      await hand.tap(await editor.on(found.x, found.y));
      await hand.tap(editor.button('Turned here'));
      await journey.look('cabouy drawn', { axe: false });
      await save(device, editor);
      const overlay = await overlayOf(device, DIVE);
      expect(overlay.turn).toBe(goal);
      expect(overlay.route).not.toHaveLength(0);
      expect(stations(overlay)[0]!.at(-1)).toBe(goal);
    });
    await journey.step('the page of the dive says it in words', async () => {
      await hand.tap(editor.frame.getByRole('link', { name: 'View', exact: true }));
      await expect(page).toHaveURL(new RegExp(`/dive/${DIVE}#dive-map$`));
      await expect(page.locator('#dive-map svg.sitemap')).toBeInViewport();
      await expect(
        page.getByText(/\d+ m swum in, and back\. Turned .*deepest point/),
      ).toBeVisible();
      await journey.look('dive page with the route');
    });
  },
);

test(
  'the largest map: zoom and pan on the way',
  { tag: ['@07-6.1', '@07-6.4', '@07-7.1'] },
  async ({ device, journey }) => {
    test.setTimeout(300_000);
    const { hand } = device;
    const cave = (await admin(device.lane).mapsOf('mex-fenomeno')).find(
      (m) => m.title === 'Fenomeno cave lines',
    )!;
    await admin(device.lane).setOverlay(602, null);
    const editor = await openOverlay(device, 602);
    await expect(editor.art).toBeVisible();
    const view = () => editor.art.locator('g.view').getAttribute('transform');
    const marked = () => editor.frame.locator('.route-layer polyline.way').count();
    const middle = async () => {
      const box = (await editor.art.boundingBox())!;
      return { x: box.width / 2, y: box.height / 2 };
    };

    await journey.step('a first station', async () => {
      const id = await farthestInView(editor, cave);
      const found = cave.nodes.find((n) => n.id === id)!;
      await hand.tap(await editor.on(found.x, found.y));
      expect(await marked()).toBeGreaterThan(0);
    });
    const legs = await marked();

    await journey.step('the button, the fingers or the trackpad zoom out', async () => {
      const before = await view();
      await hand.tap(editor.button('Zoom out'));
      await expect.poll(view).not.toBe(before);
      const then = await view();
      const { x, y } = await middle();
      if (device.phone) await hand.pinch(editor.at(x, y), 0.6);
      else await hand.wheel(editor.at(x, y), { dy: 120, zoom: true });
      await expect.poll(view).not.toBe(then);
      expect(await marked()).toBe(legs);
    });
    await journey.step('a drag pans and draws nothing', async () => {
      const before = await view();
      const { x, y } = await middle();
      await hand.drag(editor.at(x + 60, y), editor.at(x - 60, y + 40));
      await expect.poll(view).not.toBe(before);
      expect(await marked()).toBe(legs);
      if (!device.phone) {
        const then = await view();
        await hand.wheel(editor.at(x, y), { dx: 80, dy: 60 });
        await expect.poll(view).not.toBe(then);
        expect(await marked()).toBe(legs);
      }
      await journey.look('zoomed out on the largest map', { axe: false });
    });
    await journey.step('one button shows the whole map', async () => {
      const before = await view();
      await hand.tap(editor.button('Whole map'));
      await expect.poll(view).not.toBe(before);
      await journey.look('the whole of the largest map', { axe: false });
      expect(await marked()).toBe(legs);
    });
    await journey.step('what was drawn is saved as it is', async () => {
      await save(device, editor);
      const overlay = await overlayOf(device, 602);
      expect(overlay.parts![0]!.points).toHaveLength(legs + 1);
      expect(overlay.parts![0]!.points[0]!.node).toBe(
        cave.nodes.find((n) => n.type === 'entrance')!.id,
      );
    });
  },
);

/** The station farthest from the entrance that the opening view shows clear of everything. */
async function farthestInView(editor: Editor, map: StoredMap): Promise<string> {
  const entrance = map.nodes.find((n) => n.type === 'entrance')!;
  const seen = await editor.art.evaluate((svg: SVGSVGElement, nodes) => {
    const matrix = (svg.querySelector('g.view') as SVGGElement).getScreenCTM()!;
    const box = svg.getBoundingClientRect();
    return nodes
      .filter(({ x, y }) => {
        const p = new DOMPoint(x, y).matrixTransform(matrix);
        const inside =
          p.x > box.x + 30 && p.x < box.right - 30 && p.y > box.y + 60 && p.y < box.bottom - 70;
        return inside && svg.contains(document.elementFromPoint(p.x, p.y));
      })
      .map((n) => n.id);
  }, map.nodes);
  const far = map.nodes
    .filter((n) => seen.includes(n.id) && n.type !== 'object')
    .sort(
      (a, b) =>
        Math.hypot(b.x - entrance.x, b.y - entrance.y) -
        Math.hypot(a.x - entrance.x, a.y - entrance.y),
    );
  return far[0]!.id;
}
