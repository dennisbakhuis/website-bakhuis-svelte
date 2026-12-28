import type { Page } from '@playwright/test';
import { expect, test } from '../support/journey.ts';
import {
  api,
  dialog,
  diveFile,
  expectPushed,
  isStored,
  pushedHead,
  remove,
  stored,
  toast,
  unique,
} from './files/admin.ts';
import { picture, textFile } from './files/imports.ts';
import { SITE_URL } from '../support/paths.ts';

/** J05-3: log a dive by hand with a new site, lose nothing on the way, and delete it again. */

const field = (page: Page, name: string) => page.locator(`#dl-dive-${name}`);

test(
  'log a dive by hand with a new site, guard the unsaved form and delete it again',
  { tag: ['@05-3.1', '@05-3.3', '@05-3.4', '@05-3.8', '@05-5.1', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }, testInfo) => {
    const { page } = device;
    page.setDefaultTimeout(15_000);
    await device.signIn();
    const u = unique();
    const siteName = `Trou Journey ${u}`;
    const tripName = `Journey trip ${u}`;
    const buddy = `Loic${u}`;
    const day = String(1 + Math.floor(Math.random() * 27)).padStart(2, '0');
    const date = `1999-02-${day}`;
    const dives: number[] = [];
    let siteId = '';
    const save = page.getByRole('button', { name: 'Save', exact: true });
    const unsaved = page.getByText('● Unsaved changes');
    const bar = page.getByRole('link', { name: '+ New dive' });
    let number = 0;

    try {
      await journey.step('a new dive from the bar', async () => {
        await page.goto('/admin');
        await bar.click();
        await expect(page).toHaveURL(/\/admin\/dives\/new/);
        const next = await api<{ number: number }>('GET', '/admin/dives/next-number');
        number = next.number;
        await expect(field(page, 'number')).toHaveValue(String(number));
        await expect(field(page, 'date')).toHaveValue(/^\d{4}-\d\d-\d\d$/);
        await journey.look('new dive');
      });

      await journey.step('saving an empty form says what is missing', async () => {
        await field(page, 'date').fill('');
        await save.click();
        for (const message of [
          'Pick the date of the dive',
          'Enter how long the dive took',
          'Enter the maximum depth',
        ])
          await expect(page.getByText(message).first()).toBeVisible();
        await expect(field(page, 'date')).toBeFocused();
        await field(page, 'date').fill(date);
        await field(page, 'number').fill('0');
        await field(page, 'time_in').fill('11:00');
        await field(page, 'time_out').fill('10:00');
        await field(page, 'duration_min').fill('0');
        await field(page, 'max_depth_m').fill('-1');
        await save.click();
        for (const message of [
          'Give the dive a number of 1 or more',
          'A dive takes at least a minute',
          'Depth cannot be negative',
          'Time out is before time in',
        ])
          await expect(page.getByText(message).first()).toBeVisible();
        await journey.look('validation errors');
        await field(page, 'number').fill(String(number));
        await field(page, 'time_in').fill('10:00');
        await field(page, 'time_out').fill('10:45');
        await page.getByRole('button', { name: 'Use 45 from times' }).click();
        await expect(field(page, 'duration_min')).toHaveValue('45');
        await expect(page.getByText('from time in and out')).toBeVisible();
        await field(page, 'duration_min').fill('50');
        await expect
          .soft(field(page, 'duration_min'), 'a typed duration replaces the derived one')
          .toHaveValue('50', { timeout: 2_000 });
        await field(page, 'duration_min').fill('45');
        await field(page, 'max_depth_m').fill('21.5');
        await field(page, 'avg_depth_m').fill('12');
      });

      await journey.step('what the server refuses is shown under the field', async () => {
        journey.expectErrors(/status of (422|409)/);
        await field(page, 'max_depth_m').fill('900');
        await save.click();
        await expect(page.getByText('The server did not accept some fields.')).toBeVisible();
        await expect(page.getByText(/less than or equal to/).first()).toBeVisible();
        await field(page, 'max_depth_m').fill('21.5');
        await field(page, 'number').fill('674');
        await save.click();
        await expect(page.getByText('Dive #674 already exists', { exact: true })).toBeVisible();
        await field(page, 'number').fill(String(number));
      });

      await journey.step('a new site from the site box', async () => {
        // Asking whether the new id is free answers 404 when it is.
        journey.expectErrors(/404 \(Not Found\).*\/admin\/sites\//);
        await page.getByRole('combobox', { name: 'Site' }).fill(siteName);
        await page.getByRole('button', { name: /\+ New site/ }).click();
        const panel = dialog(page, 'New site');
        const create = panel.getByRole('button', { name: 'Create & use' });
        await expect(panel.getByRole('textbox', { name: 'Name' })).toHaveValue(siteName);
        // The country of the last site is suggested; here there is none yet.
        await panel.getByRole('combobox', { name: /^Country/ }).selectOption('');
        await create.click();
        await expect(
          panel.getByText('Pick the country, or place the pin and it is filled in.'),
        ).toBeVisible();
        const coordinates = panel.getByRole('textbox', { name: 'Coordinates' });
        const set = panel.getByRole('button', { name: 'Set', exact: true });
        await coordinates.fill('somewhere wet');
        await set.click();
        await expect(panel.getByText(/Not a position I can read/)).toBeVisible();
        await coordinates.fill('45.1, 1.2');
        await set.click();
        await expect(panel.getByText(/In\s+France/)).toBeVisible();
        await expect(panel.getByText('from the pin')).toBeVisible();
        await expect(panel.getByText(/already in use|· available/)).toContainText('available');
        await journey.look('new site dialog');
        const before = pushedHead();
        await create.click();
        await expect(toast(page, `${siteName} created`)).toBeVisible();
        await expect(page.getByRole('combobox', { name: 'Site' })).toHaveValue(siteName);
        siteId = `fra-trou-journey-${u}`;
        await expectPushed(before, `Add site ${siteId}`);
        expect(isStored(`sites/${siteId}.md`)).toBe(true);
      });

      await journey.step('a new buddy and a new trip', async () => {
        const before = pushedHead();
        await page.getByRole('combobox', { name: 'Buddies' }).fill(buddy);
        await page.getByRole('button', { name: `Add person “${buddy}”` }).click();
        await expect(page.getByRole('button', { name: `Remove ${buddy}` })).toBeVisible();
        await expectPushed(before, /^Add person /);
        await page.getByRole('combobox', { name: 'Trip' }).click();
        await page.getByRole('button', { name: /\+ New trip/ }).click();
        const panel = dialog(page, /Create trip/);
        await panel.getByLabel('Name').fill(tripName);
        await panel.getByLabel('Start').fill(date);
        await panel.getByLabel('End').fill(date);
        await panel.getByRole('button', { name: 'Create trip' }).click();
        await expect(toast(page, `Trip ${tripName} created`)).toBeVisible();
        await expectPushed(before, `Add trip journey-trip-${u}`);
      });

      await journey.step('gas, conditions and a queued photo', async () => {
        await page.getByRole('button', { name: '+ Tank' }).click();
        // A new tank starts as a D12; without its cylinder a filled row is refused.
        const cylinder = field(page, 'tanks-0-cylinder');
        await expect(cylinder).toHaveValue('D12');
        await cylinder.fill('');
        await save.click();
        await expect(page.getByText('Cylinder required', { exact: true })).toBeVisible();
        await expect(page).toHaveURL(/\/admin\/dives\/new/);
        await cylinder.fill('D12');
        await field(page, 'tanks-0-volume_l').fill('12');
        await page.locator('summary', { hasText: 'Conditions' }).click();
        await page.getByRole('button', { name: 'cave', exact: true }).click();
        await expect(page.getByRole('button', { name: 'cave', exact: true })).toHaveAttribute(
          'aria-pressed',
          'true',
        );
        await page.locator('summary', { hasText: 'Story' }).click();
        await page.getByRole('textbox', { name: 'Diary' }).fill(`A **bold** dive ${u}.`);
        await page.getByRole('button', { name: 'Preview' }).click();
        await expect(page.locator('strong', { hasText: 'bold' })).toBeVisible();
        await device.upload(page.locator('form input[type=file]').first(), [
          picture(testInfo.outputPath(`queued-${u}.png`)),
          textFile(testInfo.outputPath('empty.png'), ''),
        ]);
        await expect(
          page.getByText('Files chosen now are uploaded right after the first save.'),
        ).toBeVisible();
        await journey.look('filled form');
      });

      await journey.step('Enter never saves, Ctrl+S does', async () => {
        const before = pushedHead();
        await field(page, 'max_depth_m').press('Enter');
        await page.waitForTimeout(700);
        await expect(page).toHaveURL(/\/admin\/dives\/new/);
        journey.expectErrors(/status of 400/);
        await field(page, 'max_depth_m').press('Control+s');
        await expect(page).toHaveURL(new RegExp(`/admin/dives/${number}$`));
        dives.push(number);
        await expect(toast(page, 'empty.png: Empty file')).toBeVisible();
        await expectPushed(before, `Add dive #${number}`);
        await expectPushed(before, `Attach photo to dive #${number}`);
        const dive = stored(diveFile(number));
        expect(dive).toMatchObject({
          site: siteId,
          max_depth_m: 21.5,
          duration_min: 45,
          tags: ['cave'],
        });
        expect(String(dive.body)).toContain(u);
        expect(dive.media).toHaveLength(1);
      });

      await journey.step('a link away asks first; Stay keeps the form', async () => {
        await field(page, 'max_depth_m').fill('22');
        await expect(unsaved).toBeVisible();
        const sites = page
          .getByRole('navigation', { name: 'Admin sections' })
          .getByRole('link', { name: 'Sites' });
        await sites.click();
        const question = dialog(page, 'Leave without saving?');
        await expect(question).toContainText('This dive has unsaved changes');
        await question.getByRole('button', { name: 'Stay' }).click();
        await expect(field(page, 'max_depth_m')).toHaveValue('22');
        await page.goBack();
        await question.getByRole('button', { name: 'Stay' }).click();
        await expect(page).toHaveURL(new RegExp(`/admin/dives/${number}$`));
        await expect(field(page, 'max_depth_m')).toHaveValue('22');
      });

      await journey.step('a reload warns and the form comes back', async () => {
        await page.waitForTimeout(800);
        const warned = page.waitForEvent('dialog');
        const reload = page.reload();
        const warning = await warned;
        expect(warning.type()).toBe('beforeunload');
        await warning.accept();
        await reload;
        await expect(page.getByText(/Unsaved changes from .+ were restored\./)).toBeVisible();
        await expect(field(page, 'max_depth_m')).toHaveValue('22');
        await journey.look('restored');
        await page.getByRole('button', { name: 'Keep' }).click();
        await expect(unsaved).toBeVisible();
      });

      await journey.step('Leave throws the changes away', async () => {
        await page
          .getByRole('navigation', { name: 'Admin sections' })
          .getByRole('link', { name: 'Sites' })
          .click();
        await dialog(page, 'Leave without saving?').getByRole('button', { name: 'Leave' }).click();
        await expect(page).toHaveURL(/\/admin\/sites$/);
        await page.goto(`/admin/dives/${number}`);
        await expect(field(page, 'max_depth_m')).toHaveValue('21.5');
        await expect(page.getByText(/were restored/)).toHaveCount(0);
      });

      await journey.step('discard a restored change', async () => {
        await field(page, 'max_depth_m').fill('30');
        await page.waitForTimeout(800);
        page.once('dialog', (warning) => void warning.accept());
        await page.reload();
        await page.getByRole('button', { name: 'Discard them' }).click();
        await expect(field(page, 'max_depth_m')).toHaveValue('21.5');
        await expect(unsaved).toHaveCount(0);
      });

      await journey.step('the next dive: same as previous, then Save & new', async () => {
        await page.goto(`/admin/dives/new?date=${date}&site=${siteId}`);
        await expect(field(page, 'date')).toHaveValue(date);
        await expect(page.getByRole('combobox', { name: 'Site' })).toHaveValue(siteName);
        const same = page.getByRole('group', { name: 'Same as previous dive' });
        await expect(same).toContainText(`#${number}`);
        await same.getByRole('button', { name: 'Same as previous dive' }).click();
        await expect(page.getByRole('button', { name: `Remove ${buddy}` })).toBeVisible();
        await expect(field(page, 'tanks-0-volume_l')).toHaveValue('12');
        await field(page, 'duration_min').fill('30');
        await field(page, 'max_depth_m').fill('10');
        const second = Number(await field(page, 'number').inputValue());
        await page.getByRole('button', { name: 'Save & new' }).click();
        await expect(field(page, 'number')).toHaveValue(String(second + 1));
        dives.push(second);
        await expect(field(page, 'date')).toHaveValue(date);
        await expect(field(page, 'max_depth_m')).toHaveValue('');
        expect(stored(diveFile(second))).toMatchObject({ site: siteId, max_depth_m: 10 });
      });

      await journey.step('"Save as draft", and the drafts in the list', async () => {
        await page.goto(`/admin/dives/${number}`);
        await page.locator('summary', { hasText: 'Publishing' }).click();
        const published = page.getByLabel('Published as');
        await expect(published).toHaveValue('public');
        await published.selectOption('private');
        await expect(page.getByText('Counted in the statistics, but not shown')).toBeVisible();
        const before = pushedHead();
        await page.getByRole('button', { name: 'Save as draft' }).click();
        await expect(page.getByText(/^Saved \d\d:\d\d$/)).toBeVisible();
        await expectPushed(before, `Update dive #${number}`);
        expect(stored(diveFile(number)).visibility).toBe('draft');
        expect((await fetch(`${SITE_URL}/dive/${number}`)).status).toBe(404);
        await page.goto('/admin/dives?status=draft');
        await page.getByRole('checkbox', { name: 'Select every draft shown' }).check();
        await expect(page.getByRole('checkbox', { name: `Select draft #${number}` })).toBeChecked();
        await expect(
          page.getByRole('button', { name: /^Publish selected drafts \(\d+\)/ }),
        ).toBeEnabled();
        await journey.look('drafts selected');
      });

      await journey.step('delete the dives', async () => {
        for (const dive of [...dives].reverse()) {
          await page.goto(`/admin/dives/${dive}`);
          const bin = page.getByRole('button', { name: 'Delete', exact: true }).last();
          await bin.click();
          const question = dialog(page, `Delete dive #${dive}?`);
          await expect(question).toContainText('This cannot be undone here.');
          if (dive === number) {
            await question.getByRole('button', { name: 'Cancel' }).click();
            expect(isStored(diveFile(dive))).toBe(true);
            await bin.click();
          }
          const before = pushedHead();
          await question.getByRole('button', { name: 'Delete' }).click();
          await expect(toast(page, `Dive #${dive} deleted`)).toBeVisible();
          await expect(page).toHaveURL(/\/admin\/dives$/);
          await expectPushed(before, `Delete dive #${dive}`);
          expect(isStored(diveFile(dive))).toBe(false);
        }
        expect((await fetch(`${SITE_URL}/dive/${number}`)).status).toBe(404);
      });
    } finally {
      await remove(...dives.map((dive) => `/admin/dives/${dive}`));
      if (siteId) await remove(`/admin/sites/${siteId}`);
      const people = await api<{ id: string; name: string }[]>('GET', '/admin/people');
      await remove(
        ...people.filter((item) => item.name.endsWith(u)).map((item) => `/admin/people/${item.id}`),
        `/admin/trips/journey-trip-${u}`,
      );
    }
  },
);
