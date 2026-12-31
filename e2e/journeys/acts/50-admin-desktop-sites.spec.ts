import type { Page } from '@playwright/test';
import { editorOf } from '../support/editor.ts';
import { expect, test } from '../support/journey.ts';
import { SITE_URL } from '../support/paths.ts';
import {
  api,
  dialog,
  diveFile,
  expectPushed,
  isStored,
  pushedHead,
  remove,
  stored,
  storedText,
  toast,
  unique,
} from './files/admin.ts';
import { picture } from './files/imports.ts';

/** J05-4: correct a logged dive and work on a site of the log, with its place and photos. */

const HERE = { latitude: 45.2345, longitude: 1.3456 };
test.use({ chromeOptions: { permissions: ['geolocation'], geolocation: HERE } });

async function choose(page: Page, name: string, text: string, option: string | RegExp) {
  await page.getByRole('combobox', { name }).fill(text);
  await page.getByRole('option', { name: option }).click();
}

test(
  'correct a dive from the public site and edit a site with its place, photos and maps tab',
  {
    tag: ['@05-3.2', '@05-3.3', '@05-3.9', '@05-5.3', '@05-5.4', '@skip:ios'],
  },
  async ({ device, journey }, testInfo) => {
    const { page } = device;
    if (device.lane === 'chrome') page.setDefaultTimeout(15_000);
    await device.signIn();
    const u = unique();
    const siteId = `fra-journey-pit-${u}`;
    const name = `Journey pit ${u}`;
    const file = `sites/${siteId}.md`;
    let number = 0;
    const save = page.getByRole('button', { name: 'Save', exact: true });
    const tab = (text: RegExp) => page.getByRole('tab', { name: text });
    const text = (label: string) => page.getByRole('textbox', { name: label, exact: true });

    try {
      await api('POST', '/admin/sites', {
        site_id: siteId,
        name,
        country: 'FRA',
        type: 'quarry',
        water: 'fresh',
        lat: 45.1,
        lon: 1.2,
      });
      number = (await api<{ number: number }>('GET', '/admin/dives/next-number')).number;
      await api('POST', '/admin/dives', {
        number,
        date: '1999-05-05',
        duration_min: 35,
        max_depth_m: 17,
        site_id: 'fra-ressel',
      });

      await journey.step('"Draw on the map" on the public page opens the editor', async () => {
        await page.goto(`/dive/${number}`);
        await page.getByRole('link', { name: 'Draw on the map', exact: true }).first().click();
        await expect(page).toHaveURL(new RegExp(`/admin/dives/${number}/map$`));
        const editor = editorOf(page, 'Overlay editor');
        await expect(editor.frame).toBeVisible();
        await journey.look('the overlay editor from the public page');
        await editor.button('Close').click();
        await expect(page).toHaveURL(new RegExp(`/dive/${number}$`));
      });

      await journey.step('the address of the map section shows that section', async () => {
        await page.goto('about:blank');
        await page.goto(`/admin/dives/${number}#map`);
        await expect(
          page.getByRole('button', { name: 'Draw on the map', exact: true }),
        ).toBeVisible();
      });

      await journey.step('another site drops the map; save the correction', async () => {
        await page.getByRole('button', { name: 'Clear', exact: true }).first().click();
        await choose(page, 'Site', name, new RegExp(name));
        await expect(page.getByText(`No drawn map for ${name} yet.`)).toBeVisible();
        await page.locator('#dl-dive-max_depth_m').fill('18.5');
        const before = pushedHead();
        await save.click();
        await expect(page.getByText(/^Saved \d\d:\d\d$/)).toBeVisible();
        await expectPushed(before, `Update dive #${number}`);
        expect(stored(diveFile(number))).toMatchObject({ site: siteId, max_depth_m: 18.5 });
        await page.goto(`/admin/dives/${number}`);
        await expect(page.locator('#dl-dive-max_depth_m')).toHaveValue('18.5');
      });

      await journey.step('another number renames the dive', async () => {
        const next = (await api<{ number: number }>('GET', '/admin/dives/next-number')).number;
        await page.locator('#dl-dive-number').fill(String(next));
        const before = pushedHead();
        await save.click();
        await expect(page).toHaveURL(new RegExp(`/admin/dives/${next}$`));
        await expectPushed(before, `Update dive #${next}`);
        expect(isStored(diveFile(number))).toBe(false);
        expect(stored(diveFile(next))).toMatchObject({ site: siteId });
        number = next;
      });

      await journey.step('open the site from the sites list', async () => {
        await page.goto('/admin/sites');
        await page.getByLabel('Search', { exact: true }).fill(u);
        await page.getByRole('link', { name, exact: true }).click();
        await expect(page.getByRole('heading', { level: 1 })).toContainText(name);
        for (const label of [/^Details/, /^Location/, /^Maps/, /^Photos/, /^Dives \(1\)/])
          await expect(tab(label)).toBeVisible();
        await expect(page.getByText('All saved')).toBeVisible();
        await journey.look('site details');
      });

      await journey.step('a name is needed, and leaving unsaved asks', async () => {
        await text('Name').fill('');
        await save.click();
        await expect(page.getByText('A site needs a name.')).toBeVisible();
        await text('Name').fill(name);
        await text('Summary').fill(`Clear water ${u}`);
        await expect(page.getByText('Unsaved changes')).toBeVisible();
        await page
          .getByRole('navigation', { name: 'Admin sections' })
          .getByRole('link', { name: 'Trips' })
          .click();
        const question = dialog(page, 'Leave with unsaved changes to the site?');
        await question.getByRole('button', { name: 'Stay' }).click();
        await expect(text('Summary')).toHaveValue(`Clear water ${u}`);
      });

      await journey.step('details and location save together, with the note', async () => {
        await tab(/^Location/).click();
        await expect(page).toHaveURL(/#location$/);
        const coordinates = page.getByRole('textbox', { name: 'Coordinates', exact: true });
        await coordinates.fill('not a place');
        await page.getByRole('button', { name: 'Set', exact: true }).first().click();
        await expect(page.getByText(/Not a position I can read/)).toBeVisible();
        await coordinates.fill('45.11, 1.21');
        await page.getByRole('button', { name: 'Set', exact: true }).first().click();
        await page.getByLabel('Show location').selectOption('region_only');
        await expect(page.getByRole('link', { name: /Check on OpenStreetMap/ })).toHaveAttribute(
          'href',
          /openstreetmap\.org.*45\.11/,
        );
        const entry = page.getByRole('textbox', { name: 'Entry point coordinates' });
        await entry.fill('45.111, 1.211');
        await page.getByRole('button', { name: 'Set', exact: true }).nth(1).click();
        await text('Getting in').fill('Stairs by the car park');
        await journey.look('site location');
        await page.getByRole('textbox', { name: 'What changed' }).fill(`Pin moved ${u}`);
        const before = pushedHead();
        await save.click();
        await expect(toast(page, `${name} saved`)).toBeVisible();
        await expectPushed(before, `Update site ${siteId}: Pin moved ${u}`);
        expect(stored(file)).toMatchObject({
          lat: 45.11,
          lon: 1.21,
          summary: `Clear water ${u}`,
          location_visibility: 'region_only',
          access: { lat: 45.111, lon: 1.211, note: 'Stairs by the car park' },
        });
        expect(storedText(file)).toContain(`Pin moved ${u}`);
      });

      await journey.step('visitors do not get a hidden position', async () => {
        const page_ = await (await fetch(`${SITE_URL}/dive/sites/${siteId}`)).text();
        expect(page_).not.toContain('45.111');
      });

      await journey.step('remove the entry point', async () => {
        await page.getByRole('button', { name: 'Remove entry point' }).click();
        const before = pushedHead();
        await save.click();
        await expectPushed(before, new RegExp(`^Update site ${siteId}`));
        expect(stored(file).access ?? null).toBeNull();
      });

      await journey.step('a photo with its licence', async () => {
        await tab(/^Photos/).click();
        const files = page.locator('section.attachments');
        const before = pushedHead();
        await device.upload(files.getByLabel('Choose files'), [
          picture(testInfo.outputPath(`pit-${u}.png`)),
        ]);
        await expect(files.locator('li.row')).toHaveCount(1);
        await expectPushed(before, `Attach photo to site ${siteId}`);
        const licence = files.getByRole('combobox', { name: 'Licence' });
        await licence.selectOption('CC-BY-4.0');
        await expect.poll(() => storedText(file)).toContain('CC-BY-4.0');
        for (const [label, value] of [
          ['Author', `Journey ${u}`],
          ['Source URL', 'https://example.org/pit'],
        ] as const) {
          const box = files.getByRole('textbox', { name: new RegExp(label) });
          await box.fill(value);
          await box.press('Tab');
        }
        await expect.poll(() => storedText(file)).toContain('https://example.org/pit');
        await expect.poll(() => storedText(file)).toContain(`Journey ${u}`);
        await expect(files.getByRole('button', { name: /cover/i })).toHaveCount(0);
        await journey.look('site photos');
        await files.locator('li.row').getByRole('button', { name: 'Delete' }).click();
        await dialog(page, `Delete pit-${u}.png?`).getByRole('button', { name: 'Delete' }).click();
        await expectPushed(before, `Remove attachment from site ${siteId}`);
      });

      await journey.step('the maps tab, and leaving a new map', async () => {
        await tab(/^Maps/).click();
        await expect(page).toHaveURL(new RegExp(`/admin/sites/${siteId}/maps$`));
        await expect(page.getByRole('button', { name: 'Start from OpenStreetMap' })).toBeVisible();
        await page.getByRole('button', { name: 'Blank stick map' }).click();
        const editor = editorOf(page, 'Map editor');
        await expect(editor.status).toHaveText('New, not saved');
        await device.hand.tap(editor.at(200, 200));
        await editor.button('Close').click();
        await expect(editor.frame).toBeHidden();
        await expect(page.getByText('New map, not saved yet')).toBeVisible();
        await tab(/^Details/).click();
        await expect(text('Name')).toBeVisible();
        await tab(/^Maps/).click();
        await expect(page.getByText('Your unsaved drawing from')).toBeVisible();
        await page.getByRole('button', { name: 'Discard it' }).click();
        await dialog(page, 'Discard the new map?').getByRole('button', { name: 'Discard' }).click();
        await expect(page.getByText('New map, not saved yet')).toHaveCount(0);
        await page.goto(`/admin/sites/${siteId}/maps?draft=sitemap`);
        await expect(page.getByText('New map, not saved yet')).toBeVisible();
      });

      await journey.step('the dives tab, and no delete while a dive points here', async () => {
        await page.goto(`/admin/sites/${siteId}`);
        await expect(
          page.getByText('1 dive points at this site, so it cannot be deleted.'),
        ).toBeVisible();
        await expect(page.getByRole('button', { name: 'Delete site' })).toHaveCount(0);
        await tab(/^Dives/).click();
        await expect(page.getByRole('link', { name: 'Log a dive here' })).toHaveAttribute(
          'href',
          `/admin/dives/new?site=${siteId}`,
        );
        await expect(page.getByRole('link', { name: new RegExp(`${number}`) })).toBeVisible();
      });

      await journey.step('without its dive the site can be deleted', async () => {
        await remove(`/admin/dives/${number}`);
        await page.goto(`/admin/sites/${siteId}`);
        await page.getByRole('button', { name: 'Delete site' }).click();
        const question = dialog(page, `Delete ${name}?`);
        await expect(question).toContainText('This cannot be undone.');
        const before = pushedHead();
        await question.getByRole('button', { name: 'Delete' }).click();
        await expect(toast(page, `${name} deleted`)).toBeVisible();
        await expect(page).toHaveURL(`${SITE_URL}/admin/sites`);
        await expectPushed(before, `Delete site ${siteId}`);
        expect(isStored(file)).toBe(false);
      });
    } finally {
      await remove(`/admin/dives/${number}`, `/admin/sites/${siteId}`);
    }
  },
);

test(
  '"Use my location" places the pin where the device is',
  { tag: ['@05-5.1', '@05-5.4', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    page.setDefaultTimeout(15_000);
    await device.signIn();

    await journey.step('a new site, with the permission granted', async () => {
      const answer = await page.goto('/admin/sites/new');
      journey.expectErrors(/permissions policy|Permissions-Policy/i);
      await page.getByRole('button', { name: 'Use my location' }).click();
      const refused = page.getByText(/Location access was refused|Could not get the device/);
      const coordinates = page.getByRole('textbox', { name: 'Coordinates', exact: true });
      await expect(async () => {
        expect((await refused.isVisible()) || (await coordinates.inputValue()) !== '').toBe(true);
      }).toPass({ timeout: 10_000 });
      await journey.look('after use my location');
      expect(
        await coordinates.inputValue(),
        `the granted position; the page was served with Permissions-Policy "${answer!.headers()['permissions-policy']}"`,
      ).toContain('45.2345');
    });
  },
);
