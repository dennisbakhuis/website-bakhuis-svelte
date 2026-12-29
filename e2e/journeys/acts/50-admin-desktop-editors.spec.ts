import { editorOf, type Editor } from '../support/editor.ts';
import { expect, test } from '../support/journey.ts';
import {
  api,
  diveFile,
  expectPushed,
  pushedHead,
  remove,
  stored,
  storedText,
  unique,
} from './files/admin.ts';

/** Both map editors on a laptop, with the mouse and the keyboard. */

interface Drawing {
  kind: string;
  title: string;
  north?: number;
  notes?: string;
  nodes: { id: string; x: number; y: number; depth?: number | null; type: string }[];
  edges: { from: string; to: string }[];
  lines: unknown[];
  areas: unknown[];
}

/** The map as the editor holds it, read through its JSON box in "More". */
async function drawing(editor: Editor): Promise<Drawing> {
  const { button, frame } = editor;
  await editor.tool('More').click();
  await button('The file (JSON)').click();
  const map = JSON.parse(await frame.getByLabel('The map as JSON').inputValue()) as Drawing;
  await button('Close more').click();
  return map;
}

test(
  'draw a cave map and the route of a dive on it with mouse and keyboard',
  {
    tag: [
      '@05-3.9',
      '@07-1.3',
      '@07-2.7',
      '@07-2.13',
      '@07-4.1',
      '@07-5.1',
      '@07-6.1',
      '@07-6.2',
      '@07-7.1',
      '@skip:ios',
      '@skip:safari',
    ],
  },
  async ({ device, journey }) => {
    test.setTimeout(180_000);
    const { page, hand } = device;
    page.setDefaultTimeout(15_000);
    await device.signIn();
    const u = unique();
    const siteId = `fra-journey-cave-${u}`;
    let number = 0;
    const editor = editorOf(page, 'Map editor');
    const { frame, art, button, tool } = editor;
    const chosen = (name: string) => expect(tool(name)).toHaveAttribute('aria-pressed', 'true');
    const at = async (fx: number, fy: number) => {
      const box = (await art.boundingBox())!;
      await hand.tap(editor.at(box.width * fx, box.height * fy));
    };
    const now = () => drawing(editor);
    const key = (keys: string) => page.keyboard.press(keys);

    try {
      await api('POST', '/admin/sites', {
        site_id: siteId,
        name: `Journey cave ${u}`,
        country: 'FRA',
        type: 'cave',
        water: 'fresh',
        lat: 44.6,
        lon: 1.6,
      });
      number = (await api<{ number: number }>('GET', '/admin/dives/next-number')).number;
      await api('POST', '/admin/dives', {
        number,
        date: '1999-06-06',
        duration_min: 50,
        max_depth_m: 20,
        site_id: siteId,
      });

      await journey.step('start a blank stick map and click three stations', async () => {
        await page.goto(`/admin/sites/${siteId}/maps`);
        await page.getByRole('button', { name: 'Blank stick map' }).click();
        await expect(editor.status).toHaveText('New, not saved');
        await expect(editor.hint).toContainText('Click where the entrance is');
        await chosen('Station');
        await at(0.2, 0.5);
        await at(0.8, 0.5);
        await at(0.85, 0.85);
        const map = await now();
        expect(map.kind).toBe('stickmap');
        expect(map.nodes.map((n) => n.id)).toEqual(['n1', 'n2', 'n3']);
        expect(map.edges).toHaveLength(2);
        await journey.look('three stations');
      });

      const note = editor.field('What changed');
      const say = async (text: string) => {
        await tool('More').click();
        await note.fill(text);
        await button('Close more').click();
      };
      let mapId = '';

      await journey.step('save the new map with a note, with Ctrl+S', async () => {
        await say(`Journey map ${u}`);
        const before = pushedHead();
        await key('ControlOrMeta+s');
        await editor.saved();
        await expectPushed(before, `Add map ${siteId}-1: Journey map ${u}`);
        await expect(button('Save')).toBeDisabled();
        mapId = `${siteId}-1`;
        expect(JSON.parse(storedText(`maps/drawn/${mapId}.json`))).toMatchObject({ revision: 1 });
      });

      await journey.step('single keys change the tool', async () => {
        for (const [letter, name] of [
          ['l', 'Line'],
          ['r', 'Area'],
          ['o', 'Object'],
          ['v', 'Select'],
          ['a', 'Station'],
        ] as const) {
          await key(letter);
          await chosen(name);
        }
      });

      const letters = frame.getByRole('checkbox', { name: 'Letters without Cmd' });
      const openMap = async () => {
        await page.goto(`/admin/sites/${siteId}/maps`);
        await page.getByRole('button', { name: /^Edit / }).click();
        await expect(art).toBeVisible();
      };

      await journey.step('"?" lists the keys, and the letters can be switched off', async () => {
        await key('?');
        await expect(letters).toBeChecked();
        await expect(frame.getByText('Save and stay')).toBeVisible();
        await journey.look('the list of keys');
        await letters.uncheck();
        await openMap();
        await key('l');
        await expect(tool('Line')).toHaveAttribute('aria-pressed', 'false');
        await key('?');
        await expect(letters).not.toBeChecked();
        await letters.check();
        await key('Escape');
        await key('l');
        await chosen('Line');
        await key('v');
      });

      await journey.step('connect two stations, and take the line away again', async () => {
        const connect = async () => {
          await hand.tap(await editor.node('n1'));
          await key('c');
          await expect(editor.hint).toContainText('Click the other station');
          await hand.tap(await editor.node('n3'));
        };
        await connect();
        expect((await now()).edges).toHaveLength(3);
        await connect();
        expect((await now()).edges).toHaveLength(2);
      });

      await journey.step('drag a station, and Ctrl+Z puts it back', async () => {
        await tool('Select').click();
        const before = (await now()).nodes.find((n) => n.id === 'n2')!;
        const from = await editor.spot(before.x, before.y);
        await hand.drag(editor.at(from.x, from.y), editor.at(from.x - 60, from.y - 60));
        const moved = (await now()).nodes.find((n) => n.id === 'n2')!;
        expect(moved.x).toBeLessThan(before.x);
        expect(moved.y).toBeLessThan(before.y);
        await key('ControlOrMeta+z');
        expect((await now()).nodes.find((n) => n.id === 'n2')).toMatchObject({
          x: before.x,
          y: before.y,
        });
      });

      await journey.step('Delete removes the selected station, Ctrl+Z brings it back', async () => {
        await hand.tap(await editor.node('n3'));
        await key('Delete');
        expect((await now()).nodes).toHaveLength(2);
        await key('ControlOrMeta+z');
        expect((await now()).nodes).toHaveLength(3);
      });

      await journey.step('a shot by numbers places the next station', async () => {
        const before = await now();
        await hand.tap(await editor.node('n3'));
        await key('s');
        await button('By numbers').click();
        await editor.field('Distance').fill('10');
        await editor.field('Bearing').fill('90');
        const from = before.nodes.find((n) => n.id === 'n3')!;
        await button('Add').click();
        const added = await now();
        expect(added.nodes).toHaveLength(4);
        expect(added.nodes[3]!.x).toBeCloseTo(from.x + 10, 0);
        expect(added.nodes[3]!.y).toBeCloseTo(from.y, 0);
      });

      await journey.step('a line with Enter, an area cancelled and one shortened', async () => {
        await tool('Line').click();
        await at(0.1, 0.15);
        await at(0.4, 0.12);
        await at(0.7, 0.15);
        await expect(editor.hint).toContainText('3 points');
        await key('Backspace');
        await expect(editor.hint).toContainText('2 points');
        await key('Enter');
        expect((await now()).lines).toHaveLength(1);
        await tool('Area').click();
        await at(0.1, 0.85);
        await at(0.3, 0.85);
        await key('Escape');
        await expect(editor.hint).not.toContainText('points');
        expect((await now()).areas).toHaveLength(0);
      });

      await journey.step('the map has its own details', async () => {
        await tool('More').click();
        await editor.field('North (°)').fill('15');
        await editor.field('Title').last().fill(`Cave ${u}`);
        await button('Close more').click();
        expect(await now()).toMatchObject({ title: `Cave ${u}`, north: 15 });
      });

      await journey.step('the JSON box: a broken text, then a changed map', async () => {
        await tool('More').click();
        await button('The file (JSON)').click();
        const box = frame.getByLabel('The map as JSON');
        const map = JSON.parse(await box.inputValue()) as Drawing;
        await box.fill('{"nodes": [');
        await button('Apply JSON').click();
        await expect(frame.locator('.json').getByRole('alert')).toContainText(/JSON/);
        await journey.look('broken JSON');
        map.nodes[1]!.depth = 12.5;
        await box.fill(JSON.stringify(map));
        await button('Apply JSON').click();
        await expect(box).toHaveCount(0);
        await button('Close more').click();
        expect((await now()).nodes[1]!.depth).toBe(12.5);
      });

      await journey.step(
        '"Remove everything" empties the map, and Undo brings it back',
        async () => {
          await tool('More').click();
          await button('Remove everything').click();
          expect((await now()).nodes).toHaveLength(0);
          await button('Undo').click();
          expect((await now()).nodes).toHaveLength(4);
        },
      );

      await journey.step('save the new revision', async () => {
        await say(`Second sump ${u}`);
        const before = pushedHead();
        await button('Save').click();
        await editor.saved();
        await expectPushed(before, `Update map ${mapId}: Second sump ${u}`);
        expect(storedText(`maps/drawn/${mapId}.json`)).toContain(`Second sump ${u}`);
      });

      const overlay = editorOf(page, 'Overlay editor');
      await journey.step('draw the route of the dive', async () => {
        await page.goto(`/admin/dives/${number}`);
        await page.locator('summary', { hasText: 'On the map' }).click();
        await page.getByRole('button', { name: 'Draw on the map', exact: true }).click();
        await expect(overlay.tool('Route')).toHaveAttribute('aria-pressed', 'true');
        await hand.tap(await overlay.node('n3'));
        await expect(overlay.hint).toContainText(/\d+ m in/);
        await overlay.button('Undo').click();
        await expect(overlay.hint).not.toContainText(/\d+ m in/);
        await hand.tap(await overlay.node('n3'));
        await overlay.button('Turned here').click();
        await expect(overlay.button('Turned here')).toBeDisabled();
      });

      await journey.step('a note and what happened', async () => {
        await overlay.tool('Mark').click();
        await hand.tap(overlay.at(200, 100));
        await expect(overlay.field('1. Text')).toBeFocused();
        await page.keyboard.type(`Silt here ${u}`);
        await overlay.tool('More').click();
        await overlay.field('What happened').fill(`Turned on thirds ${u}`);
        await overlay.button('Close more').click();
        await journey.look('route with a note');
      });

      await journey.step('save with Ctrl+S, close it, and see it in public', async () => {
        const before = pushedHead();
        await page.waitForLoadState('networkidle');
        await key('ControlOrMeta+s');
        await overlay.saved();
        await expectPushed(before, `Update dive #${number}`);
        await overlay.button('Close').click();
        await expect(overlay.frame).toBeHidden();
        await expect(page.getByRole('textbox', { name: 'What happened' })).toHaveValue(
          `Turned on thirds ${u}`,
        );
        const annotation = stored(diveFile(number)).map_annotation as {
          map_id: string;
          route: { from: string; to: string }[];
          turn: string;
          pins: unknown[];
        };
        expect(annotation.map_id).toBe(mapId);
        expect(annotation.route.at(-1)).toMatchObject({ to: 'n3' });
        expect(annotation.turn).toBe('n3');
        expect(annotation.pins).toHaveLength(1);
        await page.goto(`/dive/${number}`);
        await expect(page.getByRole('heading', { name: 'On the map' })).toBeVisible();
        await expect(
          page.getByRole('listitem').filter({ hasText: `Silt here ${u}` }),
        ).toBeVisible();
      });
    } finally {
      await remove(`/admin/dives/${number}`, `/admin/sites/${siteId}`);
    }
  },
);

test(
  'trace over the locator map: it is drawn under the map, can be hidden and is not saved',
  { tag: ['@07-3.2', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    page.setDefaultTimeout(15_000);
    await device.signIn();
    await page.goto('/admin/sites/nld-vinkeveen/maps');
    await page.getByRole('button', { name: 'Blank site map' }).click();
    const editor = editorOf(page, 'Map editor');
    const picture = editor.frame.locator('svg image');
    await journey.step('draw the locator map', async () => {
      await expect(editor.art).toBeVisible();
      await editor.tool('More').click();
      await editor.button('Locator map').click();
      await expect(picture).toHaveCount(1, { timeout: 30_000 });
      expect(await picture.getAttribute('href')).toMatch(/^(data|blob):/);
      await journey.look('traced over the locator map');
    });
    await journey.step('hide it and show it', async () => {
      await editor.button('Hide').click();
      await expect(picture).toHaveCount(0);
      await editor.button('Show').click();
      await expect(picture).toHaveCount(1);
    });
    await journey.step('nothing of it is in the map', async () => {
      expect(JSON.stringify(await drawing(editor))).not.toMatch(/data:|blob:/);
    });
  },
);
