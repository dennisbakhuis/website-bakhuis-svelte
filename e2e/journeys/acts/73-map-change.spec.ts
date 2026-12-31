import { countAction } from '../support/actions.ts';
import {
  admin,
  comfortable,
  editMap,
  keep,
  placeOf,
  type Editor,
  type StoredMap,
} from '../support/editor.ts';
import type { Device, Point } from '../support/device/types.ts';
import { expect, lane, test } from '../support/journey.ts';

/**
 * The map editor: move, change and remove what is on a map (E1 to E13).
 * docs/flows/07-editors.md, 07-2.
 */

const SITE = 'nld-twente';

const node = (id: string, x: number, y: number, depth: number | null, type = 'station') => ({
  id,
  x,
  y,
  type,
  label: '',
  depth,
  object_kind: null as string | null,
  left: null,
  right: null,
  color: null,
});
const thing = (id: string, x: number, y: number, kind: string, label = '') => ({
  ...node(id, x, y, null, 'object'),
  object_kind: kind,
  label,
});
const edge = (from: string, to: string) => ({
  from,
  to,
  distance: null,
  azimuth: null,
  note: '',
  style: 'line',
});
const points = (...list: [number, number][]) => list.map(([x, y]) => ({ x, y }));
const shape = (id: string, kind: string, ...list: [number, number][]) => ({
  id,
  kind,
  label: '',
  depth: null,
  points: points(...list),
});

async function make(title: string, data: object): Promise<StoredMap> {
  return admin(lane).makeMap(SITE, `73 ${title} ${lane} ${Date.now()}`, data);
}
const stored = (map: StoredMap) => admin(lane).map(SITE, map.id);

const nodeOf = (map: StoredMap, id: string) => map.nodes.find((found) => found.id === id)!;
const legs = (map: StoredMap) => map.edges.map(({ from, to }) => `${from}-${to}`).sort();

/** A place is where it should be, within what the grid and a finger can do. */
function at(found: Point | undefined, x: number, y: number, what: string, within = 1.5) {
  expect(found, what).toBeDefined();
  expect(Math.abs(found!.x - x), `${what}: x is ${found!.x}, wanted ${x}`).toBeLessThan(within);
  expect(Math.abs(found!.y - y), `${what}: y is ${found!.y}, wanted ${y}`).toBeLessThan(within);
}

async function scaleOf(editor: Editor): Promise<number> {
  return (await placeOf(editor, 1, 0)).x - (await placeOf(editor, 0, 0)).x;
}

/** Where a text of the drawing is, for a hand that taps what it reads. */
async function textAt(editor: Editor, text: RegExp) {
  const found = editor.art.locator('text').filter({ hasText: text });
  await expect(found).toHaveCount(1);
  const [box, art] = [(await found.boundingBox())!, (await editor.art.boundingBox())!];
  return editor.at(box.x + box.width / 2 - art.x, box.y + box.height / 2 - art.y);
}

/**
 * The check mark above the phone's keyboard, which the harness cannot touch upright: it takes the
 * keyboard from the field, and counts as the one tap it is.
 */
async function closeKeyboard(device: Device): Promise<void> {
  countAction();
  await device.page.evaluate(() => (document.activeElement as HTMLElement).blur());
}

/** Remove what is selected: the button on the phone, the key on the Mac. */
async function remove(device: Device, editor: Editor): Promise<void> {
  if (device.phone) await device.hand.tap(editor.button('Delete'));
  else await device.hand.press('Delete');
}

test(
  'a diver moves, changes and removes things on a cave map, and takes it back',
  { tag: ['@07-2.2', '@07-2.5'] },
  async ({ device, journey }) => {
    test.setTimeout(300_000);
    const { hand, phone } = device;
    const map = await make('correct', {
      nodes: [
        node('e', 0, 0, 3, 'entrance'),
        node('a', 25, 0, 6),
        node('b', 50, 0, 9),
        node('c', 50, 30, 12),
        thing('o1', 20, 32, 'bus', 'Bus'),
      ],
      edges: [edge('e', 'a'), edge('a', 'b'), edge('b', 'c')],
      lines: [{ ...shape('l1', 'wall', [0, -25], [30, -25]), closed: false }],
      areas: [shape('a1', 'outline', [0, 45], [24, 45], [12, 62])],
    });
    const editor = await editMap(device, SITE, map.id);

    await journey.step('E1 a station is moved and its lines follow', async () => {
      await journey.count('E1', async () => {
        if (phone) await hand.tap(await editor.on(50, 0));
        await hand.drag(await editor.on(50, 0), await editor.on(42, -14));
      });
      await expect(editor.status).toHaveText('Not saved yet');
      await journey.look('a moved station', { axe: false });
      if (phone) await comfortable(editor);
      await keep(device, editor);
      const now = await stored(map);
      at(nodeOf(now, 'b'), 42, -14, 'the moved station');
      at(nodeOf(now, 'a'), 25, 0, 'its neighbour', 0.01);
      at(nodeOf(now, 'c'), 50, 30, 'the other neighbour', 0.01);
      expect(legs(now)).toEqual(['a-b', 'b-c', 'e-a']);
    });

    await journey.step('E2 the selected station is moved a little', async () => {
      const before = nodeOf(await stored(map), 'b');
      const pixels = await scaleOf(editor);
      const from = await placeOf(editor, before.x, before.y);
      await journey.count('E2', async () => {
        if (phone) await hand.drag(editor.at(from.x, from.y), editor.at(from.x, from.y + 24));
        else {
          await hand.press('ArrowRight');
          await hand.press('ArrowDown');
        }
      });
      await keep(device, editor);
      const after = nodeOf(await stored(map), 'b');
      if (phone) at(after, before.x, before.y + 24 / pixels, 'moved by the length of the drag');
      else {
        expect(after.x - before.x, 'one step right').toBeGreaterThan(0.05);
        expect(after.y - before.y, 'one step down').toBeCloseTo(after.x - before.x, 2);
        expect(after.x - before.x).toBeLessThan(1.5);
        journey.note({
          severity: 'polish',
          category: 'visual',
          title: 'E2: one arrow step on this map',
          detail: `${Math.round((after.x - before.x) * 100) / 100} m, ${Math.round((after.x - before.x) * pixels * 10) / 10} px on the screen`,
        });
      }
    });

    /**
     * A tap on a text must leave it marked, so that typing replaces it.
     */
    const marked = async (field: string) => {
      if (!phone) return;
      expect
        .soft(
          await editor
            .field(field)
            .evaluate((input: HTMLInputElement) =>
              input.value.slice(input.selectionStart!, input.selectionEnd!),
            ),
          'what typing would replace',
        )
        .toBe(await editor.field(field).inputValue());
    };

    await journey.step('E9 a depth is changed', async () => {
      const depth = await textAt(editor, /^\s*\D?12 m\s*$/);
      await journey.count('E9', async () => {
        if (phone) {
          await hand.tap(depth);
          await marked('Depth, m');
        } else await hand.tap(await editor.on(50, 30));
        await hand.typeOn('13,5');
      });
      await keep(device, editor);
      expect(nodeOf(await stored(map), 'c').depth, 'the stored depth').toBe(13.5);
    });

    if (!phone)
      await journey.step('E9 undo right after typing gives the old depth back', async () => {
        await hand.press('ControlOrMeta+f');
        await hand.typeOn('Bus');
        await hand.press('Escape');
        await hand.tap(await editor.on(20, 0, { x: 0, y: 120 }));
        await hand.tap(await editor.on(50, 30));
        await hand.typeOn('27');
        await expect(editor.field('Depth, m')).toHaveValue('27');
        await hand.press('ControlOrMeta+z');
        await expect(editor.field('Depth, m')).toHaveValue('13.5');
        await hand.press('ControlOrMeta+z');
        await expect(editor.frame.getByRole('listbox', { name: 'Results' })).toHaveCount(0);
        await hand.press('Shift+ControlOrMeta+z');
        await expect(editor.field('Depth, m')).toHaveValue('13.5');
      });

    await journey.step('E9 the next station is tapped while the keyboard is open', async () => {
      const { x, y } = nodeOf(await stored(map), 'b');
      // A second tap on the same spot would pick the leg under the station.
      await hand.tap(await editor.on(20, 0, { x: 0, y: 120 }));
      await hand.tap(
        phone ? await textAt(editor, /^\s*\D?13[.,]5 m\s*$/) : await editor.on(50, 30),
      );
      await hand.typeOn('13');
      await hand.tap(await editor.on(x, y));
      await hand.typeOn('9');
      await keep(device, editor);
      const after = await stored(map);
      expect([nodeOf(after, 'b').depth, nodeOf(after, 'c').depth]).toEqual([9, 13]);
      await editor.field('Depth, m').evaluate((field: HTMLElement) => field.blur());
      await hand.tap(await editor.on(20, 0, { x: 0, y: 120 }));
      await hand.tap(phone ? await textAt(editor, /^\s*\D?13 m\s*$/) : await editor.on(50, 30));
      await hand.typeOn('13,5');
      await keep(device, editor);
    });

    await journey.step('E9 a text on the map is tapped and typed over', async () => {
      await hand.tap(await editor.on(20, 0, { x: 0, y: 120 }));
      if (!phone) {
        await hand.tap(await textAt(editor, /^\s*\D?13\.5 m\s*$/));
        await marked('Depth, m');
        await hand.typeOn('14');
        await expect
          .soft(editor.field('Depth, m'), 'the depth after typing on its text')
          .toHaveValue('14', { timeout: 1000 });
        await keep(device, editor);
        expect.soft(nodeOf(await stored(map), 'c').depth, 'the stored depth').toBe(14);
      }
      await hand.tap(await textAt(editor, /^\s*Bus\s*$/));
      await marked('Name');
      await hand.typeOn('Tram');
      await expect
        .soft(editor.field('Name'), 'the name after typing on its text')
        .toHaveValue('Tram', { timeout: 1000 });
      await journey.look('a changed name', { axe: false });
      await keep(device, editor);
      expect.soft(nodeOf(await stored(map), 'o1').label, 'the stored name').toBe('Tram');
      // The drawing slid up for the keyboard and comes back once that is gone, with the tools.
      await expect(editor.tool('Select')).toBeVisible();
    });

    await journey.step('E10 a station in the middle is removed, nothing asked', async () => {
      const b = nodeOf(await stored(map), 'b');
      await journey.count('E10', async () => {
        await hand.tap(await editor.on(b.x, b.y));
        await remove(device, editor);
      });
      await expect(editor.station('b')).toHaveCount(0);
      await expect(device.page.getByRole('dialog')).toHaveCount(1);
      await journey.look('joined neighbours', { axe: false });
    });

    await journey.step('E11 undo and redo', async () => {
      await journey.count('E11', async () => {
        if (phone) await hand.tap(editor.button('Undo'));
        else await hand.press('ControlOrMeta+z');
      });
      await expect(editor.station('b')).toHaveCount(1);
      if (phone) await hand.tap(editor.button('Redo'));
      else await hand.press('Shift+ControlOrMeta+z');
      await expect(editor.station('b')).toHaveCount(0);
    });

    await journey.step('E10 a line, an area and an object are removed', async () => {
      await hand.tap(await editor.on(15, -25));
      await remove(device, editor);
      await hand.tap(await editor.on(12, 50));
      await remove(device, editor);
      await hand.tap(await editor.on(20, 32));
      await remove(device, editor);
      await keep(device, editor);
      const now = await stored(map);
      expect(now.nodes.map((found) => found.id).sort()).toEqual(['a', 'c', 'e']);
      expect(legs(now), 'the neighbours are joined').toEqual(['a-c', 'e-a']);
      expect(now.lines).toEqual([]);
      expect(now.areas).toEqual([]);
    });

    await journey.step('E11 every removal comes back', async () => {
      for (let step = 0; step < 4; step += 1) await hand.tap(editor.button('Undo'));
      await keep(device, editor);
      const now = await stored(map);
      expect(now.nodes).toHaveLength(5);
      expect(legs(now)).toEqual(['a-b', 'b-c', 'e-a']);
      expect(now.lines).toHaveLength(1);
      expect(now.areas).toHaveLength(1);
    });
  },
);

test(
  'a diver corrects the points of a contour and an area, and moves them whole',
  { tag: ['@07-2.9'] },
  async ({ device, journey }) => {
    test.setTimeout(300_000);
    const { hand, phone } = device;
    const map = await make('points', {
      kind: 'sitemap',
      lines: [
        {
          ...shape('l1', 'depth', [0, 0], [0, 30], [0, 60], [0, 90]),
          depth: 5,
          closed: false,
        },
      ],
      areas: [shape('a1', 'outline', [30, 20], [70, 20], [70, 60], [30, 60])],
    });
    const editor = await editMap(device, SITE, map.id);
    const line = async () => (await stored(map)).lines[0]!.points;
    const area = async () => (await stored(map)).areas[0]!.points;
    const letGo = () => editor.on(52, 85).then((empty) => hand.tap(empty));

    await journey.step('E3 one point of a line is moved', async () => {
      await journey.count('E3', async () => {
        await hand.tap(await editor.on(0, 8));
        await hand.drag(await editor.on(0, 30), await editor.on(12, 30));
      });
      await journey.look('a moved point', { axe: false });
      if (phone) await comfortable(editor);
      await keep(device, editor);
      const now = await line();
      expect(now).toHaveLength(4);
      at(now[1], 12, 30, 'the moved point');
      at(now[0], 0, 0, 'the first point', 0.01);
      at(now[2], 0, 60, 'the third point', 0.01);
    });

    await journey.step('E4 a bend is pulled out of a leg', async () => {
      await letGo();
      await journey.count('E4', async () => {
        await hand.tap(await editor.on(0, 68));
        await hand.drag(await editor.on(0, 75), await editor.on(12, 75));
      });
      await keep(device, editor);
      const now = await line();
      expect(now).toHaveLength(5);
      at(now[3], 12, 75, 'the new bend');
      at(now[2], 0, 60, 'the point before it', 0.01);
      at(now[4], 0, 90, 'the point after it', 0.01);
    });

    await journey.step('E5 one corner of an area is removed', async () => {
      await letGo();
      await journey.count('E5', async () => {
        await hand.tap(await editor.on(50, 40));
        await hand.tap(await editor.on(70, 60));
        await remove(device, editor);
      });
      await keep(device, editor);
      expect(await area()).toEqual(points([30, 20], [70, 20], [30, 60]));
    });

    await journey.step('E6 a whole line is moved', async () => {
      await letGo();
      const before = await line();
      await journey.count('E6', async () => {
        await hand.tap(await editor.on(3, 7.5));
        await hand.drag(await editor.on(3, 7.5), await editor.on(18, 7.5));
      });
      await journey.look('a moved line', { axe: false });
      await keep(device, editor);
      const now = await line();
      expect(now).toHaveLength(before.length);
      for (const [index, point] of before.entries())
        at(now[index], point.x + 15, point.y, `point ${index + 1} of the line`);
    });

    await journey.step('E6 a whole area is moved by its inside', async () => {
      await letGo();
      const before = await area();
      await hand.tap(await editor.on(42, 32));
      await hand.drag(await editor.on(42, 32), await editor.on(42, 47));
      await keep(device, editor);
      const now = await area();
      expect(now).toHaveLength(3);
      for (const [index, point] of before.entries())
        at(now[index], point.x, point.y + 15, `corner ${index + 1} of the area`);
    });
  },
);

test(
  'a diver moves several things, copies an object and gives the map its true size',
  { tag: ['@07-2.10'] },
  async ({ device, journey }) => {
    test.setTimeout(300_000);
    const { page, hand, phone } = device;
    const map = await make('several', {
      nodes: [
        node('e', 0, 0, 3, 'entrance'),
        node('a', 40, 0, 6),
        thing('o1', 10, 40, 'boat'),
        thing('o2', 30, 40, 'boat'),
        thing('o3', 62, 40, 'bicycle', 'Fiets'),
      ],
      edges: [edge('e', 'a')],
    });
    const editor = await editMap(device, SITE, map.id);

    await journey.step('E7 two objects are boxed and moved together', async () => {
      await journey.count('E7', async () => {
        if (phone) {
          await hand.tap(editor.button('Several'));
          await hand.drag(await editor.on(2, 28), await editor.on(40, 50));
        } else {
          await page.keyboard.down('Shift');
          await hand.drag(await editor.on(2, 28), await editor.on(40, 50));
          await page.keyboard.up('Shift');
        }
        await expect(editor.hint).toContainText('2 selected.');
        await expect
          .soft(editor.button('Connect'), 'objects are not joined by a line')
          .toHaveCount(0, { timeout: 1000 });
        await hand.drag(await editor.on(10, 40), await editor.on(10, 20));
      });
      await journey.look('several moved');
      if (phone) await comfortable(editor);
      await keep(device, editor);
      const now = await stored(map);
      at(nodeOf(now, 'o1'), 10, 20, 'the first');
      at(nodeOf(now, 'o2'), 30, 20, 'the second');
      at(nodeOf(now, 'o3'), 62, 40, 'the one outside the box', 0.01);
      at(nodeOf(now, 'a'), 40, 0, 'the station outside the box', 0.01);
    });

    await journey.step('E7 they are turned, removed and brought back', async () => {
      const middle = await placeOf(editor, 20, 20);
      await hand.drag(editor.at(middle.x, middle.y - 30), editor.at(middle.x + 30, middle.y));
      await keep(device, editor);
      const turned = await stored(map);
      at(nodeOf(turned, 'o1'), 20, 10, 'the first, a quarter turn');
      at(nodeOf(turned, 'o2'), 20, 30, 'the second, a quarter turn');
      await remove(device, editor);
      await expect(editor.station('o1')).toHaveCount(0);
      await expect(editor.station('o2')).toHaveCount(0);
      await expect(editor.station('o3')).toHaveCount(1);
      await hand.tap(editor.button('Undo'));
      await expect(editor.station('o1')).toHaveCount(1);
      await expect(editor.station('o2')).toHaveCount(1);
      await expect(editor.hint, 'chosen again, as before').toContainText('2 selected.');
      await journey.look('after undo of a removal', { axe: false });
    });

    await journey.step('E12 a row of the same object', async () => {
      if (phone) await hand.tap(editor.button('Done'));
      else await hand.press('Escape');
      await hand.tap(await editor.on(62, 40));
      await journey.count('E12', async () => {
        if (phone) await hand.tap(editor.button('Duplicate'));
        else await hand.press('ControlOrMeta+d');
      });
      await expect(editor.field('Name')).toHaveValue('Fiets');
      if (phone) await hand.tap(editor.button('Duplicate'));
      else await hand.press('ControlOrMeta+d');
      await journey.look('a row of three', { axe: false });
      await keep(device, editor);
      const row = (await stored(map)).nodes
        .filter((found) => found.object_kind === 'bicycle')
        .sort((a, b) => a.x - b.x);
      expect(row.map((found) => found.label)).toEqual(['Fiets', 'Fiets', 'Fiets']);
      expect(row.map((found) => found.y)).toEqual([40, 40, 40]);
      expect(row[1]!.x - row[0]!.x, 'beside it, not on it').toBeGreaterThan(1);
      expect(row[2]!.x - row[1]!.x).toBeGreaterThan(1);
    });

    await journey.step('E13 one typed length gives the map its size', async () => {
      const before = await stored(map);
      const far = (of: StoredMap, id: string) =>
        Math.hypot(nodeOf(of, id).x - nodeOf(of, 'e').x, nodeOf(of, id).y - nodeOf(of, 'e').y);
      const length = phone ? await textAt(editor, /^\s*40 m\s*$/) : await editor.on(20, 0);
      await journey.count('E13', async () => {
        await hand.tap(length);
        await hand.typeOn('80');
        await journey.look('a typed length', { axe: false });
        // With the keyboard open the phone has no hint row, so it goes away first.
        if (phone) await closeKeyboard(device);
        await hand.tap(editor.button('Use for the whole map'));
      });
      await keep(device, editor);
      const now = await stored(map);
      expect(far(now, 'a'), 'the leg is as long as was typed').toBeCloseTo(80, 0);
      expect(now.edges[0]!.distance).toBe(80);
      expect(now.to_scale).toBe(true);
      for (const id of ['o1', 'o2', 'o3'])
        expect(far(now, id) / far(before, id), `${id} is scaled with it`).toBeCloseTo(2, 1);
    });

    await journey.step('E8 the whole map is moved', async () => {
      await hand.tap(editor.button('Whole map'));
      // The job starts with nothing selected: the leg of E13 is let go first.
      if (phone) await hand.tap(editor.at(40, 40));
      const before = await stored(map);
      const pixels = await scaleOf(editor);
      const entrance = nodeOf(before, 'e');
      const from = await placeOf(editor, entrance.x, entrance.y);
      await journey.count('E8', async () => {
        if (phone) {
          await hand.tap(editor.button('Several'));
          await hand.tap(editor.button('Select all'));
        } else await hand.press('ControlOrMeta+a');
        await hand.drag(editor.at(from.x, from.y), editor.at(from.x + 20, from.y + 40));
      });
      await keep(device, editor);
      const now = await stored(map);
      const [dx, dy] = [nodeOf(now, 'e').x - entrance.x, nodeOf(now, 'e').y - entrance.y];
      expect(dx * pixels, 'moved across by the drag').toBeCloseTo(20, -1);
      expect(dy * pixels, 'and down').toBeCloseTo(40, -1);
      for (const found of before.nodes)
        at(nodeOf(now, found.id), found.x + dx, found.y + dy, `${found.id} went along`, 0.1);
      expect(legs(now)).toEqual(legs(before));
    });
  },
);
