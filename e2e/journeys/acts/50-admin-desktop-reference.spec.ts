import { expect, test } from '../support/journey.ts';
import { SITE_URL } from '../support/paths.ts';
import {
  api,
  dialog,
  expectPushed,
  isStored,
  pushedHead,
  remove,
  stored,
  storedText,
  toast,
  unique,
} from './files/admin.ts';
import { picture, textFile } from './files/imports.ts';

/** J05-5: the people, gear, regions and trips the dives point at. */

test(
  'keep people, gear, regions and trips in order',
  {
    tag: ['@05-6.1', '@05-6.2', '@05-6.3', '@05-6.4', '@skip:ios', '@skip:safari'],
  },
  async ({ device, journey }, testInfo) => {
    const { page } = device;
    page.setDefaultTimeout(15_000);
    await device.signIn();
    const u = unique();
    const person = `nika${u}_journey`;
    const region = `journey-reef-${u}`;
    const trip = `journey-week-${u}`;
    const item = `journey-reel-${u}`;
    const setupId = `journey-kit-${u}`;
    const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
    const box = (name: string) => page.getByRole('textbox', { name, exact: true });
    const committed = async (message: string | RegExp, act: () => Promise<unknown>) => {
      const before = pushedHead();
      await page.waitForLoadState('networkidle');
      await act();
      await expectPushed(before, message);
    };

    try {
      await journey.step('add a person', async () => {
        await page.goto('/admin/people');
        await button('+ New person').click();
        await box('First name').fill(`Nika${u}`);
        await box('Last name (private)').fill('Journey');
        await page.getByLabel('E-mail (private)').fill('not-an-address');
        await button('Add').click();
        await expect(page).toHaveURL(/\/admin\/people\/new/);
        await page.getByLabel('E-mail (private)').fill(`nika-${u}@example.org`);
        await box('Notes (private)').fill('Likes wrecks');
        await committed(`Add person ${person}`, () => button('Add').click());
        await expect(toast(page, `Nika${u} added`)).toBeVisible();
        await expect(page).toHaveURL(new RegExp(`/admin/people/${person}$`));
        expect(stored(`people/${person}.md`)).toMatchObject({ first_name: `Nika${u}` });
      });

      await journey.step('a second person of the same name is refused', async () => {
        journey.expectErrors(/409/);
        await page.goto('/admin/people/new');
        await box('First name').fill(`Nika${u}`);
        await box('Last name (private)').fill('Journey');
        await button('Add').click();
        await expect(page.getByText(`Person ${person} already exists`)).toBeVisible();
      });

      await journey.step('edit, hide the name and set an avatar', async () => {
        await page.goto(`/admin/people/${person}`);
        await box('Alias (shown instead of first name)').fill(`Fin${u}`);
        await box('Other / former names (comma separated)').fill('Nikki, Nik');
        await committed(`Update person ${person}`, () => button('Save').click());
        await expect(toast(page, `Nika${u} saved`)).toBeVisible();
        expect(stored(`people/${person}.md`)).toMatchObject({
          alias: `Fin${u}`,
          aliases: ['Nikki', 'Nik'],
        });
        journey.expectErrors(/400/);
        const file = page.locator('input[type=file]');
        await device.upload(file, [textFile(testInfo.outputPath('empty.png'), '')]);
        await expect(page.getByText(/Empty file|Upload failed/).first()).toBeVisible();
        await committed(`Set avatar for ${person}`, () =>
          device.upload(file, [picture(testInfo.outputPath(`avatar-${u}.png`))]),
        );
        await expect(toast(page, 'Avatar updated')).toBeVisible();
        await journey.look('person');
      });

      await journey.step('only a person on no dive can be deleted', async () => {
        await page.goto('/admin/people/evelien');
        await expect(button(/^Named on \d+ dives$/)).toBeDisabled();
        await page.goto(`/admin/people/${person}`);
        await expect(page.getByText('Not named on any dive — safe to delete.')).toBeVisible();
        await button('Delete').click();
        await committed(`Delete person ${person}`, () =>
          page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click(),
        );
        expect(isStored(`people/${person}.md`)).toBe(false);
      });

      const items = page.locator('section').filter({
        has: page.getByRole('heading', { name: 'Items', exact: true }),
      });
      const setups = page.locator('section').filter({
        has: page.getByRole('heading', { name: 'Setups', exact: true }),
      });
      const itemName = `Journey reel ${u}`;
      const setupName = `Journey kit ${u}`;
      const itemRow = items.locator('li').filter({ hasText: itemName });
      const setupRow = setups.locator('li').filter({ hasText: setupName });

      await journey.step('a gear item with a photo', async () => {
        await page.goto('/admin/gear');
        await items.getByLabel('Name').fill(itemName);
        await items.getByLabel('Brand').fill('Acme');
        await items.getByLabel('Acquired').fill('1999-01-02');
        await committed(`Add gear item ${item}`, () =>
          items.getByRole('button', { name: 'Create item' }).click(),
        );
        await expect(toast(page, `${itemName} saved`)).toBeVisible();
        await expect(items.getByLabel('Name')).toHaveValue('');
        await committed(`Set photo for gear item ${item}`, () =>
          device.upload(itemRow.locator('input[type=file]'), [
            picture(testInfo.outputPath(`reel-${u}.png`)),
          ]),
        );
        journey.expectErrors(/400|Empty file|Uncaught|AdminApiError/);
        await device.upload(itemRow.locator('input[type=file]'), [
          textFile(testInfo.outputPath('nothing.png'), ''),
        ]);
        await page.waitForTimeout(1_500);
        if (!(await page.getByText(/Empty file|upload failed/i).count()))
          journey.note({
            severity: 'polish',
            category: 'functional',
            title: 'A refused gear photo shows nothing',
            detail: 'an empty file is chosen as the photo of an item; no message appears',
          });
      });

      await journey.step('half-typed forms are asked about before an edit', async () => {
        await items.getByLabel('Name').fill('Half typed');
        await itemRow.getByRole('button', { name: 'Edit' }).click();
        const question = dialog(page, 'Discard the item you were typing?');
        await question.getByRole('button', { name: 'Discard' }).click();
        await expect(items.getByLabel('Name')).toHaveValue(itemName);
        await items.getByLabel('Model').fill('R2');
        await committed(`Update gear item ${item}`, () =>
          items.getByRole('button', { name: 'Save item' }).click(),
        );
      });

      await journey.step('a gear setup, and its slug is taken once', async () => {
        await setups.getByLabel('Name', { exact: true }).fill(setupName);
        await setups.getByLabel('Suit').fill('Journey wetsuit');
        await setups.getByRole('button', { name: itemName }).click();
        await setups.getByRole('button', { name: '+ Tank' }).click();
        await setups.getByLabel('Cylinder').fill('S80');
        await committed(`Add gear setup ${setupId}`, () =>
          setups.getByRole('button', { name: 'Create setup' }).click(),
        );
        await expect(toast(page, `${setupName} saved`)).toBeVisible();
        journey.expectErrors(/409/);
        await setups.getByLabel('Name', { exact: true }).fill(setupName);
        await setups.getByRole('button', { name: 'Create setup' }).click();
        await expect(page.getByRole('alert').getByText('Setup slug already in use')).toBeVisible();
        await setupRow.getByRole('button', { name: 'Edit' }).click();
        await dialog(page, 'Discard the setup you were typing?')
          .getByRole('button', { name: 'Discard' })
          .click();
        await setups.getByLabel('Description').fill('For the journey');
        await committed(`Update gear setup ${setupId}`, () =>
          setups.getByRole('button', { name: 'Save setup' }).click(),
        );
        await journey.look('gear');
      });

      await journey.step('a delete that fails, then delete both', async () => {
        journey.expectErrors(/ERR_INTERNET_DISCONNECTED|Failed to fetch|Failed to load resource/);
        await device.offline(true);
        await setupRow.getByRole('button', { name: 'Delete' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
        await page.waitForTimeout(1_500);
        if (!(await page.getByText(/failed|could not/i).count()))
          journey.note({
            severity: 'polish',
            category: 'functional',
            title: 'A failed delete on the gear page shows nothing',
            detail: 'offline, "Delete" on a setup: the dialog closes, the row stays, no message',
          });
        await device.offline(false);
        await setupRow.getByRole('button', { name: 'Delete' }).click();
        await committed(`Delete gear setup ${setupId}`, () =>
          dialog(page, `Delete setup ${setupName}?`)
            .getByRole('button', { name: 'Delete' })
            .click(),
        );
        await itemRow.getByRole('button', { name: 'Delete' }).click();
        await committed(`Delete gear item ${item}`, () =>
          dialog(page, `Delete ${itemName}?`).getByRole('button', { name: 'Delete' }).click(),
        );
        await expect(itemRow).toHaveCount(0);
      });

      const regionName = `Journey reef ${u}`;
      await journey.step('a region: create, change, duplicate, delete', async () => {
        await page.goto('/admin/sites');
        await page.getByRole('link', { name: 'Regions', exact: true }).click();
        await page.getByRole('link', { name: '+ New region' }).click();
        await box('Name').fill(regionName);
        await box('Waters (comma separated)').fill('Sea of journeys');
        await committed(`Add region ${region}`, () => button('Create').click());
        await expect(toast(page, `${regionName} created`)).toBeVisible();
        journey.expectErrors(/409/);
        await page.goto('/admin/sites');
        await page.getByRole('link', { name: 'Regions', exact: true }).click();
        await page.getByRole('link', { name: '+ New region' }).click();
        await box('Name').fill(regionName);
        await button('Create').click();
        await expect(page.getByText('Region id already in use')).toBeVisible();
        await page.goto('/admin/sites');
        await page.getByRole('link', { name: 'Regions', exact: true }).click();
        await page.getByRole('link', { name: regionName, exact: true }).click();
        await box('Description (markdown)').fill('Made by a journey.');
        await committed(`Update region ${region}`, () => button('Save').click());
        await expect(toast(page, `${regionName} saved`)).toBeVisible();
        await journey.look('region');
        await button('Delete region').click();
        await committed(`Delete region ${region}`, () =>
          dialog(page, `Delete the region ${regionName}?`)
            .getByRole('button', { name: 'Delete' })
            .click(),
        );
        await expect(toast(page, `${regionName} deleted`)).toBeVisible();
      });

      await journey.step('a region with sites is not deleted', async () => {
        await page
          .getByRole('link', { name: /Cenote|Riviera/i })
          .first()
          .click();
        await expect(page.getByRole('heading', { name: 'Sites in this region' })).toBeVisible();
        await expect(page.getByText(/^Refused while \d+ sites use it\.$/)).toBeVisible();
        journey.expectErrors(/409/);
        await button('Delete region').click();
        await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
        await expect(page.getByText(/Still used by \d+ sites/).first()).toBeVisible();
      });

      const tripName = `Journey week ${u}`;
      await journey.step('a trip of your own', async () => {
        await page.goto('/admin/trips');
        await expect(page.getByText('Derived trips are built automatically')).toBeVisible();
        await button('+ New trip').click();
        await box('Name').fill(tripName);
        await expect(page.getByLabel('Slug')).toHaveValue(trip);
        await page.getByLabel('Start date').fill('1999-07-01');
        await page.getByLabel('End date').fill('1999-07-08');
        await committed(`Add trip ${trip}`, () => button('Create').click());
        await expect(toast(page, `${tripName} created`)).toBeVisible();
        journey.expectErrors(/409/);
        await page.goto('/admin/trips/new');
        await box('Name').fill(tripName);
        await page.getByLabel('Start date').fill('1999-07-01');
        await page.getByLabel('End date').fill('1999-07-08');
        await button('Create').click();
        await expect(page.getByText('Trip slug already in use')).toBeVisible();
        await page.goto(`/admin/trips/${trip}`);
        await expect(page.getByText('custom', { exact: true })).toBeVisible();
        await box('Description (markdown)').fill('A week that never was.');
        await committed(`Update trip ${trip}`, () => button('Save').click());
        expect(storedText(`trips/${trip}.md`)).toContain('A week that never was.');
        await button('Remove override').click();
        await committed(`Delete trip ${trip}`, () =>
          dialog(page, `Remove the override for ${tripName}?`)
            .getByRole('button', { name: /Remove|Delete|Confirm|OK/ })
            .click(),
        );
        await expect(page).toHaveURL(`${SITE_URL}/admin/trips`);
        await expect(page.getByRole('link', { name: tripName, exact: true })).toHaveCount(0);
      });

      await journey.step('override a derived trip and take it back', async () => {
        const slug = 'quercy-causses-2021-09';
        const derived = (
          await api<{ slug: string; name: string; custom: boolean }[]>('GET', '/admin/trips')
        ).find((found) => found.slug === slug)!;
        expect(derived.custom).toBe(false);
        await page.goto(`/admin/trips/${slug}`);
        await box('Name').fill(`Quercy ${u}`);
        await committed(new RegExp(`(Add|Update) trip ${slug}`), () => button('Save').click());
        await expect(page.getByText('custom', { exact: true })).toBeVisible();
        await journey.look('overridden trip');
        await button('Remove override').click();
        await committed(`Delete trip ${slug}`, () =>
          page
            .getByRole('dialog')
            .getByRole('button', { name: /Remove|Delete|Confirm|OK/ })
            .click(),
        );
        await expect(page.getByRole('link', { name: derived.name, exact: true })).toBeVisible();
        expect(isStored(`trips/${slug}.md`)).toBe(false);
      });

      await journey.step('a region with a country can be saved', async () => {
        await page.goto('/admin/sites');
        await page.getByRole('link', { name: 'Regions', exact: true }).click();
        await page.getByRole('link', { name: '+ New region' }).click();
        await box('Name').fill(regionName);
        const country = box('Country (ISO3)');
        await country.fill('MEX');
        await button('Create').click();
        const state = await country
          .evaluate((input: HTMLInputElement) => ({
            pattern: input.pattern,
            valid: input.validity.valid,
          }))
          .catch(() => ({ pattern: '', valid: true }));
        expect(state, 'the browser accepts a three-letter country').toMatchObject({ valid: true });
        await expect(toast(page, `${regionName} created`)).toBeVisible();
      });
    } finally {
      await remove(
        `/admin/people/${person}`,
        `/admin/regions/${region}`,
        `/admin/trips/${trip}`,
        `/admin/gear/setups/${setupId}`,
        `/admin/gear/items/${item}`,
      );
    }
  },
);
