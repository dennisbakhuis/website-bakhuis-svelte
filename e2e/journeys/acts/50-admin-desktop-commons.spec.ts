import { expect, test } from '../support/journey.ts';
import { ADOPTABLE } from '../support/fixtures.ts';
import {
  diveFile,
  isStored,
  pushedHead,
  pushedSince,
  remove,
  stored,
  toast,
  unique,
} from './files/admin.ts';

/** 05-5.2: find a commons site nobody has dived and take it into the log. */

test.use({
  chromeOptions: {
    permissions: ['geolocation'],
    geolocation: { latitude: 44.56, longitude: 1.79 },
  },
});

test(
  'search the commons, adopt a site and dive it',
  { tag: ['@05-5.2', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    page.setDefaultTimeout(15_000);
    await device.signIn();
    const u = unique();
    const search = page.getByRole('searchbox', { name: 'Search the commons' });
    const none = page.getByText('No commons site matches that is not in your log yet.');
    let number = 0;

    try {
      await journey.step('search from the new-site page', async () => {
        await page.goto('/admin/sites/new');
        await page.locator('summary', { hasText: 'Search the commons by name instead' }).click();
        await search.fill(`nothing-${u}`);
        await expect(none).toBeVisible();
        await search.fill('Ressel');
        await expect(page.getByText(/^Already in your log: .*Ressel/)).toBeVisible();
        await search.fill(ADOPTABLE.name);
        const hit = page.locator('.commons-search li').filter({ hasText: ADOPTABLE.name });
        await expect(hit).toContainText('FRA');
        await journey.look('commons search');
      });

      await journey.step('adopting only opens the record', async () => {
        const before = pushedHead();
        await page.getByRole('button', { name: 'Use this site' }).click();
        await expect(page).toHaveURL(new RegExp(`/admin/sites/${ADOPTABLE.id}$`));
        await expect(page.getByText('This site comes from the shared commons.')).toBeVisible();
        await page.waitForTimeout(1_000);
        expect(pushedSince(before).filter((line) => line.includes(ADOPTABLE.id))).toEqual([]);
        expect(isStored(`sites/${ADOPTABLE.id}.md`)).toBe(false);
      });

      await journey.step('"From the commons" under the site box of a dive', async () => {
        await page.goto('/admin/dives/new?date=1999-04-04');
        await page.getByRole('combobox', { name: 'Site' }).click();
        await page.getByRole('button', { name: 'From the commons' }).click();
        await search.fill(ADOPTABLE.name);
        await page.getByRole('button', { name: 'Use this site' }).click();
        await expect(toast(page, `${ADOPTABLE.name} from the commons`)).toBeVisible();
        await expect(page.getByRole('combobox', { name: 'Site' })).toHaveValue(ADOPTABLE.name);
        await page.locator('#dl-dive-duration_min').fill('30');
        await page.locator('#dl-dive-max_depth_m').fill('9');
        number = Number(await page.locator('#dl-dive-number').inputValue());
        await page.getByRole('button', { name: 'Save', exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`/admin/dives/${number}$`));
        expect(stored(diveFile(number)).site).toBe(ADOPTABLE.id);
        expect(isStored(`sites/${ADOPTABLE.id}.md`)).toBe(false);
      });

      await journey.step('now it is in the log', async () => {
        await page.goto('/admin/sites/new');
        const toggle = page.locator('summary', { hasText: 'Search the commons by name instead' });
        await page.waitForTimeout(800);
        if (!(await search.isVisible())) await toggle.click();
        await search.fill(ADOPTABLE.name);
        await expect(page.getByText(`Already in your log: ${ADOPTABLE.name}`)).toBeVisible();
        await expect(none).toBeVisible();
      });

      await journey.step('"Near me" searches around the device', async () => {
        await remove(`/admin/dives/${number}`);
        journey.expectErrors(/permissions policy|Permissions-Policy/i);
        await page.goto('/admin/sites/new');
        const toggle = page.locator('summary', { hasText: 'Search the commons by name instead' });
        await page.waitForTimeout(800);
        if (!(await search.isVisible())) await toggle.click();
        const nearMe = page.getByRole('button', { name: 'Near me' });
        await nearMe.click();
        const refused = page.getByText('Location access was refused; search by name instead.');
        const within = page.getByRole('checkbox', { name: 'within 25 km of your location' });
        await expect(refused.or(within)).toBeVisible();
        await journey.look('near me');
        await expect(within, '"Near me" with the permission granted').toBeVisible({
          timeout: 1_000,
        });
      });
    } finally {
      await remove(`/admin/dives/${number}`, `/admin/sites/${ADOPTABLE.id}`);
    }
  },
);
