import path from 'node:path';
import type { Locator } from '@playwright/test';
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
 * The map editor: trace a picture or the locator map (F1 to F4), and see and find what is on a
 * map (G1 to G5). docs/flows/07-editors.md, 07-2 and 07-3.
 */

const SITE = 'nld-twente';
const ORIGIN = { lat: 52.3635, lon: 6.674 };
const LARGE = 'mex-fenomeno';

async function make(title: string, data: object): Promise<StoredMap> {
  return admin(lane).makeMap(SITE, `73 ${title} ${lane} ${Date.now()}`, data);
}

interface Picture {
  /** The corners on the screen, from the top left of the drawing: top left, then clockwise. */
  corners: Point[];
  middle: Point;
  /** Points on the screen for one pixel of the picture. */
  pixel: number;
}

async function pictureOn(editor: Editor): Promise<Picture> {
  const found = await editor.art.evaluate((svg: SVGSVGElement) => {
    const image = svg.querySelector('g.underlay:not(.locator) image') as SVGImageElement;
    const { x, y, width, height } = image.getBBox();
    const matrix = image.getScreenCTM()!;
    const box = svg.getBoundingClientRect();
    const corners = [
      [x, y],
      [x + width, y],
      [x + width, y + height],
      [x, y + height],
    ].map(([cx, cy]) => {
      const at = new DOMPoint(cx, cy).matrixTransform(matrix);
      return { x: at.x - box.x, y: at.y - box.y };
    });
    return { corners, width };
  });
  const [a, b, c] = found.corners as [Point, Point, Point, Point];
  return {
    corners: found.corners,
    middle: { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 },
    pixel: Math.hypot(b.x - a.x, b.y - a.y) / found.width,
  };
}

async function inView(editor: Editor): Promise<boolean> {
  const { corners } = await pictureOn(editor);
  const box = (await editor.art.boundingBox())!;
  return corners.every(
    (c) => c.x >= -1 && c.y >= -1 && c.x <= box.width + 1 && c.y <= box.height + 1,
  );
}

const image = (editor: Editor): Locator => editor.art.locator('g.underlay:not(.locator) image');

test(
  'a diver traces a photo of a map, and then the locator map',
  { tag: ['@07-3.1', '@07-3.2'] },
  async ({ device, journey }) => {
    test.setTimeout(300_000);
    const { hand, phone } = device;
    const map = await make('trace', { kind: 'sitemap', origin: ORIGIN });
    const stored = () => admin(lane).map(SITE, map.id);
    const under = async () => (await stored()).underlay as Record<string, number> | null;
    const editor = await editMap(device, SITE, map.id);

    await journey.step('F1 a picture is chosen and fits the view', async () => {
      await journey.count('F1', async () => {
        await hand.tap(editor.tool('More'));
        // The tap on "Add a picture" and the choice in the picker of the device.
        countAction(2);
        await device.upload(editor.frame.locator('input[type="file"]'), [
          path.join(import.meta.dirname, 'files', 'phone-photo.jpg'),
        ]);
        await expect(image(editor)).toBeVisible({ timeout: 20_000 });
      });
      await expect(editor.hint).toContainText('Drag the picture to its place');
      await expect.poll(() => inView(editor), 'the whole picture is in view').toBe(true);
      await journey.look('the picture, to be placed');
      if (phone) await comfortable(editor);
    });

    let scale = 0;
    let rotation = 0;
    let shown = 0;
    await journey.step('F2 it is moved, turned and given its size', async () => {
      const placed = await pictureOn(editor);
      const { middle } = placed;
      await journey.count('F2', async () => {
        await hand.drag(editor.at(middle.x, middle.y), editor.at(middle.x - 10, middle.y + 40));
        const moved = await pictureOn(editor);
        expect(moved.middle.x - middle.x, 'it follows the drag across').toBeCloseTo(-10, -1);
        expect(moved.middle.y - middle.y, 'and down').toBeCloseTo(40, -1);
        const handle = moved.corners[1]!;
        const turn = (-20 * Math.PI) / 180;
        const [dx, dy] = [handle.x - moved.middle.x, handle.y - moved.middle.y];
        await hand.drag(
          editor.at(handle.x, handle.y),
          editor.at(
            moved.middle.x + dx * Math.cos(turn) - dy * Math.sin(turn),
            moved.middle.y + dx * Math.sin(turn) + dy * Math.cos(turn),
          ),
        );
        const turned = await pictureOn(editor);
        const [a, b] = turned.corners as [Point, Point];
        expect((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI).toBeCloseTo(-20, -1);
        await hand.tap(editor.at(turned.middle.x - 70, turned.middle.y));
        await hand.tap(editor.at(turned.middle.x + 70, turned.middle.y));
        await journey.look('two spots and the metres', { axe: false });
        if (phone) await comfortable(editor);
        // 50 m between two spots 140 points apart.
        scale = (50 * turned.pixel) / 140;
        rotation = -20;
        shown = turned.pixel;
        // Return is "Done", so the keyboard need not go first.
        await hand.typeOn('50\n');
      });
      await expect(editor.button('Done')).toHaveCount(0);
      const done = await pictureOn(editor);
      expect
        .soft(done.pixel / shown, 'the size of the picture on the screen after "Done"')
        .toBeCloseTo(1, 1);
      await keep(device, editor);
      const now = (await under())!;
      expect(now.scale! / scale, 'metres for one pixel of the picture').toBeGreaterThan(0.97);
      expect(now.scale! / scale).toBeLessThan(1.03);
      const off = ((((now.rotation! - rotation) % 360) + 540) % 360) - 180;
      expect(Math.abs(off), `turned ${now.rotation}`).toBeLessThan(3);
      await journey.look('placed and scaled');
      await hand.tap(editor.button('Whole map'));
      expect.soft(await inView(editor), '"Whole map" shows the whole picture').toBe(true);
    });

    await journey.step('F4 the picture is hidden, faded, locked and removed', async () => {
      await journey.count('F4', async () => {
        await hand.tap(editor.button('Hide'));
      });
      await expect(image(editor)).toHaveCount(0);
      await hand.tap(editor.button('Show'));
      await expect(image(editor)).toBeVisible();

      const fade = editor.field('Fade the picture');
      const slider = (await fade.boundingBox())!;
      await hand.tap({ in: fade, at: { x: slider.width * 0.9, y: slider.height / 2 } });
      await keep(device, editor);
      const faded = (await under())!;
      expect(faded.opacity, 'the slider fades').toBeGreaterThan(0.75);

      // Placed means locked: a drag on it now pans.
      await hand.tap(editor.tool('Select'));
      const before = await pictureOn(editor);
      const { x, y } = before.middle;
      await hand.drag(editor.at(x, y), editor.at(x + 40, y + 20));
      await expect(editor.status).toHaveText('Saved');
      const after = await pictureOn(editor);
      expect(after.middle.x - before.middle.x, 'the view moved').toBeCloseTo(40, -1);
      expect(await under()).toEqual(faded);

      await hand.tap(editor.button('Remove'));
      await expect(image(editor)).toHaveCount(0);
      await hand.tap(editor.button('Undo'));
      await expect(image(editor)).toBeVisible();
      await hand.tap(editor.button('Redo'));
      await keep(device, editor);
      expect(await under()).toBeNull();
    });

    await journey.step('F3 the locator map lies under the drawing', async () => {
      const locator = editor.art.locator('g.underlay.locator image');
      await journey.count('F3', async () => {
        await hand.tap(editor.tool('More'));
        await hand.tap(editor.button('Locator map'));
      });
      await expect(locator).toBeVisible({ timeout: 60_000 });
      const drawn = await locator.evaluate(async (element: SVGImageElement) => {
        const picture = new Image();
        picture.src = element.getAttribute('href')!;
        await picture.decode();
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [64, 64];
        const context = canvas.getContext('2d')!;
        context.drawImage(picture, 0, 0, 64, 64);
        const data = context.getImageData(0, 0, 64, 64).data;
        const colours = new Set<string>();
        for (let i = 0; i < data.length; i += 4)
          colours.add(`${data[i]! >> 3},${data[i + 1]! >> 3},${data[i + 2]! >> 3}`);
        const matrix = (element.ownerSVGElement!.querySelector('g.view') as SVGGElement)
          .getScreenCTM()!
          .inverse()
          .multiply(element.getScreenCTM()!);
        const box = element.getBBox();
        const from = new DOMPoint(box.x, box.y).matrixTransform(matrix);
        const to = new DOMPoint(box.x + box.width, box.y + box.height).matrixTransform(matrix);
        return { colours: colours.size, from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y } };
      });
      expect(drawn.colours, 'it is a map, not an empty sheet').toBeGreaterThan(3);
      // North up, in metres around the position of the map.
      expect(drawn.from.x).toBeLessThan(0);
      expect(drawn.from.y).toBeLessThan(0);
      expect(drawn.to.x).toBeGreaterThan(0);
      expect(drawn.to.y).toBeGreaterThan(0);
      expect(drawn.to.x - drawn.from.x).toBeGreaterThan(50);
      expect(drawn.to.x - drawn.from.x).toBeLessThan(5000);
      await journey.look('the locator map under the drawing');
      if (phone) await comfortable(editor);

      await hand.tap(editor.tool('Point'));
      const box = (await editor.art.boundingBox())!;
      await hand.tap(editor.at(box.width / 2, box.height / 2));
      await keep(device, editor);
      const now = await stored();
      expect(now.nodes).toHaveLength(1);
      expect(now.underlay).toBeNull();
      expect(JSON.stringify(now), 'the locator map is never saved').not.toContain('data:');
    });
  },
);

// ── See and find ──

const DEEP = Array.from({ length: 24 }, (_, i) => ({
  id: `s${i + 1}`,
  x: (i % 2) * 8,
  y: i * 12,
  type: i ? 'station' : 'entrance',
  label: `S${i + 1}`,
  depth: i + 1,
  object_kind: null,
  left: null,
  right: null,
  color: null,
}));
const PASSAGE = {
  to_scale: true,
  nodes: [
    ...DEEP,
    // One long leg for a finger: between stations less than 36 px apart a tap takes a station.
    { ...DEEP[1]!, id: 'w', x: -60, y: -6, label: '' },
    {
      ...DEEP[0]!,
      id: 'o1',
      x: 24,
      y: 24,
      type: 'object',
      label: '',
      depth: null,
      object_kind: 'bicycle',
    },
  ],
  edges: [...DEEP.slice(1).map((node, i) => [DEEP[i]!.id, node.id]), ['s1', 'w']].map(
    ([from, to]) => ({
      from,
      to,
      distance: null,
      azimuth: null,
      note: '',
      style: 'line',
    }),
  ),
  lines: [
    {
      id: 'l1',
      kind: 'wall',
      label: '',
      depth: null,
      closed: false,
      points: [
        { x: -12, y: 20 },
        { x: -12, y: 60 },
      ],
    },
  ],
};

/** The leg from `a` to `b` as the hint says it, in metres and compass degrees. */
const measured = (a: Point, b: Point) => ({
  metres: Math.hypot(b.x - a.x, b.y - a.y),
  degrees: (Math.round((Math.atan2(b.x - a.x, a.y - b.y) * 180) / Math.PI) + 360) % 360,
});

/** Every station lies in the drawing. */
async function wholeInView(editor: Editor): Promise<boolean> {
  const box = (await editor.art.boundingBox())!;
  for (const { x, y } of PASSAGE.nodes) {
    const at = await placeOf(editor, x, y);
    if (at.x < 0 || at.y < 0 || at.x > box.width || at.y > box.height) return false;
  }
  return true;
}

/** How far S1 and S2 are apart on the screen, and where S1 is: the zoom and the pan. */
async function sight(editor: Editor): Promise<{ apart: number; first: Point }> {
  const first = await placeOf(editor, 0, 0);
  const second = await placeOf(editor, 8, 12);
  return { apart: Math.hypot(second.x - first.x, second.y - first.y), first };
}

/** The station is selected, in the middle third of the drawing. */
async function found(editor: Editor, x: number, y: number): Promise<void> {
  const box = (await editor.art.boundingBox())!;
  await expect
    .poll(async () => {
      const at = await placeOf(editor, x, y);
      return Math.max(
        Math.abs(at.x - box.width / 2) / box.width,
        Math.abs(at.y - box.height / 2) / box.height,
      );
    }, 'how far from the middle, as a part of the drawing')
    .toBeLessThan(0.2);
}

async function find(device: Device, editor: Editor, words: string): Promise<void> {
  if (device.phone) {
    await device.hand.tap(editor.button('Find'));
    await device.hand.typeOn(words);
  } else {
    await device.hand.press('ControlOrMeta+f');
    await device.hand.typeOn(words);
  }
}

async function take(device: Device, editor: Editor, name: RegExp): Promise<void> {
  if (device.phone) await device.hand.tap(editor.frame.getByRole('option', { name }));
  else await device.hand.press('Enter');
}

test(
  'a diver zooms, pans, measures, points at things and finds them by name',
  { tag: ['@07-2.12', '@07-2.6'] },
  async ({ device, journey }) => {
    test.setTimeout(300_000);
    const { page, hand, phone } = device;
    const map = await make('see', PASSAGE);
    const editor = await editMap(device, SITE, map.id);
    const corner = () => editor.at(40, 200);

    await journey.step('G4 a tap on a leg says how long it is', async () => {
      const short = (await sight(editor)).apart;
      if (short < 36)
        journey.note({
          severity: 'polish',
          category: 'functional',
          title: 'G4: the legs of a crowded map open too short to tap',
          detail: `${Math.round(short)} px between two stations at the opening view; under 36 px a tap in the middle of a leg takes a station (hit.ts, LONG_LINE)`,
        });
      const leg = measured(DEEP[0]!, { x: -60, y: -6 });
      await journey.count('G4', async () => {
        // Off the middle: there its length is written, and a tap on that opens the keyboard.
        await hand.tap(await editor.on(-13, -1.3));
      });
      await expect(editor.hint).toContainText(`${leg.metres.toFixed(1)} m, ${leg.degrees}°.`);
    });

    await journey.step('G4 the ruler measures any distance', async () => {
      await hand.tap(editor.button('Ruler'));
      await hand.drag(await editor.on(0, 0), await editor.on(0, 24));
      await expect(editor.hint).toContainText(/2[345](\.\d)? m, (17\d|18\d)°\./);
      await journey.look('the ruler', { axe: false });
      if (phone) await comfortable(editor);
      await hand.tap(editor.button('Ruler'));
      await expect(editor.status).toHaveText('Saved');
    });

    if (!phone) {
      await journey.step('G5 the thing under the pointer says what it is', async () => {
        const tag = editor.frame.locator('.tag');
        await journey.count('G5', async () => {
          await hand.hover(await editor.on(8, 12));
          await expect(tag).toHaveText('S2, station, 2 metres, 2 lines');
        });
        await journey.look('the tag beside the mouse', { axe: false });
        await hand.hover(await editor.on(24, 24));
        await expect(tag).toHaveText('Bicycle');
        await hand.hover(await editor.on(-12, 40));
        await expect(tag).toHaveText('Wall / drop-off');
        await hand.hover(await editor.on(4, 18));
        await expect(tag).toContainText('14.4 metres');
      });
    }

    await journey.step('G1 zoom and pan', async () => {
      await hand.tap(editor.button('Whole map'));
      const whole = await sight(editor);
      await journey.count('G1', async () => {
        if (phone) await hand.pinch(editor.at(190, 200), 2);
        else await hand.wheel(editor.at(400, 250), { dy: -200, zoom: true });
      });
      const near = await sight(editor);
      expect(near.apart / whole.apart, 'closer').toBeGreaterThan(1.3);
      await hand.drag(corner(), editor.at(80, 260));
      const panned = await sight(editor);
      expect(panned.apart).toBeCloseTo(near.apart, 0);
      expect(panned.first.x - near.first.x, 'panned across').toBeCloseTo(40, -1);
      expect(panned.first.y - near.first.y, 'panned down').toBeCloseTo(60, -1);
      if (!phone) {
        await hand.wheel(corner(), { dx: 60, dy: 90 });
        const rolled = await sight(editor);
        expect(rolled.apart).toBeCloseTo(panned.apart, 0);
        expect(rolled.first.x - panned.first.x, 'two fingers sideways').toBeCloseTo(-60, -1);
        expect(rolled.first.y - panned.first.y, 'two fingers up').toBeCloseTo(-90, -1);
        await page.keyboard.down('Meta');
        await hand.wheel(corner(), { dy: -100 });
        await page.keyboard.up('Meta');
        const wheeled = await sight(editor);
        expect(wheeled.apart, 'Cmd and the wheel').toBeGreaterThan(rolled.apart * 1.1);
        for (const [key, grows] of [
          ['+', true],
          ['-', false],
        ] as const) {
          const before = await sight(editor);
          await hand.press(key);
          expect((await sight(editor)).apart > before.apart, `the key ${key}`).toBe(grows);
        }
        for (const [name, grows] of [
          ['Zoom in', true],
          ['Zoom out', false],
        ] as const) {
          const before = await sight(editor);
          await hand.tap(editor.button(name));
          expect((await sight(editor)).apart > before.apart, name).toBe(grows);
        }
      }
      await expect(editor.status).toHaveText('Saved');
      await expect(editor.button('Undo')).toBeDisabled();
    });

    await journey.step('G2 the whole map again', async () => {
      await journey.count('G2', async () => {
        await hand.tap(editor.button('Whole map'));
      });
      expect(await wholeInView(editor), 'every station is in view').toBe(true);
      if (!phone) {
        await hand.tap(await editor.on(8, 12));
        await hand.press('+');
        await hand.press('+');
        expect(await wholeInView(editor)).toBe(false);
        await hand.press('0');
        expect(await wholeInView(editor), 'after the key 0').toBe(true);
        await expect(editor.status, 'and no depth of 0').toHaveText('Saved');
      }
      await journey.look('the whole map');
    });

    await journey.step('G3 a station is found by its name', async () => {
      await journey.count('G3', async () => {
        await find(device, editor, 'S20');
        await journey.look('find a station', { axe: false });
        if (phone) await comfortable(editor);
        await take(device, editor, /S20/);
      });
      await expect(editor.hint).toContainText('A station, 20 m, 2 lines.');
      await expect(editor.field('Name')).toHaveValue('S20');
      await found(editor, 8, 228);
      const beside = await placeOf(editor, 0, 216);
      const at = await placeOf(editor, 8, 228);
      expect
        .soft(Math.hypot(beside.x - at.x, beside.y - at.y), 'a finger apart')
        .toBeGreaterThan(28);
      await expect.soft(editor.hint, 'the line of help is back without the keyboard').toBeVisible();
      await journey.look('a found station');
    });

    await journey.step('G3 an object is found by its Dutch word', async () => {
      await find(device, editor, 'fiets');
      await take(device, editor, /Bicycle/);
      await expect(editor.hint).toContainText('Bicycle.');
      await found(editor, 24, 24);
      await expect(editor.status).toHaveText('Saved');
      // Last, so that a small control of a saved map does not stop the jobs before it.
      if (phone) await comfortable(editor);
    });
  },
);

test(
  'a diver finds a station on the largest map, and changes nothing',
  { tag: ['@07-2.6', '@07-2.12'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { hand, phone } = device;
    const maps = await admin(lane).mapsOf(LARGE);
    const map = maps.sort((a, b) => b.nodes.length - a.nodes.length)[0]!;
    const named = map.nodes.filter((n) => n.type !== 'object' && n.label);
    const once = named.filter(
      (n) =>
        named.filter((m) => m.label.toLowerCase().includes(n.label.toLowerCase())).length === 1,
    );
    expect(once.length, 'a station with a name of its own').toBeGreaterThan(0);
    const far = once.at(-1)!;
    const editor = await editMap(device, LARGE, map.id);
    await journey.look('the largest map, as it opens', { axe: false });

    await journey.step('G3 on the largest map', async () => {
      await journey.count('G3', async () => {
        await find(device, editor, far.label);
        await take(device, editor, new RegExp(far.label.replaceAll(/[^\w ]/g, '.'), 'i'));
      });
      await expect(editor.field('Name')).toHaveValue(far.label);
      await found(editor, far.x, far.y);
      await journey.look('found on the largest map');
    });

    await journey.step('G1 and G2 look around and close', async () => {
      const before = await placeOf(editor, far.x, far.y);
      await hand.tap(editor.button('Whole map'));
      await expect
        .poll(async () => (await placeOf(editor, far.x, far.y)).x)
        .not.toBeCloseTo(before.x, 0);
      await journey.look('the largest map, whole', { axe: false });
      await expect(editor.status).toHaveText('Saved');
      if (phone) await comfortable(editor);
      await hand.tap(editor.button('Close'));
      await expect(editor.frame).toBeHidden();
      expect((await admin(lane).map(LARGE, map.id)).revision).toBe(map.revision);
    });
  },
);
