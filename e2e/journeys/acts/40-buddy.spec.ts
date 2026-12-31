import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { Locator } from '@playwright/test';
import { ownerApi } from '../support/device/session.ts';
import type { Device } from '../support/device/types.ts';
import { expect, test } from '../support/journey.ts';
import { assertOnlyTestAddresses, extractLink, waitForMail } from '../support/mailpit.ts';
import { BUDDY, runDir, SITE_URL } from '../support/paths.ts';

/**
 * The buddy of docs/flows/04-buddy.md. The server allows five signing tries in ten minutes, so
 * this act makes exactly five: a second run within that time is refused.
 */

test.use({ chromeOptions: { reducedMotion: 'reduce' } });

const PERSON = 'evelien';
const EXPIRED = 'This sign link has expired; ask Dennis for a new one.';
const KEPT = 'Your note is kept for Dennis; visitors of the dive page do not see it.';

interface Asked {
  sent: string[];
  skipped: { person: string; reason: string }[];
}

interface AdminDive {
  buddy_notes: {
    person: string;
    comment: string | null;
    strokes: number[][][] | null;
    public: boolean;
  }[];
  sign_requests: { person: string; state: string }[];
}

const requests = (number: number) => `/api/v1/admin/dives/${number}/sign-requests`;

async function ask(device: Device, number: number, person: string, resend = false) {
  const answer = await ownerApi(device.lane, 'POST', requests(number), {
    people: [person],
    resend,
  });
  expect(answer.status, JSON.stringify(answer.json)).toBe(200);
  return answer.json as Asked;
}

async function mailedInvite(device: Device, number: number) {
  const since = new Date();
  expect((await ask(device, number, PERSON, true)).sent).toEqual([PERSON]);
  const pattern = new RegExp(`/dive/${number}\\?sign=`);
  let found: { link: string; subject: string; text: string; html: string } | undefined;
  await expect
    .poll(
      async () => {
        const mail = await waitForMail({ to: BUDDY, since, timeoutMs: 1_000 });
        const link = extractLink(mail, pattern);
        found = { link, subject: mail.Subject, text: mail.Text, html: mail.HTML };
        return link;
      },
      { timeout: 20_000 },
    )
    .toMatch(pattern);
  return found!;
}

async function forget(device: Device, number: number): Promise<void> {
  await ownerApi(device.lane, 'DELETE', `/api/v1/admin/dives/${number}/buddy-notes/${PERSON}`);
  await ownerApi(device.lane, 'DELETE', `${requests(number)}/${PERSON}`);
}

async function invite(device: Device, number: number): Promise<string> {
  await forget(device, number);
  return (await mailedInvite(device, number)).link;
}

async function stored(device: Device, number: number) {
  const answer = await ownerApi(device.lane, 'GET', `/api/v1/admin/dives/${number}`);
  const dive = answer.json as AdminDive;
  return {
    note: dive.buddy_notes.find((note) => note.person === PERSON),
    state: dive.sign_requests.find((request) => request.person === PERSON)?.state,
  };
}

const tokenOf = (link: string) => new URL(link).searchParams.get('sign')!;

async function postSignature(token: string, body: object): Promise<number> {
  const answer = await fetch(`${SITE_URL}/api/v1/dive/sign/${token}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: SITE_URL },
    body: JSON.stringify(body),
  });
  return answer.status;
}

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

function parts(device: Device) {
  const { page } = device;
  const box = page.locator('section.dl-sign-box');
  return {
    box,
    comment: box.getByRole('textbox', { name: 'Comment' }),
    pad: box.getByRole('img', { name: 'Your signature or a doodle' }),
    shown: box.getByRole('checkbox', { name: 'Show my note on the dive page' }),
    sign: box.getByRole('button', { name: /^Sign(ing…| the dive)$/ }),
    undo: box.getByRole('button', { name: 'Undo' }),
    clear: box.getByRole('button', { name: 'Clear' }),
    notes: page.locator('section.dl-buddy-notes'),
    expired: page.getByText(EXPIRED),
  };
}

async function write(device: Device, text: string): Promise<void> {
  const { comment } = parts(device);
  if (device.phone) {
    await comment.evaluate((element) => (element as HTMLElement).blur());
    await device.page.waitForTimeout(800);
  }
  await still(device, comment);
  await device.hand.type(comment, text);
  await comment.press('Enter');
  await device.page.waitForTimeout(device.phone ? 800 : 0);
}

async function strokesOn(device: Device, strokes: number): Promise<void> {
  const { pad } = parts(device);
  const size = (await pad.boundingBox())!;
  for (let stroke = 0; stroke < strokes; stroke += 1) {
    const at = (x: number, y: number) => ({
      in: pad,
      at: { x: size.width * x, y: size.height * y },
    });
    await device.hand.drag(at(0.15, 0.25 + stroke * 0.25), at(0.8, 0.4 + stroke * 0.25));
  }
}

async function draw(device: Device, strokes: number): Promise<void> {
  await still(device, parts(device).pad);
  await strokesOn(device, strokes);
}

const scrolled = (device: Device) => device.page.evaluate<number>('Math.round(scrollY)');

function lastCommits(): string {
  return execFileSync('git', ['-C', path.join(runDir(), 'content'), 'log', '-30', '--format=%s'], {
    encoding: 'utf8',
  });
}

test(
  'a buddy opens the mail, reads the dive, signs with a finger and comes back',
  { tag: ['@04-1.1', '@04-1.2', '@04-2.1', '@04-2.3', '@04-4.1'] },
  async ({ device, journey }) => {
    const { page } = device;
    const number = 674;
    const remark = `Lovely dive ${Date.now()}`;
    await forget(device, number);
    let link = '';

    await journey.step('the mail', async () => {
      const mail = await mailedInvite(device, number);
      link = mail.link;
      expect(mail.subject).toBe('Dennis logged a dive with you');
      expect(mail.html).toBe('');
      expect(mail.text).toMatch(/^Hi Evelien,/);
      expect(mail.text).toContain(
        'Dennis logged a dive with you at Slijk-Ewijk on 8 August 2026. Have a look and sign it:',
      );
      expect(mail.text).toContain('Draw your signature or a doodle with your finger or the mouse');
      expect(mail.text).toContain('The link works for 30 days and signs once.');
      expect(mail.text).toMatch(/\n-- \r?\n\S+/);
      expect(link.startsWith(`${SITE_URL}/dive/${number}?sign=`)).toBe(true);
    });

    await journey.step('nobody is mailed twice, or without an address', async () => {
      expect(await ask(device, number, PERSON)).toMatchObject({
        sent: [],
        skipped: [{ person: PERSON, reason: 'open' }],
      });
      expect(await ask(device, number, 'kim')).toMatchObject({
        sent: [],
        skipped: [{ person: 'kim', reason: 'no_email' }],
      });
      await assertOnlyTestAddresses();
    });

    const ui = parts(device);
    await device.signedOut();

    await journey.step('the link opens the dive with the sign box', async () => {
      await page.goto(link);
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Slijk-Ewijk');
      const dive = page.locator('article.dive');
      for (const text of ['Dive #674', 'Saturday, 8 August 2026', '14:44–15:44', 'Dived with'])
        await expect(dive).toContainText(text);
      for (const name of ['On the map', 'Profile'])
        await expect(page.getByRole('heading', { name, exact: true })).toBeAttached();
      await expect(
        ui.box.getByRole('heading', {
          name: 'Hi Evelien, Dennis logged this dive with you. Sign it:',
        }),
      ).toBeVisible();
      expect(
        await page.evaluate(`Boolean(document.querySelector('article.dive header')
          .compareDocumentPosition(document.querySelector('.dl-sign-box')) & 4) &&
          Boolean(document.querySelector('.dl-sign-box')
          .compareDocumentPosition(document.querySelector('.context-cards')) & 4)`),
      ).toBe(true);
      await expect(ui.comment).toHaveAttribute('maxlength', '200');
      await expect(ui.box).toContainText('Optional; 200 of 200 characters left.');
      await expect(ui.shown).toBeChecked();
      await expect(ui.box).toContainText(/Visitors only see “[^”]+”, never your last name\./);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        'content',
        'noindex, nofollow',
      );
      const answer = await fetch(link);
      expect(answer.status).toBe(200);
      expect(answer.headers.get('cache-control')).toContain('no-store');
      expect(answer.headers.get('set-cookie')).toBeNull();
      expect(await page.evaluate('document.cookie')).toBe('');
      const button = (await ui.sign.boundingBox())!;
      expect(button.height).toBeGreaterThanOrEqual(43.5);
      if (device.phone) {
        const pad = (await ui.pad.boundingBox())!;
        expect(pad.width).toBeGreaterThan(280);
        expect(pad.height).toBeGreaterThan(110);
      }
      await journey.look('dive with sign box');
    });

    await journey.step('the buddy sees the dive and nothing of the owner', async () => {
      const dive = page.locator('article.dive');
      for (const name of ['Kim', 'Rob'])
        await expect(dive.locator('article.with')).toContainText(name);
      await expect(page.getByRole('link', { name: /^(Edit|\+ New dive)$/ })).toHaveCount(0);
      await expect(page.getByText('owner', { exact: true })).toHaveCount(0);
      await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
      await expect(page.getByRole('link', { name: /^(Previous|Next) dive:/ })).toHaveCount(0);
      await expect(page.locator('a[href*="sign="]')).toHaveCount(0);
      await expect(page.locator('header a[href="/dive"]').first()).toBeAttached();
      expect(await (await fetch(link)).text()).not.toContain('@example.org');
    });

    await journey.step('reading does not use the link up', async () => {
      await page.goto(link);
      await expect(ui.sign).toBeVisible();
      expect((await stored(device, number)).state).toBe('open');
    });

    await journey.step('signing nothing is refused', async () => {
      await press(device, ui.sign);
      await expect(ui.box.getByRole('alert')).toHaveText(
        'Write a comment or draw a signature first.',
      );
      await expect(ui.comment).toBeFocused();
      expect(await stored(device, number)).toEqual({ note: undefined, state: 'open' });
    });

    await journey.step('a remark', async () => {
      await write(device, remark);
      await expect(ui.comment).toHaveValue(remark);
      await expect(ui.comment).not.toBeFocused();
      await expect(ui.box).toContainText(
        `Optional; ${200 - remark.length} of 200 characters left.`,
      );
    });

    await journey.step('a signature', async () => {
      await expect(ui.box).toContainText(
        'Draw with a finger, a pen or the mouse; optional. Nothing drawn yet.',
      );
      await expect(ui.undo).toBeDisabled();
      await expect(ui.clear).toBeDisabled();
      await still(device, ui.pad);
      const before = await scrolled(device);
      await strokesOn(device, 1);
      await expect(ui.box).toContainText('1 stroke drawn.');
      await strokesOn(device, 2);
      await expect(ui.box).toContainText('3 strokes drawn.');
      expect(Math.abs((await scrolled(device)) - before)).toBeLessThan(3);
      await press(device, ui.undo);
      await expect(ui.box).toContainText('2 strokes drawn.');
      await press(device, ui.clear);
      await expect(ui.box).toContainText('Nothing drawn yet.');
      await draw(device, 2);
      await expect(ui.box).toContainText('2 strokes drawn.');
      await journey.look('signature drawn', { axe: false });
    });

    await journey.step('sign', async () => {
      if (device.lane === 'chrome')
        await page.route(/\/api\/v1\/dive\/sign\//, async (route) => {
          await new Promise((resolve) => setTimeout(resolve, 1_500));
          await route.fallback();
        });
      await press(device, ui.sign);
      if (device.lane === 'chrome') {
        await expect(ui.sign).toHaveText('Signing…');
        await expect(ui.sign).toBeDisabled();
        await expect(ui.comment).toBeDisabled();
      }
      await expect(ui.box.getByRole('heading', { name: 'Thank you, Evelien' })).toBeVisible();
      await expect(ui.box).toContainText('Your note is on the dive page.');
      await expect(ui.notes.getByRole('heading', { name: 'Buddy notes' })).toBeAttached();
      await expect(ui.notes).toContainText(`“${remark}”`);
      await expect(ui.notes.getByRole('img', { name: 'Signature of Evelien' })).toBeAttached();
      await expect(ui.notes.getByRole('link', { name: 'Evelien' })).toHaveAttribute(
        'href',
        '/dive/people/evelien',
      );
      await expect(ui.notes).toContainText(/signed \d{1,2} \w+/);
      await journey.look('signed');
    });

    await journey.step('what is stored', async () => {
      const { note, state } = await stored(device, number);
      expect(state).toBe('signed');
      expect(note).toMatchObject({ comment: remark, public: true });
      expect(note!.strokes).toHaveLength(2);
      await expect.poll(lastCommits).toContain(`Add Evelien's note to dive #${number}`);
    });

    await journey.step('the note is on the public dive page', async () => {
      await page.goto(`/dive/${number}`);
      await expect(ui.box).toHaveCount(0);
      await expect(ui.notes).toContainText(remark);
    });

    await journey.step('the link again after signing', async () => {
      await page.goto(link);
      await expect(
        ui.box.getByRole('heading', { name: /^You signed this dive on \d{1,2} \w+\.$/ }),
      ).toBeVisible();
      await expect(ui.box.getByRole('button')).toHaveCount(0);
      await expect(ui.box).not.toContainText(KEPT);
      await expect(ui.notes).toContainText(remark);
      await journey.look('signed before');
    });
  },
);

test(
  'a buddy signs with a remark only and keeps it from the public page',
  { tag: ['@04-1.2', '@04-2.2', '@04-4.1', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    const number = 507;
    const remark = `Just between us ${Date.now()}`;
    const link = await invite(device, number);
    const ui = parts(device);
    await device.signedOut();

    await journey.step('write, untick and sign', async () => {
      await page.goto(link);
      await write(device, remark);
      await press(device, ui.shown);
      await expect(ui.shown).not.toBeChecked();
      await press(device, ui.sign);
      await expect(ui.box.getByRole('heading', { name: 'Thank you, Evelien' })).toBeVisible();
      await expect(ui.box).toContainText(KEPT);
      await expect(ui.notes).toContainText(remark);
      await journey.look('kept note');
    });

    await journey.step('stored as not public', async () => {
      const { note, state } = await stored(device, number);
      expect(state).toBe('signed');
      expect(note).toMatchObject({ comment: remark, public: false, strokes: null });
    });

    await journey.step('a visitor does not see it', async () => {
      await page.goto(`/dive/${number}`);
      await expect(page.locator('article.dive')).toContainText(`Dive #${number}`);
      await expect(ui.notes).toHaveCount(0);
      expect(await (await fetch(`${SITE_URL}/dive/${number}`)).text()).not.toContain(remark);
      const answer = await fetch(`${SITE_URL}/api/v1/dive/dives/${number}`);
      expect(((await answer.json()) as { buddy_notes: unknown[] }).buddy_notes).toEqual([]);
    });

    await journey.step('the buddy still sees it through the link', async () => {
      await page.goto(link);
      await expect(
        ui.box.getByRole('heading', { name: /^You signed this dive on \d{1,2} \w+\.$/ }),
      ).toBeVisible();
      await expect(ui.box).toContainText(KEPT);
      await expect(ui.notes).toContainText(remark);
    });
  },
);

test(
  'a buddy meets links that no longer work and signing that fails',
  { tag: ['@04-2.3', '@04-3.1', '@04-3.2', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    const number = 506;
    const remark = `Too late ${Date.now()}`;
    const replaced = await invite(device, number);
    const link = (await mailedInvite(device, number)).link;
    const ui = parts(device);
    await device.signedOut();

    const dead = async (url: string) => {
      expect((await fetch(url)).status, url).toBe(200);
      await page.goto(url);
      await expect(page.locator('article.dive')).toContainText(`Dive #${number}`);
      await expect(ui.expired).toBeVisible();
      await expect(ui.box).toHaveCount(0);
    };

    await journey.step('replaced, mistyped and cut short', async () => {
      await dead(replaced);
      await journey.look('dead link');
      await dead(`${SITE_URL}/dive/${number}?sign=not-a-real-token`);
      await dead(link.slice(0, -6));
    });

    await journey.step('a right token on another dive leads to its own dive', async () => {
      await page.goto(`/dive/673?sign=${tokenOf(link)}`);
      await expect(page).toHaveURL(new RegExp(`/dive/${number}\\?sign=`));
      await expect(page.locator('article.dive')).toContainText(`Dive #${number}`);
      await expect(ui.box).toBeVisible();
    });

    await journey.step('an empty token is ignored', async () => {
      await page.goto(`/dive/${number}?sign=`);
      await expect(page.locator('article.dive')).toContainText(`Dive #${number}`);
      await expect(ui.box).toHaveCount(0);
      await expect(ui.expired).toHaveCount(0);
    });

    await journey.step('the server refuses what the form cannot send', async () => {
      const token = tokenOf(link);
      expect(await postSignature(token, { comment: 'x'.repeat(201) })).toBe(422);
      expect(
        await postSignature(token, {
          strokes: [
            [
              [0, 0],
              [2000, 0],
            ],
          ],
        }),
      ).toBe(422);
      expect((await stored(device, number)).state).toBe('open');
    });

    await journey.step('signed in the meantime', async () => {
      await page.goto(link);
      await write(device, remark);
      await draw(device, 1);
      if (device.lane === 'chrome') {
        journey.expectErrors(/ERR_INTERNET_DISCONNECTED/);
        await device.offline(true);
        await press(device, ui.sign);
        await expect(ui.box.getByRole('alert')).toHaveText(
          'Could not reach the dive log; try again.',
        );
        await device.offline(false);
      }
      expect(await postSignature(tokenOf(link), { comment: 'From the other phone' })).toBe(200);
      journey.expectErrors(/status of 409/);
      await press(device, ui.sign);
      await expect(ui.box.getByRole('alert')).toHaveText('This dive is signed already.');
      await expect(ui.comment).toHaveValue(remark);
      await expect(ui.box).toContainText('1 stroke drawn.');
      expect((await stored(device, number)).note!.comment).toBe('From the other phone');
      await journey.look('signed already');
    });

    await journey.step('the note was deleted afterwards', async () => {
      const gone = await ownerApi(
        device.lane,
        'DELETE',
        `/api/v1/admin/dives/${number}/buddy-notes/${PERSON}`,
      );
      expect(gone.status).toBe(204);
      await page.goto(link);
      await expect(
        ui.box.getByRole('heading', { name: 'This sign link was already used.' }),
      ).toBeVisible();
      await expect(ui.box).toContainText(
        'The note is no longer on the dive. Ask Dennis for a new link if you want to sign again.',
      );
      await expect(ui.sign).toHaveCount(0);
      await expect(ui.notes).toHaveCount(0);
      expect(await ask(device, number, PERSON)).toMatchObject({
        sent: [],
        skipped: [{ person: PERSON, reason: 'expired' }],
      });
      await journey.look('link used, note gone');
    });

    await journey.step('withdrawn while the page was open', async () => {
      const fresh = await invite(device, number);
      await page.goto(fresh);
      await write(device, remark);
      await draw(device, 1);
      const withdrawn = await ownerApi(device.lane, 'DELETE', `${requests(number)}/${PERSON}`);
      expect(withdrawn.status).toBe(204);
      journey.expectErrors(/status of 410/);
      await press(device, ui.sign);
      await expect(ui.box.getByRole('alert')).toHaveText(EXPIRED);
      await expect(ui.comment).toHaveValue(remark);
      await expect(ui.box).toContainText('1 stroke drawn.');
      expect((await stored(device, number)).note).toBeUndefined();
      await journey.look('expired while open');
      await dead(fresh);
    });
  },
);

async function privateDive(device: Device): Promise<number> {
  const number = 8000 + Math.floor(Math.random() * 900);
  const made = await ownerApi(device.lane, 'POST', '/api/v1/admin/dives', {
    number,
    date: '2026-12-21',
    duration_min: 40,
    max_depth_m: 11,
    site_id: 'nld-slijk-ewijk',
    people_ids: ['evelien', 'kim_bakhuis'],
    visibility: 'private',
    buddy_raw: 'journey-secret-buddy-line',
    operator: 'journey-secret-operator',
  });
  expect(made.status, JSON.stringify(made.json)).toBe(201);
  return number;
}

test(
  'a buddy reads a private dive through the link and nothing else',
  { tag: ['@04-4.1', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    const number = await privateDive(device);
    try {
      const link = await invite(device, number);
      const ui = parts(device);
      await device.signedOut();

      await journey.step('a visitor does not find it', async () => {
        expect((await fetch(`${SITE_URL}/dive/${number}`)).status).toBe(404);
      });

      await journey.step('the link shows it, without owner or private things', async () => {
        await page.goto(link);
        await expect(page.locator('article.dive')).toContainText(`Dive #${number}`);
        await expect(page.locator('article.dive .meta')).toContainText('· private');
        await expect(ui.sign).toBeVisible();
        await expect(page.locator('article.with')).toContainText('Kim');
        await expect(page.getByRole('link', { name: /^(Edit|\+ New dive)$/ })).toHaveCount(0);
        await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
        await expect(page.getByRole('link', { name: /^(Previous|Next) dive:/ })).toHaveCount(0);
        const html = await (await fetch(link)).text();
        expect(html).not.toContain('journey-secret');
        expect(html).not.toContain('@example.org');
        await journey.look('private dive');
      });
    } finally {
      await ownerApi(device.lane, 'DELETE', `/api/v1/admin/dives/${number}`);
    }
  },
);

test(
  'a withdrawn link to a private dive still says that it expired',
  { tag: ['@04-3.1', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    const number = await privateDive(device);
    try {
      const link = await invite(device, number);
      await ownerApi(device.lane, 'DELETE', `${requests(number)}/${PERSON}`);
      await device.signedOut();
      journey.expectErrors(/status of 410/);

      await journey.step('the dead link of a private dive', async () => {
        await page.goto(link);
        await journey.look('dead private link');
        await expect(page.getByText(EXPIRED)).toBeVisible();
        await expect(page.locator('article.dive')).toHaveCount(0);
      });

      await journey.step('a dive that does not exist gets the same answer', async () => {
        const token = new URL(link).search;
        const answerOf = async (dive: number) => {
          const answer = await fetch(`${SITE_URL}/dive/${dive}${token}`);
          const body = await answer.text();
          expect(answer.status).toBe(410);
          expect(body).toContain(EXPIRED);
          return {
            cache: answer.headers.get('cache-control'),
            robots: answer.headers.get('x-robots-tag'),
            body: body.replaceAll(String(dive), '<number>').replace(/nonce="[^"]*"/g, 'nonce'),
          };
        };
        expect(await answerOf(number)).toEqual(await answerOf(99999));
        expect((await fetch(`${SITE_URL}/dive/${number}`)).status).toBe(404);
      });
    } finally {
      await ownerApi(device.lane, 'DELETE', `/api/v1/admin/dives/${number}`);
    }
  },
);
