import { readFile } from 'node:fs/promises';
import type { Locator } from '@playwright/test';
import { journeyIphone, simctl } from '../ios/simulator.ts';
import {
  admin,
  comfortable,
  editMap,
  keep,
  openMap,
  openOverlay,
  placeOf,
  reach,
  type Editor,
  type Overlay,
  type Station,
  type StoredMap,
} from '../support/editor.ts';
import type { Device } from '../support/device/types.ts';
import { expect, lane, test } from '../support/journey.ts';

/**
 * Starting and keeping maps (A1, A2, A5, A7 to A10), saving and coming back (N1 to N6) and
 * looking at a map (O1, O4, O5) of docs/flows/EDITOR-JOBS.md. docs/flows/07-editors.md, 07-1,
 * 07-4 and 07-8. The maps made here are named J76 and removed again.
 */

const api = admin(lane);
const SITE = 'nld-zandeiland-4';
const SHARED = 'nld-de-beldert';
const DIVE = 225;
const SHARED_DIVE = 533;
const OURS = `J76 ${lane}`;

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

/** An entrance and three stations, each with a name. */
const caveMap = (title: string) =>
  api.makeMap(SITE, title, {
    to_scale: true,
    nodes: [
      station('n1', 0, 0, 3, 'Way in', 'entrance'),
      station('n2', 16, 0, 5, 'Alpha'),
      station('n3', 32, 8, 8, 'Bravo'),
      station('n4', 48, 0, 10, 'Charlie'),
    ],
    edges: [leg('n1', 'n2'), leg('n2', 'n3'), leg('n3', 'n4')],
  });

/** More stations than a screen holds, eight metres apart. */
const largeMap = (title: string) => {
  const nodes = Array.from({ length: 200 }, (_, i) =>
    station(`n${i + 1}`, i * 8, (i % 2) * 3, 5, '', i ? 'station' : 'entrance'),
  );
  return api.makeMap(SITE, title, {
    to_scale: true,
    nodes,
    edges: nodes.slice(1).map((node, i) => leg(nodes[i]!.id, node.id)),
  });
};

const DRAWING = [
  'version',
  'kind',
  'title',
  'north',
  'to_scale',
  'nodes',
  'edges',
  'areas',
  'lines',
  'notes',
  'origin',
  'underlay',
];

/** Store a change to a map beside the browser, as another device would. */
function change(map: StoredMap, edit: (draft: StoredMap) => void, note: string) {
  const data = Object.fromEntries(DRAWING.map((key) => [key, structuredClone(map[key])]));
  edit(data as unknown as StoredMap);
  return api.api<StoredMap>('PUT', `maps/${map.id}`, { data, note });
}

const named = (map: StoredMap, id: string) => map.nodes.find((node) => node.id === id)!.label;

const annotate = (number: number, annotation: Overlay | null) =>
  api.api('PUT', `dives/${number}/map-annotation`, { map_annotation: annotation });

const overlayOn = (map: StoredMap, pins: Overlay['pins'] = []): Overlay => ({
  map_id: map.id,
  revision: map.revision,
  route: [],
  turn: null,
  path: [],
  turn_at: null,
  note: '',
  pins,
  parts: [
    {
      id: '1',
      points: map.nodes.slice(0, 2).map(({ x, y, id }) => ({ x, y, node: id })),
    },
  ],
});

/** Both sites are ours alone: what an earlier run left on them goes. */
async function cleanUp(site: string): Promise<void> {
  for (const map of await api.mapsOf(site)) {
    if (map.from_commons) continue;
    for (const dive of await api.api<{ number: number }[]>('GET', `maps/${map.id}/dives`))
      await annotate(dive.number, null);
    await api.api('DELETE', `maps/${map.id}`);
  }
  await api.api('PATCH', `sites/${site}`, { default_map: `drawn:${site}-1` });
}

const showFirst = (site: string, map: string) =>
  api.api('PATCH', `sites/${site}`, { default_map: `drawn:${map}` });

// ── Hands ──

/** Put the keyboard away between two jobs; the tools are hidden while it is up. */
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

/** A tap on open map with the tool "Station": one station more. */
async function addStation(device: Device, editor: Editor, x: number, y: number) {
  const count = await editor.frame.locator('.node').count();
  await away(device);
  await device.hand.tap(editor.tool('Select'));
  await device.hand.tap(await editor.on(48, 0));
  await away(device);
  await device.hand.tap(editor.tool('Station'));
  await device.hand.tap(await editor.on(x, y));
  await expect(editor.frame.locator('.node')).toHaveCount(count + 1);
  await away(device);
}

/** A name typed for a station of the map. */
async function rename(device: Device, editor: Editor, x: number, y: number, name: string) {
  await away(device);
  await device.hand.tap(editor.tool('Select'));
  await device.hand.tap(await editor.on(x, y));
  await device.hand.type(editor.field('Name'), name);
  await away(device);
}

/** Someone looks something up in another app and comes back to the same page. */
async function otherAppAndBack(device: Device): Promise<void> {
  if (device.phone) {
    const { udid } = journeyIphone();
    simctl('launch', udid, 'com.apple.Preferences');
    await device.page.waitForTimeout(3_000);
    simctl('launch', udid, 'com.apple.mobilesafari');
    await device.page.waitForTimeout(2_000);
    return;
  }
  const other = await device.page.context().newPage();
  await other.bringToFront();
  await other.close();
  await device.page.bringToFront();
}

const row = (device: Device, title: string) =>
  device.page.locator('li.map-row').filter({ hasText: title });
const button = (device: Device, name: string) =>
  device.page.getByRole('button', { name, exact: true });
const answer = (device: Device, name: string) =>
  device.page.getByRole('dialog').getByRole('button', { name, exact: true });
/** Toasts cover the foot of a small screen until they leave. */
const quiet = (device: Device) =>
  expect(device.page.locator('.toast-message')).toHaveCount(0, { timeout: 15_000 });

// ── Start and keep ──

test(
  'maps of a site are started, opened, put in order and deleted',
  { tag: ['@07-1.1', '@07-1.2', '@07-1.4', '@07-1.5'] },
  async ({ device, journey }) => {
    test.setTimeout(420_000);
    const { page, hand } = device;
    await cleanUp(SITE);
    const small = await caveMap(`${OURS} cave`);
    const large = await largeMap(`${OURS} large`);
    await showFirst(SITE, small.id);
    const editor = await openMap(device, SITE);

    await page.goto(`/dive/sites/${SITE}`);
    await expect(page.getByRole('link', { name: 'Edit map' })).toBeVisible();
    await journey.step('A1 from the public page of the site to its maps', () =>
      journey.count('A1', () =>
        press(device, page.getByRole('link', { name: 'Maps', exact: true })),
      ),
    );
    await expect(page).toHaveURL(new RegExp(`/admin/sites/${SITE}/maps`));
    await expect(button(device, `Edit ${small.title}`)).toBeVisible();
    await page.goto(`/dive/sites/${SITE}`);
    await press(device, page.getByRole('link', { name: 'Edit map' }));
    await expect(page).toHaveURL(new RegExp(`/admin/sites/${SITE}/maps`));
    await expect(editor.art).toBeVisible({ timeout: 20_000 });
    await expect(editor.status).toHaveText('Saved');
    await journey.look('the map opened from the site page');
    await hand.tap(editor.button('Close'));

    await journey.step('A5 open a saved map: all of it is in view', async () => {
      await page.goto(`/admin/sites/${SITE}/maps`);
      await reach(device, button(device, `Edit ${small.title}`));
      await journey.count('A5', () => hand.tap(button(device, `Edit ${small.title}`)));
      await expect(editor.status).toHaveText('Saved');
      await expect(editor.button('Save')).toBeDisabled();
      const box = (await editor.art.boundingBox())!;
      for (const node of small.nodes) {
        const at = await placeOf(editor, node.x, node.y);
        expect(at.x > 0 && at.x < box.width, `${node.label} is in view`).toBe(true);
        expect(at.y > 0 && at.y < box.height, `${node.label} is in view`).toBe(true);
      }
      await hand.tap(editor.button('Close'));
    });
    await journey.step('A5 a large map opens at its entrance, stations apart', async () => {
      await press(device, button(device, `Close ${small.title}`));
      await press(device, button(device, `Edit ${large.title}`));
      await expect(editor.status).toHaveText('Saved');
      await page.waitForTimeout(600);
      const box = (await editor.art.boundingBox())!;
      const [first, second] = [await placeOf(editor, 0, 0), await placeOf(editor, 8, 3)];
      expect(first.x > 0 && first.x < box.width && first.y > 0 && first.y < box.height).toBe(true);
      expect(Math.hypot(second.x - first.x, second.y - first.y)).toBeGreaterThan(30);
      await journey.look('a large map as it opens');
      await hand.tap(editor.button('Close'));
      await press(device, button(device, `Close ${large.title}`));
    });

    let before = await api.mapsOf(SITE);
    const osm = button(device, 'Start from OpenStreetMap');
    await reach(device, osm);
    await journey.step('A2 a new map from OpenStreetMap with its shore', async () => {
      await journey.count('A2', () => hand.tap(osm));
      await expect(editor.art).toBeVisible({ timeout: 20_000 });
      await expect(editor.tool('Point')).toHaveAttribute('aria-pressed', 'true');
      await expect(editor.frame.getByRole('combobox', { name: 'Kind' })).toHaveValue('entry');
    });
    await journey.look('a map from OpenStreetMap');
    await hand.tap(editor.button('Save'));
    await editor.saved();
    let water = await api.newestMap(SITE, before);
    expect(water.kind).toBe('sitemap');
    expect(water.areas.length + water.lines.length, 'the shore is there').toBeGreaterThan(0);
    expect(water.nodes.map((node) => node.label)).toContain('Testwrak');
    water = await change(water, (draft) => (draft.title = `${OURS} water`), 'Named');
    await hand.tap(editor.button('Close'));
    await page.goto(`/admin/sites/${SITE}/maps`);

    before = await api.mapsOf(SITE);
    const blank = button(device, 'Blank stick map');
    await reach(device, blank);
    await journey.step('A7 a second map beside the first', () =>
      journey.count('A7', async () => {
        await hand.tap(blank);
        await hand.tap(editor.at(180, 180));
      }),
    );
    await away(device);
    await hand.tap(editor.button('Save'));
    await editor.saved();
    let second = await api.newestMap(SITE, before);
    expect(second.nodes.map((node) => node.type)).toEqual(['entrance']);
    const kept = await api.mapsOf(SITE);
    for (const map of [small, large, water])
      expect(kept.map((found) => found.id)).toContain(map.id);
    second = await change(second, (draft) => (draft.title = `${OURS} second`), 'Named');
    await hand.tap(editor.button('Close'));

    await page.goto(`/admin/sites/${SITE}/maps`);
    await journey.step('A8 the map that visitors see first', async () => {
      const first = row(device, second.title as string).getByRole('radio');
      await reach(device, first);
      await journey.count('A8', () => hand.tap(first));
      await expect
        .poll(
          async () => (await api.api<{ default_map: string }>('GET', `sites/${SITE}`)).default_map,
        )
        .toBe(`drawn:${second.id}`);
      await expect(page.locator('.map-title').first()).toHaveText(second.title as string);
    });
    await quiet(device);
    await journey.step('A8 one map up', async () => {
      const order = async () => (await api.mapsOf(SITE)).map((map) => map.id);
      const was = await order();
      const own = was.filter((id) => ![second.id, `${SITE}-1`].includes(id));
      const moved = (await api.map(SITE, own.at(-1)!)).title as string;
      const arrow = button(device, `Move ${moved} up`);
      await reach(device, arrow);
      await journey.count('A8', () => hand.tap(arrow));
      await expect
        .poll(async () => (await order()).indexOf(own.at(-1)!))
        .toBeLessThan(was.indexOf(own.at(-1)!));
      const titles = (await api.mapsOf(SITE)).map((map) => map.title);
      await expect
        .poll(async () => {
          const shown = await page.locator('.map-title').allTextContents();
          return shown.indexOf(moved) < shown.indexOf(titles.at(-1) as string);
        })
        .toBe(true);
      await journey.look('several maps in their order');
    });

    await journey.step('A9 delete a map', async () => {
      const remove = button(device, `Delete ${large.title}`);
      await reach(device, remove);
      await journey.count('A9', async () => {
        await hand.tap(remove);
        await expect(page.getByRole('dialog')).toContainText('No dive is drawn on it');
        await hand.tap(answer(device, 'Delete'));
      });
      await expect(row(device, large.title as string)).toHaveCount(0);
      expect((await api.mapsOf(SITE)).map((map) => map.id)).not.toContain(large.id);
    });
    await journey.step('A9 the question names the dives drawn on the map', async () => {
      await annotate(DIVE, overlayOn(small));
      const remove = button(device, `Delete ${small.title}`);
      await reach(device, remove);
      await hand.tap(remove);
      await expect(page.getByRole('dialog')).toContainText(`#${DIVE} (`);
      await journey.look('a map with a dive on it cannot be deleted');
      await hand.tap(answer(device, 'Keep the map'));
      expect((await api.mapsOf(SITE)).map((map) => map.id)).toContain(small.id);
      expect((await api.dive(DIVE)).map_annotation?.map_id).toBe(small.id);
    });
    await annotate(DIVE, null);
    await cleanUp(SITE);
  },
);

test(
  'a map of the commons is copied, and the dive on the old one stays',
  { tag: ['@07-1.6'] },
  async ({ device, journey }) => {
    const { page, hand } = device;
    await cleanUp(SHARED);
    const [shared] = await api.mapsOf(SHARED);
    expect(shared!.from_commons, 'the map is of the commons').toBe(true);
    const drawn = overlayOn(shared!);
    await annotate(SHARED_DIVE, drawn);
    const title = (shared!.title as string) || 'Site map';
    const editor = await openMap(device, SHARED);
    const edit = button(device, `Edit ${title}`);
    await reach(device, edit);
    await journey.step('A10 change a map of the commons: my own copy', () =>
      journey.count('A10', async () => {
        await hand.tap(edit);
        await expect(page.getByRole('dialog')).toContainText('This map belongs to the commons');
        await hand.tap(answer(device, 'Make my own copy'));
      }),
    );
    await expect(editor.art).toBeVisible({ timeout: 20_000 });
    const copy = await api.newestMap(SHARED, [shared!]);
    expect(copy.from_commons).toBe(false);
    expect(copy.nodes).toEqual(shared!.nodes);
    expect(copy.areas).toEqual(shared!.areas);
    await journey.look('my own copy of a commons map');

    await away(device);
    await hand.tap(editor.tool('More'));
    await hand.type(editor.field('Title').last(), `${OURS} own copy`);
    await away(device);
    await hand.tap(editor.button('Save'));
    await editor.saved();
    expect((await api.map(SHARED, copy.id)).title).toBe(`${OURS} own copy`);
    expect(await api.map(SHARED, shared!.id)).toEqual(shared);
    expect((await api.dive(SHARED_DIVE)).map_annotation).toMatchObject({
      map_id: shared!.id,
      parts: drawn.parts,
    });
    await page.goto(`/dive/${SHARED_DIVE}`);
    await expect(page.locator('#dive-map .map-title')).toHaveText(title);
    await expect(page.locator('#dive-map p.map-summary')).toContainText('m swum');
    await annotate(SHARED_DIVE, null);
    await cleanUp(SHARED);
  },
);

// ── Save and come back ──

test(
  'a diver saves, leaves and comes back, and two devices do not lose each other',
  { tag: ['@07-4.1', '@07-4.2', '@07-4.3'] },
  async ({ device, journey }) => {
    test.setTimeout(420_000);
    const { page, hand } = device;
    await cleanUp(SITE);
    let map = await caveMap(`${OURS} work`);
    const editor = await editMap(device, SITE, map.id);
    const nodes = editor.frame.locator('.node');
    const stored = () => api.map(SITE, map.id);
    const draw = button(device, 'Draw on the map');

    await addStation(device, editor, 48, -9);
    await journey.step('N1 save and go on drawing', () =>
      journey.count('N1', () => keep(device, editor)),
    );
    expect((await stored()).nodes).toHaveLength(5);
    await expect(editor.art).toBeVisible();
    await addStation(device, editor, 30, -9);
    await keep(device, editor);
    expect((await stored()).nodes).toHaveLength(6);

    await addStation(device, editor, 10, -9);
    await journey.step('N2 close with unsaved work: kept, and it says so', async () => {
      await journey.count('N2', () => hand.tap(editor.button('Close')));
      await expect(page.locator('.toast-message')).toHaveText(
        'Not saved yet. The drawing is kept in this browser.',
      );
      await expect(page.locator('.save-row [role="status"]')).toContainText('Unsaved changes');
      expect((await stored()).nodes).toHaveLength(6);
      await press(device, button(device, `Discard changes to ${map.title}`));
      await expect(page.getByRole('dialog')).toContainText('Discard unsaved changes');
      await journey.look('the question before the work goes');
      await hand.tap(answer(device, 'Cancel'));
      await press(device, draw);
      await expect(nodes).toHaveCount(7);
    });

    await journey.step('N3 after a reload the work is there', async () => {
      await page.reload();
      await expect(page.getByText('Your unsaved drawing from')).toBeVisible();
      await journey.look('unsaved work is back');
      await journey.count('N3', () => press(device, button(device, 'Go on drawing')));
      await expect(nodes).toHaveCount(7);
      await expect(editor.status).toHaveText('Not saved yet');
    });
    await journey.step('N3 after another app', async () => {
      await otherAppAndBack(device);
      await expect(nodes).toHaveCount(7);
      await expect(editor.status).toHaveText('Not saved yet');
      if (device.phone) await comfortable(editor);
    });
    await journey.step('N3 the session is over: kept, and saved after signing in', async () => {
      journey.expectErrors(/status of 401/);
      await page.context().clearCookies();
      await hand.tap(editor.button('Save'));
      await expect(editor.frame.getByRole('alert')).toContainText('You are signed out');
      await journey.look('signed out while drawing');
      await device.signIn();
      await hand.tap(editor.button('Save'));
      await editor.saved();
      expect((await stored()).nodes).toHaveLength(7);
    });
    await journey.step('N3 no connection: kept, and saved later', async () => {
      await addStation(device, editor, -2, -9);
      journey.expectErrors(
        /ERR_INTERNET_DISCONNECTED|network connection|Load failed|timed out|could not connect|Failed to fetch|offline/i,
      );
      await device.offline(true);
      await hand.tap(editor.button('Save'));
      await expect(editor.frame.getByRole('alert')).toContainText('kept in this browser', {
        timeout: 75_000,
      });
      await device.offline(false);
      await hand.tap(editor.button('Save'));
      await editor.saved();
      expect((await stored()).nodes).toHaveLength(8);
    });

    await journey.step('N4 the same view and words at another size', () =>
      journey.count('N4', async () => {
        const words = async () => ({
          stations: await editor.art.evaluate((art: Element) =>
            [...art.querySelectorAll('.node')].map((node) => node.getAttribute('data-id')).sort(),
          ),
          names: (await editor.art.locator('text').allTextContents())
            .filter((text) => /Way in|Alpha|Bravo|Charlie/.test(text))
            .map((text) => text.trim())
            .sort(),
          tools: (await editor.frame.locator('.tool').allTextContents()).map((text) => text.trim()),
          status: await editor.status.textContent(),
        });
        const here = await words();
        const size = page.viewportSize();
        if (device.phone) await device.rotate('landscape');
        else {
          await page.setViewportSize({ width: 393, height: 852 });
          await page.goto(`/admin/sites/${SITE}/maps?edit=${map.id}`);
        }
        await expect(editor.status).toHaveText('Saved');
        await expect(nodes).toHaveCount(8);
        expect(await words()).toEqual(here);
        await journey.look('the same map on another size');
        if (device.phone) await device.rotate('portrait');
        else await page.setViewportSize(size!);
      }),
    );

    await journey.step('N5 changed on both devices: mine goes on top', async () => {
      await page.goto(`/admin/sites/${SITE}/maps?edit=${map.id}`);
      await expect(editor.status).toHaveText('Saved');
      await change(await stored(), (draft) => (nodeIn(draft, 'n2').label = 'Theirs'), 'Phone');
      await rename(device, editor, 32, 8, 'Mine');
      await hand.tap(editor.button('Save'));
      const conflict = page.getByText('This map was changed on another device');
      await expect(conflict).toBeVisible();
      await journey.look('the map was changed on another device');
      expect(named(await stored(), 'n2'), 'nothing is written over yet').toBe('Theirs');
      await journey.count('N5', () => press(device, button(device, 'Save mine on top')));
      await expect.poll(async () => named(await stored(), 'n3')).toBe('Mine');
      const now = await stored();
      expect(named(now, 'n2')).toBe('Alpha');
      const versions = await api.api<{ revision: number }[]>('GET', `maps/${map.id}/versions`);
      const old = await Promise.all(
        versions.map(({ revision }) =>
          api.api<StoredMap>('GET', `maps/${map.id}/versions/${revision}`),
        ),
      );
      expect(
        old.map((version) => named(version, 'n2')),
        'the other one is an earlier version',
      ).toContain('Theirs');
      map = now;
    });
    await journey.step('N5 changed on both devices: the other goes on, mine is kept', async () => {
      await page.goto(`/admin/sites/${SITE}/maps?edit=${map.id}`);
      await expect(editor.status).toHaveText('Saved');
      await change(await stored(), (draft) => (nodeIn(draft, 'n1').label = 'Their way'), 'Phone');
      await rename(device, editor, 48, 0, 'My end');
      await hand.tap(editor.button('Save'));
      await expect(page.getByText('This map was changed on another device')).toBeVisible();
      await press(device, button(device, 'Take the other'));
      await expect(editor.status).toHaveText('Saved');
      expect(named(await stored(), 'n1')).toBe('Their way');
      expect(named(await stored(), 'n4')).toBe('Charlie');
      if (await draw.isVisible()) await press(device, draw);
      await away(device);
      await hand.tap(editor.tool('More'));
      const mine = editor.frame
        .locator('.versions li button')
        .filter({ hasText: 'Yours, not saved' });
      await press(device, mine);
      await press(device, button(device, 'Bring back'));
      await hand.tap(editor.button('Save'));
      await editor.saved();
      await expect.poll(async () => named(await stored(), 'n4')).toBe('My end');
    });
    await cleanUp(SITE);
  },
);

const nodeIn = (map: StoredMap, id: string): Station => map.nodes.find((node) => node.id === id)!;

test(
  'an overlay changed on two devices: neither drawing is lost',
  { tag: ['@07-4.3', '@07-7.1'] },
  async ({ device, journey }) => {
    const { page, hand } = device;
    await cleanUp(SITE);
    const map = await caveMap(`${OURS} overlay`);
    await annotate(DIVE, overlayOn(map));
    const editor = await openOverlay(device, DIVE);
    const text = editor.frame.getByRole('textbox', { name: /^\d+\. Text$/ });
    const notes = async () =>
      (await api.dive(DIVE)).map_annotation!.pins.map((pin) => pin.note).sort();
    const note = async (x: number, y: number, words: string) => {
      await away(device);
      await hand.tap(editor.tool('Mark'));
      await hand.tap(await editor.on(x, y));
      await expect(text).toBeVisible();
      await hand.type(text, words);
      await away(device);
    };
    const theirs = (words: string) =>
      annotate(DIVE, overlayOn(map, [{ id: 'other', x: 40, y: 20, note: words }]));

    await journey.step('N5 an overlay changed on both devices', async () => {
      await note(30, -12, 'Mine');
      await theirs('Theirs');
      await hand.tap(editor.button('Save'));
      await expect(editor.frame.getByRole('alert')).toContainText('was changed elsewhere');
      await journey.look('the overlay was changed elsewhere');
      expect(await notes()).toEqual(['Theirs']);
      if (!device.phone) {
        const coming = page.waitForEvent('download');
        await hand.tap(editor.button('Download the other'));
        const file = await readFile((await (await coming).path())!, 'utf8');
        expect(file).toContain('Theirs');
      }
      await hand.tap(editor.button('Save mine on top'));
      await editor.saved();
      expect(await notes()).toEqual(['Mine']);
    });
    await journey.step('N5 taking the other keeps a way back to mine', async () => {
      await note(12, -14, 'Mine again');
      await theirs('Theirs again');
      await hand.tap(editor.button('Save'));
      await expect(editor.frame.getByRole('alert')).toContainText('was changed elsewhere');
      await hand.tap(editor.button('Take the other'));
      await expect(editor.frame.getByRole('alert')).toHaveCount(0);
      expect(await notes()).toEqual(['Theirs again']);
      await expect(
        page.getByText('This is the other drawing. Undo brings yours back.'),
      ).toBeVisible();
      await hand.tap(editor.button('Undo'));
      await hand.tap(editor.button('Save'));
      await editor.saved();
      expect(await notes(), 'what I drew is back after "Take the other"').toEqual([
        'Mine',
        'Mine again',
      ]);
    });
    await journey.step(
      'N2 an overlay closed with unsaved work is kept, and it says so',
      async () => {
        await annotate(DIVE, overlayOn(map));
        // From the dive page: the editor closes back to it and says what it kept.
        await page.goto(`/dive/${DIVE}`);
        await press(device, page.getByRole('link', { name: 'Draw on the map' }));
        await expect(editor.frame).toBeVisible();
        await note(30, -12, 'Kept');
        await hand.tap(editor.button('Close'));
        await expect(page.locator('.toast-message')).toHaveText(
          'Not saved yet. The drawing is kept in this browser.',
        );
        await expect(page, 'closing leads back to the dive').toHaveURL(
          new RegExp(`/dive/${DIVE}$`),
        );
        await expect(page.getByRole('link', { name: 'Draw on the map' })).toBeVisible();
        await page.goto(`/admin/dives/${DIVE}`);
        await expect(page.getByText('The drawing is not saved yet.')).toBeVisible();
        await expect(button(device, 'Go on drawing')).toBeVisible();
        expect(await notes()).toEqual([]);
        await journey.look('the drawing that is not saved, in the dive form');
        await press(device, button(device, 'Save the drawing'));
        await expect.poll(notes).toEqual(['Kept']);
      },
    );
    await annotate(DIVE, null);
    await cleanUp(SITE);
  },
);

// ── Versions and looking ──

/** The picture as the page reads it: its size, and how much of it is paper and ink. */
async function pictureOf(device: Device, url: string) {
  return device.page.evaluate(async (source: string) => {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = Math.round((600 * image.height) / image.width);
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let paper = 0;
    let ink = 0;
    for (let i = 0; i < data.length; i += 4) {
      const light = data[i]! + data[i + 1]! + data[i + 2]!;
      if (data[i + 3]! > 250 && light > 750) paper += 1;
      if (data[i + 3]! > 250 && light < 300) ink += 1;
    }
    const all = data.length / 4;
    return { width: image.width, paper: paper / all, ink: ink / all, corner: data[0]! };
  }, url);
}

async function savedPicture(device: Device, tap: () => Promise<void>): Promise<string> {
  const { page } = device;
  if (!device.phone) {
    const coming = page.waitForEvent('download');
    await tap();
    const download = await coming;
    expect(download.suggestedFilename()).toMatch(/\.png$/);
    const bytes = await readFile((await download.path())!);
    return `data:image/png;base64,${bytes.toString('base64')}`;
  }
  // The share sheet belongs to iOS; what would be handed to it is kept instead.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: (data: { files: File[] }) =>
        new Promise<void>((done) => {
          const reader = new FileReader();
          reader.onload = () => {
            Object.assign(window, { journeyShared: reader.result });
            done();
          };
          reader.readAsDataURL(data.files[0]!);
        }),
    });
  });
  await tap();
  await expect
    .poll(() => page.evaluate(() => 'journeyShared' in window), { timeout: 20_000 })
    .toBe(true);
  return page.evaluate(() => (window as unknown as { journeyShared: string }).journeyShared);
}

test(
  'an earlier version comes back, and the map is seen, saved as a picture and read as a list',
  { tag: ['@07-4.3', '@07-8.3', '@07-8.4'] },
  async ({ device, journey }) => {
    test.setTimeout(300_000);
    const { page, hand } = device;
    await cleanUp(SITE);
    const first = await caveMap(`${OURS} versions`);
    const later = await change(first, (draft) => (nodeIn(draft, 'n4').y = 18), 'Moved the end');
    await change(later, (draft) => (nodeIn(draft, 'n2').label = 'Renamed'), 'Renamed one');
    const editor = await editMap(device, SITE, first.id);
    const stored = () => api.map(SITE, first.id);

    const old = editor.frame
      .locator('.versions li button')
      .filter({ hasText: 'Made for a journey' });
    await journey.step('N6 back to an earlier version, seen in pictures', async () => {
      await journey.count('N6', async () => {
        await hand.tap(editor.tool('More'));
        await expect(old.locator('.picture svg')).toBeVisible({ timeout: 20_000 });
        const seen = await old.evaluate((version: Element) => {
          const box = version.getBoundingClientRect();
          return box.bottom <= window.visualViewport!.height && box.right <= innerWidth;
        });
        expect.soft(seen, 'the oldest of three versions is in view under More').toBe(true);
        await journey.look('the earlier versions under More', { axe: false });
        await press(device, old);
        const back = button(device, 'Bring back');
        await expect(back).toBeVisible();
        await journey.look('an earlier version of the map');
        await hand.tap(back);
      });
      await expect(editor.status).toHaveText('Not saved yet');
      await hand.tap(editor.button('Save'));
      await editor.saved();
      const now = await stored();
      expect(now.nodes).toEqual(first.nodes);
      expect(now.edges).toEqual(first.edges);
      expect(now.revision).toBe(4);
    });

    await journey.step('O1 see the map as a visitor does', async () => {
      await journey.count('O1', () => hand.tap(editor.frame.getByRole('link', { name: 'View' })));
      await expect(page).toHaveURL(new RegExp(`/dive/sites/${SITE}#map-${first.id}$`));
      await expect(page.locator('svg.sitemap').first()).toBeInViewport();
      await expect
        .soft(
          page.getByRole('tab', { selected: true }),
          '"View" shows the map that was being edited',
        )
        .toContainText(first.title as string);
    });

    await showFirst(SITE, first.id);
    await annotate(DIVE, overlayOn(await stored()));
    await page.goto(`/admin/sites/${SITE}/maps?edit=${first.id}`);
    await expect(editor.status).toHaveText('Saved');
    await journey.step('O4 save the map as a picture', async () => {
      const picture = button(device, 'Save as picture');
      const url = await savedPicture(device, () =>
        journey.count('O4', async () => {
          await hand.tap(editor.tool('More'));
          await press(device, picture);
        }),
      );
      const seen = await pictureOf(device, url);
      expect(seen.width).toBeGreaterThan(1500);
      expect(seen.corner, 'light paper').toBeGreaterThan(250);
      expect(seen.paper).toBeGreaterThan(0.6);
      expect(seen.ink, 'something is drawn').toBeGreaterThan(0.003);
    });
    await journey.step('O4 print it, with title, scale, north and legend', async () => {
      await page.evaluate(() => {
        window.print = () => Object.assign(window, { journeyPrinted: true });
      });
      // The panel closes after a choice.
      await hand.tap(editor.tool('More'));
      await press(device, button(device, 'Print'));
      expect(await page.evaluate(() => 'journeyPrinted' in window)).toBe(true);
      const sheet = await page.evaluate(() =>
        [...document.querySelectorAll('#dl-print-sheet text')].map((text) => text.textContent),
      );
      expect(sheet).toContain(first.title);
      expect(sheet, 'north').toContain('N');
      expect(sheet.join(' | '), 'a scale bar').toMatch(/(^|\| )\d+ m( \||$)/);
      for (const word of ['Way in', 'Alpha', 'Entrance']) expect(sheet.join(' | ')).toContain(word);
    });

    await journey.step('O5 the map and the dive as a list, in order', () =>
      journey.count('O5', async () => {
        await page.goto(`/dive/sites/${SITE}`);
        const dived = page.getByRole('button', { name: new RegExp(`#${DIVE}\\b`) });
        await press(device, dived);
        const list = page.locator('details.map-list').first();
        const summary = list.locator('summary');
        if (device.phone) await press(device, summary);
        else {
          for (let tab = 0; tab < 150; tab += 1) {
            await page.keyboard.press('Tab');
            if (await summary.evaluate((element) => element === document.activeElement)) break;
          }
          await expect(summary, 'reached with the keyboard').toBeFocused();
          await page.keyboard.press('Enter');
        }
        const items = list.locator('ol li');
        await expect(items).toHaveCount(4);
        for (const [i, name] of ['Way in', 'Alpha', 'Bravo', 'Charlie'].entries())
          await expect(items.nth(i)).toContainText(name);
        await expect(list.locator('h3').first()).toHaveText('The dive');
        await expect(list.locator('ul li').first()).toContainText('The route: Way in, Alpha');
        await summary.scrollIntoViewIfNeeded();
        await journey.look('the map as a list');
      }),
    );
    await annotate(DIVE, null);
    await cleanUp(SITE);
  },
);
