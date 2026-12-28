import type { Page } from '@playwright/test';
import { expect, test } from '../support/journey.ts';
import {
  api,
  diveFile,
  expectPushed,
  pushedHead,
  remove,
  stored,
  storedText,
  toast,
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

/** The map as the editor holds it, read through its JSON box. */
async function drawing(page: Page): Promise<Drawing> {
  await page.getByRole('button', { name: 'JSON', exact: true }).click();
  const box = page.locator('.json textarea');
  const map = JSON.parse(await box.inputValue()) as Drawing;
  await page.locator('.json').getByRole('button', { name: 'Close' }).click();
  return map;
}

test(
  'draw a cave map and the route of a dive on it with mouse and keyboard',
  {
    tag: [
      '@05-3.9',
      '@07-1.3',
      '@07-2.7',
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
    const { page } = device;
    page.setDefaultTimeout(15_000);
    await device.signIn();
    const u = unique();
    const siteId = `fra-journey-cave-${u}`;
    let number = 0;
    const canvas = page.getByRole('group', { name: 'Drawing canvas' });
    const tool = (name: string | RegExp) =>
      page.getByRole('radiogroup', { name: 'Drawing tool' }).getByRole('radio', { name });
    const node = (id: string) => canvas.locator(`g[data-hit="node"][data-id="${id}"]`);
    const at = async (fx: number, fy: number) => {
      const surface = canvas.locator('svg[role="application"]');
      await surface.scrollIntoViewIfNeeded();
      const box = (await surface.boundingBox())!;
      await surface.click({ position: { x: box.width * fx, y: box.height * fy } });
    };
    const undo = () => page.keyboard.press('Control+z');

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
        await expect(page.getByText('New map, not saved yet')).toBeVisible();
        await expect(page.getByText(/Click or tap anywhere to place the entrance/)).toBeVisible();
        await expect(tool('Station')).toBeChecked();
        await at(0.2, 0.5);
        await at(0.8, 0.5);
        await at(0.85, 0.85);
        const map = await drawing(page);
        expect(map.kind).toBe('stickmap');
        expect(map.nodes.map((n) => n.id)).toEqual(['n1', 'n2', 'n3']);
        expect(map.edges).toHaveLength(2);
        await journey.look('three stations');
      });

      const saveMap = page.getByRole('button', { name: 'Save map' });
      const note = page.getByRole('textbox', { name: 'What changed' });
      let mapId = '';

      await journey.step('save the new map with Enter in the note', async () => {
        await note.fill(`Journey map ${u}`);
        const before = pushedHead();
        await note.press('Enter');
        await expect(toast(page, 'Map saved')).toBeVisible();
        await expectPushed(before, `Add map ${siteId}-1: Journey map ${u}`);
        await expect(page.getByText('Saved · every save is one git commit')).toBeVisible();
        await expect(saveMap).toBeDisabled();
        mapId = `${siteId}-1`;
        expect(JSON.parse(storedText(`maps/drawn/${mapId}.json`))).toMatchObject({ revision: 1 });
      });

      await journey.step('single keys change the tool while the canvas has focus', async () => {
        await canvas.focus();
        await expect(page.getByText('Shortcuts active')).toBeVisible();
        for (const [key, name] of [
          ['c', 'Connect'],
          ['m', /^(Move|Select)$/],
          ['s', 'Survey'],
          ['l', 'Line'],
          ['r', 'Area'],
          ['o', 'Object'],
          ['a', 'Station'],
        ] as const) {
          await canvas.press(key);
          await expect(tool(name)).toBeChecked();
        }
      });

      const single = page.getByRole('switch', { name: 'Enable single-key shortcuts' });
      const help = page.getByRole('button', { name: 'Keyboard shortcuts' });
      const openMap = async () => {
        await page.goto(`/admin/sites/${siteId}/maps`);
        await page.getByRole('button', { name: /^Edit / }).click();
        await expect(canvas).toBeVisible();
      };

      await journey.step('"?" lists the shortcuts, and they can be switched off', async () => {
        await canvas.press('?');
        await expect(single).toBeChecked();
        await expect(page.getByText('Finish the line or area being drawn')).toBeVisible();
        await journey.look('keyboard shortcuts');
        await single.uncheck();
        await openMap();
        await canvas.focus();
        await canvas.press('c');
        await expect(tool('Connect')).not.toBeChecked();
        await help.click();
        await expect(single).not.toBeChecked();
        await single.check();
        await page.keyboard.press('Escape');
        await canvas.focus();
        await canvas.press('c');
        await expect(tool('Connect')).toBeChecked();
      });

      await journey.step('connect two stations, and take the line away again', async () => {
        await expect(page.getByText('Click the first station.')).toBeVisible();
        await node('n1').click();
        await expect(page.getByText('Now click the other end for n1.')).toBeVisible();
        await node('n3').click();
        expect((await drawing(page)).edges).toHaveLength(3);
        await node('n1').click();
        await node('n3').click();
        expect((await drawing(page)).edges).toHaveLength(2);
      });

      await journey.step('drag a station, and Ctrl+Z puts it back', async () => {
        await tool(/^(Move|Select)$/).click();
        const before = (await drawing(page)).nodes.find((n) => n.id === 'n2')!;
        const box = (await node('n2').boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2 - 60, {
          steps: 8,
        });
        await page.mouse.up();
        const moved = (await drawing(page)).nodes.find((n) => n.id === 'n2')!;
        expect(moved.x).toBeLessThan(before.x);
        await canvas.focus();
        await undo();
        expect((await drawing(page)).nodes.find((n) => n.id === 'n2')).toMatchObject({
          x: before.x,
          y: before.y,
        });
      });

      await journey.step('Delete removes the selected station, Ctrl+Z brings it back', async () => {
        await node('n3').click();
        await canvas.press('Delete');
        expect((await drawing(page)).nodes).toHaveLength(2);
        await canvas.focus();
        await undo();
        expect((await drawing(page)).nodes).toHaveLength(3);
      });

      await journey.step('a survey shot places the next station', async () => {
        await node('n3').click();
        await canvas.press('s');
        await expect(page.getByText(/Shooting from n3/)).toBeVisible();
        await page.getByRole('spinbutton', { name: 'Distance (m)' }).first().fill('10');
        await page.getByRole('spinbutton', { name: 'Bearing (°)' }).first().fill('90');
        const from = (await drawing(page)).nodes.find((n) => n.id === 'n3')!;
        await page.getByRole('button', { name: 'Add station' }).first().click();
        const map = await drawing(page);
        expect(map.nodes).toHaveLength(4);
        expect(map.nodes[3]!.x).toBeCloseTo(from.x + 10, 0);
        expect(map.nodes[3]!.y).toBeCloseTo(from.y, 0);
      });

      await journey.step('a line with Enter, an area cancelled and one shortened', async () => {
        await canvas.focus();
        await canvas.press('l');
        await at(0.1, 0.15);
        await at(0.4, 0.12);
        await at(0.7, 0.15);
        await expect(page.getByText(/^3 points\. Press Enter to finish/)).toBeVisible();
        await canvas.press('Backspace');
        await expect(page.getByText(/^2 points\./)).toBeVisible();
        await canvas.press('Enter');
        expect((await drawing(page)).lines).toHaveLength(1);
        await canvas.focus();
        await canvas.press('r');
        await at(0.1, 0.85);
        await at(0.3, 0.85);
        await canvas.press('Escape');
        await expect(page.getByText(/^Click the corners of the area/)).toBeVisible();
        expect((await drawing(page)).areas).toHaveLength(0);
      });

      await journey.step('the panel stays open; the map has its own details', async () => {
        await expect(page.getByRole('button', { name: 'Hide details' })).toBeHidden();
        const north = page.getByRole('spinbutton', { name: 'North (°)' });
        if (!(await north.isVisible()))
          await page.locator('aside summary', { hasText: /^Map$/ }).click();
        await page.getByRole('spinbutton', { name: 'North (°)' }).fill('15');
        await page.getByRole('spinbutton', { name: 'North (°)' }).press('Tab');
        await page.getByRole('textbox', { name: 'Title' }).fill(`Cave ${u}`);
        await page.getByRole('textbox', { name: 'Title' }).press('Tab');
        const map = await drawing(page);
        expect(map).toMatchObject({ title: `Cave ${u}`, north: 15 });
      });

      await journey.step('the JSON box: a broken text, then a changed map', async () => {
        await page.getByRole('button', { name: 'JSON', exact: true }).click();
        const box = page.locator('.json textarea');
        const map = JSON.parse(await box.inputValue()) as Drawing;
        await box.fill('{"nodes": [');
        await page.getByRole('button', { name: 'Apply JSON' }).click();
        await expect(page.locator('.json').getByRole('alert')).toContainText(/JSON/);
        await journey.look('broken JSON');
        map.nodes[1]!.depth = 12.5;
        await box.fill(JSON.stringify(map));
        await page.getByRole('button', { name: 'Apply JSON' }).click();
        await expect(box).toHaveCount(0);
        expect((await drawing(page)).nodes[1]!.depth).toBe(12.5);
      });

      await journey.step('Clear empties the map, and Undo brings everything back', async () => {
        await page.getByRole('button', { name: 'Clear', exact: true }).click();
        expect((await drawing(page)).nodes).toHaveLength(0);
        await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
        expect((await drawing(page)).nodes).toHaveLength(4);
      });

      await journey.step('save the new revision', async () => {
        await note.fill(`Second sump ${u}`);
        const before = pushedHead();
        await saveMap.click();
        await expect(toast(page, 'Map saved')).toBeVisible();
        await expectPushed(before, `Update map ${mapId}: Second sump ${u}`);
        expect(storedText(`maps/drawn/${mapId}.json`)).toContain(`Second sump ${u}`);
      });

      const tools = page.getByRole('radiogroup', { name: 'Annotation tool' });
      const routeNode = (id: string) => page.locator(`g[data-hit="node"][data-id="${id}"]`);
      await journey.step('draw the route of the dive', async () => {
        await page.goto(`/admin/dives/${number}`);
        await page.locator('summary', { hasText: 'On the map' }).click();
        await expect(tools.getByRole('radio', { name: 'Route' })).toBeChecked();
        await routeNode('n3').click();
        await expect(page.getByText(/Route ends at/)).toBeVisible();
        await page.getByRole('button', { name: /^(Back: undo the last step|Undo)$/ }).click();
        await expect(page.getByText(/Route ends at/)).toHaveCount(0);
        await routeNode('n3').click();
        await page.getByRole('button', { name: 'Turned here' }).click();
        await expect(page.getByText(/turned at/).first()).toBeVisible();
      });

      await journey.step('a note pin and what happened', async () => {
        await tools.getByRole('radio', { name: 'Note pin' }).click();
        const drawingArea = page.locator('svg[role="application"]').first();
        await drawingArea.scrollIntoViewIfNeeded();
        const box = (await drawingArea.boundingBox())!;
        await page.mouse.click(box.x + box.width * 0.25, box.y + box.height * 0.25);
        await page.getByRole('textbox', { name: 'Note 1' }).fill(`Silt here ${u}`);
        await page.getByRole('textbox', { name: 'What happened' }).fill(`Turned on thirds ${u}`);
        await journey.look('route with a pin');
      });

      await journey.step('the full-screen editor keeps the route', async () => {
        await page.getByRole('button', { name: 'Expand' }).click();
        const full = page.getByRole('dialog', { name: 'Route on the map' });
        await expect(full).toBeVisible();
        await journey.look('route full screen');
        await full.getByRole('button', { name: 'Close the drawing' }).click();
        await expect(full).toBeHidden();
        await expect(page.getByRole('textbox', { name: 'What happened' })).toHaveValue(
          `Turned on thirds ${u}`,
        );
      });

      await journey.step('save the route with Ctrl+S and see it in public', async () => {
        const before = pushedHead();
        await page.waitForLoadState('networkidle');
        await page.keyboard.press('Control+s');
        await expect(page.getByText(/^Saved \d\d:\d\d$/)).toBeVisible();
        await expectPushed(before, `Update dive #${number}`);
        const annotation = stored(diveFile(number)).map_annotation as {
          map_id: string;
          route: { from: string; to: string }[];
          pins: unknown[];
        };
        expect(annotation.map_id).toBe(mapId);
        expect(annotation.route.at(-1)).toMatchObject({ to: 'n3' });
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
    await device.signIn();
    await page.goto('/admin/sites/nld-vinkeveen/maps');
    await page.getByRole('button', { name: 'Blank site map' }).click();
    const canvas = page.getByRole('group', { name: 'Drawing canvas' });
    const picture = canvas.locator('svg image');
    await journey.step('draw the locator map', async () => {
      await expect(canvas).toBeVisible();
      const part = page.locator('details', { hasText: 'Trace over' }).last();
      if (!(await part.evaluate((el: HTMLDetailsElement) => el.open)))
        await part.locator('summary').click();
      await page.getByRole('button', { name: 'Trace over the locator map' }).click();
      await expect(page.getByRole('button', { name: 'Re-render the locator map' })).toBeVisible({
        timeout: 30_000,
      });
      await expect(picture).toHaveCount(1);
      expect(await picture.getAttribute('href')).toMatch(/^(data|blob):/);
      await journey.look('traced over the locator map');
    });
    await journey.step('hide it and show it', async () => {
      const show = page.getByRole('checkbox', { name: 'show' }).first();
      await show.uncheck();
      await expect(picture).toHaveCount(0);
      await show.check();
      await expect(picture).toHaveCount(1);
    });
    await journey.step('nothing of it is in the map', async () => {
      expect(JSON.stringify(await drawing(page))).not.toMatch(/data:|blob:/);
    });
  },
);
