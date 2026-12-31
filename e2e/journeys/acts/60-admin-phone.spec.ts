import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { HomeScreen } from '../ios/homeScreen.ts';
import { listPages } from '../ios/inspector.ts';
import { journeyIphone, simctl } from '../ios/simulator.ts';
import { openOnPhone } from '../support/device/ios.ts';
import { ownerApi } from '../support/device/session.ts';
import type { Device } from '../support/device/types.ts';
import { expect, test, type Journey } from '../support/journey.ts';
import { extractLink, waitForMail } from '../support/mailpit.ts';
import { OWNER, SITE_URL } from '../support/paths.ts';
import { writeCloudExport } from './files/phone-cloud-export.ts';

/** Dennis on a dive trip with one thumb: docs/flows/06-admin-phone.md, ios lane only. */

const PHOTO = path.join(import.meta.dirname, 'files', 'phone-photo.jpg');
const HEIC = path.join(import.meta.dirname, 'files', 'phone-photo.heic');
const SAFARI = 'com.apple.mobilesafari';

const stamp = () => Date.now().toString(36);
const api = (method: string, pathname: string, body?: unknown) =>
  ownerApi('ios', method, `/api/v1${pathname}`, body);

interface StoredDive {
  number: number;
  date: string;
  duration_min: number;
  max_depth_m: number;
  site_id: string | null;
  section: string | null;
  people_ids: string[];
  visibility: string;
  visibility_m: number | null;
  title: string;
  cover_attachment_id: string | null;
  attachments: { id: string; mime: string; caption: string }[];
}

async function storedDive(number: number): Promise<StoredDive> {
  const answer = await api('GET', `/admin/dives/${number}`);
  expect(answer.status).toBe(200);
  return answer.json as StoredDive;
}

/** Scroll the target to the middle, as a thumb would, then tap it for real. */
async function touch(device: Device, target: Locator): Promise<void> {
  await target.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await device.page.waitForTimeout(300);
  await device.hand.tap(target);
}

/**
 * Where an element is in what can be seen. Safari on the iPhone gives client rectangles from
 * the top of the visual viewport (checked against screenshots), so the keyboard starts at
 * `visualViewport.height`.
 */
const place = (target: Locator) =>
  target.evaluate((element) => {
    const box = element.getBoundingClientRect();
    return {
      top: Math.round(box.top),
      bottom: Math.round(box.bottom),
      height: Math.round(box.height),
      visible: Math.round(window.visualViewport!.height),
      layout: window.innerHeight,
    };
  });

const keyboardIsOpen = (page: Page) =>
  // Not innerHeight: Safari shrinks that too once it slides the page up for the keyboard.
  page.evaluate(() => document.documentElement.clientHeight - window.visualViewport!.height > 150);

async function closeKeyboard(page: Page): Promise<void> {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect.poll(() => keyboardIsOpen(page)).toBe(false);
  await page.waitForTimeout(300);
}

async function expectInView(target: Locator, what: string): Promise<void> {
  const at = await place(target);
  expect(at.top, `${what}: top of the field`).toBeGreaterThanOrEqual(0);
  expect(at.bottom, `${what}: the keyboard starts at ${at.visible}`).toBeLessThanOrEqual(
    at.visible,
  );
}

/** A real tap that opens the keyboard, the field checked to stay in view, then the text over the old. */
async function typeByHand(device: Device, field: Locator, text: string): Promise<void> {
  await touch(device, field);
  await expect.poll(() => keyboardIsOpen(device.page)).toBe(true);
  await device.page.waitForTimeout(700);
  await expectInView(field, String(field));
  await field.evaluate((element: HTMLInputElement) => element.select());
  await device.hand.typeOn(text);
}

/** A tap while the keyboard is up: the finger can only reach what the keyboard leaves free. */
async function tapAboveKeyboard(device: Device, target: Locator): Promise<void> {
  await target.waitFor();
  await expectInView(target, String(target));
  const at = await target.evaluate((element) => {
    const box = element.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  });
  await device.hand.tap(at);
}

const atLeast = async (target: Locator, height: number) =>
  expect((await place(target)).height, String(target)).toBeGreaterThanOrEqual(height);

/** The request fails as it does without a connection, without closing the stack for others. */
const cutFetch = (page: Page) =>
  page.evaluate(() => {
    const keep = window as unknown as { realFetch?: typeof fetch };
    keep.realFetch ??= window.fetch;
    window.fetch = () => Promise.reject(new TypeError('Load failed'));
  });
const mendFetch = (page: Page) =>
  page.evaluate(() => {
    window.fetch = (window as unknown as { realFetch: typeof fetch }).realFetch;
  });

/** The harness has to look for the page again after Safari showed another tab or app. */
const reattach = (page: Page) => (page as unknown as { disconnect(): void }).disconnect();

/** Back to one tab: with more, Safari shows a tab bar on its side, over the page of the next act. */
const oneTab = async (page: Page) => {
  openOnPhone(journeyIphone().udid, `${SITE_URL}/health`);
  await page.waitForTimeout(2_000);
  // Also forgets the requests of the Safari that was closed.
  (page as unknown as { reattach(): void }).reattach();
  await page.waitForURL(`${SITE_URL}/health`);
  expect(await listPages()).toHaveLength(1);
};

/**
 * Wait for what a save set off before leaving by address: a data request cut off by a new page
 * makes SvelteKit load the old address again, over the new one.
 */
async function settle(page: Page): Promise<void> {
  await page.waitForTimeout(500);
  await page.waitForLoadState('networkidle');
}

/** The tabs hide behind the admin bar once the page is scrolled, so go to the top first. */
async function openLocationTab(device: Device): Promise<void> {
  await device.page.evaluate(() => window.scrollTo(0, 0));
  await device.page.waitForTimeout(500);
  await device.hand.tap(device.page.getByRole('tab', { name: /^Location/ }));
}

/** Other acts log dives in the same stack, so take the number that is free right before Save. */
async function takeFreeNumber(page: Page): Promise<number> {
  const number = await nextNumber();
  const field = page.getByLabel('Number');
  if ((await field.inputValue()) !== String(number)) await field.fill(String(number));
  return number;
}

async function removeDives(...numbers: number[]): Promise<void> {
  for (const number of numbers) if (number) await api('DELETE', `/admin/dives/${number}`);
}

async function nextNumber(): Promise<number> {
  return ((await api('GET', '/admin/dives/next-number')).json as { number: number }).number;
}

/** A dive to work on, made beside the browser. */
async function makeDive(more: Record<string, unknown> = {}): Promise<number> {
  const create = async () =>
    api('POST', '/admin/dives', {
      number: await nextNumber(),
      date: '1997-03-04',
      duration_min: 40,
      max_depth_m: 18,
      visibility: 'draft',
      ...more,
    });
  // other acts log dives in the same stack and may take the number first
  let made = await create();
  for (let attempt = 0; made.status === 409 && attempt < 5; attempt += 1) made = await create();
  expect(made.status, JSON.stringify(made.json)).toBe(201);
  return (made.json as { number: number }).number;
}

const backup = (page: Page, key: string) =>
  page.evaluate((name) => localStorage.getItem(`dl-dive-backup:${name}`), key);

async function pickByHand(device: Device, box: Locator, typed: string, option: string) {
  await typeByHand(device, box, typed);
  await tapAboveKeyboard(
    device,
    device.page.getByRole('option', { name: new RegExp(option) }).first(),
  );
  await closeKeyboard(device.page);
}

/** Tap "Send me a link"; the e-mail keyboard may be in the way, then close it first. */
async function sendLink(device: Device, journey: Journey): Promise<void> {
  const button = device.page.getByRole('button', { name: 'Send me a link' });
  const at = await place(button);
  if (at.bottom > at.visible)
    journey.note({
      severity: 'polish',
      category: 'visual',
      title: 'The keyboard covers part of "Send me a link"',
      detail: `the button is at ${at.top}-${at.bottom}, the keyboard starts at ${at.visible}`,
    });
  await closeKeyboard(device.page);
  await touch(device, button);
}

test(
  'sign in on the phone with the mailed link, which opens in a new tab',
  { tag: ['@06-1.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    const screen = new HomeScreen(journeyIphone().udid);
    const oldTab = `login-${stamp()}`;
    let link = '';
    await device.signedOut();

    try {
      await journey.step('the login page', async () => {
        await page.goto('/admin');
        await page.waitForURL(/\/admin\/login\?next=/);
        const email = page.getByLabel('E-mail');
        await expect(email).toHaveAttribute('type', 'email');
        await expect(email).toHaveAttribute('autocomplete', 'email');
        await atLeast(email, 44);
        await atLeast(page.getByRole('button', { name: 'Send me a link' }), 44);
        await journey.look('login');
      });

      await journey.step('ask for the link with the e-mail keyboard', async () => {
        const since = new Date();
        const email = page.getByLabel('E-mail');
        await typeByHand(device, email, OWNER);
        expect(screen.findLabel('@'), 'the e-mail keyboard has an @ key').toBeTruthy();
        await sendLink(device, journey);
        await expect(page.getByText(/sign-in link is on its way/)).toBeVisible();
        await expect(page.getByText(/It is valid for 2 minutes/)).toBeVisible();
        const mail = await waitForMail({ to: OWNER, subject: 'Sign in', since });
        link = extractLink(mail, /\/api\/v1\/auth\/verify/);
      });

      await journey.step('the link from the mail opens a new tab on the dives', async () => {
        await page.evaluate((title) => void (document.title = title), oldTab);
        openOnPhone(journeyIphone().udid, link, false);
        await page.waitForTimeout(2_000);
        reattach(page);
        await page.waitForURL(`${SITE_URL}/admin`);
        await expect(page.getByRole('heading', { level: 1 })).toContainText('Dives');
        const titles = (await listPages()).map((candidate) => candidate.title);
        expect(titles, 'the tab with the login page stays behind').toContain(oldTab);
      });

      await journey.step('a used link says so to someone without a session', async () => {
        // with a session the login page sends straight on to the dives, without the message
        await device.signedOut();
        openOnPhone(journeyIphone().udid, link, false);
        await page.waitForTimeout(2_000);
        reattach(page);
        await expect(
          page.getByText('That link has expired or was already used. Request a new one.'),
        ).toBeVisible();
      });
    } finally {
      await oneTab(page);
    }
  },
);

test(
  'between two dives: log the dive just made like the previous one, with a photo',
  { tag: ['@06-1.2', '@06-3.1', '@06-4.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    const made: number[] = [];
    journey.expectErrors(/Load failed/);
    await device.signIn();
    try {
      await journey.step('the admin bar on a phone', async () => {
        await page.goto('/admin');
        const bar = page.locator('header.bar');
        const height = (await place(bar)).height;
        expect(height, 'three rows').toBeGreaterThan(120);
        expect(height, 'three rows').toBeLessThan(180);
        await page.evaluate(() => window.scrollTo(0, 1_500));
        await page.waitForTimeout(500);
        expect((await place(bar)).top, 'the bar stays at the top').toBe(0);
        await device.hand.tap(page.getByRole('button', { name: /^Menu/ }));
        await expect(page.getByRole('link', { name: 'view site' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible();
        const everywhere = page.getByRole('button', { name: 'Sign out everywhere' });
        expect((await place(everywhere)).height, 'its height').toBeGreaterThanOrEqual(44);
        await expect(page.getByRole('button', { name: /^Repository:/ })).toBeVisible();
        await journey.look('admin menu');
        await device.hand.tap(page.getByRole('button', { name: /^Menu/ }));
      });

      await journey.step('the owner bar of a public page leads to a new dive', async () => {
        await page.goto('/dive/674');
        for (const name of ['Edit', '+ New dive'])
          await atLeast(page.getByRole('link', { name, exact: true }), 44);
        await touch(device, page.getByRole('link', { name: '+ New dive', exact: true }));
        await page.waitForURL(/\/admin\/dives\/new/);
        await expect(page.getByRole('form', { name: 'New dive' })).toBeVisible();
      });

      let number = 0;
      const today = await page.getByLabel('Date').inputValue();
      const template = (await api('GET', `/admin/dives/template?date=${today}`)).json as {
        previous: { number: number; site_id: string; people_ids?: string[] };
      };

      await journey.step('the fields suit a phone', async () => {
        await expect(page.getByLabel('Number')).toHaveAttribute('inputmode', 'numeric');
        await expect(page.getByLabel('Duration (min)')).toHaveAttribute('inputmode', 'numeric');
        await expect(page.getByLabel('Max depth (m)')).toHaveAttribute('inputmode', 'decimal');
        await expect(page.getByLabel('Date')).toHaveAttribute('type', 'date');
        await expect(page.getByLabel('Time in')).toHaveAttribute('type', 'time');
        const small = await page.evaluate(() =>
          [
            ...document.querySelectorAll(
              '.dive-form input:not([type=checkbox], [type=file]), .dive-form select, .dive-form textarea',
            ),
          ]
            .filter((field) => parseFloat(getComputedStyle(field).fontSize) < 16)
            .map((field) => field.outerHTML.slice(0, 80)),
        );
        expect(small, 'under 16 px makes Safari zoom').toEqual([]);
        await journey.look('new dive');
        const number = await place(page.getByLabel('Number'));
        const sticksOut = await page.evaluate(() => {
          const right = (id: string) => document.getElementById(id)!.getBoundingClientRect().right;
          return ['date', 'time_in', 'time_out'].filter(
            (name) => right(`dl-dive-${name}`) > right('dl-dive-number') + 1,
          );
        });
        expect(number.height).toBeGreaterThanOrEqual(44);
        if (sticksOut.length)
          journey.note({
            severity: 'polish',
            category: 'visual',
            title: 'Date and time fields stick out of the form',
            detail: `${sticksOut.join(', ')} are wider than the other fields and cross the card border`,
          });
      });

      await journey.step('an empty save shows the first missing field', async () => {
        await touch(device, page.getByRole('button', { name: 'Save', exact: true }));
        await expect(page.getByText('Enter the maximum depth')).toBeVisible();
        const first = page.locator(':focus');
        await expect(first).toHaveAttribute('id', 'dl-dive-duration_min');
        await page.waitForTimeout(800);
        const at = await place(first);
        const bar = await place(page.locator('.save-bar'));
        const covered = Math.min(at.visible, bar.top);
        expect(at.top, 'the field with the error is on the screen').toBeGreaterThanOrEqual(0);
        expect(at.top, 'the field with the error is in reach').toBeLessThan(at.visible);
        if (at.bottom > covered)
          journey.note({
            severity: 'polish',
            category: 'visual',
            title: 'The field with the error is half hidden after a refused save',
            detail: `the field ends at ${at.bottom}; the Save bar and keyboard leave ${covered}; keyboard open: ${await keyboardIsOpen(page)}`,
          });
        await closeKeyboard(page);
      });

      await journey.step('same as previous dive, the times and the depth', async () => {
        await touch(
          device,
          page.getByRole('button', { name: 'Same as previous dive', exact: true }),
        );
        await page.getByLabel('Time in').fill('10:05');
        await page.getByLabel('Time out').fill('10:52');
        await expect(page.getByLabel('Duration (min)')).toHaveValue('47');
        await typeByHand(device, page.getByLabel('Max depth (m)'), '21.4');
        await closeKeyboard(page);
      });

      await journey.step('a section stays open over a visit', async () => {
        const conditions = page.getByText('Conditions', { exact: true }).first();
        await touch(device, conditions);
        await page.waitForTimeout(800);
        await page.reload();
        await expect(page.getByLabel('Visibility (m)')).toBeVisible();
        await expect(page.getByLabel('Max depth (m)')).toHaveValue('21.4');
        await touch(device, page.getByRole('button', { name: 'Keep' }));
        await touch(device, conditions);
      });

      await journey.step('the photo fields offer the camera and the library', async () => {
        const library = page.locator('input[type=file][multiple]');
        const camera = page.locator('input[type=file][capture]');
        await expect(library).toHaveCount(1);
        await expect(camera).toHaveCount(1);
        await expect(camera).toHaveAttribute('capture', 'environment');
        expect(await library.getAttribute('capture'), 'the library is not the camera').toBeNull();
        await expect(page.getByText('Choose files', { exact: true })).toBeVisible();
        await expect(page.getByText('Take a photo', { exact: true })).toBeVisible();
        await device.upload(library, [PHOTO]);
        await expect(page.getByText('phone-photo.jpg', { exact: true }).first()).toBeVisible();
      });

      await journey.step('save with one tap', async () => {
        number = await takeFreeNumber(page);
        await touch(device, page.getByRole('button', { name: 'Save', exact: true }));
        await page.waitForURL(new RegExp(`/admin/dives/${number}$`));
        made.push(number);
        await expect.poll(async () => (await storedDive(number)).attachments.length).toBe(1);
        const stored = await storedDive(number);
        expect(stored).toMatchObject({
          max_depth_m: 21.4,
          duration_min: 47,
          site_id: template.previous.site_id,
          date: today,
        });
        expect(stored.cover_attachment_id).toBe(stored.attachments[0]!.id);
        await journey.look('saved dive');
      });

      const files = page.getByRole('group', { name: 'Upload files' });
      await journey.step('a photo on the saved dive uploads at once', async () => {
        await device.upload(files.locator('input[type=file][multiple]'), [HEIC]);
        await expect.poll(async () => (await storedDive(number)).attachments.length).toBe(2);
        const added = (await storedDive(number)).attachments[1]!;
        expect(added.mime, 'a HEIC photo is stored as JPEG').toBe('image/jpeg');
      });

      await journey.step('a caption saves by itself', async () => {
        const caption = page.getByLabel('Caption of phone-photo.jpg');
        await expect(page.getByLabel('Caption of phone-photo.heic')).toBeVisible();
        await page.waitForTimeout(1_500);
        await touch(device, caption);
        await expect.poll(() => keyboardIsOpen(page)).toBe(true);
        await page.waitForTimeout(700);
        await expectInView(caption, 'the caption');
        // fill, not typeOn: the row saves on "change", which only fill fires
        await caption.fill('Surface');
        await closeKeyboard(page);
        await expect
          .poll(async () => (await storedDive(number)).attachments[0]!.caption)
          .toBe('Surface');
      });

      await journey.step('without a connection the file has to be chosen again', async () => {
        await cutFetch(page);
        await device.upload(files.locator('input[type=file][multiple]'), [PHOTO]);
        await expect(page.getByText('phone-photo.jpg: upload failed').first()).toBeVisible();
        await mendFetch(page);
        expect((await storedDive(number)).attachments).toHaveLength(2);
        // the page reloads its data after a failed upload: leave before the dive is removed
        await page.goto('/admin');
        await expect(page.locator('header.bar')).toBeVisible();
      });
    } finally {
      await removeDives(...made);
    }
  },
);

test(
  'the site list, its button and Save stay above the keyboard',
  { tag: ['@06-3.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signIn();
    await page.goto('/admin/dives/new');

    await journey.step('the field in use and Save', async () => {
      const depth = page.getByLabel('Max depth (m)');
      await typeByHand(device, depth, '12');
      const save = await place(page.getByRole('button', { name: 'Save', exact: true }));
      if (save.bottom > save.visible)
        journey.note({
          severity: 'polish',
          category: 'visual',
          title: 'The keyboard covers the Save bar',
          detail: `Save ends at ${save.bottom}, the keyboard starts at ${save.visible} (layout ${save.layout}); close the keyboard first`,
        });
      await closeKeyboard(page);
      await expectInView(
        page.getByRole('button', { name: 'Save', exact: true }),
        'Save without the keyboard',
      );
    });

    await journey.step('the list of sites and "+ New site" under it', async () => {
      const site = page.getByRole('combobox', { name: 'Site' });
      await touch(device, site);
      await expect.poll(() => keyboardIsOpen(page)).toBe(true);
      await page.waitForTimeout(900);
      await journey.look('site list with keyboard', { axe: false });
      await expectInView(page.getByRole('button', { name: '+ New site' }), '+ New site');
    });
    await closeKeyboard(page);
    await page.evaluate(() => localStorage.clear());
  },
);

test(
  'a saved dive offers the photo library as well as the camera',
  { tag: ['@06-4.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signIn();
    const number = await makeDive();
    try {
      await journey.step('one field for the library, one for the camera', async () => {
        await page.goto(`/admin/dives/${number}`);
        const files = page.getByRole('group', { name: 'Upload files' });
        const library = files.locator('input[type=file][multiple]');
        const camera = files.locator('input[type=file][capture]');
        await expect(files.locator('input[type=file]')).toHaveCount(2);
        expect(
          await library.getAttribute('capture'),
          'capture makes the iPhone open the camera, not the library',
        ).toBeNull();
        await expect(camera).toHaveAttribute('capture', 'environment');
      });
    } finally {
      await removeDives(number);
    }
  },
);

test(
  'import the day from the computer, walk the drafts and publish',
  { tag: ['@06-5.1', '@06-3.2', '@06-2.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }, testInfo) => {
    const { page } = device;
    const serial = 0xf0000000 + (Date.now() % 0x0fffffff);
    const day = new Date(Date.UTC(1998, 0, 1, 9, 0) + (serial % 300) * 86_400_000);
    const at = (minutes: number) => new Date(day.getTime() + minutes * 60_000);
    const file = testInfo.outputPath('phone-export.db');
    writeCloudExport(file, serial, [
      { number: 11, start: at(0), maxDepth: 24.5, minutes: 42 },
      { number: 12, start: at(150), maxDepth: 17, minutes: 55 },
    ]);
    let drafts: number[] = [];
    journey.expectErrors(/Load failed/);
    await device.signIn();
    try {
      await journey.step('the import page', async () => {
        await page.goto('/admin');
        await touch(
          device,
          page.getByRole('link', { name: 'Import', exact: true }).filter({ visible: true }),
        );
        await page.waitForURL(/\/admin\/import/);
        await expect(page.getByText(/Export \(\*\.db\)/).first()).toBeVisible();
        const fields = page.locator('input[type=file]');
        await expect(fields).toHaveCount(3);
        const accepts = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLInputElement>('input[type=file]')].map((f) => f.accept),
        );
        expect(accepts[0], 'the Cloud field accepts any file').toBe('');
        expect(accepts.slice(1).join()).toContain('.xml');
        await journey.look('import');
      });

      const cloud = page.locator('input[type=file]').first();
      const preview = page.getByRole('region', { name: /^Preview/ });
      await journey.step('without a connection the file cannot be read', async () => {
        await cutFetch(page);
        await device.upload(cloud, [file]);
        await expect(page.getByText('Could not read the file').first()).toBeVisible();
        await mendFetch(page);
      });

      await journey.step('the preview on one column', async () => {
        await device.upload(cloud, [file]);
        await expect(preview).toBeVisible();
        const rows = preview.locator('label.dive-row');
        await expect(rows).toHaveCount(2);
        for (const row of await rows.all()) await atLeast(row, 61);
        await expect(preview.getByLabel('Clock offset')).toBeVisible();
        await expect(preview.getByRole('combobox', { name: 'Belongs to' }).first()).toBeVisible();
        for (const name of ['Import', 'Cancel'])
          await atLeast(preview.getByRole('button', { name, exact: true }), 44);
        await journey.look('import preview');
      });

      await journey.step('the clock offset for a computer left on home time', async () => {
        const row = preview.locator('label.dive-row').first();
        // the proposed draft number moves when other acts log dives
        const text = async () => (await row.innerText()).replace(/new draft #\d+/, 'new draft');
        const before = await text();
        await typeByHand(device, preview.getByLabel('Clock offset'), '+7 h');
        await closeKeyboard(page);
        await expect.poll(text).not.toBe(before);
        await expect(row).toContainText('(computer ');
        await typeByHand(device, preview.getByLabel('Clock offset'), '');
        await closeKeyboard(page);
        await expect.poll(text).toBe(before);
      });

      await journey.step('a reload loses the preview, and nothing was written', async () => {
        await settle(page);
        await page.reload();
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(preview).toHaveCount(0);
        await settle(page);
        await device.upload(cloud, [file]);
        await expect(preview.locator('label.dive-row')).toHaveCount(2);
      });

      await journey.step('a tap on the row unticks and ticks a dive', async () => {
        const row = preview.locator('label.dive-row').first();
        const tick = row.getByRole('checkbox');
        await touch(device, row);
        await expect(tick).not.toBeChecked();
        await touch(device, row);
        await expect(tick).toBeChecked();
      });

      await journey.step('a failed import keeps the preview', async () => {
        const run = preview.getByRole('button', { name: 'Import', exact: true });
        await cutFetch(page);
        await touch(device, run);
        await expect(page.getByText('Import failed').first()).toBeVisible();
        await expect(preview).toBeVisible();
        await mendFetch(page);
        await touch(device, run);
        await expect(page.getByRole('heading', { name: 'Imported' })).toBeVisible({
          timeout: 30_000,
        });
        drafts = await page.evaluate(() =>
          [...document.querySelectorAll('p.created a')].map((link) =>
            Number(link.textContent!.replace(/\D/g, '')),
          ),
        );
        expect(drafts).toHaveLength(2);
        await expect(page.getByRole('link', { name: 'Review drafts' })).toBeVisible();
      });

      const [first, second] = drafts as [number, number];
      await journey.step('open the first draft and walk to the next and back', async () => {
        await touch(device, page.getByRole('link', { name: `Open draft #${first}` }));
        await page.waitForURL(new RegExp(`/admin/dives/${first}$`));
        const next = page.getByRole('button', { name: 'Save & next draft' });
        await touch(device, next);
        await page.waitForURL(new RegExp(`/admin/dives/${second}$`));
        await touch(device, page.getByRole('link', { name: 'Previous draft' }));
        // An untouched draft asks nothing on the way out.
        await page.waitForURL(new RegExp(`/admin/dives/${first}$`));
      });

      await journey.step('complete the draft and publish it', async () => {
        await pickByHand(
          device,
          page.getByRole('combobox', { name: 'Site' }),
          'Slijk',
          'Slijk-Ewijk',
        );
        await touch(device, page.getByText('Publishing', { exact: true }).first());
        const as = page.getByLabel('Published as');
        await as.evaluate((element) => element.scrollIntoView({ block: 'center' }));
        await device.hand.pick(as, 'public');
        await touch(device, page.getByRole('button', { name: 'Save', exact: true }));
        await expect(page.getByText(/^\s*Saved \d\d:\d\d/)).toBeVisible();
        const stored = await storedDive(first);
        expect(stored.visibility).toBe('public');
        expect(stored.site_id).toContain('slijk');
      });

      await journey.step('publish the other from the list of drafts', async () => {
        await settle(page);
        await page.goto('/admin/dives?status=draft');
        const tick = page.getByRole('checkbox', { name: `Select draft #${second}` });
        await touch(device, tick);
        const publish = page.getByRole('button', { name: 'Publish selected drafts (1)' });
        const button = await place(publish);
        const row = await place(tick);
        expect(button.top, 'the button sits above the list').toBeLessThan(row.top);
        await touch(device, publish);
        await expect(page.getByText('1 dive published').first()).toBeVisible();
        expect((await storedDive(second)).visibility).toBe('public');
      });

      await journey.step('find the dive in the lists', async () => {
        await settle(page);
        await page.goto('/admin');
        const search = page.getByPlaceholder('Number, title, site or buddy');
        await atLeast(search, 44);
        for (const name of ['All', 'Public', 'Drafts', 'Private'])
          await atLeast(page.getByRole('button', { name, exact: true }), 44);
        await expect(page.getByRole('button', { name: 'Show 100 more' })).toBeAttached();
        await typeByHand(device, search, String(first));
        await closeKeyboard(page);
        await expect(page).toHaveURL(new RegExp(`q=${first}`));
        const card = page
          .getByRole('row')
          .filter({ has: page.getByRole('checkbox'), visible: true })
          .or(page.getByRole('row').filter({ hasText: 'Slijk-Ewijk' }))
          .first();
        await card.evaluate((element) => element.scrollIntoView({ block: 'center' }));
        const box = await card.boundingBox();
        await device.hand.tap({ x: box!.x + box!.width / 2, y: box!.y + box!.height - 8 });
        await page.waitForURL(new RegExp(`/admin/dives/${first}$`));
      });

      await journey.step('the other lists', async () => {
        for (const list of ['sites', 'people', 'regions']) {
          await page.goto(`/admin/${list}`);
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          const name = page.locator(`main a[href^="/admin/${list}/"]:not([href$="/new"])`).first();
          const view = page.getByRole('link', { name: /^view/ }).first();
          const height = (await place(name)).height;
          if (height < 24)
            journey.note({
              severity: 'polish',
              category: 'accessibility',
              title: `The only link into a record of /admin/${list} is ${height} px high`,
              detail: '06-2.1 step 4; "view" next to it is 44 px and leads to the public page',
            });
          await atLeast(view, 44);
          await journey.look(`${list} list`, { axe: false });
        }
      });
    } finally {
      await removeDives(...drafts);
    }
  },
);

test(
  'standing at a new spot: make the site from the position and log a dive there',
  { tag: ['@06-6.1', '@06-3.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    const { udid } = journeyIphone();
    const screen = new HomeScreen(udid);
    const name = `Phone reef ${stamp()}`;
    const lat = -33 - (Date.now() % 1000) / 500;
    const lon = -30 - (Date.now() % 997) / 500;
    let siteId = '';
    let number = 0;
    // the id check asks for the site and gets 404 while the id is free
    journey.expectErrors(/Load failed/);
    await device.signIn();
    simctl('location', udid, 'set', `${lat.toFixed(5)},${lon.toFixed(5)}`);
    simctl('privacy', udid, 'grant', 'location', SAFARI);
    try {
      const dialog = page.getByRole('dialog');
      await journey.step('a new site from the site box of a new dive', async () => {
        // Asking whether the new id is free answers 404 when it is.
        journey.expectErrors(/status of 404 .*\/admin\/sites\//);
        await page.goto('/admin/dives/new');
        await typeByHand(device, page.getByRole('combobox', { name: 'Site' }), name);
        await page.waitForTimeout(500);
        await tapAboveKeyboard(device, page.getByRole('button', { name: /^\+ New site/ }));
        await expect(dialog).toBeVisible();
        await closeKeyboard(page);
        await expect(dialog.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue(name);
        await expect(dialog.getByText('available')).toBeVisible();
        await journey.look('new site dialog');
      });

      const coordinates = dialog.getByRole('textbox', { name: 'Coordinates' });
      await journey.step('a tap on the map places the pin', async () => {
        const map = dialog.locator('.dl-picker-canvas');
        await touch(device, map);
        await expect(coordinates).not.toHaveValue('');
        for (const zoom of ['Zoom in', 'Zoom out']) {
          const size = (await place(dialog.getByRole('button', { name: zoom }))).height;
          if (size < 44)
            journey.note({
              severity: 'polish',
              category: 'accessibility',
              title: `"${zoom}" on the location map is ${size} px`,
              detail: 'the map needs two fingers to move, so these buttons matter',
            });
        }
      });

      await journey.step('use my location', async () => {
        await touch(device, dialog.getByRole('button', { name: 'Use my location' }));
        const allow = await screen.waitForLabel('Allow', 6_000);
        if (allow) screen.tapNode(allow);
        await expect
          .poll(async () => Number((await coordinates.inputValue()).split(',')[0]), {
            timeout: 20_000,
          })
          .toBeCloseTo(lat, 3);
        expect(Number((await coordinates.inputValue()).split(',')[1])).toBeCloseTo(lon, 3);
        await expect(dialog.getByText('Already known?')).toBeVisible();
        await journey.look('pin at the position', { axe: false });
      });

      await journey.step('without a connection the site is not made', async () => {
        const create = dialog.getByRole('button', { name: 'Create & use' });
        await atLeast(create, 44);
        const country = dialog.getByRole('combobox', { name: 'Country' });
        if ((await country.inputValue()) === '') {
          // a spot at sea has no country of its own; a native select, so no typing
          await country.evaluate((element) => element.scrollIntoView({ block: 'center' }));
          await device.hand.pick(country, { label: 'Netherlands' });
        }
        await cutFetch(page);
        await touch(device, create);
        await expect(dialog.getByText('Could not create the site').first()).toBeVisible();
        await expect(dialog.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue(name);
        await mendFetch(page);
        await touch(device, create);
        await expect(dialog).toBeHidden();
        await expect(page.getByRole('combobox', { name: 'Site' })).toHaveValue(name);
      });

      await journey.step('log the dive there', async () => {
        await page.getByLabel('Time in').fill('14:00');
        await page.getByLabel('Time out').fill('14:39');
        await typeByHand(device, page.getByLabel('Max depth (m)'), '11.5');
        await closeKeyboard(page);
        number = await takeFreeNumber(page);
        await touch(device, page.getByRole('button', { name: 'Save', exact: true }));
        await page.waitForURL(new RegExp(`/admin/dives/${number}$`));
        const stored = await storedDive(number);
        siteId = stored.site_id!;
        expect(stored).toMatchObject({ max_depth_m: 11.5, duration_min: 39 });
        const site = (await api('GET', `/admin/sites/${siteId}`)).json as {
          name: string;
          lat: number;
          lon: number;
        };
        expect(site.name).toBe(name);
        expect(site.lat).toBeCloseTo(lat, 3);
        expect(site.lon).toBeCloseTo(lon, 3);
      });

      await journey.step('the site is known now, and a half-made one is not kept', async () => {
        await settle(page);
        await page.goto('/admin/sites/new');
        await settle(page);
        const field = page.getByRole('textbox', { name: 'Name', exact: true });
        await typeByHand(device, field, name);
        await closeKeyboard(page);
        await expect(page.getByRole('button', { name: `Use this site: ${name}` })).toBeVisible();
        await atLeast(page.getByRole('button', { name: 'Create & log a dive here' }), 44);
        await journey.look('already known', { axe: false });
        await page.reload();
        await expect(field).toHaveValue('');
      });
    } finally {
      await removeDives(number);
      if (siteId) await api('DELETE', `/admin/sites/${siteId}`);
      simctl('privacy', udid, 'reset', 'location', SAFARI);
      simctl('location', udid, 'clear');
    }
  },
);

test(
  'spot a mistake on the public page and fix it: a dive, then its site',
  { tag: ['@06-2.1', '@06-3.2', '@06-6.2', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    const name = `Phone wreck ${stamp()}`;
    const siteId = `nld-phone-${stamp()}`;
    let original: number | null | undefined;
    journey.expectErrors(/Load failed/);
    await device.signIn();
    const site = await api('POST', '/admin/sites', {
      site_id: siteId,
      name,
      type: 'sea',
      country: 'NLD',
      lat: 52.6,
      lon: 3.9,
    });
    expect(site.status, JSON.stringify(site.json)).toBe(201);
    try {
      await journey.step('from the public dive into the form', async () => {
        await page.goto('/dive/520');
        original = (await storedDive(520)).visibility_m;
        const edit = page.getByRole('link', { name: 'Edit', exact: true });
        await atLeast(edit, 44);
        await touch(device, edit);
        await page.waitForURL(/\/admin\/dives\/520$/);
        await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
        await journey.look('dive 520 form');
      });

      await journey.step('change one value in its section', async () => {
        await touch(device, page.getByText('Conditions', { exact: true }).first());
        const field = page.getByLabel('Visibility (m)');
        const wanted = original === 7 ? 8 : 7;
        await typeByHand(device, field, String(wanted));
        await closeKeyboard(page);
        await touch(device, page.getByRole('button', { name: 'Save', exact: true }));
        await expect(page.getByText(/^\s*Saved \d\d:\d\d/)).toBeVisible();
        expect((await storedDive(520)).visibility_m).toBe(wanted);
        await typeByHand(device, field, original == null ? '' : String(original));
        await closeKeyboard(page);
        await touch(device, page.getByRole('button', { name: 'Save', exact: true }));
        await expect.poll(async () => (await storedDive(520)).visibility_m).toBe(original);
        await touch(device, page.getByText('Conditions', { exact: true }).first());
      });

      await journey.step('a commons site keeps its shared fields', async () => {
        await settle(page);
        await page.goto('/dive/sites/fra-ressel');
        await touch(device, page.getByRole('link', { name: 'Edit site' }));
        await page.waitForURL(/\/admin\/sites\/fra-ressel/);
        await expect(page.getByText(/comes from the shared commons/)).toBeVisible();
        await expect(page.getByRole('textbox', { name: 'Name', exact: true })).not.toBeEditable();
        await journey.look('commons site');
      });

      await journey.step('fix the own site', async () => {
        await settle(page);
        await page.goto(`/dive/sites/${siteId}`);
        await touch(device, page.getByRole('link', { name: 'Edit site' }));
        await page.waitForURL(new RegExp(`/admin/sites/${siteId}`));
        const area = page.getByLabel(/^Area/);
        await typeByHand(device, area, 'Off Egmond');
        await closeKeyboard(page);
        const save = page.getByRole('button', { name: 'Save', exact: true });
        await expect(page.getByText('Unsaved changes')).toBeVisible();
        const bar = await place(page.locator('.save-bar'));
        expect(bar.bottom, 'the save bar stays on the screen').toBeLessThanOrEqual(bar.visible);
        await cutFetch(page);
        await touch(device, save);
        await expect(page.getByText('Save failed').first()).toBeVisible();
        await expect(area).toHaveValue('Off Egmond');
        await mendFetch(page);
        await touch(device, save);
        await expect(page.getByText('All saved')).toBeVisible();
        const stored = (await api('GET', `/admin/sites/${siteId}`)).json as { area: string };
        expect(stored.area).toBe('Off Egmond');
      });

      await journey.step('one tap on either map places its pin', async () => {
        await openLocationTab(device);
        const maps = page.locator('.dl-picker-canvas').filter({ visible: true });
        await expect(maps).toHaveCount(2);
        const entry = page.getByRole('textbox', { name: 'Entry point coordinates' });
        await expect(entry).toHaveValue('');
        await expect(page.locator('.dl-picker-status').filter({ hasText: 'Loading' })).toHaveCount(
          0,
        );
        await touch(device, maps.nth(1));
        await expect(entry).not.toHaveValue('');
        await journey.look('location tab', { axe: false });
      });

      await journey.step('a reload loses what was typed in a site form', async () => {
        await page.reload();
        await openLocationTab(device);
        await expect(page.getByRole('textbox', { name: 'Entry point coordinates' })).toHaveValue(
          '',
        );
      });
    } finally {
      await api('DELETE', `/admin/sites/${siteId}`);
      if (original !== undefined && (await storedDive(520)).visibility_m !== original)
        journey.note({
          severity: 'bug',
          category: 'functional',
          title: 'Dive 520 of the run was left changed',
          detail: `visibility_m should be ${original}`,
        });
    }
  },
);

test(
  'the tabs of a site stay in reach under the admin bar',
  { tag: ['@06-6.2', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signIn();

    await journey.step('scroll down a site', async () => {
      await page.goto('/admin/sites/fra-ressel');
      await expect(page.getByRole('tab', { name: 'Details' })).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 900));
      await page.waitForTimeout(600);
      await journey.look('site tabs scrolled', { axe: false });
      const bar = await place(page.locator('header.bar'));
      const tabs = await place(page.getByRole('tab', { name: 'Details' }));
      expect(tabs.top, `the admin bar ends at ${bar.bottom}`).toBeGreaterThanOrEqual(bar.bottom);
    });
  },
);

test(
  'lose nothing when the connection drops, the page reloads or another app comes in front',
  { tag: ['@06-7.1', '@06-7.2', '@06-7.3', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    const { udid } = journeyIphone();
    await device.signIn();
    const number = await makeDive();
    const section = page.getByLabel('Section / line');
    const save = page.getByRole('button', { name: 'Save', exact: true });
    const unsaved = page.getByText('Unsaved changes', { exact: false }).first();
    journey.expectErrors(/Load failed/);
    try {
      await journey.step('typing goes on and Save says it failed', async () => {
        await page.goto(`/admin/dives/${number}`);
        await cutFetch(page);
        await typeByHand(device, section, 'upstream');
        await closeKeyboard(page);
        await touch(device, save);
        await expect(page.getByText(/No connection\. Your changes are kept/).first()).toBeVisible();
        await expect(section).toHaveValue('upstream');
        await expect(unsaved).toBeVisible();
        expect(await backup(page, String(number))).toContain('upstream');
      });

      const dives = page.locator('header.bar').getByRole('link', { name: 'Dives', exact: true });
      await journey.step('a link asks before it throws the changes away', async () => {
        await touch(device, dives);
        await expect(page.getByRole('dialog')).toContainText('Leave without saving?');
        await atLeast(page.getByRole('button', { name: 'Stay' }), 44);
        await touch(device, page.getByRole('button', { name: 'Stay' }));
        await expect(section).toHaveValue('upstream');
        await mendFetch(page);
      });

      await journey.step('a slow connection: the save arrives when it is back', async () => {
        await device.offline(true);
        try {
          await touch(device, save);
          await expect(page.getByRole('button', { name: 'Saving' })).toBeVisible();
          await page.waitForTimeout(3_000);
          await expect(section).toHaveValue('upstream');
        } finally {
          await device.offline(false);
        }
        await expect(page.getByText(/^\s*Saved \d\d:\d\d/)).toBeVisible({ timeout: 30_000 });
        expect((await storedDive(number)).section).toBe('upstream');
      });

      await journey.step('a reload brings the form back', async () => {
        await typeByHand(device, section, 'downstream');
        await closeKeyboard(page);
        await page.waitForTimeout(600);
        await page.reload();
        await expect(page.getByText(/Unsaved changes from .* were restored\./)).toBeVisible();
        await expect(section).toHaveValue('downstream');
        await atLeast(page.getByRole('button', { name: 'Discard them' }), 44);
        await atLeast(page.getByRole('button', { name: 'Keep' }), 44);
        await journey.look('restored form');
        await touch(device, page.getByRole('button', { name: 'Keep' }));
        expect((await storedDive(number)).section).toBe('upstream');
      });

      await journey.step('another app comes in front', async () => {
        await typeByHand(device, section, 'E1');
        await page.evaluate(() => {
          Object.assign(window, { journeyStayed: true, journeyHidden: null });
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden')
              Object.assign(window, {
                journeyHidden: localStorage.getItem(
                  `dl-dive-backup:${location.pathname.split('/').pop()}`,
                ),
              });
          });
        });
        simctl('launch', udid, 'com.apple.Preferences');
        await page.waitForTimeout(3_000);
        simctl('launch', udid, SAFARI);
        await page.waitForTimeout(2_000);
        const after = await page.evaluate(() => {
          const kept = window as unknown as { journeyStayed?: boolean; journeyHidden?: string };
          return { stayed: kept.journeyStayed === true, hidden: kept.journeyHidden ?? '' };
        });
        expect(after.stayed, 'the page was not reloaded').toBe(true);
        expect(after.hidden, 'the backup was there when the page was hidden').toContain('E1');
        await expect(section).toHaveValue('E1');
        await closeKeyboard(page);
        await touch(device, save);
        await expect.poll(async () => (await storedDive(number)).section).toBe('E1');
      });

      await journey.step('choosing to leave without a connection drops the changes', async () => {
        await typeByHand(device, section, 'thrown away');
        await closeKeyboard(page);
        await page.waitForTimeout(600);
        await cutFetch(page);
        await touch(device, dives);
        await touch(device, page.getByRole('button', { name: 'Leave', exact: true }));
        await expect.poll(() => backup(page, String(number))).toBeNull();
      });

      await journey.step('a reload loses the photos waiting on a new dive', async () => {
        await settle(page);
        await page.goto('/admin/dives/new');
        await settle(page);
        await device.upload(page.locator('input[type=file][multiple]'), [PHOTO]);
        await expect(page.getByText('phone-photo.jpg', { exact: true }).first()).toBeVisible();
        await typeByHand(device, page.getByLabel('Max depth (m)'), '9');
        await closeKeyboard(page);
        await page.waitForTimeout(600);
        await page.reload();
        await expect(page.getByLabel('Max depth (m)')).toHaveValue('9');
        await expect(page.getByText('phone-photo.jpg', { exact: true })).toHaveCount(0);
        await touch(device, page.getByRole('button', { name: 'Discard them' }));
        await expect(page.getByLabel('Max depth (m)')).toHaveValue('');
      });
    } finally {
      await device.offline(false);
      await removeDives(number);
    }
  },
);

test(
  'the session ends, and the typed changes wait for the new sign-in',
  { tag: ['@06-7.4', '@06-1.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    const { udid } = journeyIphone();
    const screen = new HomeScreen(udid);
    const oldTab = `old-${stamp()}`;
    journey.expectErrors(/status of 401/, /Not signed in/);
    await device.signIn();
    const number = await makeDive();
    const address = `/admin/dives/${number}`;
    const section = page.getByLabel('Section / line');
    const save = page.getByRole('button', { name: 'Save', exact: true });
    try {
      await journey.step('Save says that the session ended and keeps the form', async () => {
        await page.goto(address);
        await typeByHand(device, section, 'kept');
        await closeKeyboard(page);
        await page.context().clearCookies();
        await touch(device, save);
        await expect(
          page.getByText(/^You are signed out\. Your changes are kept/).first(),
        ).toBeVisible();
        await expect(section).toHaveValue('kept');
        expect(await backup(page, String(number))).toContain('kept');
      });

      await journey.step('a reload goes to the login page', async () => {
        await page.reload();
        await page.waitForURL(new RegExp(`/admin/login\\?next=`));
      });

      await journey.step('sign in from the mail, which lands in a new tab', async () => {
        const since = new Date();
        await typeByHand(device, page.getByLabel('E-mail'), OWNER);
        await sendLink(device, journey);
        const mail = await waitForMail({ to: OWNER, subject: 'Sign in', since });
        await page.evaluate((title) => void (document.title = title), oldTab);
        openOnPhone(udid, extractLink(mail, /\/api\/v1\/auth\/verify/), false);
        await page.waitForTimeout(2_000);
        reattach(page);
        await page.waitForURL(`${SITE_URL}/admin`);
        await page.goto(address);
        await expect(page.getByText(/were restored/)).toBeVisible();
        await expect(section).toHaveValue('kept');
        await touch(device, save);
        await expect.poll(async () => (await storedDive(number)).section).toBe('kept');
      });

      await journey.step('the old tab shows what was saved and restores nothing', async () => {
        screen.tapNode((await screen.waitForLabel('Tabs', 5_000))!);
        const tab = await screen.waitForLabel(new RegExp(oldTab), 8_000);
        expect(tab, 'the old tab in the overview').toBeTruthy();
        screen.tapNode(tab!);
        await page.waitForTimeout(2_000);
        reattach(page);
        await page.waitForURL(/\/admin\/login/);
        await page.goto(address);
        await expect(section).toHaveValue('kept');
        await expect(page.getByText(/were restored/)).toBeHidden();
      });
    } finally {
      await removeDives(number);
      await oneTab(page);
    }
  },
);
