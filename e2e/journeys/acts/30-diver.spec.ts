import { crc32, deflateSync } from 'node:zlib';
import type { Locator } from '@playwright/test';
import { ownerApi, ownerSession } from '../support/device/session.ts';
import type { Device } from '../support/device/types.ts';
import { reach } from '../support/editor.ts';
import { expect, test } from '../support/journey.ts';
import { SITE_URL } from '../support/paths.ts';

/** The fellow diver of docs/flows/03-diver.md: everything here is read without an account. */

test.use({ chromeOptions: { reducedMotion: 'reduce' } });

interface Listed {
  number: number;
  date: string;
  tags: string[];
  water_temp_c: number | null;
  max_depth_m: number;
  gear_setup: string | null;
  has_photos: boolean;
  search_text: string;
  buddies: { slug: string }[];
  site: {
    slug: string;
    country_code: string;
    region: string | null;
    site_type: string;
    water: string | null;
  } | null;
}

async function publicApi<T>(path: string): Promise<T> {
  const answer = await fetch(`${SITE_URL}/api/v1/dive${path}`);
  if (!answer.ok) throw new Error(`GET ${path} answered ${answer.status}`);
  return (await answer.json()) as T;
}

const log = async () => (await publicApi<{ dives: Listed[] }>('/dives')).dives;

const rowsOf = (device: Device) => device.page.locator('li[id^="dive-row-"]');

const heading = (device: Device, name: string | RegExp) =>
  device.page.getByRole('heading', { name, exact: typeof name === 'string' });

async function centre(target: Locator): Promise<void> {
  await target.evaluate((element) =>
    element.scrollIntoView({ block: 'center', behavior: 'instant' }),
  );
}

async function still(device: Device, target: Locator): Promise<void> {
  await expect
    .poll(async () => {
      await centre(target);
      const before = (await target.boundingBox())!.y;
      await device.page.waitForTimeout(device.phone ? 600 : 100);
      return Math.abs((await target.boundingBox())!.y - before);
    })
    .toBeLessThan(2);
}

async function press(device: Device, target: Locator): Promise<void> {
  await still(device, target);
  await device.hand.tap(target);
}

async function choose(
  device: Device,
  select: Locator,
  value: string | { label: string },
): Promise<void> {
  await still(device, select);
  await device.hand.pick(select, value);
}

async function fill(device: Device, field: Locator, text: string): Promise<void> {
  await still(device, field);
  await device.hand.type(field, text);
  if (device.phone) {
    await field.evaluate((element) => (element as HTMLElement).blur());
    await device.page.waitForTimeout(800);
  }
}

const settle = (device: Device) => device.page.waitForTimeout(device.lane === 'chrome' ? 0 : 1_500);

const viewTransform = (map: Locator) => map.locator('g.view').getAttribute('transform');

test(
  'a diver looks up a cave, reads its map and goes on to a dive there',
  { tag: ['@03-2.1', '@03-3.1', '@03-3.2', '@03-3.3', '@03-4.1'] },
  async ({ device, journey }) => {
    const { page } = device;
    const slug = 'mex-mayan-blue';
    const sites = await publicApi<{ country_code: string }[]>('/sites');
    const detail = await publicApi<{
      site: { name: string };
      dives: { number: number; date: string; max_depth_m: number }[];
      people: { name: string; slug: string }[];
      nearby: { slug: string }[];
    }>(`/sites/${slug}`);
    await device.signedOut();

    await journey.step('the site list', async () => {
      await page.goto('/dive/sites');
      const countries = new Set(sites.map((site) => site.country_code)).size;
      await expect(
        heading(device, `${sites.length} places in ${countries} countries`),
      ).toBeVisible();
      await expect(page.getByRole('link', { name: 'trip', exact: true })).toBeVisible();
      await settle(device);
      await journey.look('site list');
    });

    await journey.step('search, country and type narrow the list', async () => {
      const search = page.getByRole('searchbox', { name: 'Find a site' });
      await fill(device, search, 'ressel');
      await expect(page).toHaveURL(/[?&]q=ressel/);
      await expect(page.locator('.toolbar .count')).toHaveText('2 sites');
      await expect(page.locator('a.site')).toHaveCount(2);
      await fill(device, search, 'zzz-no-such-place');
      await expect(page.locator('.toolbar .count')).toHaveText('0 sites');
      await expect(page.locator('a.site')).toHaveCount(0);
      await settle(device);
      await journey.look('site search without a match');
      await fill(device, search, '');
      await choose(device, page.getByRole('combobox', { name: 'Country' }), 'FR');
      await expect(page).toHaveURL(/[?&]country=FR/);
      await expect(page.locator('section.country')).toHaveCount(1);
      await choose(device, page.getByRole('combobox', { name: 'Country' }), '');
      await choose(device, page.getByRole('combobox', { name: 'Site type' }), 'wreck');
      await expect(page).toHaveURL(/[?&]type=wreck/);
      await expect(page.locator('a.site .type').first()).toHaveText('wreck');
      const types = await page.locator('a.site .type').allTextContents();
      expect(new Set(types.map((text) => text.trim()))).toEqual(new Set(['wreck']));
      await choose(device, page.getByRole('combobox', { name: 'Site type' }), '');
      await expect
        .soft(page, 'the address after the filters are cleared')
        .toHaveURL(/\/dive\/sites$/);
      await settle(device);
    });

    await journey.step('the country buttons and the groups', async () => {
      const jump = page.getByRole('navigation', { name: 'Jump to a country' });
      await press(device, jump.getByRole('link', { name: /Mexico/ }));
      await expect(page).toHaveURL(/#country-/);
      await expect(heading(device, /Mexico \d+ dives/)).toBeInViewport();
      await expect(heading(device, /Netherlands 262 dives/)).toHaveCount(1);
      await expect(heading(device, 'Dutch inland lakes')).toHaveCount(1);
    });

    await journey.step('the card of a cave opens its page', async () => {
      const card = page.locator(`a.site[href="/dive/sites/${slug}"]`);
      await expect(card).toContainText(detail.site.name);
      await expect(card).toContainText('cave');
      await expect(card).toContainText(`${detail.dives.length} dives`);
      await expect(card).toContainText('last 2026');
      await expect(card).toContainText('drawn map');
      await expect(card.locator('.thumb svg')).toBeVisible();
      await press(device, card);
      await expect(page).toHaveURL(new RegExp(`/dive/sites/${slug}$`));
    });

    await journey.step('the facts of the site', async () => {
      await expect(page.getByRole('heading', { level: 1 })).toContainText(detail.site.name);
      await expect(page.getByRole('link', { name: /Dive sites/ }).first()).toBeVisible();
      const main = page.locator('section.site');
      await expect(main).toContainText('Dive site · cave');
      await expect(main.getByRole('link', { name: 'The Quintana Roo cenotes' })).toBeVisible();
      await expect(main).toContainText(/Tulum, Quintana Roo, Mexico\s*· part of Sistema Ox Bel Ha/);
      const facts = main.locator('.grid > div').first();
      const deepest = Math.max(...detail.dives.map((dive) => dive.max_depth_m));
      for (const text of [
        'Dives here',
        String(detail.dives.length),
        'Deepest',
        `${deepest} m`,
        'at 18 m',
        '2022 · 2026',
        '20.1942, -87.4961',
        'Turn off MEX 307 here',
        '20.1983, -87.5029',
        'Mayan blue',
        'A-tunnel',
      ])
        await expect(facts).toContainText(text);
      await press(device, facts.getByRole('button', { name: 'halocline' }));
      await expect(page.getByRole('tooltip')).toBeVisible();
      await expect(page.locator('.map canvas').first()).toBeAttached({ timeout: 30_000 });
      await expect(main.locator('.dl-prose p').first()).toContainText(
        'Mayan Blue is a fantastic spot',
      );
      for (const person of detail.people)
        await expect(main.locator(`a.person[href="/dive/people/${person.slug}"]`)).toContainText(
          person.name,
        );
      await expect(heading(device, 'Nearby sites')).toBeVisible();
      await expect(main.locator('a.nearby-site')).toHaveCount(detail.nearby.length);
      await expect(main.locator('a.nearby-site').first()).toContainText(/km · .*(dive|not dived)/);
      await settle(device);
      await journey.look('cave page');
    });

    await journey.step('the dives of the site by year', async () => {
      await expect(
        heading(device, `${detail.dives.length} dives at ${detail.site.name}`),
      ).toBeAttached();
      const in2025 = detail.dives.filter((dive) => dive.date.startsWith('2025')).length;
      const year = page.getByRole('button', { name: `2025: ${in2025} dives, show only these` });
      await press(device, year);
      await expect(year).toHaveAttribute('aria-pressed', 'true');
      await expect(rowsOf(device)).toHaveCount(in2025);
      await press(device, year);
      await expect(rowsOf(device)).toHaveCount(detail.dives.length);
      await expect(heading(device, 'Water temperature by month')).toBeAttached();
    });

    await journey.step('sources and history', async () => {
      const sources = page.locator('section.sources');
      await expect(
        sources.getByRole('link', { name: 'Cave Ha, Mayan Blue Cenote' }),
      ).toBeAttached();
      await expect(sources).toContainText('Revision 4 · changed 31 Dec 2026');
      await expect(sources).toContainText(/Site data © .*contributors.*ODbL.*CC BY-SA 4\.0/);
      await press(device, sources.getByText('History', { exact: true }));
      await expect(sources.locator('li .rev')).toHaveText(['r4', 'r3', 'r2', 'r1']);
      await expect(sources).toContainText('Imported from the personal log');
    });

    const map = page.getByRole('img', { name: `Mayan Blue cave lines of ${detail.site.name}` });
    const controls = page.getByRole('group', { name: 'Map view' });

    await journey.step('the drawn map', async () => {
      await expect(heading(device, '1 map')).toBeAttached();
      await centre(map);
      await expect(map).toBeVisible();
      await expect(page.locator('.panel .foot')).toContainText(/\d+ stations · .*max [\d.]+ m/);
      await expect(page.locator('.panel')).toContainText('Depth');
      await expect(map).toContainText('m');
      await expect(controls.getByRole('button', { name: 'Zoom out' })).toBeVisible();
      const turn = controls.getByRole('button', { name: 'Rotate left' });
      if (device.phone) await expect(turn).toBeHidden();
      else await expect(turn).toBeVisible();
      const lengths = controls.getByRole('button', { name: 'Line lengths' });
      const pressed = await lengths.getAttribute('aria-pressed');
      await press(device, lengths);
      await expect(lengths).toHaveAttribute('aria-pressed', pressed === 'true' ? 'false' : 'true');
      const before = await viewTransform(map);
      await press(device, controls.getByRole('button', { name: 'Zoom in' }));
      await expect.poll(() => viewTransform(map)).not.toBe(before);
      await press(device, controls.getByRole('button', { name: 'Reset view' }));
      await expect(controls.getByRole('button', { name: 'Reset view' })).toHaveCount(0);
      await settle(device);
      await journey.look('drawn map', { axe: false });
    });

    await journey.step('full screen and back', async () => {
      const full = controls.getByRole('button', { name: 'Full screen', exact: true });
      if (device.lane === 'ios') {
        await expect(full).toHaveCount(0);
        return;
      }
      await centre(full);
      const scrolled = await page.evaluate<number>('Math.round(scrollY)');
      await device.hand.tap(full);
      await expect
        .poll(() => page.evaluate('Boolean(document.fullscreenElement?.querySelector("svg"))'))
        .toBe(true);
      const before = await viewTransform(map);
      await device.hand.tap(controls.getByRole('button', { name: 'Zoom in' }));
      await expect.poll(() => viewTransform(map)).not.toBe(before);
      await device.hand.tap(controls.getByRole('button', { name: 'Exit full screen' }));
      await expect.poll(() => page.evaluate('Boolean(document.fullscreenElement)')).toBe(false);
      await expect
        .poll(() => page.evaluate<number>('Math.round(scrollY)'))
        .toBeGreaterThan(scrolled - 40);
      expect(await page.evaluate<number>('Math.round(scrollY)')).toBeLessThan(scrolled + 40);
    });

    await journey.step('a dive there with its profile', async () => {
      // Safari drops the click of a finger when the page changes between the touch and the click.
      if (device.phone)
        await page.evaluate(() => {
          const w = window as unknown as { loadedEarly?: number };
          const early = () =>
            performance.getEntriesByType('resource').filter((r) => /670\/__data/.test(r.name));
          addEventListener('click', () => (w.loadedEarly = early().length), true);
        });
      await press(device, page.getByRole('link', { name: /^Dive #670,/ }));
      await expect(page).toHaveURL(/\/dive\/670$/);
      if (device.phone)
        expect(
          await page.evaluate(() => (window as unknown as { loadedEarly?: number }).loadedEarly),
          'a finger loads the next page at the click, not before it',
        ).toBe(0);
      await expect(page.getByRole('heading', { level: 1 })).toContainText(/Mayan Blue/);
      await expect(heading(device, 'Profile')).toBeAttached();
      await expect(
        page.getByRole('img', {
          name: /Depth profile: 20\.8 metres maximum over \d+ minutes/,
        }),
      ).toBeAttached();
      await settle(device);
      await journey.look('dive 670');
    });
  },
);

test(
  'a diver narrows the log, finds a dive and steps to its neighbours',
  { tag: ['@03-1.1', '@03-1.2', '@03-1.3', '@03-4.1', '@03-4.2', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    const dives = await log();
    const total = dives.length;
    const count = (match: (dive: Listed) => boolean) => dives.filter(match).length;
    const narrowedTo = (matching: number) =>
      heading(device, matching === total ? `All ${total} dives` : `${matching} of ${total} dives`);
    await device.signedOut();

    await journey.step('the log page', async () => {
      await page.goto('/dive');
      await expect(heading(device, 'Dive log')).toBeVisible();
      await expect(page.getByRole('link', { name: 'Dive words', exact: true })).toBeVisible();
      const scan = page.getByRole('img', {
        name: 'Handwritten Dutch remarks on a paper logbook page about my first night dive, with a Lagona Divers stamp of a crocodile in dive gear.',
      });
      await expect(scan).toBeVisible();
      await expect(page.getByRole('link').filter({ has: scan })).toHaveAttribute(
        'href',
        '/dive/11',
      );
      for (const name of ['Log', 'Sites', 'Trips', 'People', 'Gear'])
        await expect(page.getByRole('link', { name, exact: true }).first()).toBeAttached();
      const band = page.locator('section.band');
      for (const label of [
        'Dives',
        'Time underwater',
        'Countries',
        'Sites',
        'Deepest',
        'Longest',
        'Coldest',
        'Diving since',
      ])
        await expect(band.getByText(label, { exact: true })).toBeAttached();
      const counted = band.locator('.cell', { hasText: 'Dives' }).first();
      await centre(counted);
      await expect(counted.locator('dd')).toHaveText(String(total));
      const records = band.locator('a.record');
      await expect(records).toHaveCount(3);
      for (const record of await records.all())
        await expect(record).toHaveAttribute('href', /^\/dive\/\d+$/);
      await settle(device);
      await journey.look('log page');
    });

    await journey.step('the charts set filters', async () => {
      for (const title of ['Dives per year', 'Max depth', 'Dive types'])
        await expect(heading(device, title)).toBeAttached();
      await expect(heading(device, 'Hours underwater, cumulative')).toBeHidden();
      await press(device, page.getByText('More charts', { exact: true }));
      for (const title of [
        'Hours underwater, cumulative',
        'Activity',
        'Bottom time',
        'Water by country',
        'Most dived sites',
        'Dived most with',
      ])
        await expect(heading(device, title)).toBeVisible();
      const bar = page.getByRole('button', { name: /^2025: \d+ dives/ });
      await press(device, bar);
      await expect(page).toHaveURL(/[?&]from=2025-01-01&to=2025-12-31/);
      await expect(narrowedTo(count((dive) => dive.date.startsWith('2025')))).toBeAttached();
      await press(device, bar);
      await expect(narrowedTo(total)).toBeAttached();
    });

    await journey.step('the globe, the time band and the word list', async () => {
      await centre(heading(device, 'Map and filters'));
      await expect(page.locator('.globe.ready')).toBeAttached({ timeout: 40_000 });
      await centre(page.locator('.globe .stage'));
      await expect(page.locator('.globe .how')).toContainText(
        device.phone ? 'two fingers to turn and zoom · tap a dot' : 'drag to turn',
      );
      await expect(
        page.locator('.globe .chips').getByRole('button', { name: 'Whole world' }),
      ).toBeAttached();
      await expect(page.getByRole('combobox', { name: 'Size by' })).toBeAttached();
      await expect(page.getByRole('combobox', { name: 'Colour by' })).toBeAttached();
      await expect(page.getByRole('switch', { name: 'Labels' })).toBeAttached();
      await expect(page.getByText(/Each tick is a dive\./)).toBeAttached();
      await expect(heading(device, 'Dive words')).toBeAttached();
      await settle(device);
      await journey.look('globe and filters', { axe: false });
    });

    await journey.step('pin the log to a site of the globe', async () => {
      await press(device, page.getByText('Sites in view'));
      await press(device, page.locator('.in-view-site').first());
      const popup = page.getByRole('dialog');
      await press(device, popup.getByRole('button', { name: /Pin the log|in the log/ }));
      await expect(page).toHaveURL(/[?&]site=/);
      const pinned = new URL(page.url()).searchParams.get('site');
      await expect(narrowedTo(count((dive) => dive.site?.slug === pinned))).toBeAttached();
      await press(device, page.getByRole('button', { name: /^site: .*remove filter/ }));
      await expect(narrowedTo(total)).toBeAttached();
    });

    const cave2025 = (dive: Listed) => dive.tags.includes('cave') && dive.date.startsWith('2025');
    const chips = page.locator('.filters .chips');

    await journey.step('a filtered address opens filtered', async () => {
      await page.goto('/dive?tag=cave&year=2025');
      await expect(narrowedTo(count(cave2025))).toBeAttached();
      await expect(chips.getByRole('button', { name: 'cave', exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await expect(page.getByRole('combobox', { name: 'Year', exact: true })).toHaveValue('2025');
      await expect(page.getByRole('button', { name: /^2025: .*selected/ })).toBeAttached();
      await press(device, page.getByRole('button', { name: 'Clear all' }));
      await expect(narrowedTo(total)).toBeAttached();
      await expect(page).toHaveURL(/\/dive$/);
    });

    await journey.step('search the log', async () => {
      const search = page.getByRole('searchbox', { name: 'Search dives' });
      await fill(device, search, 'ressel');
      await expect(page).toHaveURL(/[?&]q=ressel/);
      await expect(
        narrowedTo(count((dive) => dive.search_text.toLowerCase().includes('ressel'))),
      ).toBeAttached();
      await fill(device, search, 'zzz-no-such-dive');
      await expect(narrowedTo(0)).toBeAttached();
      await expect(page.getByText('No dives match these filters.')).toBeAttached();
      await settle(device);
      await journey.look('log without a match', { axe: false });
      await press(device, page.getByRole('button', { name: 'Clear all' }));
      await expect(narrowedTo(total)).toBeAttached();
    });

    await journey.step('the selects', async () => {
      const cases: [string, string, string, ((dive: Listed) => boolean) | null][] = [
        ['Country', 'FR', 'country=FR', (dive) => dive.site?.country_code === 'FR'],
        ['Region', 'lot-karst', 'region=lot-karst', (dive) => dive.site?.region === 'lot-karst'],
        ['Site type', 'cave', 'type=cave', (dive) => dive.site?.site_type === 'cave'],
        ['Water', 'fresh', 'water=fresh', (dive) => dive.site?.water === 'fresh'],
        ['Year', '2025', 'year=2025', (dive) => dive.date.startsWith('2025')],
        [
          'Buddy',
          'evelien',
          'with=evelien',
          (dive) => dive.buddies.some((buddy) => buddy.slug === 'evelien'),
        ],
        ['Gas', 'nitrox', 'gas=nitrox', null],
        [
          'Setup',
          'backmount-drysuit',
          'setup=backmount-drysuit',
          (dive) => dive.gear_setup === 'backmount-drysuit',
        ],
        ['Depth', '', '(min|max)=\\d', null],
        ['Bottom time', '', '(tmin|tmax)=\\d', null],
      ];
      for (const [label, value, address, match] of cases) {
        const select = page.getByRole('combobox', { name: label, exact: true });
        const option = value || (await select.locator('option').nth(1).getAttribute('value')) || '';
        await choose(device, select, option);
        await expect(page).toHaveURL(new RegExp(`[?&]${address}`));
        if (match) await expect(narrowedTo(count(match))).toBeAttached();
        else await expect(heading(device, new RegExp(`^\\d+ of ${total} dives$`))).toBeAttached();
        await choose(device, select, '');
        await expect(narrowedTo(total)).toBeAttached();
      }
    });

    await journey.step('the tag buttons', async () => {
      for (const tag of [
        'cave',
        'boat',
        'training',
        'wreck',
        'scooter',
        'deco',
        'night',
        'stage',
        'drift',
        'mine',
        'cavern',
        'with photos',
        'with profile',
      ])
        await expect(chips.getByRole('button', { name: tag, exact: true })).toBeAttached();
      const boat = chips.getByRole('button', { name: 'boat', exact: true });
      await press(device, boat);
      await expect(page).toHaveURL(/[?&]tag=boat/);
      await expect(narrowedTo(count((dive) => dive.tags.includes('boat')))).toBeAttached();
      await press(device, boat);
      await press(device, chips.getByRole('button', { name: 'with profile' }));
      await expect(page).toHaveURL(/[?&]profile=1/);
      await press(device, chips.getByRole('button', { name: 'with profile' }));
      const photos = chips.getByRole('button', { name: 'with photos' });
      await press(device, photos);
      await expect(page).toHaveURL(/[?&]photos=1/);
      await expect(narrowedTo(count((dive) => dive.has_photos))).toBeAttached();
      await press(device, photos);
      await expect(narrowedTo(total)).toBeAttached();
    });

    await journey.step('the list, its order and its length', async () => {
      const rows = rowsOf(device);
      await expect(page.locator('h3.month').first()).toContainText(/August 2026\s*· 1 dive/);
      for (const text of ['#674', 'Slijk-Ewijk', 'with Evelien', '12.1 m', '60 min', '13'])
        await expect(rows.first()).toContainText(text);
      await expect(rows).toHaveCount(60);
      const more = page.getByRole('button', { name: /^Show more/ });
      await expect(more).toContainText(`(${total - 60} left)`);
      await press(device, more);
      await expect(rows).toHaveCount(180);
      await press(device, page.getByRole('button', { name: 'Show all' }));
      await expect(rows).toHaveCount(total);
      await page.goto('/dive');
      const order = page.getByRole('combobox', { name: 'Sort' });
      await choose(device, order, 'depth');
      const deepest = Math.max(...dives.map((dive) => dive.max_depth_m));
      await expect(rows.first()).toContainText(`${deepest} m`);
      await press(device, page.getByRole('button', { name: 'Sort descending' }));
      await expect(page.getByRole('button', { name: 'Sort ascending' })).toBeAttached();
      await expect(rows.first()).not.toContainText(`${deepest} m`);
      await choose(device, order, 'duration');
      await choose(device, order, 'number');
      await expect(rows.first()).toHaveAttribute('id', 'dive-row-1');
    });

    await journey.step('jump to a year', async () => {
      await page.goto('/dive');
      await choose(device, page.getByRole('combobox', { name: 'Jump to year' }), '2005');
      const last2005 = dives.find((dive) => dive.date.startsWith('2005'))!.number;
      await expect(page.locator(`#dive-row-${last2005}`)).toBeInViewport({ timeout: 15_000 });
      expect(new URL(page.url()).search).toBe('');
    });

    await journey.step('tap a row of the filtered log', async () => {
      await page.goto('/dive?tag=cave&year=2025');
      await press(device, page.getByRole('link', { name: /^Dive #640,/ }));
      await expect(page).toHaveURL(/\/dive\/640$/);
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Cabouy');
    });

    await journey.step('read dive 640', async () => {
      const dive = page.locator('article.dive');
      for (const text of [
        'Dive #640 · Monday, 22 September 2025',
        '13:30–14:15',
        'Rocamadour',
        'deeper than 72 % of all dives',
        'Max depth',
        '20.8 m',
        'Avg depth',
        '6.9 m',
        'Bottom time',
        '45 min',
        'Water',
        'Kit and gas',
        'Nitrox',
        'Mode',
        'Safety stop',
        'Backmount, drysuit',
        'No route marked',
      ])
        await expect(dive).toContainText(text);
      await expect(dive.getByRole('link', { name: 'The Quercy causses' }).first()).toBeVisible();
      await expect(dive.locator('article.where')).toContainText(/cave.*Dive \d+ of \d+ here/s);
      await expect(dive.locator('article.with')).toContainText(/Kim.*380 dives together/s);
      await expect(dive.locator('article.with')).toContainText(/since .* · last/);
      await expect(dive.getByRole('group', { name: 'Map view' })).toBeAttached();
      const term = dive.getByRole('button', { name: 'GF', exact: true }).first();
      await press(device, term);
      await expect(page.getByRole('tooltip')).toContainText('gradient factors');
      await expect(dive.getByRole('link', { name: /^All dives at / })).toBeAttached();
      await settle(device);
      await journey.look('dive 640');
    });

    await journey.step('the profile', async () => {
      const profile = page.locator('figure.profile');
      await expect(page.locator('article.dive')).toContainText(/Perdix #639/);
      await expect(profile).toContainText('Samples');
      await expect(profile).toContainText('hover or touch the chart');
      const { body_md } = await publicApi<{ body_md: string }>('/dives/640');
      expect(body_md).toMatch(/^from dive computer \(record #639\); never logged on paper/i);
      await expect(page.locator('article.dive')).not.toContainText(/from dive computer/i);
      if (device.lane === 'chrome') {
        const chart = profile.getByRole('img', { name: /^Depth profile/ });
        await centre(chart);
        const box = (await chart.boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await expect(profile.locator('.readout')).toContainText(/\d\.\d m/);
      }
    });

    await journey.step('step to the neighbours and back', async () => {
      const next = page.getByRole('link', { name: /^Next dive: .*#641/ }).first();
      await press(device, next);
      await expect(page).toHaveURL(/\/dive\/641$/);
      await press(device, page.getByRole('link', { name: /^Previous dive:/ }).first());
      await expect(page).toHaveURL(/\/dive\/640$/);
      await expect(page.locator('article.dive')).toContainText('Dive #640 ·');
      await expect(page.locator('#dl-pager-keys')).toHaveText(
        'Press [ for the previous dive and ] for the next dive.',
      );
      if (device.lane === 'chrome') {
        await page.keyboard.press(']');
        await expect(page).toHaveURL(/\/dive\/641$/);
        await page.keyboard.press('[');
        await expect(page).toHaveURL(/\/dive\/640$/);
      }
    });

    await journey.step('the ends of the log', async () => {
      await page.goto('/dive/674');
      await expect(page.locator('article.dive')).toContainText('Dive #674');
      await expect(page.getByRole('link', { name: /^Previous dive:/ }).first()).toBeAttached();
      await expect(page.getByRole('link', { name: /^Next dive:/ })).toHaveCount(0);
      await page.goto('/dive/1');
      await expect(page.locator('article.dive')).toContainText('Dive #1 ·');
      await expect(page.getByRole('link', { name: /^Next dive:/ }).first()).toBeAttached();
      await expect(page.getByRole('link', { name: /^Previous dive:/ })).toHaveCount(0);
    });

    await journey.step('an old dive without a profile', async () => {
      const dive = page.locator('article.dive');
      await expect(dive).toContainText('first dive in the log');
      for (const text of ['Surface', 'Air', 'Visibility']) await expect(dive).toContainText(text);
      await expect(heading(device, 'Profile')).toHaveCount(0);
      await expect(dive.getByTitle('As ticked in the paper log')).toContainText('Trainingsduik');
      await expect(dive.getByRole('tab', { name: 'Story' })).toBeAttached();
      await press(device, dive.getByRole('tab', { name: 'As written (NL)' }));
      await expect(dive.getByRole('tabpanel')).toContainText(/\S/);
      await settle(device);
      await journey.look('dive 1');
    });

    await journey.step('a trip line, a second dive of the day and a route', async () => {
      await page.goto('/dive/616');
      const dive = page.locator('article.dive');
      await expect(
        dive.getByRole('link', { name: /Day 6 of 14 · Mexico Feb–Mar 2025/ }),
      ).toBeVisible();
      await expect(dive).toContainText(/2nd dive of the day\s*\(also\s*#615/);
      await page.goto('/dive/654');
      for (const text of ['way in', 'way out', 'both ways'])
        await expect(dive.locator('.way-key')).toContainText(text);
      await expect(dive.locator('.map-summary').first()).toContainText(
        /\d+ m swum\..*deepest point on the route is [\d.]+ m (?:at|near) \S+/i,
      );
    });

    await journey.step(
      'its route has arrows to read and starts beside the zoom buttons',
      async () => {
        const map = page
          .locator('.frame')
          .filter({ has: page.getByRole('button', { name: 'Zoom in' }) });
        await reach(device, map.first());
        const seen = await map.first().evaluate((frame) => {
          const box = (el: Element) => el.getBoundingClientRect();
          const buttons = [...frame.querySelectorAll('button')].map(box).filter((b) => b.width);
          const arrows = [...frame.querySelectorAll('.route-arrow')];
          const edge = getComputedStyle(arrows[0]!);
          return {
            sizes: arrows.map((arrow) => Math.max(box(arrow).width, box(arrow).height)),
            edge: `${edge.strokeWidth} ${edge.vectorEffect}`,
            covered: arrows.filter((arrow) => {
              const a = box(arrow);
              return buttons.some(
                (b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top,
              );
            }).length,
          };
        });
        expect(seen.sizes.length).toBeGreaterThan(5);
        expect(Math.min(...seen.sizes)).toBeGreaterThan(8);
        expect(seen.edge, 'the edge in pixels, not in metres').toBe('1.5px non-scaling-stroke');
        expect(seen.covered).toBe(0);
        await journey.look('the route of dive 654');
      },
    );
  },
);

test(
  'a diver plans a trip from an old one: days, sites and region',
  { tag: ['@03-5.1', '@03-5.2', '@03-3.1', '@03-2.2', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    const trips =
      await publicApi<{ stats: { dives: number }; countries: { country_code: string }[] }[]>(
        '/trips',
      );
    const region = await publicApi<{
      name: string;
      waters: string[];
      dives: number;
      sites: { slug: string; name: string }[];
    }>('/regions/lot-karst');
    await device.signedOut();

    await journey.step('the trip list', async () => {
      await page.goto('/dive/trips');
      const countries = new Set(
        trips.flatMap((trip) => trip.countries.map((country) => country.country_code)),
      ).size;
      const dives = trips.reduce((sum, trip) => sum + trip.stats.dives, 0);
      await expect(
        heading(device, `${trips.length} trips in ${countries} countries`),
      ).toBeVisible();
      await expect(page.locator('p.lede')).toContainText(
        `Dives abroad that are a few days apart at most, ${dives} dives in all.`,
      );
      await expect(heading(device, '2022')).toBeAttached();
      const card = page.locator('a.trip[href="/dive/trips/quercy-causses-2022-09"]');
      for (const text of [
        '12–15 Sep',
        '2022',
        '4 days',
        'Quercy causses Sep 2022',
        'France',
        '6 dives',
        '3 sites',
        'max 30.3 m',
      ])
        await expect(card).toContainText(text);
      await settle(device);
      await journey.look('trip list');
      await press(device, card);
      await expect(page).toHaveURL(/\/dive\/trips\/quercy-causses-2022-09$/);
    });

    await journey.step('the trip day by day', async () => {
      const trip = page.locator('section.trip');
      await expect(heading(device, 'Quercy causses Sep 2022')).toBeVisible();
      await expect(trip.getByRole('link', { name: /Dive trips/ })).toBeVisible();
      await expect(trip.locator('p.where')).toContainText(/France · 12–15 Sep.*2022 · 4 days/);
      await expect(trip.locator('p.where').getByRole('link', { name: region.name })).toBeVisible();
      const band = trip.locator('.band');
      for (const [label, value] of [
        ['Dives', '6'],
        ['Diving days', '3'],
        ['Sites', '3'],
        ['Deepest', '30.3 m'],
      ])
        await expect(band.locator('div').filter({ hasText: label! }).last()).toContainText(value!);
      await expect(band).toContainText('Time underwater');
      await expect(trip.getByRole('link', { name: 'Benjamin 6' })).toBeAttached();
      await expect(trip.getByRole('link', { name: 'Erik 4' })).toBeAttached();
      await expect(page.locator('h3.month')).toHaveText([
        /^\s*Day 1 · Mon 12 Sep.*2022\s*· 2 dives/,
        /^\s*Day 2 · Tue 13 Sep.*2022\s*· 2 dives/,
        /^\s*Day 4 · Thu 15 Sep.*2022\s*· 2 dives/,
      ]);
      await expect(rowsOf(device)).toHaveCount(6);
      await centre(page.locator('.globe .stage'));
      await expect(page.locator('.globe.ready')).toBeAttached({ timeout: 40_000 });
      await expect(page.getByRole('button', { name: 'Whole trip' })).toBeAttached();
      await expect(page.getByRole('switch', { name: 'Labels' })).toBeAttached();
      await expect(page.getByText('Sites in view')).toBeAttached();
      await settle(device);
      await journey.look('trip');
    });

    await journey.step('a dive and a site of the trip', async () => {
      await press(device, page.getByRole('link', { name: /^Dive #570,/ }));
      await expect(page).toHaveURL(/\/dive\/570$/);
      await page.goBack();
      await press(device, rowsOf(device).first().locator('a[href="/dive/sites/fra-cunhac"]'));
      await expect(page).toHaveURL(/\/dive\/sites\/fra-cunhac$/);
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Cunhac');
    });

    await journey.step('the region of that site', async () => {
      await press(device, page.locator('p.meta').getByRole('link', { name: region.name }));
      await expect(page).toHaveURL(/\/dive\/regions\/lot-karst$/);
      const main = page.locator('section.region');
      await expect(heading(device, region.name)).toBeVisible();
      await expect(main.getByRole('link', { name: /Dive sites/ }).first()).toBeVisible();
      await expect(main.locator('p.where')).toContainText(
        `${region.sites.length} sites · ${region.dives} dives · ${region.waters.join(', ')}`,
      );
      for (const text of [
        'Dives',
        'Sites dived',
        'Time underwater',
        'Deepest',
        '32.6 m',
        '2018 · 2025',
        'Most dived',
      ])
        await expect(main.locator('.band')).toContainText(text);
      await expect(
        main.locator('.band').getByRole('link', { name: 'Émergence du Ressel' }),
      ).toHaveAttribute('href', '/dive/sites/fra-ressel');
      await expect(
        main.getByRole('group', {
          name: `Map of ${region.sites.length} dive sites in ${region.name}`,
        }),
      ).toBeAttached();
      await expect(main.locator('.dl-prose')).toContainText(/\S{4,}/);
      await expect(main.locator('ul.sites li')).toHaveCount(region.sites.length);
      await expect(main.getByRole('link', { name: 'All dives here →' })).toBeAttached();
      await settle(device);
      await journey.look('region');
    });

    await journey.step('on to another site of the region', async () => {
      await press(device, page.locator('ul.sites a[href="/dive/sites/fra-ressel"]'));
      await expect(page).toHaveURL(/\/dive\/sites\/fra-ressel$/);
      const site = page.locator('section.site');
      await expect(site).toContainText('Getting in');
      await expect(site).toContainText('Roadside on D 41.');
      await expect(site).toContainText('44.5618, 1.7727');
      await expect(site).toContainText('44.5622, 1.7723');
      await expect(heading(device, '1 map')).toBeAttached();
    });
  },
);

test(
  'a diver sees who came along and what gear the dives were made in',
  { tag: ['@03-6.1', '@03-6.2', '@03-6.3', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    const people = await publicApi<
      {
        slug: string;
        name: string;
        stats: { dives: number; countries: number; last_dive: string };
      }[]
    >('/people');
    const first = [...people].sort((a, b) => b.stats.dives - a.stats.dives)[0]!;
    const gear = await publicApi<{ setups: { slug: string; name: string; dive_count: number }[] }>(
      '/gear',
    );
    await device.signedOut();

    await journey.step('the buddies', async () => {
      await page.goto('/dive/people');
      await expect(heading(device, 'Dive buddies')).toBeVisible();
      await expect(page.locator('p.lede')).toContainText(
        'First names only, unless someone prefers a nickname',
      );
      const table = page.getByRole('table');
      await expect(table.locator('thead th')).toHaveText([
        'Name',
        /Dives$/,
        'Time',
        'Countries',
        'First',
        'Last',
      ]);
      const top = table.locator('tbody tr').first();
      await expect(top.getByRole('rowheader')).toHaveText(first.name);
      await expect(top.locator('td')).toHaveText([
        String(first.stats.dives),
        /^[\d.]+ h$/,
        String(first.stats.countries),
        '2005',
        first.stats.last_dive.slice(0, 4),
      ]);
      await settle(device);
      await journey.look('buddies');
    });

    await journey.step('sort and filter the buddies', async () => {
      const table = page.getByRole('table');
      const sortBy = (name: string) => table.getByRole('button', { name, exact: true });
      const rows = table.locator('tbody tr');
      await press(device, sortBy('Name'));
      await expect(page).toHaveURL(/[?&]sort=name/);
      const names = await rows.getByRole('link').allTextContents();
      const sorted = names.map((name) => name.trim());
      expect(sorted).toEqual([...sorted].sort((a, b) => a.localeCompare(b)));
      await press(device, sortBy('Last'));
      await expect(page).toHaveURL(/[?&]sort=recent/);
      await press(device, sortBy('Dives'));
      await expect(page).toHaveURL(/\/dive\/people$/);
      const country = page.getByRole('combobox', { name: 'Dived together in' });
      await choose(device, country, 'NL');
      const option = (await country.locator('option[value="NL"]').textContent())!;
      const inNetherlands = Number(/\((\d+)\)/.exec(option)![1]);
      await expect(rows).toHaveCount(inNetherlands);
      await choose(device, country, '');
      await expect(rows).toHaveCount(people.length);
    });

    await journey.step('one buddy', async () => {
      await press(device, page.getByRole('table').locator('tbody a').first());
      await expect(page).toHaveURL(new RegExp(`/dive/people/${first.slug}$`));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(first.name);
      await expect(page.locator('main h2')).toHaveText([
        `${first.stats.dives} dives with ${first.name}`,
      ]);
      await expect(page.getByText('Dives together')).toHaveCount(0);
      const detail = await publicApi<{
        person: { private?: unknown; bio_md: string };
        trips: unknown[];
        years: unknown[];
        countries: unknown[];
        map_sites: unknown[];
      }>(`/people/${first.slug}`);
      expect(detail.person.private ?? null).toBeNull();
      expect(detail).toMatchObject({ trips: [], years: [], countries: [], map_sites: [] });
      expect(detail.person.bio_md).toBe('');
      const html = await (await fetch(`${SITE_URL}/dive/people/${first.slug}`)).text();
      expect(html).not.toContain('@example.org');
      await expect(rowsOf(device).first()).toBeAttached();
      await settle(device);
      await journey.look('one buddy');
    });

    await journey.step('the gear', async () => {
      await page.goto('/dive/gear');
      await expect(heading(device, 'What I dive with')).toBeVisible();
      await expect(page.getByRole('link', { name: '← Dive log' })).toBeVisible();
      await expect(page.locator('p.lede')).toContainText(
        'Setups are the combinations I dive with, items are the separate pieces.',
      );
      for (const setup of gear.setups) {
        const count = page.locator('article.setup', { hasText: setup.name }).locator('.count');
        if (setup.dive_count) await expect(count).toContainText(`${setup.dive_count} dive`);
        else await expect(count).toHaveCount(0);
      }
      await expect(heading(device, 'Items')).toBeAttached();
      await expect(page.locator('article.item').first().getByRole('heading')).toContainText(/\S/);
      await expect(page.locator('article.item p.facts', { hasText: /dives?\b/ })).toHaveCount(0);
      await expect(page.getByText('not in the log yet')).toHaveCount(0);
      await settle(device);
      await journey.look('gear');
    });

    await journey.step('from a setup back to its dives', async () => {
      const setup = gear.setups.find((item) => item.name === 'Backmount, drysuit')!;
      const card = page.locator('article.setup', { hasText: setup.name });
      await expect(card).toContainText('Steel backplate');
      await press(device, card.getByRole('link', { name: `${setup.dive_count} dives →` }));
      await expect(page).toHaveURL(new RegExp(`/dive\\?setup=${setup.slug}`));
      await expect(
        heading(device, new RegExp(`^${setup.dive_count} of \\d+ dives$`)),
      ).toBeAttached();
      await expect(page.getByRole('combobox', { name: 'Setup' })).toHaveValue(setup.slug);
    });
  },
);

test(
  'odd corners: hidden positions, missing maps and wrong or old addresses',
  { tag: ['@03-3.4', '@03-4.1', '@03-7.1', '@03-7.2', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signedOut();
    journey.expectErrors(/status of 404/);

    await journey.step('a site whose position is hidden', async () => {
      const detail = await publicApi<{ site: { lat: unknown; lon: unknown; access: unknown } }>(
        '/sites/nld-clipper-anna',
      );
      expect([detail.site.lat, detail.site.lon, detail.site.access]).toEqual([null, null, null]);
      await page.goto('/dive/sites/nld-clipper-anna');
      const site = page.locator('section.site');
      await expect(site).toContainText('region only');
      await expect(site.locator('.map canvas')).toHaveCount(0);
      await expect(site).not.toContainText('Getting in');
      await expect(heading(device, 'Nearby sites')).toHaveCount(0);
      await expect(heading(device, /^\d+ maps?$/)).toHaveCount(0);
      await expect(site.locator('.dl-prose')).toContainText(/\S{4,}/);
      await settle(device);
      await journey.look('hidden position');
    });

    await journey.step('a site without a drawn map', async () => {
      await page.goto('/dive/sites/nld-sporthal');
      await expect(page.locator('section.site')).toContainText('52.0676, 4.3253');
      await expect(heading(device, /^\d+ maps?$/)).toHaveCount(0);
      await expect(page.getByRole('group', { name: 'Map view' })).toHaveCount(0);
    });

    await journey.step('addresses that do not exist', async () => {
      for (const path of [
        '/dive/9999',
        '/dive/0',
        '/dive/abc',
        '/dive/sites/nope',
        '/dive/trips/nope',
        '/dive/regions/nope',
        '/dive/people/nope',
        '/dive/sites/FRA-RESSEL',
      ]) {
        const answer = await page.goto(path);
        expect(answer?.status(), path).toBe(404);
        await expect(heading(device, 'Page not found')).toBeVisible();
      }
      await expect(page.getByText('404', { exact: true })).toBeVisible();
      await expect(page.getByText('This page does not exist, or it has moved.')).toBeVisible();
      await expect(page.getByRole('link', { name: 'Home', exact: true })).toHaveAttribute(
        'href',
        '/',
      );
      await settle(device);
      await journey.look('not found');
      await page.getByRole('main').getByRole('link', { name: 'Dive log' }).click();
      await expect(heading(device, 'Dive log')).toBeVisible();
    });

    await journey.step('a draft is not found for a visitor', async () => {
      const number = 7000 + Math.floor(Math.random() * 900);
      const made = await ownerApi(device.lane, 'POST', '/api/v1/admin/dives', {
        number,
        date: '2026-12-20',
        duration_min: 30,
        max_depth_m: 10,
        visibility: 'draft',
      });
      expect(made.status).toBe(201);
      try {
        const answer = await page.goto(`/dive/${number}`);
        expect(answer?.status()).toBe(404);
        await expect(heading(device, 'Page not found')).toBeVisible();
      } finally {
        await ownerApi(device.lane, 'DELETE', `/api/v1/admin/dives/${number}`);
      }
    });

    await journey.step('old and special addresses', async () => {
      for (const [from, status, to] of [
        ['/dive/', 308, /\/dive$/],
        ['/dive/sites/fra-ressel/', 308, /\/dive\/sites\/fra-ressel$/],
        ['/dive/640/og.png', 301, /\/dive\/og\/dive\/640\.png$/],
        ['/dive/sites/fra-ressel/og.png', 301, /\/dive\/og\/site\/fra-ressel\.png$/],
        ['/dive/sites/fra-ressel/map', 302, /\/admin\/.*fra-ressel/],
      ] as const) {
        const answer = await fetch(`${SITE_URL}${from}`, { redirect: 'manual' });
        expect(answer.status, from).toBe(status);
        const location = new URL(answer.headers.get('location')!, `${SITE_URL}${from}`);
        expect(location.href, from).toMatch(to);
      }
      for (const path of ['/dive/og/dive/640.png', '/dive/og/site/fra-ressel.png']) {
        const picture = await fetch(`${SITE_URL}${path}`);
        expect(picture.status, path).toBe(200);
        expect(picture.headers.get('content-type')).toContain('image/png');
      }
      expect((await fetch(`${SITE_URL}/dive/og/site/nope.png`)).status).toBe(404);
      const lost = await page.goto('/dive/sites/nope/map');
      expect(lost?.status()).toBe(404);
      await expect(heading(device, 'Page not found')).toBeVisible();
      await page.goto('/dive/sites/fra-ressel/map');
      await expect(page).toHaveURL(/\/admin\/login|\/admin.*sign|\/login/);
      await settle(device);
      await journey.look('sign-in from the map link');
      await page.goto('/dive/640?sign=not-a-real-token');
      await expect(
        page.getByText('This sign link has expired; ask Dennis for a new one.'),
      ).toBeVisible();
    });
  },
);

test(
  'a price, a map not to scale and the photos of a site',
  { tag: ['@03-3.1', '@03-3.2', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signedOut();

    await journey.step('an entry price and a sketch map', async () => {
      await page.goto('/dive/sites/mex-xulo');
      const facts = page.locator('section.site .grid > div').first();
      await expect(facts).toContainText('Entry');
      await expect(facts).toContainText('400.00 MXN');
      await expect(page.locator('svg.sitemap')).toContainText('not to scale');
      await expect(page.getByRole('button', { name: 'Line lengths' })).toHaveCount(0);
      await expect(page.locator('.locator.ready')).toBeAttached({ timeout: 40_000 });
      await settle(device);
    });

    await journey.step('public photos of a site open large', async () => {
      await page.goto('/dive/sites/deu-hemmoor');
      await expect(heading(device, 'Photos')).toBeAttached();
      const photo = page.getByRole('button', { name: /^Open photo/ }).first();
      await press(device, photo);
      await expect(page.getByRole('dialog').locator('img')).toBeVisible();
      await settle(device);
      await journey.look('site photo large', { axe: false });
    });

    await journey.step('a long, thin map keeps to its frame', async () => {
      await page.goto('/dive/sites/fra-saint-sauveur');
      const drawn = page.locator('.frame:has(g.nodes)').first();
      await expect(drawn).toBeVisible();
      const { width, height } = (await drawn.boundingBox())!;
      expect(height).toBeLessThanOrEqual(width);
      const [frame, north] = [
        await drawn.boundingBox(),
        await drawn.locator('.compass text').boundingBox(),
      ];
      expect(north!.x + north!.width).toBeLessThanOrEqual(frame!.x + frame!.width);
    });
  },
);

test(
  'a site with two drawn maps has a button for each',
  { tag: ['@03-3.2', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    const slug = 'deu-hemmoor';
    const before = await publicApi<{ site: { maps: { ref: string; drawn?: object }[] } }>(
      `/sites/${slug}`,
    );
    const drawing = before.site.maps.find((map) => map.drawn)!.drawn as Record<string, unknown>;
    const data = Object.fromEntries(
      Object.entries(drawing).filter(
        ([key]) => !['id', 'site_id', 'sort', 'revision', 'changelog', 'updated_at'].includes(key),
      ),
    );
    const title = `Second map ${Date.now()}`;
    const made = await ownerApi(device.lane, 'POST', `/api/v1/admin/sites/${slug}/maps`, {
      data: { ...data, title },
      note: 'journey',
    });
    expect(made.status, JSON.stringify(made.json)).toBe(201);
    const id = (made.json as { id: string }).id;
    try {
      await device.signedOut();
      await journey.step('pick a map', async () => {
        await page.goto(`/dive/sites/${slug}`);
        await expect(heading(device, `${before.site.maps.length + 1} maps`)).toBeAttached();
        const tabs = page.getByRole('tablist', { name: /^Maps of / }).getByRole('tab');
        await expect(tabs).toHaveCount(before.site.maps.length + 1);
        await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
        await expect(tabs.first()).toContainText('shown first');
        const second = tabs.filter({ hasText: title });
        await press(device, second);
        await expect(second).toHaveAttribute('aria-selected', 'true');
        await expect(page.getByRole('img', { name: new RegExp(`^${title} of `) })).toBeAttached();
        await settle(device);
        await journey.look('two maps', { axe: false });
      });
    } finally {
      await ownerApi(device.lane, 'DELETE', `/api/v1/admin/maps/${id}`);
    }
  },
);

function png(width: number, height: number): Uint8Array<ArrayBuffer> {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const line = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, Date.now() % 200)]);
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(Buffer.concat(Array<Buffer>(height).fill(line)))),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}

test(
  'a dive with a photo shows it on its page and in the filtered log',
  { tag: ['@03-4.1', '@03-1.2', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    const number = 300;
    const session = await ownerSession(device.lane);
    const caption = `Journey photo ${Date.now()}`;
    const form = new FormData();
    form.set('file', new Blob([png(800, 600)], { type: 'image/png' }), 'journey.png');
    const uploaded = await fetch(`${SITE_URL}/api/v1/admin/dives/${number}/attachments`, {
      method: 'POST',
      headers: { cookie: `${session.name}=${session.value}`, origin: SITE_URL },
      body: form,
    });
    expect(uploaded.status).toBe(201);
    const { id } = (await uploaded.json()) as { id: string };
    try {
      expect(
        (await ownerApi(device.lane, 'PATCH', `/api/v1/admin/attachments/${id}`, { caption }))
          .status,
      ).toBe(200);
      await device.signedOut();

      await journey.step('the photo on the dive page', async () => {
        await page.goto(`/dive/${number}`);
        await expect(heading(device, 'Photos')).toBeAttached();
        const open = page.getByRole('button', { name: `Open photo ${caption}` });
        await press(device, open);
        await expect(page.getByRole('dialog').locator('img')).toBeVisible();
        await expect(page.getByRole('dialog')).toContainText(caption);
        await settle(device);
        await journey.look('photo large', { axe: false });
      });

      await journey.step('the filter with photos finds it', async () => {
        await page.goto('/dive');
        await press(device, page.getByRole('button', { name: 'with photos' }));
        await expect(heading(device, /^1 of \d+ dives$/)).toBeAttached();
        await expect(rowsOf(device)).toHaveCount(1);
        await expect(page.locator(`#dive-row-${number} img`)).toBeAttached();
      });
    } finally {
      await ownerApi(device.lane, 'DELETE', `/api/v1/admin/attachments/${id}`);
    }
  },
);

test(
  'the log page without map tiles still shows the world',
  { tag: ['@03-1.1', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signedOut();
    journey.expectErrors(/ERR_FAILED/);
    await page.route(/\/tiles\/index\.json/, (route) => route.abort('failed'));

    await journey.step('the flat world map with dots', async () => {
      await page.goto('/dive');
      await centre(heading(device, 'Map and filters'));
      await page.waitForTimeout(8_000);
      await expect(page.locator('.globe .fallback svg').first()).toBeVisible();
      await expect(page.locator('.globe.ready')).toHaveCount(0);
      expect(await page.locator('.globe .fallback circle').count()).toBeGreaterThan(50);
      await settle(device);
      await journey.look('log without tiles', { axe: false });
    });
  },
);
