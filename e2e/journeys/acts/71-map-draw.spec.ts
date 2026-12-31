import {
  admin,
  comfortable,
  editMap,
  editorOf,
  openMap,
  type Editor,
  type Station,
  type StoredMap,
} from '../support/editor.ts';
import type { Device, Point } from '../support/device/types.ts';
import { expect, lane, test, type Journey } from '../support/journey.ts';

/**
 * Drawing in the map editor: the jobs A3, A4, A6, B1 to B11 and C1 to C7 of
 * docs/flows/EDITOR-JOBS.md. The maps made here are named J71 and removed again.
 */

const api = admin(lane);
const SITE = 'nld-zwembad';
const OURS = `J71 ${lane}`;

async function removeOurMaps(): Promise<void> {
  for (const map of await api.mapsOf(SITE))
    if (map.title.startsWith(OURS)) await api.api('DELETE', `maps/${map.id}`);
}

const station = (id: string, x: number, y: number, depth: number, type = 'station') => ({
  id,
  x,
  y,
  type,
  label: '',
  depth,
  object_kind: null,
  left: null,
  right: null,
  color: null,
});

const leg = (from: string, to: string) => ({
  from,
  to,
  distance: null,
  azimuth: null,
  note: '',
  style: 'line',
});

const caveMap = (title: string, more: ReturnType<typeof station>[] = [], legs = more.slice(0, 0)) =>
  api.makeMap(SITE, title, {
    to_scale: true,
    nodes: [
      station('n1', 0, 0, 3, 'entrance'),
      station('n2', 20, 0, 5),
      station('n3', 45, 0, 8),
      station('n4', 63, 0, 10),
      ...more,
    ],
    edges: [leg('n1', 'n2'), leg('n2', 'n3'), leg('n3', 'n4'), ...legs],
  });

/** The check of the sizes, kept to the end of the test so that the jobs after it still run. */
async function sized(journey: Journey, editor: Editor): Promise<void> {
  await comfortable(editor).catch((error: Error) =>
    journey.note({
      severity: 'bug',
      category: 'visual',
      title: 'a control under 44 x 44',
      detail: error.message,
    }),
  );
}

/** Put the keyboard away between two jobs; the tools are hidden while it is up. */
async function away(device: Device): Promise<void> {
  await device.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect
    .poll(() => device.page.evaluate(() => window.visualViewport!.height))
    .toBeGreaterThan(500);
  await device.page.waitForTimeout(400);
}

const choice = (editor: Editor, name: string) =>
  editor.frame.getByRole('combobox', { name, exact: true });

async function save(device: Device, editor: Editor, map: StoredMap): Promise<StoredMap> {
  await device.hand.tap(editor.button('Save'));
  await expect.poll(async () => (await api.map(SITE, map.id)).revision).toBe(map.revision + 1);
  await editor.saved();
  return api.map(SITE, map.id);
}

/** The tool to use, and nothing selected. */
async function freshTool(device: Device, editor: Editor, tool: string, empty: Point) {
  await away(device);
  await device.hand.tap(editor.tool('Select'));
  await device.hand.tap(await editor.on(empty.x, empty.y));
  await device.hand.tap(editor.tool(tool));
}

const nodeAt = (map: StoredMap, at: Point): Station => {
  const found = map.nodes.find((node) => Math.hypot(node.x - at.x, node.y - at.y) < 3);
  expect(found, `a station near ${at.x}, ${at.y}`).toBeTruthy();
  return found!;
};

const joined = (map: StoredMap, a: string, b: string) =>
  map.edges.find(
    (edge) => (edge.from === a && edge.to === b) || (edge.from === b && edge.to === a),
  );

const near = (point: Point, at: Point, within = 2.5) =>
  expect(Math.hypot(point.x - at.x, point.y - at.y)).toBeLessThan(within);

test(
  'a new cave map and a new open water map begin with a tap',
  { tag: ['@07-1.3', '@07-1.7'] },
  async ({ device, journey }) => {
    const { page, hand } = device;
    await removeOurMaps();
    await openMap(device, SITE);
    const editor = editorOf(page, 'Map editor');
    const start = (name: string) => page.getByRole('button', { name, exact: true });

    let before = await api.mapsOf(SITE);
    await journey.step('A3 a blank stick map and its entrance', () =>
      journey.count('A3', async () => {
        await hand.tap(start('Blank stick map'));
        await hand.tap(editor.at(180, 180));
      }),
    );
    await expect(editor.frame.locator('.node')).toHaveCount(1);
    await journey.look('the entrance of a new cave');
    await away(device);
    await hand.tap(editor.button('Save'));
    await editor.saved();
    let map = await api.newestMap(SITE, before);
    expect(map.kind).toBe('stickmap');
    expect(map.nodes.map((node) => node.type)).toEqual(['entrance']);
    expect(map.edges).toEqual([]);

    await hand.tap(editor.tool('Select'));
    await hand.tap(editor.at(60, 60));
    await journey.step('A6 name the map', () =>
      journey.count('A6', () => hand.type(editor.field('Title'), `${OURS} blank cave`)),
    );
    map = await save(device, editor, map);
    expect(map.title).toBe(`${OURS} blank cave`);

    await journey.step('A6 change its kind', async () => {
      await away(device);
      await hand.pick(choice(editor, 'Map of'), { label: 'Open water' });
    });
    map = await save(device, editor, map);
    expect(map.kind).toBe('sitemap');

    await hand.tap(editor.button('Close'));
    before = await api.mapsOf(SITE);
    await journey.step('A4 a blank site map and its first point', () =>
      journey.count('A4', async () => {
        await hand.tap(start('Blank site map'));
        await hand.tap(editor.at(180, 180));
      }),
    );
    await expect(editor.frame.locator('.node')).toHaveCount(1);
    await away(device);
    await hand.tap(editor.button('Save'));
    await editor.saved();
    const water = await api.newestMap(SITE, before);
    expect(water.kind).toBe('sitemap');
    expect(water.nodes.map((node) => node.type)).toEqual(['entry']);
    await api.api('DELETE', `maps/${water.id}`);
    await removeOurMaps();
  },
);

test(
  'a cave line goes on, branches, closes a loop and takes a station in the middle',
  { tag: ['@07-2.1', '@07-2.8'] },
  async ({ device, journey }) => {
    const { hand } = device;
    await removeOurMaps();
    let map = await caveMap(`${OURS} cave`);
    const editor = await editMap(device, SITE, map.id);
    const tap = async (x: number, y: number) => hand.tap(await editor.on(x, y));

    await tap(63, 0);
    await hand.tap(editor.tool('Station'));
    await journey.step('B1 go on from the last station', () =>
      journey.count(
        'B1',
        async () => {
          await tap(63, 15);
          await hand.typeOn('12,5');
        },
        1,
      ),
    );
    await journey.look('typing the depth of the next station');
    await tap(50, 16);
    await hand.typeOn('14');
    map = await save(device, editor, map);
    const fifth = nodeAt(map, { x: 63, y: 15 });
    const sixth = nodeAt(map, { x: 50, y: 16 });
    expect([fifth.depth, sixth.depth]).toEqual([12.5, 14]);
    expect(joined(map, 'n4', fifth.id)).toBeTruthy();
    expect(joined(map, fifth.id, sixth.id)).toBeTruthy();

    await freshTool(device, editor, 'Station', { x: 48, y: -16 });
    await journey.step('B2 a new line from a station', () =>
      journey.count(
        'B2',
        async () => {
          await tap(20, 0);
          await tap(20, -12);
          await tap(32, -17);
        },
        2,
      ),
    );
    map = await save(device, editor, map);
    const up = nodeAt(map, { x: 20, y: -12 });
    const further = nodeAt(map, { x: 32, y: -17 });
    expect(joined(map, 'n2', up.id)).toBeTruthy();
    expect(joined(map, up.id, further.id)).toBeTruthy();
    expect(map.nodes).toHaveLength(8);
    expect(map.edges).toHaveLength(7);

    await freshTool(device, editor, 'Station', { x: 48, y: -16 });
    await journey.step('B3 a new line from the middle of an old one', () =>
      journey.count(
        'B3',
        async () => {
          await tap(32, 0);
          await tap(32, 14);
        },
        1,
      ),
    );
    await journey.look('a branch from a line');
    if (device.phone) await sized(journey, editor);
    map = await save(device, editor, map);
    const put = nodeAt(map, { x: 32, y: 0 });
    const leaf = nodeAt(map, { x: 32, y: 14 });
    expect(joined(map, 'n2', 'n3'), 'the old leg is split').toBeFalsy();
    expect(joined(map, 'n2', put.id)).toBeTruthy();
    expect(joined(map, put.id, 'n3')).toBeTruthy();
    expect(joined(map, put.id, leaf.id)).toBeTruthy();

    await journey.step('B4 close the loop on an old station', () =>
      journey.count('B4', () => tap(0, 0)),
    );
    await expect(editor.hint).toContainText('Joined to');
    map = await save(device, editor, map);
    expect(joined(map, leaf.id, 'n1')).toBeTruthy();
    expect(map.nodes).toHaveLength(10);
    expect(map.edges).toHaveLength(10);

    await freshTool(device, editor, 'Station', { x: 48, y: -16 });
    await journey.step('B6 an extra station in a line', () =>
      journey.count('B6', () => tap(10, 0)),
    );
    await expect(editor.field('Depth, m')).toHaveAttribute('placeholder', '~4');
    await journey.look('a station in the line, its depth a guess');
    map = await save(device, editor, map);
    const extra = nodeAt(map, { x: 10, y: 0 });
    expect(extra.depth, 'the guess is never stored').toBeNull();
    expect(joined(map, 'n1', 'n2')).toBeFalsy();
    expect(joined(map, 'n1', extra.id)).toBeTruthy();
    expect(joined(map, extra.id, 'n2')).toBeTruthy();
    expect(map.nodes).toHaveLength(11);
    expect(map.edges).toHaveLength(11);
    await removeOurMaps();
  },
);

test(
  'old stations are joined, a line is corrected, and a station gets its name',
  { tag: ['@07-2.8', '@07-2.2'] },
  async ({ device, journey }) => {
    const { hand } = device;
    await removeOurMaps();
    let map = await caveMap(
      `${OURS} join`,
      [station('n5', 10, 16, 4), station('n6', 48, 16, 6)],
      [],
    );
    const editor = await editMap(device, SITE, map.id);
    const tap = async (x: number, y: number) => hand.tap(await editor.on(x, y));

    await journey.step('B5 join two old stations', () =>
      journey.count('B5', async () => {
        await tap(0, 0);
        await hand.tap(editor.button('Connect'));
        await tap(10, 16);
      }),
    );
    map = await save(device, editor, map);
    expect(joined(map, 'n1', 'n5')).toMatchObject({ style: 'line' });

    await tap(30, -10);
    await journey.step('B7 a jump between two lines', () =>
      journey.count('B7', async () => {
        await tap(63, 0);
        await hand.tap(editor.button('Connect'));
        await tap(48, 16);
        await hand.tap(editor.frame.getByRole('radio', { name: 'Jump', exact: true }));
      }),
    );
    await journey.look('a jump, its fields');
    if (device.phone) await sized(journey, editor);
    map = await save(device, editor, map);
    expect(joined(map, 'n4', 'n6')).toMatchObject({ style: 'jump' });
    expect(map.edges).toHaveLength(5);

    await tap(30, -10);
    await journey.step('B8 the length of a line', () =>
      journey.count('B8', async () => {
        // The words lie over the line and take no pointer of their own.
        const words = editor.frame.locator('g.distances text').filter({ hasText: /^25 m/ });
        const box = (await words.boundingBox())!;
        await hand.tap({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
        await hand.typeOn('30');
      }),
    );
    map = await save(device, editor, map);
    expect(joined(map, 'n2', 'n3')).toMatchObject({ distance: 30, style: 'line' });

    await away(device);
    await tap(30, -10);
    await journey.step('B8 the style of a line', async () => {
      await tap(54, 0);
      await hand.tap(editor.frame.getByRole('radio', { name: 'Guessed', exact: true }));
    });
    map = await save(device, editor, map);
    expect(joined(map, 'n3', 'n4')).toMatchObject({ style: 'unsurveyed' });
    await journey.step('B8 the direction of a line', () =>
      hand.type(editor.field('Bearing, °'), '95'),
    );
    map = await save(device, editor, map);
    expect(joined(map, 'n3', 'n4')).toMatchObject({ azimuth: 95 });

    await away(device);
    await tap(30, -10);
    await tap(45, 0);
    await journey.step('B11 a named place', () =>
      journey.count('B11', () => hand.type(editor.field('Name'), 'Big room')),
    );
    map = await save(device, editor, map);
    expect(map.nodes.find((node) => node.id === 'n3')!.label).toBe('Big room');

    await away(device);
    if (device.phone) {
      const cut = await editor.frame.locator('.strip .station').evaluate((row: HTMLElement) =>
        [...row.querySelectorAll('.dl-field > span')]
          .filter((word) => {
            const written = document.createRange();
            written.selectNodeContents(word);
            const room = word.getBoundingClientRect().width;
            return written.getBoundingClientRect().width > room + 0.1;
          })
          .map((word) => word.textContent),
      );
      expect(cut, 'words over the fields that are cut off').toEqual([]);
      await journey.look('the fields of a station');
    }
    await journey.step('B11 the passage width', () =>
      journey.count('B11', async () => {
        await hand.type(editor.field('Left, m'), '2,5');
      }),
    );
    map = await save(device, editor, map);
    expect(map.nodes.find((node) => node.id === 'n3')!.left).toBe(2.5);

    await journey.step('B11 a sign on the line', async () => {
      await away(device);
      await hand.pick(choice(editor, 'Kind'), { label: 'Restriction' });
    });
    map = await save(device, editor, map);
    expect(map.nodes.find((node) => node.id === 'n3')!.type).toBe('restriction');
    await removeOurMaps();
  },
);

test(
  'stations from survey numbers and the outline of a room',
  { tag: ['@07-2.7', '@07-2.3'] },
  async ({ device, journey }) => {
    const { hand } = device;
    await removeOurMaps();
    let map = await caveMap(`${OURS} survey`);
    const editor = await editMap(device, SITE, map.id);
    const tap = async (x: number, y: number) => hand.tap(await editor.on(x, y));

    await tap(63, 0);
    await hand.tap(editor.tool('Station'));
    await hand.tap(editor.button('By numbers'));
    /** One shot; the distance field has the keyboard already. */
    async function shot(distance: string, bearing: string, depth: string) {
      for (const value of [distance, bearing, depth]) await hand.typeOn(`${value}\n`);
    }
    await shot('10', '180', '11');
    await journey.look('the second shot by numbers');
    if (device.phone) await sized(journey, editor);
    await journey.step('B9 a station from survey numbers', () =>
      journey.count('B9', () => shot('12', '270', '9'), 1),
    );
    map = await save(device, editor, map);
    const first = nodeAt(map, { x: 63, y: 10 });
    const second = nodeAt(map, { x: 51, y: 10 });
    expect.soft([first.depth, second.depth], 'the depths as typed').toEqual([11, 9]);
    expect(joined(map, 'n4', first.id)).toMatchObject({ distance: 10, azimuth: 180 });
    expect(joined(map, first.id, second.id)).toMatchObject({ distance: 12, azimuth: 270 });

    await away(device);
    await hand.tap(editor.tool('Select'));
    await journey.step('B10 the outline of a room', () =>
      journey.count(
        'B10',
        async () => {
          await hand.tap(editor.tool('Area'));
          await tap(5, 8);
          await tap(30, 6);
          await tap(18, 17);
          await hand.tap(editor.button('Finish'));
        },
        3,
      ),
    );
    await journey.look('a room, finished');
    map = await save(device, editor, map);
    expect(map.areas).toHaveLength(1);
    expect(map.areas[0]!.kind).toBe('outline');
    expect(map.areas[0]!.points).toHaveLength(3);
    near(map.areas[0]!.points[2]!, { x: 18, y: 17 });
    await removeOurMaps();
  },
);

const object = (id: string, kind: string, x: number, y: number) => ({
  ...station(id, x, y, 0, 'object'),
  depth: null,
  object_kind: kind,
});

/** Far corners, so that the opening view holds every place that is tapped. */
const CORNERS = [object('west', 'tree', -32, 28), object('east', 'tree', 32, 28)];

const lake = (title: string, more: object = {}) =>
  api.makeMap(SITE, title, {
    kind: 'sitemap',
    to_scale: true,
    nodes: [object('bus', 'bus', 0, -20), ...CORNERS],
    ...more,
  });

test(
  'points, a contour and an area on open water',
  { tag: ['@07-2.1', '@07-2.3'] },
  async ({ device, journey }) => {
    const { hand } = device;
    await removeOurMaps();
    let map = await lake(`${OURS} water`);
    const editor = await editMap(device, SITE, map.id);
    const tap = async (x: number, y: number) => hand.tap(await editor.on(x, y));

    await hand.tap(editor.tool('Point'));
    await journey.step('C1 a point with a depth', () =>
      journey.count('C1', async () => {
        await tap(-22, -8);
        await hand.typeOn('3,5');
      }),
    );
    map = await save(device, editor, map);
    const entry = nodeAt(map, { x: -22, y: -8 });
    expect([entry.type, entry.depth]).toEqual(['entry', 3.5]);

    await away(device);
    await journey.step('C2 a second entry', () =>
      journey.count('C2', async () => {
        await hand.tap(editor.tool('Point'));
        await tap(22, -8);
        await hand.pick(choice(editor, 'Kind'), { label: 'Entry / exit' });
      }),
    );
    map = await save(device, editor, map);
    expect(nodeAt(map, { x: 22, y: -8 }).type).toBe('entry');
    expect(map.nodes.filter((node) => node.type === 'entry')).toHaveLength(2);
    expect(map.edges, 'points on open water stand alone').toEqual([]);

    await away(device);
    await journey.step('C3 a depth contour', () =>
      journey.count(
        'C3',
        async () => {
          await hand.tap(editor.tool('Line'));
          await tap(-22, 4);
          await tap(0, 9);
          await tap(22, 4);
          await hand.tap(editor.button('Finish'));
          await hand.typeOn('6');
        },
        3,
      ),
    );
    await journey.look('a contour and its depth');
    map = await save(device, editor, map);
    expect(map.lines).toHaveLength(1);
    expect(map.lines[0]).toMatchObject({ kind: 'depth', depth: 6, closed: false });
    expect(map.lines[0]!.points).toHaveLength(3);
    near(map.lines[0]!.points[1]!, { x: 0, y: 9 });

    await away(device);
    await journey.step('C4 an area with a name', () =>
      journey.count(
        'C4',
        async () => {
          await hand.tap(editor.tool('Area'));
          await tap(-18, 14);
          await tap(8, 16);
          await tap(-6, 26);
          await hand.tap(editor.button('Finish'));
          await hand.typeOn('No-go zone');
        },
        3,
      ),
    );
    map = await save(device, editor, map);
    expect(map.areas).toHaveLength(1);
    expect(map.areas[0]).toMatchObject({ label: 'No-go zone', kind: 'outline' });
    expect(map.areas[0]!.points).toHaveLength(3);

    await journey.step('C4 the kind of an area', async () => {
      await away(device);
      await hand.pick(choice(editor, 'Kind'), { label: 'Reeds / weed' });
    });
    map = await save(device, editor, map);
    expect(map.areas[0]!.kind).toBe('reeds');
    await removeOurMaps();
  },
);

/** One finger or pointer through the places, held still at the first as long as a phone needs. */
async function draw(device: Device, editor: Editor, through: Point[]): Promise<void> {
  const box = (await editor.art.boundingBox())!;
  const places: Point[] = [];
  for (const place of through) {
    const at = await editor.spot(place.x, place.y);
    places.push({ x: box.x + at.x, y: box.y + at.y });
  }
  const way: Point[] = Array<Point>(device.phone ? 40 : 1).fill(places[0]!);
  for (let leg = 1; leg < places.length; leg += 1)
    for (let step = 1; step <= 12; step += 1) {
      const [from, to] = [places[leg - 1]!, places[leg]!];
      way.push({
        x: from.x + ((to.x - from.x) * step) / 12,
        y: from.y + ((to.y - from.y) * step) / 12,
      });
    }
  await device.hand.stroke(way);
}

test(
  'a guide line follows its objects, a line goes on, and one is drawn by hand',
  { tag: ['@07-2.9'] },
  async ({ device, journey }) => {
    const { hand } = device;
    await removeOurMaps();
    let map = await lake(`${OURS} lines`, {
      nodes: [
        object('bus', 'bus', -22, -8),
        object('boat', 'boat', 0, -18),
        object('wreck', 'wreck', 22, -8),
        ...CORNERS,
      ],
      lines: [
        {
          id: 'old',
          kind: 'depth',
          label: '',
          depth: 6,
          closed: false,
          points: [
            { x: -20, y: 6 },
            { x: 0, y: 8 },
            { x: 16, y: 6 },
          ],
        },
      ],
    });
    const editor = await editMap(device, SITE, map.id);
    const tap = async (x: number, y: number) => hand.tap(await editor.on(x, y));

    await journey.step('C7 a guide line from object to object', () =>
      journey.count(
        'C7',
        async () => {
          await hand.tap(editor.tool('Line'));
          await tap(-22, -8);
          await tap(0, -18);
          await tap(22, -8);
          await hand.tap(editor.button('Finish'));
        },
        3,
      ),
    );
    map = await save(device, editor, map);
    const guide = () => map.lines.find((line) => line.id !== 'old')!;
    expect(map.lines).toHaveLength(2);
    expect(guide()).toMatchObject({ kind: 'line', on: ['bus', 'boat', 'wreck'] });

    await away(device);
    await hand.tap(editor.tool('Select'));
    await tap(0, 22);
    if (device.phone) await tap(-22, -8);
    await hand.drag(await editor.on(-22, -8), await editor.on(-28, -18));
    map = await save(device, editor, map);
    const bus = map.nodes.find((node) => node.id === 'bus')!;
    near(bus, { x: -28, y: -18 }, 3);
    expect(guide().points[0], 'the line follows the bus').toEqual({ x: bus.x, y: bus.y });

    await away(device);
    await tap(0, 22);
    await journey.step('C6 go on with a finished line', () =>
      journey.count(
        'C6',
        async () => {
          await tap(-12, 7);
          await hand.tap(editor.button('Go on'));
          await tap(24, 12);
          await tap(24, 22);
        },
        2,
      ),
    );
    if (device.phone) await sized(journey, editor);
    map = await save(device, editor, map);
    const old = map.lines.find((line) => line.id === 'old')!;
    expect(map.lines).toHaveLength(2);
    expect(old.points).toHaveLength(5);
    near(old.points[3]!, { x: 24, y: 12 });
    near(old.points[4]!, { x: 24, y: 22 });

    await away(device);
    await hand.tap(editor.tool('Select'));
    await tap(0, 22);
    const way = [
      { x: -24, y: 18 },
      { x: -12, y: 26 },
      { x: 0, y: 18 },
      { x: 12, y: 26 },
    ];
    await journey.step('C5 a contour drawn by hand', () =>
      journey.count('C5', async () => {
        await hand.tap(editor.tool('Line'));
        await draw(device, editor, way);
      }),
    );
    await journey.look('a contour drawn by hand');
    map = await save(device, editor, map);
    expect(map.lines).toHaveLength(3);
    const drawn = map.lines.at(-1)!;
    expect(drawn.kind).toBe('depth');
    expect(drawn.points.length, 'a clean line, not every sample').toBeLessThan(16);
    expect(drawn.points.length).toBeGreaterThanOrEqual(4);
    near(drawn.points[0]!, way[0]!);
    near(drawn.points.at(-1)!, way.at(-1)!);
    for (const bend of way.slice(1, -1))
      expect(
        Math.min(...drawn.points.map((p) => Math.hypot(p.x - bend.x, p.y - bend.y))),
      ).toBeLessThan(3);
    await removeOurMaps();
  },
);
