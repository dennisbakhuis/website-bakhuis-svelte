import type { Page } from '@playwright/test';
import { extractLink, waitForMail } from '../support/mailpit.ts';
import { expect, test } from '../support/journey.ts';
import { SITE_URL } from '../support/paths.ts';
import {
  api,
  dialog,
  diveFile,
  expectPushed,
  isStored,
  pushedHead,
  pushedSince,
  remove,
  stored,
  toast,
  unique,
} from './files/admin.ts';
import { cloudExport, perdixXml, picture, subsurfaceFile, textFile } from './files/imports.ts';

/** J05-2: import a trip, complete a draft, publish it and ask the buddy to sign. */

interface Dive {
  number: number;
}

interface Named {
  id: string;
  name: string;
  slug: string;
}

const two = (value: number) => String(value).padStart(2, '0');
const between = (low: number, high: number) => low + Math.floor(Math.random() * (high - low));

async function choose(page: Page, field: string, text: string, option: string | RegExp) {
  await page.getByRole('combobox', { name: field }).fill(text);
  await page.getByRole('option', { name: option }).click();
}

test(
  'import a trip, complete a draft, publish it and ask the buddy to sign',
  {
    tag: [
      '@05-3.2',
      '@05-3.4',
      '@05-3.5',
      '@05-3.6',
      '@05-3.7',
      '@05-3.9',
      '@05-4.1',
      '@05-4.2',
      '@05-4.3',
      '@05-4.4',
      '@skip:ios',
    ],
  },
  async ({ device, journey }, testInfo) => {
    const { page } = device;
    if (device.lane === 'chrome') page.setDefaultTimeout(15_000);
    await device.signIn();
    const u = unique();
    const out = (name: string) => testInfo.outputPath(name);
    const serial = 0xdead0000 + between(1, 0xffff);
    const year = 1999;
    const month = between(1, 13);
    const day = between(1, 25);
    const date = (offset: number) => `${year}-${two(month)}-${two(day + offset)}`;
    const computer = between(60_000, 64_000);
    const subsurfaceNo = between(90_000, 99_000);
    const siteName = `Source Journey ${u}`;
    const buddy = { name: `Signe${u}`, email: `signe-${u}@example.org` };
    const noMail = `Nomail${u}`;
    const made = { dives: [] as number[], setup: '' };

    const manual = await api<Dive>('POST', '/admin/dives', {
      number: (await api<{ number: number }>('GET', '/admin/dives/next-number')).number,
      date: date(0),
      time_in: '08:00',
      duration_min: 40,
      max_depth_m: 18,
      visibility: 'draft',
    });
    made.dives.push(manual.number);
    const person = await api<Named>('POST', '/admin/people', {
      first_name: buddy.name,
      email: buddy.email,
    });
    const setup = await api<Named>('POST', '/admin/gear/setups', {
      name: `Journey twinset ${u}`,
      slug: `journey-twinset-${u}`,
      tanks: [{ role: 'back', cylinder: 'D12', volume_l: 24, gas: 'nitrox', o2_pct: 32 }],
      suit: 'Journey drysuit',
      weights_kg: 3,
      item_ids: [],
    });
    made.setup = setup.id;

    const status = page.getByText('● Unsaved changes');
    const importButton = page.getByRole('button', { name: 'Import', exact: true });
    const cloudFile = page.locator('#shearwater-cloud input[type=file]');
    const perdixFiles = page.locator('input[type=file][multiple][accept*=".xml"]');
    const subsurface = page.locator('input[type=file][accept*=".ssrf"]');
    const preview = page.locator('section.preview');
    const done = page.locator('section.done');
    let draftA = 0;
    let draftB = 0;
    let siteId = '';

    try {
      const dives = [
        { number: computer, start: `${date(0)}T08:05:00`, maxDepth: 18.4 },
        { number: computer + 1, start: `${date(0)}T10:00:00`, maxDepth: 21.5 },
        { number: computer + 2, start: `${date(0)}T14:00:00`, maxDepth: 24.6 },
      ];
      const db = cloudExport(out(`dive_data-${u}.db`), serial, dives);

      await journey.step('open the import page from the dives list', async () => {
        await page.goto('/admin');
        await page.getByRole('link', { name: 'Import from Shearwater' }).click();
        await expect(page).toHaveURL(/\/admin\/import#shearwater-cloud/);
        for (const box of ['Shearwater Cloud export', 'Shearwater Perdix', 'Subsurface'])
          await expect(page.getByText(box, { exact: true }).first()).toBeVisible();
        await journey.look('import page');
      });

      await journey.step('files that are not an export', async () => {
        journey.expectErrors(/status of 400/);
        const refused: [string, string][] = [
          [textFile(out('empty.db'), ''), 'Could not read export: not a ZIP or SQLite file'],
          [textFile(out('notes.db'), 'dive notes'), 'Could not read export: not a ZIP or SQLite'],
          [
            cloudExport(out('other.db'), serial, [], false),
            'Could not read export: the database has no log_data and dive_details tables',
          ],
        ];
        for (const [file, message] of refused) {
          await device.upload(cloudFile, [file]);
          await expect(page.getByRole('alert').getByText(message)).toBeVisible();
        }
      });

      await journey.step('the preview writes nothing', async () => {
        const before = pushedHead();
        await device.upload(cloudFile, [db]);
        await expect(preview.getByRole('heading')).toContainText(
          'Preview: Shearwater Cloud export, 1 file',
        );
        await expect(preview).toContainText(`3 dives in the export on ${date(0)}`);
        await expect(preview).toContainText('3 of 3 dives selected');
        await expect(preview).toContainText(`#${manual.number}`);
        await expect(preview.getByRole('combobox', { name: 'Belongs to' }).first()).toBeVisible();
        await page.waitForTimeout(1_500);
        expect(pushedSince(before).filter((line) => /Perdix|Cloud import/.test(line))).toEqual([]);
        await journey.look('cloud preview');
      });

      await journey.step('tick, untick and shift the clock', async () => {
        const second = preview.getByRole('checkbox').nth(2);
        await second.uncheck();
        await expect(preview).toContainText('2 of 3 dives selected');
        await second.check();
        const offset = preview.getByRole('textbox', { name: 'Clock offset' });
        await offset.fill('later');
        await expect(
          preview.getByText('Use a form like +7 h, -30 min or +1:30, at most a day'),
        ).toBeVisible();
        await expect(importButton).toBeDisabled();
        await offset.fill('+1 h');
        await expect(preview).toContainText('09:05');
        await expect(preview).toContainText('08:05');
        await offset.fill('0');
        await expect(preview).not.toContainText('09:05');
        await expect(importButton).toBeEnabled();
      });

      let cloudCreated: number[] = [];
      await journey.step('import the Cloud export', async () => {
        const before = pushedHead();
        await importButton.click();
        await expect(done.getByRole('heading', { name: 'Imported' })).toBeVisible();
        await expect(done).toContainText('2 new drafts created');
        await expect(done).toContainText('1 logged dive got a profile');
        await expect(done.getByRole('link', { name: 'Review drafts' })).toBeVisible();
        const links = await done.locator('p.created a').allInnerTexts();
        cloudCreated = links.map((text) => Number(text.replace(/\D/g, '')));
        expect(cloudCreated).toHaveLength(2);
        [draftA, draftB] = cloudCreated as [number, number];
        made.dives.push(draftA, draftB);
        await expectPushed(before, `Import Perdix AI #${computer + 1} as draft dive #${draftA}`);
        await expectPushed(before, `Attach Perdix AI #${computer} to dive #${manual.number}`);
        await expectPushed(before, /^Record Shearwater Cloud import [0-9a-f]{8}$/);
        for (const [index, number] of [draftA, draftB].entries()) {
          const dive = stored(diveFile(number));
          expect(dive).toMatchObject({
            visibility: 'draft',
            computer: [computer + 1 + index],
          });
          expect(String(dive.date)).toContain(date(0));
          for (const profile of dive.profiles as string[]) expect(isStored(profile)).toBe(true);
        }
        const row = page.getByRole('row').filter({ hasText: `dive_data-${u}.db` });
        await expect(row).toContainText('2');
        const link = await row.getByRole('link', { name: /download/ }).getAttribute('href');
        const downloaded = await page.evaluate(async (url) => (await fetch(url!)).status, link);
        expect(downloaded).toBe(200);
        await journey.look('imported');
      });

      await journey.step('the same export again has nothing new', async () => {
        await device.upload(cloudFile, [db]);
        await expect(preview.getByText('Nothing new to import.')).toBeVisible();
        await expect(importButton).toBeDisabled();
        await preview.getByRole('button', { name: 'Cancel' }).click();
        await expect(preview).toHaveCount(0);
      });

      await journey.step('Perdix XML, refused and imported', async () => {
        journey.expectErrors(/status of 400/);
        const good = perdixXml(out(`perdix-${u}.xml`), serial, {
          number: computer + 10,
          start: `${date(1)}T10:00:00`,
          maxDepth: 16.2,
        });
        await device.upload(perdixFiles, [textFile(out('words.xml'), '<words/>')]);
        await expect(
          page.getByText('words.xml: could not parse export: not a Shearwater dive export'),
        ).toBeVisible();
        await device.upload(perdixFiles, [good, textFile(out('nothing.xml'), '')]);
        await expect(page.getByText(/nothing\.xml: could not parse export: /)).toBeVisible();
        await expect(preview).toHaveCount(0);
        await device.upload(perdixFiles, [good]);
        await expect(preview).toContainText('1 new draft would be created');
        const before = pushedHead();
        await importButton.click();
        await expect(done).toContainText('1 new draft created');
        const number = Number((await done.locator('p.created a').innerText()).replace(/\D/g, ''));
        made.dives.push(number);
        await expectPushed(before, /^Record Perdix import [0-9a-f]{8}$/);
        expect(stored(diveFile(number))).toMatchObject({ visibility: 'draft', max_depth_m: 16.2 });
      });

      await journey.step('a Subsurface file with a new site and buddy', async () => {
        journey.expectErrors(/status of 400/);
        await device.upload(subsurface, [textFile(out('not.ssrf'), 'not xml')]);
        await expect(page.getByText(/Could not parse export: Start tag expected/)).toBeVisible();
        await device.upload(subsurface, [textFile(out('empty.ssrf'), '')]);
        await expect(page.getByText(/Could not parse export: Document is empty/)).toBeVisible();
        await device.upload(subsurface, [textFile(out('other.xml'), '<dive/>')]);
        await expect(preview).toContainText('0 new drafts would be created');
        await expect(importButton).toBeDisabled();
        const file = subsurfaceFile(
          out(`trip-${u}.ssrf`),
          { number: subsurfaceNo, start: `${date(2)}T11:00:00`, maxDepth: 14 },
          siteName,
          `Sub${u}`,
        );
        await device.upload(subsurface, [file]);
        await expect(preview).toContainText('0 sites matched, 1 new site to create');
        await expect(preview).toContainText('created as a personal site');
        const before = pushedHead();
        await importButton.click();
        await expect(done).toContainText('1 new draft created');
        const number = Number((await done.locator('p.created a').innerText()).replace(/\D/g, ''));
        made.dives.push(number);
        siteId = String(stored(diveFile(number)).site);
        await expectPushed(before, `Import site ${siteId}`);
        await expectPushed(before, `Import dive #${number} as draft`);
        await expectPushed(before, /^Record import [0-9a-f]{8}$/);
      });

      await journey.step('an untouched draft is clean', async () => {
        await page.goto(`/admin/dives/${draftB}`);
        await expect(page.getByRole('heading', { level: 1 })).toContainText(`Dive #${draftB}`);
        await expect(page.getByText('← Previous draft')).toBeVisible();
        await page.waitForTimeout(1_200);
        if (await status.isVisible())
          journey.note({
            severity: 'bug',
            category: 'functional',
            title: 'A draft nobody touched shows unsaved changes',
            detail: `dive #${draftB} says "Unsaved changes" right after opening; surface interval "${await page.locator('#dl-dive-surface_interval').inputValue()}"`,
          });
        await journey.look('draft');
      });

      await journey.step('walk the drafts', async () => {
        await page.goto(`/admin/dives/${draftA}`);
        await expect(page.getByRole('link', { name: 'Drafts', exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Save & next draft' })).toBeVisible();
        await expect(page.getByRole('group', { name: 'Same as previous dive' })).toBeVisible();
      });

      await journey.step('site, buddies, gear setup and derived fields', async () => {
        await expect(page.getByText('Pick a site first to draw the route')).toHaveCount(1);
        await page.waitForLoadState('networkidle');
        await choose(page, 'Site', siteName, new RegExp(siteName));
        await page.locator('summary', { hasText: 'On the map' }).click();
        await expect(page.getByText(`No drawn map for ${siteName} yet.`)).toBeVisible();
        await expect(page.getByRole('link', { name: /Draw a map/ })).toHaveAttribute(
          'href',
          `/admin/sites/${siteId}/maps`,
        );
        await expect(page.getByRole('button', { name: /Refresh maps/ })).toBeEnabled();
        await choose(page, 'Buddies', buddy.name, new RegExp(buddy.name));
        await page.getByRole('combobox', { name: 'Buddies' }).fill(noMail);
        await page.getByRole('button', { name: `Add person “${noMail}”` }).click();
        await expect(page.getByRole('button', { name: `Remove ${noMail}` })).toBeVisible();
        await page.locator('#dl-dive-gear_setup_id').selectOption(setup.id);
        await expect(page.locator('#dl-dive-tanks-0-cylinder')).toHaveValue('D12');
        await expect(page.locator('#dl-dive-suit')).toHaveValue('Journey drysuit');
        await page.locator('#dl-dive-suit').fill('Another suit');
        await page.getByRole('button', { name: 'Use gear setup' }).click();
        await expect(page.locator('#dl-dive-suit')).toHaveValue('Journey drysuit');
        const duration = page.locator('#dl-dive-duration_min');
        const derived = await duration.inputValue();
        await duration.fill('55');
        await expect
          .soft(duration, 'a typed duration replaces the one derived from the times')
          .toHaveValue('55', { timeout: 2_000 });
        await duration.fill('55');
        await expect(duration).toHaveValue('55');
        await page.getByRole('button', { name: `Use ${derived} from times` }).click();
        await expect(duration).toHaveValue(derived);
        await expect(page.getByText('from time in and out')).toBeVisible();
      });

      await journey.step('save the draft', async () => {
        const before = pushedHead();
        await page.getByRole('button', { name: 'Save', exact: true }).click();
        await expect(page.getByText(/^Saved \d\d:\d\d$/)).toBeVisible();
        await expectPushed(before, `Update dive #${draftA}`);
        const dive = stored(diveFile(draftA));
        expect(dive).toMatchObject({ site: siteId, visibility: 'draft', suit: 'Journey drysuit' });
        expect(dive.people).toContain(person.id);
        expect(dive.people).toHaveLength(2);
        expect(dive.tanks).toMatchObject([{ cylinder: 'D12' }]);
        await expect(page.getByRole('checkbox', { name: 'E-mail buddies to sign' })).toHaveCount(0);
      });

      const files = page.locator('section.attachments');
      const upload = files.getByLabel('Choose files');
      const rows = files.locator('li.row');
      await journey.step('photos, a scan and the cover', async () => {
        journey.expectErrors(/status of 400/);
        const before = pushedHead();
        await device.upload(upload, [
          picture(out(`one-${u}.png`), 30),
          picture(out(`two-${u}.png`), 200),
        ]);
        await expect(rows).toHaveCount(2);
        await expectPushed(before, `Attach photo to dive #${draftA}`);
        const second = rows.nth(1);
        const caption = second.getByRole('textbox', { name: `Caption of two-${u}.png` });
        await caption.fill('Second picture');
        await caption.press('Tab');
        await expectPushed(before, `Update attachment on dive ${draftA}`);
        await expect(rows.first().getByRole('button', { name: 'Cover' })).toBeDisabled();
        await second.getByRole('button', { name: 'Set cover' }).click();
        await expectPushed(before, `Set cover of dive #${draftA}`);
        await expect(second.getByRole('button', { name: 'Cover', exact: true })).toBeDisabled();
        await second.getByRole('button', { name: `Move two-${u}.png up` }).click();
        await expectPushed(before, `Reorder attachments of dive #${draftA}`);
        await expect(rows.first().getByRole('textbox')).toHaveValue('Second picture');
        await rows.nth(1).getByRole('button', { name: 'Delete' }).click();
        await dialog(page, `Delete one-${u}.png?`).getByRole('button', { name: 'Delete' }).click();
        await expect(rows).toHaveCount(1);
        await expectPushed(before, `Remove attachment from dive ${draftA}`);
        await device.upload(upload, [textFile(out('empty.png'), '')]);
        await expect(toast(page, 'empty.png: Empty file')).toBeVisible();
        await files.getByRole('combobox', { name: 'Upload as' }).selectOption('scan');
        await expect(files.getByRole('checkbox', { name: 'scans start private' })).toBeDisabled();
        await device.upload(upload, [picture(out(`scan-${u}.png`), 120)]);
        await expect(rows).toHaveCount(2);
        const attachments = stored(diveFile(draftA)).media as {
          kind: string;
          public?: boolean;
          caption?: string;
        }[];
        expect(attachments.find((item) => item.kind === 'scan')?.public).toBeFalsy();
        expect(attachments.find((item) => item.kind === 'photo')?.caption).toBe('Second picture');
        await journey.look('draft with files');
      });

      await journey.step('publish from the list', async () => {
        await page.goto('/admin/dives?status=draft');
        await page.getByRole('checkbox', { name: `Select draft #${draftA}` }).check();
        const before = pushedHead();
        await page.getByRole('button', { name: 'Publish selected drafts (1)' }).click();
        await expect(toast(page, '1 dive published')).toBeVisible();
        await expect(page.getByRole('checkbox', { name: `Select draft #${draftA}` })).toHaveCount(
          0,
        );
        await expectPushed(before, new RegExp(`^Publish 1 dives?: #${draftA}$`));
        expect(stored(diveFile(draftA)).visibility).toBe('public');
        const shown = await fetch(`${SITE_URL}/dive/${draftA}`);
        expect(shown.status).toBe(200);
      });

      const save = page.getByRole('button', { name: 'Save', exact: true });
      const notes = page.locator('.dl-buddy-notes-panel');
      const buddyRow = notes.locator('li.row').filter({ hasText: buddy.name });
      const signLink = async (since: Date) => {
        const mail = await waitForMail({
          to: buddy.email,
          subject: 'logged a dive with you',
          since,
        });
        return extractLink(mail, /\?sign=/);
      };

      await journey.step('ask the buddies to sign', async () => {
        await page.goto(`/admin/dives/${draftA}`);
        await page.getByRole('checkbox', { name: 'E-mail buddies to sign' }).check();
        await expect(
          page.getByText(`No e-mail address for ${noMail}, so not asked.`),
        ).toBeVisible();
        const since = new Date();
        await save.click();
        await expect(toast(page, `Sent to ${buddy.name}`)).toBeVisible();
        await signLink(since);
        // A request is out, so the panel opens by itself.
        await expect(buddyRow).toContainText(/asked on .+, expires on /);
        await expect(notes.locator('li.row').filter({ hasText: noMail })).toContainText(
          'no e-mail address',
        );
        await journey.look('asked to sign');
      });

      await journey.step('resend, withdraw and ask again', async () => {
        let since = new Date();
        await buddyRow.getByRole('button', { name: /Resend/ }).click();
        await expect(toast(page, `Sent to ${buddy.name} again`)).toBeVisible();
        await signLink(since);
        await buddyRow.getByRole('button', { name: /Withdraw/ }).click();
        const question = dialog(page, `Withdraw the request to ${buddy.name}?`);
        await expect(question).toContainText('Their link stops working.');
        await question.getByRole('button', { name: 'Withdraw' }).click();
        await expect(toast(page, `Request to ${buddy.name} withdrawn`)).toBeVisible();
        await expect(buddyRow).toContainText('not asked');
        since = new Date();
        await buddyRow.getByRole('button', { name: /^Ask/ }).click();
        const link = await signLink(since);
        const signed = await fetch(
          `${SITE_URL}/api/v1/dive/sign/${new URL(link).searchParams.get('sign')}`,
          {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              origin: SITE_URL,
              'x-forwarded-for': `10.52.${between(0, 250)}.${between(0, 250)}`,
            },
            body: JSON.stringify({ comment: `Good dive ${u}`, public: true }),
          },
        );
        expect(signed.status).toBe(200);
      });

      await journey.step('the signed note', async () => {
        await page.reload();
        // Nobody is asked any more, so the notes stay closed under a heading that counts.
        const heading = page.locator('summary', { hasText: 'Buddy notes' });
        await expect(heading).toContainText('1 of 1 signed');
        await heading.click();
        await expect(notes).toBeVisible();
        await expect(buddyRow).toContainText(/signed on /);
        await expect(buddyRow).toContainText(`Good dive ${u}`);
        await buddyRow.getByRole('checkbox', { name: /Public/ }).uncheck();
        await save.click();
        await expect(page.getByText(/^Saved \d\d:\d\d$/)).toBeVisible();
        await expect
          .poll(() => JSON.stringify(stored(diveFile(draftA)).buddy_notes))
          .toContain('"public":false');
        const before = pushedHead();
        await buddyRow.getByRole('button', { name: /Delete/ }).click();
        await dialog(page, `Delete ${buddy.name}'s note?`)
          .getByRole('button', { name: 'Delete' })
          .click();
        await expect(toast(page, `${buddy.name}'s note deleted`)).toBeVisible();
        await expectPushed(before, `Delete ${buddy.name}'s note on dive #${draftA}`);
        await expect(buddyRow).not.toContainText(`Good dive ${u}`);
      });
    } finally {
      await remove(...made.dives.map((number) => `/admin/dives/${number}`));
      if (siteId) await remove(`/admin/sites/${siteId}`);
      const people = await api<Named[]>('GET', '/admin/people');
      await remove(
        ...people.filter((item) => item.name.endsWith(u)).map((item) => `/admin/people/${item.id}`),
        `/admin/gear/setups/${made.setup}`,
      );
    }
  },
);
