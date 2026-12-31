import { holdScripts } from '../support/slow.ts';
import { mailedSignInLink, sessionFromLink, sessionWorks } from '../support/device/session.ts';
import { extractLink, waitForMail, allMail } from '../support/mailpit.ts';
import { expect, test } from '../support/journey.ts';
import { OWNER, SITE_URL } from '../support/paths.ts';
import { api, dialog, unique } from './files/admin.ts';

/** J05-1: signing in, the bar, the lists and signing out. */

/** An address of its own for the server's rate limit, so this act spends nobody else's requests. */
const address = `10.51.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
test.use({ chromeOptions: { extraHTTPHeaders: { 'x-forwarded-for': address } } });

const ADMIN_404 = /404|Not Found/i;

test(
  'sign in by mailed link, look around the lists and sign out again',
  { tag: ['@05-1.1', '@05-1.2', '@05-1.3', '@05-2.1', '@05-2.2', '@skip:ios'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signedOut();
    const email = page.getByLabel('E-mail');
    const send = page.getByRole('button', { name: 'Send me a link' });
    let link = '';

    await journey.step('an admin page without a session asks to sign in', async () => {
      await page.goto('/admin/dives');
      await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fdives/);
      await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
      await journey.look('sign in');
    });

    await journey.step('ask for a link and get the mail', async () => {
      const since = new Date();
      await email.fill(OWNER);
      await send.click();
      await expect(page.getByText("If that address is the owner's, a sign-in link")).toBeVisible();
      const mail = await waitForMail({ to: OWNER, subject: 'Sign in', since });
      const minutes = /Click to sign in \(valid (\d+) minutes\):/.exec(mail.Text)?.[1];
      expect(minutes, 'the mail says how long the link works').toBeTruthy();
      await expect(page.getByText(`It is valid for ${minutes} minutes.`)).toBeVisible();
      link = extractLink(mail, /\/api\/v1\/auth\/verify\?token=/);
    });

    await journey.step('a mail scanner does not spend the link', async () => {
      const scanned = await fetch(link, { redirect: 'manual' });
      expect(scanned.status).toBe(200);
      expect(await scanned.text()).toContain('Sign in to Dive log journeys?');
    });

    await journey.step('opening the link signs in', async () => {
      await page.goto(link);
      await expect(page).toHaveURL(`${SITE_URL}/admin`);
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Dives');
      if (device.lane === 'chrome') {
        const [cookie] = await page.context().cookies();
        expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax' });
        const days = (cookie!.expires - Date.now() / 1000) / 86_400;
        expect(days).toBeGreaterThan(89);
        expect(days).toBeLessThan(91);
      }
    });

    await journey.step('the admin bar', async () => {
      const sections = page.getByRole('navigation', { name: 'Admin sections' });
      for (const name of ['Dives', 'Sites', 'People', 'Trips', 'Gear', 'Import'])
        await expect(sections.getByRole('link', { name, exact: true })).toBeVisible();
      for (const name of ['+ New dive', 'view site'])
        await expect(page.getByRole('link', { name, exact: true }).first()).toBeVisible();
      await expect(page.getByRole('button', { name: /^Repository:/ })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible();
      await journey.look('dives list');
    });

    await journey.step('the owner bar on the public pages', async () => {
      await page.goto('/dive/674');
      for (const name of ['Edit', 'Draw on the map', '+ New dive'])
        await expect(page.getByRole('link', { name, exact: true }).first()).toBeVisible();
      await page.goto('/dive/640');
      await expect(
        page.getByText('From dive computer (record #639); never logged on paper'),
      ).toBeVisible();
      await page.goto('/dive/sites/fra-ressel');
      for (const name of ['Edit site', 'Maps', '+ Log a dive here'])
        await expect(page.getByRole('link', { name, exact: true }).first()).toBeVisible();
      await page.goto('/dive');
      await expect(page.getByRole('link', { name: 'Edit dives' })).toBeVisible();
    });

    const rows = page.locator('tbody tr');
    const summary = page.locator('p[role=status]');
    const search = page.getByLabel('Search dives');

    await journey.step('search the dives', async () => {
      await page.goto('/admin');
      const { total } = await api<{ total: number }>('GET', '/admin/dives/page?q=ressel&limit=1');
      expect(total).toBeGreaterThanOrEqual(30);
      await search.fill('ressel');
      await expect(page).toHaveURL(/q=ressel/);
      await expect(summary).toHaveText(`Showing ${total} of ${total} dives`);
      await expect(rows).toHaveCount(total);
    });

    await journey.step('filter by status and sort, kept in the address', async () => {
      await page.goto('/admin');
      await page.getByRole('button', { name: 'Public', exact: true }).click();
      await expect(page).toHaveURL(/status=public/);
      const depth = page.getByRole('columnheader', { name: 'Depth' });
      await depth.getByRole('button').click();
      await expect(page).toHaveURL(/sort=depth/);
      const first = await depth.getAttribute('aria-sort');
      await depth.getByRole('button').click();
      await expect(depth).not.toHaveAttribute('aria-sort', first!);
      const address = page.url();
      const number = rows.first().getByRole('cell').nth(1);
      const shallowest = await number.innerText();
      await page.goto(address);
      await expect(number).toHaveText(shallowest);
      await expect(page.getByRole('button', { name: 'Public', exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      for (const column of ['#', 'Date', 'Time']) {
        const head = page.getByRole('columnheader', { name: column, exact: true });
        await head.getByRole('button').click();
        await expect(head).toHaveAttribute('aria-sort', /ascending|descending/);
      }
    });

    await journey.step('a hundred rows, then more', async () => {
      await page.goto('/admin');
      await expect(rows).toHaveCount(100);
      await page.getByRole('button', { name: 'Show 100 more' }).click();
      await expect(rows).toHaveCount(200);
      await expect(summary).toContainText('Showing 200 of');
    });

    await journey.step('no match, and clear the filters', async () => {
      await search.fill(`nothing-${unique()}`);
      await expect(page.getByText('No dives match these filters.')).toBeVisible();
      await journey.look('no dive matches');
      await page.getByRole('link', { name: 'Clear the filters' }).click();
      await expect(summary).toContainText(/Showing [12]00 of/);
      await expect(search).toHaveValue('');
    });

    await journey.step('a row opens the dive', async () => {
      const view = rows.first().getByRole('link', { name: /^View/ });
      await expect(view).toHaveAttribute('target', '_blank');
      await expect(view).toHaveAttribute('href', /\/dive\/\d+$/);
      await rows.first().getByRole('cell').nth(4).click();
      await expect(page).toHaveURL(/\/admin\/dives\/\d+$/);
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Dive #');
    });

    await journey.step('the sites list', async () => {
      await page.goto('/admin/sites');
      await page.getByLabel('Search', { exact: true }).fill('ressel');
      await expect(
        page.getByRole('link', { name: 'Émergence du Ressel', exact: true }),
      ).toBeVisible();
      await expect(page.getByText(/^\d+ shown$/)).toHaveText(`${await rows.count()} shown`);
      await page.getByLabel('Country').selectOption('FRA');
      await page.getByLabel('Origin').selectOption({ label: 'From the commons' });
      await expect(
        page.getByRole('link', { name: 'Émergence du Ressel', exact: true }),
      ).toBeVisible();
      expect(page.url()).toBe(`${SITE_URL}/admin/sites`);
      await journey.look('sites list');
      await page.getByLabel('Search', { exact: true }).fill(`nothing-${unique()}`);
      await expect(page.getByText('No sites match.')).toBeVisible();
    });

    await journey.step('people, trips and regions', async () => {
      await page.goto('/admin/people');
      await page.getByLabel('Filter people').fill('evelien');
      await expect(rows).toHaveCount(1);
      await expect(rows.getByRole('link', { name: /Evelien/ }).first()).toBeVisible();
      await journey.look('people list');
      await page.goto('/admin/trips');
      await page.getByLabel('Filter trips').fill('quercy');
      const trips = await api<{ name: string }[]>('GET', '/admin/trips');
      const quercy = trips.filter((trip) => /quercy/i.test(trip.name)).length;
      await expect(rows).toHaveCount(quercy);
      await journey.look('trips list');
      await page.goto('/admin/sites');
      await page.getByRole('link', { name: 'Regions', exact: true }).click();
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Regions');
      for (const name of ['Name', 'Id', 'Country', 'Waters', 'Sites', 'Dives'])
        await expect(page.getByRole('columnheader', { name, exact: true })).toBeVisible();
      await journey.look('regions list');
    });

    await journey.step('unknown addresses show the 404 page', async () => {
      journey.expectErrors(ADMIN_404);
      for (const pathname of ['dives/999999', 'sites/nld-no-such-site', 'people/nobody-here']) {
        await page.goto(`/admin/${pathname}`);
        await expect(page.getByText('Page not found')).toBeVisible();
      }
    });

    await journey.step('sign out', async () => {
      await page.goto('/admin');
      await page.getByRole('button', { name: 'Sign out', exact: true }).click();
      await expect(page).toHaveURL(/\/admin\/login/);
      await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
      await page.goto('/admin/sites');
      await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fsites/);
    });

    await journey.step('a used or unknown link is refused', async () => {
      for (const spent of [link, `${SITE_URL}/api/v1/auth/verify?token=no-such-token`]) {
        await page.goto(spent);
        await expect(page).toHaveURL(/\/admin\/login\?error=expired/);
        await expect(
          page.getByText('That link has expired or was already used. Request a new one.'),
        ).toBeVisible();
      }
      await journey.look('expired link');
    });
  },
);

test(
  'the sign-in page says the same to a stranger, and what goes wrong',
  { tag: ['@05-1.1', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signedOut();
    const email = page.getByLabel('E-mail');
    const send = page.getByRole('button', { name: 'Send me a link' });
    const stranger = `stranger-${unique()}@example.org`;
    await page.context().setExtraHTTPHeaders({
      'x-forwarded-for': `10.53.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`,
    });
    const sent = page.getByText("If that address is the owner's, a sign-in link");

    await journey.step('another address gets the same answer and no mail', async () => {
      await page.goto('/admin/login');
      await email.fill(stranger);
      await send.click();
      await expect(sent).toBeVisible();
      await page.waitForTimeout(1_500);
      const mails = await allMail();
      expect(mails.filter((mail) => mail.To.some((to) => to.Address === stranger))).toEqual([]);
    });

    await journey.step('no answer from the server', async () => {
      await page.goto('/admin/login');
      await email.fill(stranger);
      journey.expectErrors(/ERR_INTERNET_DISCONNECTED|Failed to fetch/);
      await device.offline(true);
      await send.click();
      await expect(page.getByText('Could not send the link')).toBeVisible();
      await device.offline(false);
    });

    await journey.step('the sixth request in ten minutes is refused', async () => {
      journey.expectErrors(/status of 429/);
      for (let request = 2; request <= 6; request += 1) {
        await page.goto('/admin/login');
        await email.fill(stranger);
        await send.click();
        await expect(
          request < 6 ? sent : page.getByText('Too many requests, try again later'),
        ).toBeVisible();
      }
      await journey.look('too many requests');
    });
  },
);

test(
  'signing out with unsaved changes asks before the session ends',
  { tag: ['@05-1.2', '@05-3.3', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signedOut();
    const since = new Date();
    await page.goto('/admin/login');
    await page.getByLabel('E-mail').fill(OWNER);
    await page.getByRole('button', { name: 'Send me a link' }).click();
    const mail = await waitForMail({ to: OWNER, subject: 'Sign in', since });
    await page.goto(extractLink(mail, /\/api\/v1\/auth\/verify\?token=/));
    await expect(page).toHaveURL(`${SITE_URL}/admin`);
    const [session] = await page.context().cookies();
    const stillSignedIn = async () =>
      (
        await fetch(`${SITE_URL}/api/v1/auth/me`, {
          headers: { cookie: `${session!.name}=${session!.value}` },
        })
      ).status;

    await journey.step('type something and press Sign out', async () => {
      await page.goto('/admin/dives/new');
      await page.locator('#dl-dive-max_depth_m').fill('12');
      await expect(page.getByText('● Unsaved changes')).toBeVisible();
      await page.getByRole('button', { name: 'Sign out', exact: true }).click();
      await expect(dialog(page, 'Leave without saving?')).toBeVisible();
      await journey.look('leave question');
    });

    await journey.step('Stay keeps the form and the session', async () => {
      await dialog(page, 'Leave without saving?').getByRole('button', { name: 'Stay' }).click();
      await expect(page.locator('#dl-dive-max_depth_m')).toHaveValue('12');
      expect(await stillSignedIn(), 'the session after "Stay"').toBe(200);
    });
  },
);

test(
  'a session that ends keeps the form and asks to sign in again',
  { tag: ['@05-1.3', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    page.setDefaultTimeout(15_000);
    await device.signIn();

    await journey.step('a save after the session ended says so and keeps the form', async () => {
      await page.goto('/admin/dives/new');
      await page.locator('#dl-dive-duration_min').fill('30');
      await page.locator('#dl-dive-max_depth_m').fill('12');
      await device.signedOut();
      journey.expectErrors(/status of 401/);
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await expect(page.getByText(/^You are signed out\. Your changes are kept/)).toBeVisible();
      await expect(page.locator('#dl-dive-max_depth_m')).toHaveValue('12');
      await journey.look('not signed in');
    });

    await journey.step('the next page load asks to sign in', async () => {
      page.once('dialog', (warning) => void warning.accept());
      await page.goto('/admin/trips');
      await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Ftrips/);
    });
  },
);

test(
  'sign out everywhere ends the session of another device and an unused link',
  { tag: ['@05-1.2', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    const phone = await sessionFromLink(await mailedSignInLink());
    const unused = await mailedSignInLink();
    await device.signIn();
    const [here] = await page.context().cookies();
    const everywhere = page.getByRole('button', { name: 'Sign out everywhere' });
    const question = dialog(page, 'Sign out everywhere?');

    await journey.step('it asks first, and nothing ends on Cancel', async () => {
      await page.goto('/admin');
      await page.getByRole('button', { name: 'More ways to sign out' }).click();
      await everywhere.click();
      await expect(question).toContainText('Every phone, tablet and computer is signed out');
      await journey.look('sign out everywhere');
      await question.getByRole('button', { name: 'Cancel' }).click();
      expect(await sessionWorks(phone), 'the other device after Cancel').toBe(true);
    });

    await journey.step('all devices and unused links end', async () => {
      await page.getByRole('button', { name: 'More ways to sign out' }).click();
      await everywhere.click();
      await question.getByRole('button', { name: 'Sign out everywhere' }).click();
      await expect(page).toHaveURL(/\/admin\/login/);
      await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
      await expect.poll(() => sessionWorks(phone), { message: 'the other device' }).toBe(false);
      expect(await sessionWorks(here!), 'this browser').toBe(false);
      await expect(sessionFromLink(unused)).rejects.toThrow('gave no session');
    });
  },
);

test(
  'words typed in a search before the page is ready are searched too',
  { tag: ['@05-2.1', '@03-1.1', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signIn();
    const search = page.getByLabel('Search dives');
    for (const path of ['/admin', '/dive'])
      await journey.step(`the dives of ${path}`, async () => {
        const letGo = await holdScripts(page);
        await page.goto(path, { waitUntil: 'commit' });
        await search.fill('ressel');
        await letGo();
        await expect(page).toHaveURL(/[?&]q=ressel/);
        await expect(search).toHaveValue('ressel');
      });
  },
);
