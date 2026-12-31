import { SITE_URL } from '../support/paths.ts';
import { expect, test } from '../support/journey.ts';

/** The gate of every lane: when this fails, nothing else starts. Its mail part is mail-check.ts. */

test(
  'the public site, the map tiles and the admin work',
  { tag: ['@smoke'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signedOut();

    await journey.step('front page', async () => {
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await journey.look('front page');
    });

    await journey.step('a dive with its profile', async () => {
      await page.goto('/dive/674');
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Slijk-Ewijk');
      await journey.look('dive 674');
    });

    await journey.step('the map tiles', async () => {
      await page.goto('/dive/sites/fra-cabouy');
      const tile = await fetch(`${SITE_URL}/media/tiles/fra-cabouy.pmtiles`, {
        headers: { range: 'bytes=0-6' },
      });
      expect(await tile.text()).toBe('PMTiles');
      await journey.look('site with maps');
    });

    await journey.step('the versions the stack was built from', async () => {
      const version = await fetch(`${SITE_URL}/api/v1/version`);
      expect(version.status).toBe(200);
    });

    await journey.step('the admin opens with the mailed session', async () => {
      await device.signIn();
      await page.goto('/admin');
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Dives');
      await journey.look('admin dives');
    });
  },
);
