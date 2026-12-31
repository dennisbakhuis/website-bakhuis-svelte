import { admin, comfortable, editMap, type Editor, type StoredMap } from '../support/editor.ts';
import type { Device, Point } from '../support/device/types.ts';
import { expect, lane, test, type Journey } from '../support/journey.ts';

/**
 * Objects, names and signs in the map editor: the jobs D1 to D9 of docs/flows/EDITOR-JOBS.md.
 * The maps made here are named J72 and removed again.
 */

const api = admin(lane);
const SITE = 'nld-zwembad';
const OURS = `J72 ${lane}`;

async function removeOurMaps(): Promise<void> {
  for (const map of await api.mapsOf(SITE))
    if (map.title.startsWith(OURS)) await api.api('DELETE', `maps/${map.id}`);
}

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

const water = (title: string, data: object) =>
  api.makeMap(SITE, title, { kind: 'sitemap', to_scale: true, ...data });

const ROPE = {
  id: 'rope',
  kind: 'line',
  label: '',
  depth: null,
  closed: false,
  points: [
    { x: -25, y: 0 },
    { x: 25, y: 0 },
  ],
};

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

async function save(device: Device, editor: Editor, map: StoredMap): Promise<StoredMap> {
  await device.hand.tap(editor.button('Save'));
  await expect.poll(async () => (await api.map(SITE, map.id)).revision).toBe(map.revision + 1);
  await editor.saved();
  return api.map(SITE, map.id);
}

const nodeNear = (map: StoredMap, at: Point) => {
  const found = map.nodes.find((node) => Math.hypot(node.x - at.x, node.y - at.y) < 3);
  expect(found, `an object near ${at.x}, ${at.y}`).toBeTruthy();
  return found!;
};

const tile = (editor: Editor, name: string) =>
  editor.frame.locator('.picker button').filter({ hasText: name }).first();

test(
  'objects are placed beside a line, named, changed and found by a Dutch word',
  { tag: ['@07-2.4', '@07-2.11'] },
  async ({ device, journey }) => {
    const { hand } = device;
    await removeOurMaps();
    let map = await water(`${OURS} objects`, { lines: [ROPE] });
    const editor = await editMap(device, SITE, map.id);
    const tap = async (x: number, y: number) => hand.tap(await editor.on(x, y));

    await journey.step('D1 an object beside a line, with its name', () =>
      journey.count('D1', async () => {
        await hand.tap(editor.tool('Object'));
        await tap(-14, -7);
        await hand.typeOn('Sloop');
      }),
    );
    await journey.step('D2 another one of the same kind', () =>
      journey.count('D2', async () => {
        await tap(8, -7);
        await hand.typeOn('Dinghy');
      }),
    );
    await journey.look('two boats beside the rope');
    map = await save(device, editor, map);
    const sloop = nodeNear(map, { x: -14, y: -7 });
    expect(sloop).toMatchObject({ type: 'object', object_kind: 'boat', label: 'Sloop' });
    expect(nodeNear(map, { x: 8, y: -7 })).toMatchObject({ object_kind: 'boat', label: 'Dinghy' });
    expect(map.edges, 'an object stands loose').toEqual([]);
    expect(map.lines[0]!.points, 'the line does not change').toEqual(ROPE.points);
    expect(map.lines[0]).not.toHaveProperty('on');

    await away(device);
    await hand.tap(editor.tool('Select'));
    await tap(0, 16);
    await tap(-14, -7);
    await journey.step('D3 change what it is', () =>
      journey.count('D3', async () => {
        await hand.tap(editor.button('Kind: Boat'));
        await journey.look('which object');
        if (device.phone) await sized(journey, editor);
        await hand.tap(tile(editor, 'Car'));
      }),
    );
    await journey.step('D4 a depth', () =>
      journey.count('D4', () => hand.type(editor.field('Depth, m'), '7,5')),
    );
    await away(device);
    await journey.step('D4 a colour', async () => {
      await hand.tap(editor.button('Details'));
      await editor.frame.locator('input[type="color"]').fill('#ff0000');
      await journey.look('details of an object');
      if (device.phone) await sized(journey, editor);
      await hand.tap(editor.button('Close details'));
    });
    map = await save(device, editor, map);
    expect(map.nodes.find((node) => node.id === sloop.id)).toMatchObject({
      object_kind: 'car',
      label: 'Sloop',
      depth: 7.5,
      color: '#ff0000',
    });

    await away(device);
    await journey.step('D7 a name without an object', () =>
      journey.count('D7', async () => {
        await hand.tap(editor.tool('Object'));
        await hand.tap(editor.button('All objects'));
        await hand.tap(editor.button('Only a name'));
        await tap(-8, 9);
        await hand.typeOn('Deep end');
      }),
    );
    map = await save(device, editor, map);
    expect(nodeNear(map, { x: -8, y: 9 })).toMatchObject({
      type: 'object',
      object_kind: 'text',
      label: 'Deep end',
    });

    await away(device);
    await hand.tap(editor.tool('Select'));
    await tap(0, 16);
    await journey.step('D8 an object found by a Dutch word', () =>
      journey.count('D8', async () => {
        await hand.tap(editor.tool('Object'));
        await hand.tap(editor.frame.locator('.strip button.seek'));
        await hand.typeOn('fiets\n');
        // The keyboard and the sheet leave first: a person waits for the drawing to stand still.
        await away(device);
        await tap(14, 10);
      }),
    );
    await journey.look('a bicycle and a name');
    map = await save(device, editor, map);
    expect(nodeNear(map, { x: 14, y: 10 })).toMatchObject({
      type: 'object',
      object_kind: 'bicycle',
    });
    expect(map.nodes).toHaveLength(4);
    await removeOurMaps();
  },
);

test(
  'an object becomes a real kind, a name moves, and a wreck turns and grows',
  { tag: ['@07-2.11'] },
  async ({ device, journey }) => {
    const { hand } = device;
    await removeOurMaps();
    let map = await water(`${OURS} signs`, {
      nodes: [
        object('plane', 'plane', '', -16, -8),
        object('bus', 'bus', 'Old bus', 14, -8),
        object('other', 'other', 'Fietsen', 0, 14),
      ],
    });
    const editor = await editMap(device, SITE, map.id);
    const tap = async (x: number, y: number) => hand.tap(await editor.on(x, y));
    const node = (id: string) => map.nodes.find((item) => item.id === id)!;

    await journey.step('D9 an Other becomes a bicycle', () =>
      journey.count('D9', async () => {
        await tap(0, 14);
        await journey.look('the offer to make it a bicycle');
        await hand.tap(editor.button('Make it a bicycle?'));
      }),
    );
    map = await save(device, editor, map);
    expect(node('other')).toMatchObject({ object_kind: 'bicycle', label: 'Fietsen' });

    await away(device);
    await tap(20, 18);
    const name = editor.frame.locator('.node[data-id="bus"] text.label');
    await journey.step('D6 move a name', () =>
      journey.count('D6', async () => {
        if (device.phone) {
          await hand.tap(name);
          await device.page.waitForTimeout(600);
        }
        const box = (await name.boundingBox())!;
        await hand.drag(name, { x: box.x + box.width / 2, y: box.y + box.height / 2 + 60 });
      }),
    );
    await journey.look('the name moved');
    map = await save(device, editor, map);
    expect(node('bus')).toMatchObject({ x: 14, y: -8 });
    expect(Math.abs(node('bus')['label_dy'] as number)).toBeGreaterThan(2);

    await away(device);
    await tap(20, 18);
    await tap(-16, -8);
    await journey.step('D5 turn and enlarge with the handle', () =>
      journey.count('D5', async () => {
        await hand.drag(
          await editor.on(-16, -8, { x: 28, y: 0 }),
          await editor.on(-16, -8, { x: 0, y: 75 }),
        );
      }),
    );
    await journey.look('a plane turned and made larger');
    map = await save(device, editor, map);
    expect(node('plane')).toMatchObject({ x: -16, y: -8 });
    expect(Math.abs((node('plane')['turn'] as number) - 90)).toBeLessThanOrEqual(10);
    expect(node('plane')['size'] as number).toBeGreaterThan(8);

    await journey.step('D5 degrees and metres', async () => {
      await away(device);
      await hand.tap(editor.button('Details'));
      await hand.type(editor.field('Turned, degrees'), '45');
      await hand.type(editor.field('Size, m'), '12');
      await away(device);
      await hand.tap(editor.button('Close details'));
    });
    map = await save(device, editor, map);
    expect(node('plane')).toMatchObject({ turn: 45, size: 12 });
    await removeOurMaps();
  },
);
