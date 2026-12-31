import type { Locator } from '@playwright/test';
import {
  admin,
  editMap,
  editorOf,
  keep,
  openOverlay,
  reach,
  type Editor,
  type Overlay,
  type StoredMap,
} from '../support/editor.ts';
import type { Device } from '../support/device/types.ts';
import { expect, lane, test } from '../support/journey.ts';

/**
 * Overlays on maps that change (T1 to T8), the text under a map (O2) and a buddy with the sign
 * link (O3) of docs/flows/EDITOR-JOBS.md. docs/flows/07-editors.md, 07-8. The maps made here are
 * named J77 and removed again.
 */

const api = admin(lane);
const SITE = 'nld-bronsbergen';
const BUDDY = 'kim';
const [THERE_AND_BACK, FAR, SIDE, SHORT, SPARE] = [31, 32, 33, 192, 196];
const DIVES = [THERE_AND_BACK, FAR, SIDE, SHORT, SPARE];
const OURS = `J77 ${lane}`;

// ── Data ──

const station = (
  id: string,
  x: number,
  y: number,
  depth: number,
  label = '',
  type = 'station',
) => ({
  id,
  x,
  y,
  type,
  label,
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

/** A line of twenty metre legs with a side passage; the far end has no name. */
const NODES = [
  station('e', 0, 0, 3, 'Way in', 'entrance'),
  station('a', 20, 0, 6, 'Alpha'),
  station('b', 40, 0, 9, 'Bravo'),
  station('c', 60, 0, 12),
  station('s', 40, 20, 8, 'Sierra'),
];
const EDGES = [leg('e', 'a'), leg('a', 'b'), leg('b', 'c'), leg('b', 's')];

const makeMap = (title: string, ids = 'eabcs', more: object = {}) =>
  api.makeMap(SITE, `${OURS} ${title}`, {
    to_scale: true,
    // As a map that is started in the editor: it lies where the site lies.
    origin: { lat: 52.117507, lon: 6.211426 },
    nodes: NODES.filter((node) => ids.includes(node.id)),
    edges: EDGES.filter((edge) => ids.includes(edge.from) && ids.includes(edge.to)),
    ...more,
  });

const annotate = (number: number, annotation: Overlay | null) =>
  api.api('PUT', `dives/${number}/map-annotation`, { map_annotation: annotation });

/** A dive along the stations named by `way`, such as "eab". */
async function dived(
  number: number,
  map: StoredMap,
  way: string,
  more: Partial<Overlay> = {},
): Promise<void> {
  const points = [...way].map((id) => {
    const { x, y } = NODES.find((node) => node.id === id)!;
    return { x, y, node: id };
  });
  await annotate(number, {
    map_id: map.id,
    revision: map.revision,
    route: [],
    turn: null,
    path: [],
    turn_at: null,
    note: '',
    pins: [],
    parts: [{ id: '1', points }],
    ...more,
  });
}

async function cleanUp(): Promise<void> {
  for (const number of DIVES) await annotate(number, null);
  for (const map of await api.mapsOf(SITE))
    if (!map.from_commons) await api.api('DELETE', `maps/${map.id}`);
  await api.api('PATCH', `sites/${SITE}`, { default_map: `drawn:${SITE}-1` });
}

const showFirst = (map: StoredMap) =>
  api.api('PATCH', `sites/${SITE}`, { default_map: `drawn:${map.id}` });

const states = async (map: StoredMap) =>
  Object.fromEntries(
    (await api.api<{ number: number; state: string }[]>('GET', `maps/${map.id}/dives`)).map(
      (dive) => [dive.number, dive.state === 'look' ? 'look' : 'fine'],
    ),
  );

const nodesOf = async (number: number) =>
  (await api.dive(number)).map_annotation!.parts!.map((part) =>
    part.points.map((point) => point.node ?? '*'),
  );

// ── What the pages show ──

const key = (from: string, to: string) => [from, to].sort().join('|');
const keys = (...legs: [string, string][]) => legs.map(([from, to]) => key(from, to)).sort();

/**
 * The lines of the map that are drawn as dived, in the first drawing within `inside`: lit as a
 * whole, or lain over by pieces of the route. A piece that lies on no line is told as "off".
 */
const lit = async (inside: Locator) => {
  const found = await inside
    .locator('svg.sitemap')
    .first()
    .evaluate((svg: Element) => {
      type At = { x: number; y: number };
      const off = (p: At, a: At, b: At) => {
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const t = Math.max(
          0,
          Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
        );
        return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
      };
      const along = (a: At, b: At) =>
        [0.1, 0.5, 0.9].map((t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }));
      const lines = [...svg.querySelectorAll('g.edges g.edge')].map((edge) => {
        const line = edge.querySelector('line.line')!;
        const value = (name: string) => Number(line.getAttribute(name));
        return {
          id: edge.getAttribute('data-id')!,
          whole: edge.classList.contains('on-route'),
          a: { x: value('x1'), y: value('y1') },
          b: { x: value('x2'), y: value('y2') },
        };
      });
      const pieces = [...svg.querySelectorAll('g.pieces polyline')].flatMap((piece) => {
        const points = piece
          .getAttribute('points')!
          .split(' ')
          .map((pair) => pair.split(',').map(Number))
          .map(([x, y]) => ({ x: x!, y: y! }));
        return points.slice(1).map((b, i) => [points[i]!, b] as const);
      });
      const dived = lines.filter(
        (line) =>
          line.whole ||
          along(line.a, line.b).every((p) => pieces.some(([a, b]) => off(p, a, b) < 0.5)),
      );
      const astray = pieces.some(([a, b]) =>
        along(a, b).some((p) => lines.every((line) => off(p, line.a, line.b) > 0.5)),
      );
      return { ids: dived.map((line) => line.id), astray };
    });
  const ids = found.ids.map((id) => key(...(id.split('|') as [string, string])));
  return [...ids, ...(found.astray ? ['off the lines'] : [])].sort();
};

/** The dive page, once its map is there, shows these lines as dived. */
async function shows(device: Device, number: number, legs: string[]): Promise<void> {
  await device.page.goto(`/dive/${number}`);
  const map = device.page.locator('#dive-map');
  await expect(map.locator('svg.sitemap')).toBeVisible();
  await expect.poll(() => lit(map), { message: `the lines of dive ${number}` }).toEqual(legs);
}

// ── Hands ──

async function away(device: Device): Promise<void> {
  await device.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  if (!device.phone) return;
  await expect
    .poll(() => device.page.evaluate(() => window.visualViewport!.height))
    .toBeGreaterThan(500);
  await device.page.waitForTimeout(400);
}

async function press(device: Device, target: Locator): Promise<void> {
  await reach(device, target);
  await device.hand.tap(target);
}

/** Nothing selected, then the tool: the next tap on a line puts something in it. */
async function freshTool(device: Device, editor: Editor, tool: string): Promise<void> {
  await away(device);
  await device.hand.tap(editor.tool('Select'));
  await device.hand.tap(await editor.on(28, 14));
  await device.hand.tap(editor.tool(tool));
}

/** Tap a station and remove it: the button on the phone, the key on the Mac. */
async function removeStation(device: Device, editor: Editor, id: string): Promise<void> {
  await away(device);
  await device.hand.tap(editor.tool('Select'));
  await device.hand.tap(await editor.node(id));
  if (device.phone) await device.hand.tap(editor.button('Delete'));
  else await device.hand.press('Delete');
  await expect(editor.station(id)).toHaveCount(0);
}

/** A dive with nothing drawn, its editor open on this map. */
async function openOn(device: Device, number: number, map: StoredMap): Promise<Editor> {
  await annotate(number, null);
  const editor = await openOverlay(device, number);
  await press(device, editor.frame.locator('.tile').filter({ hasText: map.title }));
  await expect(editor.art).toBeVisible();
  return editor;
}

// ── The map is corrected, and put back ──

test(
  'a map is corrected after dives were drawn on it, and put back',
  { tag: ['@07-8.1'] },
  async ({ device, journey }) => {
    test.setTimeout(420_000);
    const { page, hand } = device;
    await cleanUp();
    let map = await makeMap('change');
    await dived(THERE_AND_BACK, map, 'eab', { turned: { part: '1', point: 2 } });
    await dived(FAR, map, 'eabc');
    await dived(SIDE, map, 'eabs');
    await dived(SHORT, map, 'ea', { pins: [{ id: 'p', x: 12, y: 3, note: 'A pike' }] });
    const editor = await editMap(device, SITE, map.id);

    if (device.phone) await hand.tap(await editor.node('b'));
    await hand.drag(await editor.node('b'), await editor.on(46, 8));
    await away(device);
    await freshTool(device, editor, 'Station');
    await hand.tap(await editor.on(10, 0));
    await expect(editor.frame.locator('.node')).toHaveCount(6);
    await removeStation(device, editor, 'a');
    await removeStation(device, editor, 's');
    await away(device);
    await hand.tap(editor.button('Save'));
    const said = page.getByText('Saved. 3 dives follow, 1 needs a look.');
    await expect(said).toBeVisible();
    await journey.look('after a save: what the change does to the dives');

    await journey.step('T2 hear and see what the change does', async () => {
      await reach(device, button(device, 'Show it'));
      await journey.count('T2', () => hand.tap(button(device, 'Show it')));
      const look = page.getByRole('dialog', { name: '1 dive needs a look' });
      await expect(look).toContainText(`Dive ${SIDE}`);
      await expect(look).toContainText(/is gone, so (that piece|it) keeps the shape you drew/);
      await expect(look.locator('figure[data-side="after"] svg.sitemap')).toBeVisible();
      await journey.look('before and after');
      if (device.phone) await hand.tap(look.getByRole('radio', { name: 'Before' }));
      await expect(look.locator('figure[data-side="before"] svg.sitemap')).toBeVisible();
      await expect(look.getByRole('link', { name: 'Open the dive' })).toBeVisible();
      await hand.tap(look.locator('.dl-dialog-close'));
      await expect(look).toBeHidden();
    });

    map = await api.map(SITE, map.id);
    const put = map.nodes.find((node) => !'eabcs'.includes(node.id))!.id;
    await journey.step('T1 the overlays follow the corrected map', async () => {
      await journey.count('T1', async () => {
        expect(await states(map)).toEqual({
          [THERE_AND_BACK]: 'fine',
          [FAR]: 'fine',
          [SIDE]: 'look',
          [SHORT]: 'fine',
        });
      });
    });
    await journey.step('T3 the dive that needs a look is marked', async () => {
      await journey.count('T3', async () => {
        await expect(
          row(device, map.title).getByRole('button', { name: /needs a look/ }),
        ).toHaveText(/1 dive needs a look/);
      });
      await journey.look('the mark in the row of the map');
      await page.goto('/admin/dives?q=Bronsbergen');
      const marked = page.getByRole('button', { name: /^Needs a look/ });
      await expect(marked).toHaveCount(1);
      await expect(marked).toContainText(`#${SIDE}`);
      await marked.scrollIntoViewIfNeeded();
      await journey.look('the mark in the list of dives');
    });
    await journey.step('T1 and the dive pages show the new lines', async () => {
      await shows(device, THERE_AND_BACK, keys(['e', put], [put, 'b']));
      await shows(device, FAR, keys(['e', put], [put, 'b'], ['b', 'c']));
      await journey.look('a dive on the corrected map');
    });

    await journey.step('T8 an earlier version, and the overlays are as before', async () => {
      const again = await editMap(device, SITE, map.id);
      await hand.tap(again.tool('More'));
      const old = again.frame
        .locator('.versions li button')
        .filter({ hasText: 'Made for a journey' });
      await expect(old.locator('.picture svg')).toBeVisible({ timeout: 20_000 });
      await press(device, old);
      await press(device, button(device, 'Bring back'));
      await hand.tap(again.button('Save'));
      await expect(page.getByText('Saved. 4 dives follow.')).toBeVisible();
      // The map is back; for the overlays nothing is left to do.
      await journey.count('T8', async () => {
        expect(Object.values(await states(map))).toEqual(['fine', 'fine', 'fine', 'fine']);
        await shows(device, THERE_AND_BACK, keys(['e', 'a'], ['a', 'b']));
        await shows(device, SIDE, keys(['e', 'a'], ['a', 'b'], ['b', 's']));
      });
    });
    await cleanUp();
  },
);

const button = (device: Device, name: string) =>
  device.page.getByRole('button', { name, exact: true });
const row = (device: Device, title: unknown) =>
  device.page.locator('li.map-row').filter({ hasText: title as string });

// ── Another dive, another map, all of them ──

test(
  'a route is copied from a dive, put on another map, and all of the site are seen on one',
  { tag: ['@07-8.2', '@07-8.3'] },
  async ({ device, journey }) => {
    test.setTimeout(360_000);
    const { page, hand } = device;
    await cleanUp();
    const map = await makeMap('all dives');
    const other = await makeMap('shorter', 'eab');
    // Without a place on earth nothing but the stations the two maps share can be put on it.
    const door = await makeMap('door', 'e', { origin: null });
    await showFirst(map);
    await dived(THERE_AND_BACK, map, 'eab', { turned: { part: '1', point: 2 } });

    let editor = await openOn(device, SPARE, map);
    await journey.step('T4 the same route as an earlier dive', async () => {
      const tile = editor.frame.locator('.tile').filter({ hasText: `#${THERE_AND_BACK} ` });
      await journey.count('T4', async () => {
        await hand.tap(editor.tool('Select'));
        await press(device, button(device, 'Copy from a dive'));
        await expect(tile).toBeVisible();
        await expect(tile.locator('svg')).toBeVisible();
        await journey.look('the dives to copy from');
        await press(device, tile);
      });
    });
    await hand.tap(editor.tool('Route'));
    await hand.tap(await editor.node('c'));
    await keep(device, editor);
    expect(await nodesOf(SPARE)).toEqual([['e', 'a', 'b', 'c']]);
    expect(await nodesOf(THERE_AND_BACK), 'the other dive is as it was').toEqual([['e', 'a', 'b']]);

    await dived(SHORT, map, 'eabs');
    editor = await openOverlay(device, SHORT);
    await journey.step('T5 the overlay on another map of the site', async () => {
      await journey.count('T5', async () => {
        await hand.tap(editor.tool('More'));
        await press(device, editor.frame.locator('.tile').filter({ hasText: other.title }));
      });
      await keep(device, editor);
      await journey.look('on the shorter map: the rest as a free line');
      const stored = (await api.dive(SHORT)).map_annotation!;
      expect(stored.map_id).toBe(other.id);
      expect(await nodesOf(SHORT)).toEqual([['e', 'a', 'b', '*']]);
    });
    await journey.step('T5 what cannot be placed is said', async () => {
      await dived(SHORT, map, 'eabs');
      editor = await openOverlay(device, SHORT);
      await hand.tap(editor.tool('More'));
      await press(device, editor.frame.locator('.tile').filter({ hasText: door.title }));
      await expect(editor.frame.getByText(/1 of 4 points are placed/)).toBeVisible();
      await journey.look('what could be placed, and what is left out');
    });

    await annotate(SHORT, null);
    await dived(FAR, map, 'eabc');
    await journey.step('T6 all dives of the site on one map', async () => {
      await page.goto(`/dive/sites/${SITE}`);
      const dives = page.getByRole('group', { name: 'Dives on this map' });
      const panel = page.getByRole('tabpanel');
      await expect(dives.getByRole('button', { name: 'All dived lines' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await expect.poll(() => lit(panel)).toEqual(keys(['e', 'a'], ['a', 'b'], ['b', 'c']));
      await journey.look('all dived lines');
      const one = dives.getByRole('button', { name: new RegExp(`#${THERE_AND_BACK}\\b`) });
      await reach(device, one);
      await journey.count('T6', () => hand.tap(one));
      await expect.poll(() => lit(panel)).toEqual(keys(['e', 'a'], ['a', 'b']));
      await expect(dives.getByRole('link', { name: `Open dive #${THERE_AND_BACK}` })).toBeVisible();
    });
    await cleanUp();
  },
);

// ── Drawn anew ──

test(
  'a map is drawn anew, and the dive is put on it',
  { tag: ['@07-8.2'] },
  async ({ device, journey }) => {
    test.setTimeout(360_000);
    const { page, hand } = device;
    await cleanUp();
    const map = await makeMap('anew', 'eab');
    await dived(FAR, map, 'eab');
    // A second one, so the review has the most buttons it can have.
    await dived(SIDE, map, 'ea');
    const editor = await editMap(device, SITE, map.id);
    const tap = async (x: number, y: number) => hand.tap(await editor.on(x, y));

    await hand.tap(editor.tool('More'));
    await press(device, button(device, 'Remove everything'));
    await expect(editor.frame.locator('.node')).toHaveCount(0);
    for (const [x, y] of [
      [2, 7],
      [18, 9],
      [42, 7],
    ] as const) {
      await tap(x, y);
      await away(device);
    }
    await expect(editor.frame.locator('.node')).toHaveCount(3);
    await hand.tap(editor.button('Save'));
    await expect(page.getByText('Saved. 2 dives need a look.')).toBeVisible();
    const drawn = await api.map(SITE, map.id);
    const ids = drawn.nodes.map((node) => node.id);
    expect(ids.filter((id) => 'eab'.includes(id))).toEqual([]);

    await journey.step('T7 until it is placed, the dive shows as it was drawn', async () => {
      await shows(device, FAR, keys(['e', 'a'], ['a', 'b']));
      await expect(page.locator('#dive-map')).toContainText('The map was drawn anew since');
    });
    const overlay = await openOverlay(device, FAR);
    await expect(overlay.frame.getByText('This map was drawn anew')).toBeVisible();
    const said = await overlay.frame.getByText('This map was drawn anew').boundingBox();
    expect(said!.width, 'the message is not squeezed by its buttons').toBeGreaterThan(200);
    await expect(overlay.button('Place it on the new map')).toBeVisible();
    await expect(overlay.button('Keep it as drawn')).toBeVisible();
    await journey.look('the map was drawn anew');
    await journey.step('T7 the review of the dives says what to do with it', async () => {
      await page.goto(`/admin/sites/${SITE}/maps`);
      await press(device, row(device, map.title).getByRole('button', { name: /need a look/ }));
      const look = page.getByRole('dialog', { name: '2 dives need a look' });
      await expect(look).toContainText('The map was drawn anew');
      await expect(look.getByRole('button', { name: 'Keep it as drawn' })).toBeVisible();
      await expect(look.getByRole('button', { name: 'Next' })).toBeVisible();
      const spilt = await look.locator('.buttons').evaluate((box: Element) =>
        [...box.querySelectorAll('.dl-btn')]
          .filter((each) => {
            const text = document.createRange();
            text.selectNodeContents(each);
            const [inner, outer] = [text.getBoundingClientRect(), each.getBoundingClientRect()];
            return inner.top < outer.top || inner.bottom > outer.bottom;
          })
          .map((each) => each.textContent!.trim()),
      );
      expect(spilt, 'the words of a button fit in it').toEqual([]);
      await journey.look('the review of a dive on a map drawn anew');
    });
    await journey.step('T7 put it on the new map, correct it and save', async () => {
      await journey.count('T7', async () => {
        await hand.tap(page.getByRole('link', { name: 'Place it on the new map' }));
        await expect(page).toHaveURL(new RegExp(`/admin/dives/${FAR}/map`));
        const overlay = editorOf(page, 'Overlay editor');
        await expect(overlay.button('Save')).toBeEnabled();
        await expect(overlay.frame.getByText('This map was drawn anew')).toHaveCount(0);
        await journey.look('the proposal on the new map', { axe: false });
        await hand.drag(await overlay.on(40, 0), await overlay.node(ids[2]!));
        await hand.drag(await overlay.on(20, 0), await overlay.node(ids[1]!));
        await keep(device, overlay);
      });
      const stored = (await api.dive(FAR)).map_annotation!;
      expect(stored.map_id).toBe(map.id);
      expect(stored.revision).toBe(drawn.revision);
      expect((await nodesOf(FAR))[0]!.slice(1)).toEqual([ids[1], ids[2]]);
      expect((await states(drawn))[FAR]).toBe('fine');
      await page.goto(`/dive/${FAR}`);
      await expect(page.locator('#dive-map svg.sitemap')).toBeVisible();
      await expect(page.locator('#dive-map')).not.toContainText('drawn anew');
    });
    await cleanUp();
  },
);

// ── Reading a dive ──

test(
  'the dive is read under its map, and a buddy sees it from the sign link',
  { tag: ['@07-8.3'] },
  async ({ device, journey }) => {
    const { page, hand } = device;
    await cleanUp();
    const map = await makeMap('read');
    await dived(THERE_AND_BACK, map, 'eab', {
      turned: { part: '1', point: 2 },
      pins: [{ id: 'p', x: 24, y: 4, note: 'A pike under the line' }],
    });
    await dived(FAR, map, 'eabc');

    await journey.step('O2 the dive in full sentences', async () => {
      await device.signedOut();
      await journey.count('O2', async () => {
        await page.goto(`/dive/${THERE_AND_BACK}`);
        await expect(page.locator('#dive-map p.map-summary')).toHaveText(
          '40 m swum in, and back. Turned at Bravo (9 m), 40 m from the start. The deepest point on the route is 9 m at Bravo. 1 note is on the map.',
        );
      });
      await expect(page.locator('#dive-map .pin-list li')).toContainText('A pike under the line');
      await page.locator('#dive-map p.map-summary').scrollIntoViewIfNeeded();
      await journey.look('the text of a dive with its map');
      await page.goto(`/dive/${FAR}`);
      await expect(page.locator('#dive-map p.map-summary')).toHaveText(
        '60 m swum. The deepest point on the route is 12 m near Bravo.',
      );
    });

    const { url } = await api.api<{ url: string }>(
      'POST',
      `dives/${THERE_AND_BACK}/sign-requests/${BUDDY}/link`,
    );
    await journey.step('O3 a buddy opens the sign link and sees where we were', async () => {
      const link = new URL(url);
      await page.goto(link.pathname + link.search);
      const drawing = page.locator('#dive-map svg.sitemap');
      await expect(drawing).toBeAttached();
      await journey.look('the sign link opened');
      const to = page.getByRole('link', { name: 'See the map of the dive' });
      await reach(device, to);
      await journey.count('O3', () => hand.tap(to));
      await expect
        .poll(() =>
          drawing.evaluate((svg: Element) => {
            const box = svg.getBoundingClientRect();
            return box.top < innerHeight - 100 && box.bottom > 100;
          }),
        )
        .toBe(true);
      expect(await lit(page.locator('#dive-map'))).toEqual(keys(['e', 'a'], ['a', 'b']));
      await journey.look('where we were, for the buddy');
    });
    await api.api('DELETE', `dives/${THERE_AND_BACK}/sign-requests/${BUDDY}`);
    await cleanUp();
  },
);
