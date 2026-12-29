import { mkdirSync, writeFileSync } from 'node:fs';
import type { Locator, Page, TestInfo } from '@playwright/test';
import { journeyIphone, simctl } from '../ios/simulator.ts';
import { countAction } from '../support/actions.ts';
import { ownerApi } from '../support/device/session.ts';
import type { Device, Target } from '../support/device/types.ts';
import { expect, test, type Journey } from '../support/journey.ts';
import { allMail, assertOnlyTestAddresses, extractLink, waitForMail } from '../support/mailpit.ts';
import { BUDDY, OWNER } from '../support/paths.ts';

/**
 * One dive with fellow divers, from the log entry to the doodles on the public page: Dennis logs
 * it, draws what they dived on the site's map, asks the buddies for a doodle, each buddy signs
 * through the mailed link, and Dennis sees who did. The steps exist in other acts one by one
 * (40-buddy, 50-admin-desktop-logging, 60-admin-phone, 70-editors); this act is about the seams
 * between them. `journey.count` holds the actions of each step; the file "spent.json" beside the
 * screenshots holds its seconds and how many of the actions were swipes or the keyboard put away;
 * "measures.json" holds the sizes and places a step measured.
 *
 * Every fault the first round found has a step here that fails when it comes back: the sign link of
 * a dive that got another number, the match hidden under the buttons of a search list, the old
 * dive that mailed its buddy, the address that could only be given on another page, the signatures
 * Dennis had to look up dive by dive, the buddy without an address, the map three screens under
 * the sign box, and the comment field without its style.
 *
 * The server takes five signatures in ten minutes from one address: the act makes four.
 */

/** Each run signs from its own address, as buddies do; the phone has one, so it can run once in ten minutes. */
const address = `10.90.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
test.use({
  chromeOptions: {
    reducedMotion: 'reduce',
    extraHTTPHeaders: { 'x-forwarded-for': address },
    permissions: ['clipboard-read', 'clipboard-write'],
  },
});

const SITE = { id: 'nld-grasbroek', typed: 'Grasbroek', map: 'nld-grasbroek-1' };
const KNOWN = { id: 'evelien', first: 'Evelien' };
const EXPIRED = 'This sign link has expired; ask Dennis for a new one.';

interface Point {
  x: number;
  y: number;
}
interface Annotation {
  map_id: string;
  route: { from: string; to: string }[];
  turn: string | null;
  path: Point[];
  turn_at: number | null;
  pins: { note: string }[];
  note: string;
}
interface Note {
  person: string;
  comment: string | null;
  strokes: number[][][] | null;
  public: boolean;
}
interface StoredDive {
  number: number;
  date: string;
  duration_min: number;
  max_depth_m: number;
  visibility: string;
  site: { id: string } | null;
  people_ids: string[];
  map_annotation: Annotation | null;
  buddy_notes: Note[];
  sign_requests: { person: string; state: string }[];
  [field: string]: unknown;
}
interface Person {
  id: string;
  slug: string;
  first_name: string;
  email: string | null;
}
interface StoredMap {
  id: string;
  nodes: { id: string; type: string }[];
  edges: { from: string; to: string }[];
}

const stamp = () => Date.now().toString(36);

// ── What is stored, asked beside the browser ──

async function api<T>(device: Device, method: string, at: string, body?: unknown): Promise<T> {
  const { status, json } = await ownerApi(device.lane, method, `/api/v1/admin/${at}`, body);
  if (status >= 300) throw new Error(`${method} ${at}: ${status} ${JSON.stringify(json)}`);
  return json as T;
}

const stored = (device: Device, number: number) =>
  api<StoredDive>(device, 'GET', `dives/${number}`);

const stateOf = (dive: StoredDive, slug: string) =>
  dive.sign_requests.find((request) => request.person === slug)?.state;

const noteOf = (dive: StoredDive, slug: string) =>
  dive.buddy_notes.find((note) => note.person === slug);

async function personNamed(device: Device, first: string): Promise<Person | undefined> {
  const people = await api<Person[]>(device, 'GET', 'people');
  return people.find((person) => person.first_name === first);
}

/** Take away what a journey made, whatever was reached; nothing here may fail the journey. */
async function tidy(
  device: Device,
  made: { dives: number[]; people: string[]; maps: string[]; sites: string[] },
): Promise<void> {
  const drop = (at: string) => ownerApi(device.lane, 'DELETE', `/api/v1/admin/${at}`);
  for (const number of made.dives) if (number) await drop(`dives/${number}`);
  for (const id of made.people) await drop(`people/${id}`);
  for (const id of made.maps) await drop(`maps/${id}`);
  for (const id of made.sites) await drop(`sites/${id}`);
}

async function mailTo(address: string, number: number, since: Date): Promise<string> {
  const mail = await waitForMail({ to: address, subject: 'logged a dive with you', since });
  return extractLink(mail, new RegExp(`/dive/${number}\\?sign=`));
}

async function noMailTo(address: string, since: Date): Promise<void> {
  await expect(
    waitForMail({ to: address, since, timeoutMs: 1_500 }),
    `a mail to ${address}`,
  ).rejects.toThrow(/no mail/);
}

/** Whom the stack mailed since `since`, after a moment for a mail that is on its way. */
async function mailedSince(since: Date): Promise<string[]> {
  await new Promise((resolve) => setTimeout(resolve, 1_500));
  return (await allMail())
    .filter((mail) => new Date(mail.Created).getTime() >= since.getTime())
    .flatMap((mail) => mail.To.map((to) => `${to.Address}: ${mail.Subject}`));
}

/** The mail that tells Dennis a buddy signed; the address of the dive in the admin comes back. */
async function ownerHears(name: string, number: number, since: Date, wrote?: string) {
  const mail = await waitForMail({
    to: OWNER,
    subject: `${name} signed dive #${number}`,
    since,
  });
  expect(mail.Subject).toBe(`${name} signed dive #${number}`);
  const text = mail.Text.replace(/\r/g, '');
  if (wrote) expect(text).toContain(`${name} wrote:\n\n${wrote}`);
  else expect(text).not.toContain('wrote:');
  expect(mail.Text, 'no address of a buddy in the mail').not.toContain(BUDDY);
  const link = new URL(extractLink(mail, new RegExp(`/admin/dives/${number}#buddy-notes$`, 'm')));
  return link.pathname + link.hash;
}

/** What the last copy put on the clipboard: the simulator's own, or Chrome's. */
async function clipboard(device: Device): Promise<string> {
  if (device.phone) return simctl('pbpaste', journeyIphone().udid).trim();
  return device.page.evaluate(() => navigator.clipboard.readText());
}

/** Sizes and places a step measured, kept beside the screenshots. */
const measures: Record<string, unknown> = {};

// ── A hand on the page ──

/** Where the actions of a phone go beside the work itself: swipes to get somewhere, and the keyboard put away. */
const beside = { swipes: 0, keyboard: 0 };

const keyboardIsOpen = (page: Page) =>
  page.evaluate(() => window.innerHeight - window.visualViewport!.height > 150);

/** The keyboard's own "Done", which the driver cannot tap: counted as the one tap it is. */
async function keyboardAway(device: Device): Promise<void> {
  if (!device.phone) return;
  if (!(await keyboardIsOpen(device.page))) return;
  countAction();
  beside.keyboard += 1;
  await device.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect.poll(() => keyboardIsOpen(device.page)).toBe(false);
  await device.page.waitForTimeout(400);
}

/** Swipe until the target is between the admin bar and the Save bar or keyboard: each swipe counts. */
async function reach(device: Device, target: Locator): Promise<void> {
  if (!device.phone) return;
  const top = () => target.evaluate((element: Element) => element.getBoundingClientRect().top);
  for (let swipe = 0; swipe < 14; swipe += 1) {
    for (let last = NaN, now = await top(); now !== last; now = await top()) {
      last = now;
      await device.page.waitForTimeout(120);
    }
    const gap = await target.evaluate((element: Element) => {
      const box = element.getBoundingClientRect();
      const save = document.querySelector('.save-bar')?.getBoundingClientRect();
      const inBar = Boolean(element.closest('.save-bar, header.bar'));
      const bottom = Math.min(
        window.visualViewport!.height,
        inBar ? Infinity : (save?.top ?? Infinity),
      );
      const bar = inBar
        ? 0
        : parseFloat(document.documentElement.style.getPropertyValue('--dl-admin-bar-h')) || 0;
      if (box.bottom > bottom - 4) return box.bottom - bottom + 60;
      return box.top < bar + 4 ? box.top - bar - 60 : 0;
    });
    if (!gap) return;
    // A swipe needs room: with the keyboard open the form shows a few lines, so it goes first.
    if (await keyboardIsOpen(device.page)) await keyboardAway(device);
    else {
      beside.swipes += 1;
      await device.hand.scroll(Math.abs(gap) < 60 ? Math.sign(gap) * 60 : gap);
    }
  }
}

async function press(device: Device, target: Locator): Promise<void> {
  await reach(device, target);
  await device.hand.tap(target);
}

/** A time field opens the phone's own wheel: a tap and a choice, as a select counts. */
async function setTime(device: Device, field: Locator, value: string): Promise<void> {
  await reach(device, field);
  countAction(2);
  await field.fill(value);
}

async function typeIn(device: Device, field: Locator, text: string): Promise<void> {
  await reach(device, field);
  await device.hand.type(field, text);
}

/** What lies over the middle of the target, where a finger would land; null when nothing does. */
const coveredBy = (target: Locator) =>
  target.evaluate((element: Element) => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    if (!hit || element.contains(hit) || hit.contains(element)) return null;
    return (hit.textContent ?? '').trim().slice(0, 40) || hit.tagName.toLowerCase();
  });

/** Where an element stands in what the keyboard and the bars leave of the screen. */
const placeOf = (target: Locator) =>
  target.evaluate((element: Element) => {
    const box = element.getBoundingClientRect();
    const height = window.visualViewport!.height;
    const bars = [...document.querySelectorAll('header')]
      .filter((bar) => ['sticky', 'fixed'].includes(getComputedStyle(bar).position))
      .map((bar) => bar.getBoundingClientRect())
      .filter((bar) => bar.top <= 0 && bar.bottom < height / 2)
      .map((bar) => bar.bottom);
    return {
      top: Math.round(box.top),
      bottom: Math.round(box.bottom),
      height: Math.round(box.height),
      under: Math.round(Math.max(0, ...bars)),
      screen: Math.round(height),
    };
  });

/** The whole element shows between the bar at the top and the keyboard or the screen's end. */
async function expectInView(target: Locator, what: string): Promise<void> {
  await expect
    .poll(
      async () => {
        const at = await placeOf(target);
        return at.top >= at.under && at.bottom <= at.screen ? 'in view' : JSON.stringify(at);
      },
      { message: what, timeout: 5_000 },
    )
    .toBe('in view');
}

/** The whole element shows under the admin bar and above the Save bar or the keyboard. */
async function expectClearOfBars(target: Locator, what: string): Promise<void> {
  await expect
    .poll(
      () =>
        target.evaluate((element: Element) => {
          const box = element.getBoundingClientRect();
          const save = document.querySelector('.save-bar')?.getBoundingClientRect();
          const bottom = Math.min(window.visualViewport!.height, save?.top ?? Infinity);
          const top =
            parseFloat(document.documentElement.style.getPropertyValue('--dl-admin-bar-h')) || 0;
          return box.top >= top && box.bottom <= bottom
            ? 'in view'
            : `${Math.round(box.top)} to ${Math.round(box.bottom)}, room ${Math.round(top)} to ${Math.round(bottom)}`;
        }),
      { message: what, timeout: 5_000 },
    )
    .toBe('in view');
}

/** What has the focus: a field or button by its name, anything else by its tag. */
const focusOf = (page: Page) =>
  page.evaluate(() => {
    const active = document.activeElement as HTMLElement | null;
    if (!active || active === document.body) return 'nothing';
    if (!active.matches('button, a, input, textarea, select, summary'))
      return `<${active.tagName.toLowerCase()} class="${active.className}">`;
    const label = (active as HTMLInputElement).labels?.[0]?.textContent;
    return (active.getAttribute('aria-label') ?? label ?? active.textContent ?? '')
      .replace(/\s+/g, ' ')
      .trim();
  });

/**
 * Type in a search box and take the option that shows; the keyboard stays open meanwhile.
 *
 * On the phone the list has to fit between the field and the keyboard. The option must be free
 * to tap as it stands: in the first round the buttons under the list lay over it.
 */
async function choose(device: Device, box: Locator, typed: string, option: Locator): Promise<void> {
  const { page, hand } = device;
  const focused = await box.evaluate((element) => element === document.activeElement);
  if (focused) await hand.typeOn(typed);
  else await typeIn(device, box, typed);
  await option.waitFor();
  if (device.phone) {
    await page.waitForTimeout(600);
    expect(await coveredBy(option), `what lies over the option for "${typed}"`).toBeNull();
  }
  await hand.tap(option);
}

// ── Seconds per step, and where the actions go ──

interface Spent {
  seconds: number;
  swipes: number;
  keyboard: number;
}

/** One step of the workflow: named, counted (`journey.count`) and timed (the file "spent.json"). */
function workflow(journey: Journey) {
  const spent: Record<string, Spent> = {};
  return {
    spent,
    part: <T>(name: string, run: () => Promise<T>): Promise<T> =>
      journey.step(name, () =>
        journey.count(name, async () => {
          const from = { at: Date.now(), ...beside };
          try {
            return await run();
          } finally {
            spent[name] = {
              seconds: Math.round((Date.now() - from.at) / 100) / 10,
              swipes: beside.swipes - from.swipes,
              keyboard: beside.keyboard - from.keyboard,
            };
          }
        }),
      ),
  };
}

function keep(testInfo: TestInfo, spent: Record<string, Spent>): void {
  mkdirSync(testInfo.outputDir, { recursive: true });
  writeFileSync(testInfo.outputPath('spent.json'), JSON.stringify(spent, undefined, 2));
  writeFileSync(testInfo.outputPath('measures.json'), JSON.stringify(measures, undefined, 2));
  for (const key of Object.keys(measures)) delete measures[key];
}

// ── The route editor: full screen on the phone, in the page on a laptop ──

function routeEditor(device: Device) {
  const { page } = device;
  const frame = page.locator('dialog.map-frame[aria-label="Route on the map"]');
  const inPage = page.locator('.route-editor');
  const root = device.phone ? frame : inPage;
  const art = root.locator('svg.sitemap');
  return {
    frame,
    art,
    open: page.getByRole('button', { name: /^(Draw|Edit) on the map$/ }),
    /** A spot on the drawing, as parts of its width and height. */
    async at(x: number, y: number): Promise<Target> {
      const box = (await art.boundingBox())!;
      return { in: art, at: { x: box.width * x, y: box.height * y } };
    },
    turned: root.getByRole('button', { name: 'Turned here', exact: true }),
    noteTool: device.phone
      ? frame.locator('.tool').filter({ hasText: 'Note' })
      : inPage.getByRole('radio', { name: 'Note pin' }),
    note: root.getByRole('textbox', { name: /^Note/ }),
    finish: frame.getByRole('button', { name: /^(Save|Done)$/ }),
    close: frame.getByRole('button', { name: 'Close the drawing' }),
    status: frame.locator('.status'),
    hint: device.phone ? frame.locator('.hint') : inPage.locator('.hint').first(),
  };
}

/** The way out, the turn and the way back on open water; `WAY[TURN]` is where they turned. */
const WAY: [number, number][] = [
  [0.5, 0.62],
  [0.42, 0.5],
  [0.34, 0.36],
  [0.56, 0.3],
  [0.62, 0.46],
];
const TURN = 2;
const PIN: [number, number] = [0.7, 0.2];

/** Draw the dived part: the way, the turning point and one note. The editor must be open. */
async function drawTheDive(device: Device, note: string): Promise<void> {
  const editor = routeEditor(device);
  const { hand } = device;
  await expect(editor.art).toBeVisible();
  if (!device.phone) await editor.art.scrollIntoViewIfNeeded();
  for (const [x, y] of WAY.slice(0, TURN + 1)) await hand.tap(await editor.at(x, y));
  await hand.tap(editor.turned);
  for (const [x, y] of WAY.slice(TURN + 1)) await hand.tap(await editor.at(x, y));
  await expect(editor.hint).toContainText(`${WAY.length} points`);
  await hand.tap(editor.noteTool);
  await hand.tap(await editor.at(...PIN));
  await expect(editor.note).toBeFocused();
  await hand.typeOn(note);
}

function expectDrawn(annotation: Annotation | null, note: string): void {
  expect(annotation, 'the route is stored').not.toBeNull();
  expect(annotation!.map_id).toBe(SITE.map);
  expect(annotation!.path).toHaveLength(WAY.length);
  expect(annotation!.turn_at).toBe(TURN);
  expect(annotation!.pins.map((pin) => pin.note)).toEqual([note]);
}

// ── The dive form ──

function form(page: Page) {
  return {
    save: page.locator('.save-bar').getByRole('button', { name: 'Save', exact: true }),
    ask: page.getByRole('checkbox', { name: 'E-mail buddies to sign' }),
    askHint: page.locator('#dl-dive-ask-hint'),
    toast: (text: string | RegExp) => page.getByText(text).first(),
    notes: page.locator('.dl-buddy-notes-panel'),
    notesHead: page.locator('summary', { hasText: 'Buddy notes' }),
    row: (name: string) =>
      page.locator('.dl-buddy-notes-panel li.row').filter({
        has: page.getByRole('link', { name, exact: true }),
      }),
    /** By the Save button: the way to an address for a buddy who has none. */
    addAddress: (name: string) =>
      page.locator('.save-bar').getByRole('button', { name: `Add address for ${name}` }),
    /** The address field, by the Save button or in the Buddy notes. */
    address: (within: Locator, name: string) =>
      within.getByRole('textbox', { name: `E-mail address for ${name}` }),
    saveAddress: (within: Locator) => within.getByRole('button', { name: /^Save address/ }),
    saveBar: page.locator('.save-bar'),
    unsaved: page.locator('.save-bar').getByText('Unsaved changes'),
  };
}

/** The Buddy notes open: by themselves while a request is out, else with a tap on the heading. */
async function openNotes(device: Device): Promise<void> {
  const ui = form(device.page);
  await device.page.waitForTimeout(300);
  if (!(await ui.notes.isVisible())) await press(device, ui.notesHead);
  await expect(ui.notes).toBeVisible();
}

/** The row of a dive in the list of dives, and the count of signatures beside its title. */
function listRow(page: Page, number: number) {
  const row = page.locator('tr').filter({
    has: page.locator(`a.row-link[href$="/admin/dives/${number}"]`),
  });
  return { row, signed: row.locator('.signed') };
}

/** Signed in, with a browser that remembers only that "On the map" is kept open. */
async function begin(device: Device): Promise<void> {
  await device.signIn();
  await device.page.goto('/admin');
  await device.page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('dl-disclosure:dive-form-map', '1');
  });
  await device.page.goto('/admin');
  await expect(device.page.getByRole('heading', { level: 1 })).toContainText('Dives');
}

/** Wait for what a save set off before leaving by address (see 60-admin-phone). */
async function settle(page: Page): Promise<void> {
  await page.waitForTimeout(500);
  await page.waitForLoadState('networkidle');
}

// ── The buddy's page ──

function signBox(page: Page) {
  const box = page.locator('section.dl-sign-box');
  return {
    box,
    comment: box.getByRole('textbox', { name: 'Comment' }),
    pad: box.getByRole('img', { name: 'Your signature or a doodle' }),
    sign: box.getByRole('button', { name: /^Sign(ing…| the dive)$/ }),
    title: page.locator('#dl-sign-box-title'),
    toMap: box.getByRole('link', { name: 'See the map of the dive' }),
    toSign: page.getByRole('link', { name: 'Back to signing the dive' }),
    notes: page.locator('section.dl-buddy-notes'),
    map: page.locator('article.dive section').filter({
      has: page.getByRole('heading', { name: 'On the map', exact: true }),
    }),
  };
}

/** Swipe until the target is on the screen of a page without bars of its own. */
async function bring(device: Device, target: Locator): Promise<number> {
  let swipes = 0;
  if (!device.phone) {
    await target.scrollIntoViewIfNeeded();
    return swipes;
  }
  for (; swipes < 20; swipes += 1) {
    let last = NaN;
    for (let now = (await target.boundingBox())!.y; now !== last;) {
      last = now;
      await device.page.waitForTimeout(150);
      now = (await target.boundingBox())!.y;
    }
    const gap = await target.evaluate((element: Element) => {
      const box = element.getBoundingClientRect();
      const height = window.visualViewport!.height;
      // The site's own bar stays at the top and covers what slides under it.
      const top = Math.max(
        0,
        ...[...document.querySelectorAll('header')]
          .filter((bar) => ['sticky', 'fixed'].includes(getComputedStyle(bar).position))
          .map((bar) => bar.getBoundingClientRect())
          .filter((bar) => bar.top <= 0 && bar.bottom < height / 2)
          .map((bar) => bar.bottom),
      );
      const room = height - top;
      if (box.height <= room - 48) {
        if (box.top >= top + 12 && box.bottom <= height - 36) return 0;
        return box.top + box.height / 2 - (top + room / 2);
      }
      const middle = box.top + (room * 0.6) / 2;
      if (middle > height - 80) return middle - (top + room / 2);
      return box.top < top + 12 ? box.top - top - room * 0.2 : 0;
    });
    if (!gap) return swipes;
    beside.swipes += 1;
    await device.hand.scroll(Math.abs(gap) < 60 ? Math.sign(gap) * 60 : gap);
  }
  return swipes;
}

/**
 * From the sign box to the map and back, a tap each way. In the first round the map was three
 * screens down with nothing pointing at it: four swipes there and back on the phone.
 */
async function toTheMapAndBack(
  device: Device,
  journey: Journey,
  seen: () => Promise<void>,
): Promise<void> {
  const { page, hand } = device;
  const buddy = signBox(page);
  await bring(device, buddy.toMap);
  await hand.tap(buddy.toMap);
  await expect(page).toHaveURL(/\?sign=[^#]+#dive-map$/);
  const art = buddy.map.locator('svg.sitemap');
  await expect(art).toBeVisible();
  await expect
    .poll(async () => {
      const at = await placeOf(buddy.map);
      return at.top >= at.under - 1 && at.top < at.screen / 2;
    }, 'the map section starts in the upper half, clear of the bar')
    .toBe(true);
  measures['the map after "See the map of the dive"'] = await placeOf(buddy.map);
  await seen();
  await journey.look('the map, one tap from the sign box', { axe: false });
  await expect(buddy.toSign).toBeVisible();
  await bring(device, buddy.toSign);
  await hand.tap(buddy.toSign);
  await expect(page).toHaveURL(/\?sign=[^#]+#dl-sign-box-title$/);
  await expect
    .poll(async () => {
      const at = await placeOf(buddy.title);
      return at.top >= at.under - 1 && at.bottom <= at.screen;
    }, 'the heading of the sign box is back in view, clear of the bar')
    .toBe(true);
  await expect(buddy.box, 'the link still signs after the two jumps').toBeVisible();
}

/**
 * The comment field looks like the other text fields. In the first round it had the browser's own
 * look: 13.33 px letters on rgb(59, 59, 59) on the laptop, black on the phone.
 */
async function expectCommentStyled(page: Page, phone: boolean): Promise<void> {
  const look = await signBox(page).comment.evaluate((field: Element) => {
    const read = (element: Element) => {
      const style = getComputedStyle(element);
      return {
        size: style.fontSize,
        family: style.fontFamily,
        background: style.backgroundColor,
        colour: style.color,
        border: `${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}`,
        padding: style.paddingLeft,
      };
    };
    const model = document.createElement('textarea');
    model.className = 'dl-textarea';
    field.parentElement!.append(model);
    const result = { field: read(field), model: read(model), plain: {} as ReturnType<typeof read> };
    model.className = '';
    result.plain = read(model);
    model.remove();
    return { ...result, height: Math.round(field.getBoundingClientRect().height) };
  });
  measures['comment field'] = look;
  expect(look.field, 'the comment field has the look of a text field').toEqual(look.model);
  expect(look.field, 'and not the look of the browser').not.toEqual(look.plain);
  // Under 16 px Safari zooms in on the field; the laptop's text fields have 15 px letters.
  expect(parseFloat(look.field.size), 'the size of the letters').toBeGreaterThanOrEqual(
    phone ? 16 : 15,
  );
  expect(['rgb(59, 59, 59)', 'rgb(0, 0, 0)']).not.toContain(look.field.background);
  expect(look.height).toBeGreaterThanOrEqual(44);
}

async function doodle(device: Device, strokes: number): Promise<void> {
  const { pad } = signBox(device.page);
  await bring(device, pad);
  const size = (await pad.boundingBox())!;
  for (let stroke = 0; stroke < strokes; stroke += 1) {
    const at = (x: number, y: number): Target => ({
      in: pad,
      at: { x: size.width * x, y: size.height * y },
    });
    await device.hand.drag(
      at(0.15, 0.2 + stroke * 0.25),
      at(0.8, 0.35 + stroke * 0.25 - (stroke % 2) * 0.2),
    );
  }
  await expect(signBox(device.page).box).toContainText(
    `${strokes} stroke${strokes === 1 ? '' : 's'} drawn.`,
  );
}

/** What a buddy, or a visitor, sees of the dived part. */
async function expectOverlay(page: Page, note: string): Promise<void> {
  const { map } = signBox(page);
  await expect(map.locator('svg.sitemap')).toBeAttached();
  await expect(map).toContainText(/\d+ m swum/);
  await expect(map).toContainText('way in');
  await expect(map).toContainText('way out');
  await expect(map.getByRole('listitem').filter({ hasText: note })).toBeAttached();
  await expect(map.locator('svg.sitemap .pin-note')).toHaveText(note);
}

test(
  'a dive with two buddies: log it, draw the dived part, ask for doodles, both sign',
  {
    tag: [
      '@04-1.1',
      '@04-1.2',
      '@04-2.1',
      '@04-4.1',
      '@05-3.1',
      '@05-3.6',
      '@05-3.9',
      '@06-3.1',
      '@07-5.1',
      '@07-6.1',
      '@07-6.2',
      '@07-7.1',
      '@skip:safari',
    ],
  },
  async ({ device, journey }, testInfo) => {
    test.setTimeout(device.phone ? 600_000 : 180_000);
    const { page, hand } = device;
    const made = { dives: [0], people: [] as string[], maps: [], sites: [] };
    const fresh = { first: `Doodle${stamp()}`, slug: '', id: '', mail: '' };
    fresh.mail = `${fresh.first.toLowerCase()}@example.org`;
    const mapNote = `the platform ${stamp()}`;
    const remark = `What a dive ${stamp()}`;
    const { part, spent } = workflow(journey);
    const ui = form(page);
    const editor = routeEditor(device);
    const buddy = signBox(page);
    const links = { known: '', first: '', second: '', admin: '' };
    let number = 0;

    try {
      if (!device.phone) page.setDefaultTimeout(15_000);
      await begin(device);

      await part('1 log the dive with two buddies, one of them new', async () => {
        await hand.tap(page.getByRole('link', { name: '+ New dive' }));
        await expect(page.getByRole('form', { name: 'New dive' })).toBeVisible();
        await setTime(device, page.getByLabel('Time in'), '10:05');
        await setTime(device, page.getByLabel('Time out'), '10:52');
        await typeIn(device, page.getByLabel('Max depth (m)'), '9.4');
        await choose(
          device,
          page.getByRole('combobox', { name: 'Site' }),
          SITE.typed,
          page.getByRole('option', { name: /Grasbroek/ }).first(),
        );
        const buddies = page.getByRole('combobox', { name: 'Buddies' });
        await choose(
          device,
          buddies,
          KNOWN.first,
          page.getByRole('option', { name: new RegExp(`^${KNOWN.first}`) }).first(),
        );
        await choose(
          device,
          buddies,
          fresh.first,
          page.getByRole('button', { name: `Add person “${fresh.first}”` }),
        );
        const person = await expect
          .poll(() => personNamed(device, fresh.first))
          .toBeDefined()
          .then(() => personNamed(device, fresh.first));
        Object.assign(fresh, { id: person!.id, slug: person!.slug });
        made.people.push(fresh.id);
        await keyboardAway(device);
        await journey.look('the new dive filled in');
        number = Number(await page.getByLabel('Number').inputValue());
        await press(device, ui.save);
        await page.waitForURL(new RegExp(`/admin/dives/${number}$`));
        made.dives[0] = number;
      });

      await journey.step('the dive is stored with both buddies and no route', async () => {
        const dive = await stored(device, number);
        expect(dive).toMatchObject({
          duration_min: 47,
          max_depth_m: 9.4,
          visibility: 'public',
          site: { id: SITE.id },
          map_annotation: null,
        });
        expect(dive.people_ids).toEqual([KNOWN.id, fresh.id]);
        expect(dive.sign_requests.map((request) => request.state)).toEqual(['none', 'no_email']);
        await expect(ui.ask, 'nobody is asked before Dennis says so').not.toBeChecked();
      });

      await part('2 draw the dived part on the map', async () => {
        if (device.phone) await press(device, editor.open);
        await drawTheDive(device, mapNote);
        await journey.look('the dived part drawn', { axe: false });
        if (device.phone) {
          await hand.tap(editor.finish);
          await expect(editor.status).toHaveText('Dive saved', { timeout: 15_000 });
          await hand.tap(editor.close);
          await expect(editor.frame).toBeHidden();
        } else {
          await hand.tap(ui.save);
          await expect(page.getByText(/^Saved \d\d:\d\d/)).toBeVisible();
        }
      });

      await journey.step('the route, the turn and the note are stored', async () => {
        expectDrawn((await stored(device, number)).map_annotation, mapNote);
      });

      let since = new Date();
      await part('3 ask both for a doodle', async () => {
        await settle(page);
        since = new Date();
        await expect(ui.notes, 'nobody is asked yet: the Buddy notes are closed').toBeHidden();
        await press(device, ui.ask);
        await expect(ui.ask).toBeChecked();
        await expect(ui.askHint).toHaveText(`No e-mail address for ${fresh.first}, so not asked.`);
        await expect(ui.askHint.getByRole('link'), 'one way to an address, not two').toHaveCount(0);
        await press(device, ui.save);
        await expect(
          ui.toast(`Sent to ${KNOWN.first}; ${fresh.first} has no e-mail address`),
        ).toBeVisible();
        await expect(ui.notes, 'asking from the box opens the Buddy notes').toBeVisible();
        await expect(ui.notesHead).toContainText('0 of 1 signed');
        await journey.look('asked, one buddy has no address', { axe: false });
      });

      await journey.step('one mail went out, the buddy without an address waits', async () => {
        links.known = await mailTo(BUDDY, number, since);
        const dive = await stored(device, number);
        expect(stateOf(dive, KNOWN.id)).toBe('open');
        expect(stateOf(dive, fresh.slug)).toBe('no_email');
        expectDrawn(dive.map_annotation, mapNote);
      });

      await part('4 give the new buddy an address and ask again', async () => {
        await settle(page);
        since = new Date();
        const bar = ui.saveBar;
        await expect(ui.ask, 'the box stays as Dennis left it on this visit').toBeChecked();
        await press(device, ui.addAddress(fresh.first));
        const field = ui.address(bar, fresh.first);
        await expect(field, 'the tap leads straight into the field').toBeFocused();
        if (device.phone) {
          await expect
            .poll(() => keyboardIsOpen(page), 'the keyboard comes with the tap')
            .toBe(true);
          await page.waitForTimeout(600);
          await expectInView(field, 'the address field shows above the keyboard');
          measures['address field by the Save button, keyboard open'] = await placeOf(field);
        }
        await hand.typeOn(fresh.mail);
        await journey.look('an address typed by the Save button', { axe: false });
        await expect(ui.unsaved, 'a typed address is an unsaved change').toBeVisible();
        // No "Save address" first: saving the dive stores the address, then the dive, then asks.
        await keyboardAway(device);
        await press(device, ui.save);
        await expect(
          ui.toast(`Sent to ${fresh.first}; ${KNOWN.first} was already asked`),
        ).toBeVisible();
        await expect(page, 'still on the dive').toHaveURL(new RegExp(`/admin/dives/${number}$`));
        await expect(field).toHaveCount(0);
        await expect(ui.askHint).toHaveCount(0);
        await expect(ui.notesHead).toContainText('0 of 2 signed');
      });

      await journey.step('the address is stored with the person', async () => {
        expect((await personNamed(device, fresh.first))!.email).toBe(fresh.mail);
      });

      await journey.step(
        'the second mail went out, the first buddy got no second one',
        async () => {
          links.first = await mailTo(fresh.mail, number, since);
          await noMailTo(BUDDY, since);
          const dive = await stored(device, number);
          expect(dive.sign_requests.map((request) => request.state)).toEqual(['open', 'open']);
          await assertOnlyTestAddresses();
          await settle(page);
        },
      );

      await journey.step('both buddies get a new link in one go', async () => {
        const before = { known: links.known, first: links.first };
        since = new Date();
        await openNotes(device);
        await press(device, ui.notes.getByRole('button', { name: 'Send 2 buddies a new link' }));
        const dialog = page.getByRole('dialog');
        await expect(dialog).toContainText(`Send ${KNOWN.first} and ${fresh.first} a new link?`);
        await hand.tap(dialog.getByRole('button', { name: 'Send new links' }));
        await expect(ui.toast(`New link sent to ${KNOWN.first} and ${fresh.first}`)).toBeVisible();
        links.known = await mailTo(BUDDY, number, since);
        links.first = await mailTo(fresh.mail, number, since);
        expect(links.known).not.toBe(before.known);
        expect(links.first).not.toBe(before.first);
        for (const old of [before.known, before.first])
          expect(await linkShows(old), 'an older link').toMatchObject({
            signBox: false,
            expired: true,
          });
        await settle(page);
      });

      await device.signedOut();

      let signedAt = new Date();
      await part('5 the first buddy opens the mail, looks at the map and doodles', async () => {
        countAction();
        await page.goto(links.known);
        await expect(
          buddy.box.getByRole('heading', {
            name: `Hi ${KNOWN.first}, Dennis logged this dive with you. Sign it:`,
          }),
        ).toBeVisible();
        await journey.look('the first buddy opens the link');
        await expectCommentStyled(page, device.phone);
        await toTheMapAndBack(device, journey, async () => {
          await expectOverlay(page, mapNote);
          await expect(page.locator('article.dive')).toContainText(fresh.first);
        });
        await bring(device, buddy.comment);
        await hand.type(buddy.comment, remark);
        if (device.phone) {
          countAction();
          await buddy.comment.press('Enter');
          await expect.poll(() => keyboardIsOpen(page)).toBe(false);
        }
        await doodle(device, 2);
        await journey.look('a doodle and a remark', { axe: false });
        await bring(device, buddy.sign);
        signedAt = new Date();
        await hand.tap(buddy.sign);
        await expect(
          buddy.box.getByRole('heading', { name: `Thank you, ${KNOWN.first}` }),
        ).toBeVisible();
        await expect(buddy.toSign, 'nothing left to sign, so no way back to it').toHaveCount(0);
      });

      await journey.step('the map and back cost the buddy two taps, not four swipes', () => {
        const step = spent['5 the first buddy opens the mail, looks at the map and doodles'];
        if (device.phone) expect(step.swipes, 'swipes of the first buddy').toBeLessThanOrEqual(2);
        return Promise.resolve();
      });

      await journey.step('Dennis gets a mail that the first buddy signed', async () => {
        links.admin = await ownerHears(KNOWN.first, number, signedAt, remark);
        expect(links.admin).toBe(`/admin/dives/${number}#buddy-notes`);
      });

      await journey.step('the first doodle is stored and the page shows it', async () => {
        const dive = await stored(device, number);
        expect(noteOf(dive, KNOWN.id)).toMatchObject({ comment: remark, public: true });
        expect(noteOf(dive, KNOWN.id)!.strokes).toHaveLength(2);
        expect(noteOf(dive, fresh.slug)).toBeUndefined();
        await expect(buddy.notes).toContainText(`“${remark}”`);
        await expect(
          buddy.notes.getByRole('img', { name: `Signature of ${KNOWN.first}` }),
        ).toBeAttached();
        const html = await (await fetch(links.known)).text();
        expect(html).not.toContain('@example.org');
      });

      await device.signIn();

      await journey.step('the list of dives says how many signed', async () => {
        await page.goto('/admin');
        const list = listRow(page, number);
        await expect(list.signed).toHaveText('1 of 2 signed');
        const sizes = await list.row.evaluate((row: Element) => {
          const high = (element: Element | null) =>
            element ? Math.round(element.getBoundingClientRect().height) : null;
          const mark = row.querySelector('.signed')!.getBoundingClientRect();
          return {
            row: high(row),
            rowBelow: high(row.nextElementSibling),
            markRight: Math.round(mark.right),
            screen: window.innerWidth,
            pageWidth: document.documentElement.scrollWidth,
          };
        });
        measures['row in the list of dives'] = sizes;
        expect(sizes.markRight, 'the count stays on the screen').toBeLessThanOrEqual(sizes.screen);
        expect(sizes.pageWidth, 'the list does not scroll sideways').toBeLessThanOrEqual(
          sizes.screen,
        );
        await journey.look('the list of dives with a count of signatures');
      });

      await part('6 Dennis sees who signed and asks the other again', async () => {
        // From the mail about the signature.
        countAction();
        await page.goto(links.admin);
        await expect(ui.save).toBeVisible();
        await expect(ui.notes, 'a request is out: the notes are open').toBeVisible();
        await expect(ui.notesHead).toContainText('1 of 2 signed');
        await expect(ui.ask, 'an existing dive starts with the box off').not.toBeChecked();
        await expect
          .poll(async () => {
            const at = await placeOf(ui.notesHead);
            return at.top >= 0 && at.top < at.screen;
          }, 'the link of the mail lands on the Buddy notes')
          .toBe(true);
        measures['Buddy notes after the link of the mail'] = await placeOf(ui.notesHead);
        await expect(ui.row(KNOWN.first)).toContainText(/signed on \d+ \w+/);
        await expect(ui.row(KNOWN.first)).toContainText(`“${remark}”`);
        await expect(
          ui.row(KNOWN.first).getByRole('img', { name: `Signature of ${KNOWN.first}` }),
        ).toBeVisible();
        await expect(ui.row(fresh.first)).toContainText(/asked on \d+ \w+, expires on \d+ \w+/);
        await journey.look('who signed and who did not');
        await settle(page);
        since = new Date();
        await press(device, ui.row(fresh.first).getByRole('button', { name: /^Resend/ }));
        await expect(ui.toast(`Sent to ${fresh.first} again`)).toBeVisible();
        await expect
          .poll(() => focusOf(page), 'the focus stays on the button that was used')
          .toBe(`Resend to ${fresh.first}`);
      });

      await journey.step('the mail leads to the notes: two swipes at most, not four', () => {
        const step = spent['6 Dennis sees who signed and asks the other again'];
        if (device.phone) expect(step.swipes, 'swipes to the Resend button').toBeLessThanOrEqual(2);
        return Promise.resolve();
      });

      await journey.step('the new link replaces the old one', async () => {
        await settle(page);
        links.second = await mailTo(fresh.mail, number, since);
        expect(links.second).not.toBe(links.first);
        const dive = await stored(device, number);
        expect(stateOf(dive, fresh.slug)).toBe('open');
        expect(stateOf(dive, KNOWN.id)).toBe('signed');
        expectDrawn(dive.map_annotation, mapNote);
      });

      await device.signedOut();

      await journey.step('the older mail of the second buddy no longer signs', async () => {
        await page.goto(links.first);
        await expect(page.getByText(EXPIRED)).toBeVisible();
        await expect(buddy.box).toHaveCount(0);
        await expectOverlay(page, mapNote);
      });

      await part('7 the second buddy doodles from the newest mail', async () => {
        countAction();
        await page.goto(links.second);
        await expect(
          buddy.box.getByRole('heading', {
            name: `Hi ${fresh.first}, Dennis logged this dive with you. Sign it:`,
          }),
        ).toBeVisible();
        await expect(buddy.notes).toContainText(`“${remark}”`);
        await doodle(device, 3);
        await bring(device, buddy.sign);
        signedAt = new Date();
        await hand.tap(buddy.sign);
        await expect(
          buddy.box.getByRole('heading', { name: `Thank you, ${fresh.first}` }),
        ).toBeVisible();
        await journey.look('the second buddy signed', { axe: false });
      });

      await journey.step('Dennis gets a mail about the second signature too', async () => {
        await ownerHears(fresh.first, number, signedAt);
      });

      await journey.step('a visitor sees the dived part and both doodles', async () => {
        await device.signedOut();
        await page.goto(`/dive/${number}`);
        await expect(page.locator('section.dl-sign-box')).toHaveCount(0);
        await expectOverlay(page, mapNote);
        const notes = page.locator('section.dl-buddy-notes');
        await expect(notes.getByRole('img', { name: /^Signature of / })).toHaveCount(2);
        await expect(notes).toContainText(`“${remark}”`);
        await expect(notes).toContainText(KNOWN.first);
        await expect(notes).toContainText(fresh.first);
        expect(await page.content()).not.toContain('@example.org');
        await journey.look('the public dive with the dived part and the doodles');
        const dive = await stored(device, number);
        expect(noteOf(dive, fresh.slug)).toMatchObject({ comment: null, public: true });
        expect(noteOf(dive, fresh.slug)!.strokes).toHaveLength(3);
        expect(dive.sign_requests.map((request) => request.state)).toEqual(['signed', 'signed']);
        expectDrawn(dive.map_annotation, mapNote);
      });

      await journey.step('Dennis sees both signed', async () => {
        await device.signIn();
        await page.goto('/admin');
        await expect(listRow(page, number).signed).toHaveText('2 of 2 signed');
        await page.goto(`/admin/dives/${number}`);
        await expect(ui.save).toBeVisible();
        await expect(ui.notesHead, 'the heading counts the signatures').toContainText(
          '2 of 2 signed',
        );
        await openNotes(device);
        for (const name of [KNOWN.first, fresh.first])
          await expect(ui.row(name)).toContainText(/signed on \d+ \w+/);
        await expect(ui.notes.getByRole('img', { name: /^Signature of / })).toHaveCount(2);
        await assertOnlyTestAddresses();
      });
    } finally {
      keep(testInfo, spent);
      await tidy(device, made);
    }
  },
);

// ── The shortest order the log offers today ──

test(
  'the second dive of the day: like the dive before, the dived part and the request in one save',
  {
    tag: [
      '@04-1.1',
      '@04-1.2',
      '@05-3.1',
      '@05-3.6',
      '@05-3.7',
      '@05-3.9',
      '@06-3.1',
      '@07-5.1',
      '@07-6.1',
      '@07-6.2',
      '@07-7.1',
      '@skip:safari',
    ],
  },
  async ({ device, journey }, testInfo) => {
    test.setTimeout(device.phone ? 420_000 : 180_000);
    const { page, hand } = device;
    const made = { dives: [0, 0], people: [], maps: [], sites: [] };
    const mapNote = `the platform ${stamp()}`;
    const { part, spent } = workflow(journey);
    const ui = form(page);
    const editor = routeEditor(device);
    let number = 0;
    let since = new Date();

    try {
      if (!device.phone) page.setDefaultTimeout(15_000);
      const first = (await api<{ number: number }>(device, 'GET', 'dives/next-number')).number;
      await api(device, 'POST', 'dives', {
        number: first,
        date: new Date().toISOString().slice(0, 10),
        time_in: '09:00',
        time_out: '09:40',
        duration_min: 40,
        max_depth_m: 9,
        visibility: 'public',
        site_id: SITE.id,
        people_ids: [KNOWN.id],
      });
      made.dives[0] = first;
      await begin(device);

      await part('everything in one save', async () => {
        await hand.tap(page.getByRole('link', { name: '+ New dive' }));
        await expect(page.getByRole('form', { name: 'New dive' })).toBeVisible();
        await press(
          device,
          page.getByRole('button', { name: 'Same as previous dive', exact: true }),
        );
        await expect(page.getByRole('combobox', { name: 'Site' })).toHaveValue(/Grasbroek/);
        await setTime(device, page.getByLabel('Time in'), '11:05');
        await setTime(device, page.getByLabel('Time out'), '11:52');
        await typeIn(device, page.getByLabel('Max depth (m)'), '9.4');
        if (device.phone) await press(device, editor.open);
        await drawTheDive(device, mapNote);
        if (device.phone) {
          await expect(editor.finish, 'a new dive is saved by the form').toHaveText('Done');
          await hand.tap(editor.finish);
          await expect(editor.frame).toBeHidden();
        }
        await journey.look('a new dive with the dived part, not saved yet');
        number = Number(await page.getByLabel('Number').inputValue());
        since = new Date();
        await press(device, ui.ask);
        await press(device, ui.save);
        await page.waitForURL(new RegExp(`/admin/dives/${number}$`));
        made.dives[1] = number;
        await expect(ui.toast(`Sent to ${KNOWN.first}`)).toBeVisible();
      });

      await journey.step('one save stored the dive, the dived part and the request', async () => {
        const link = await mailTo(BUDDY, number, since);
        const dive = await stored(device, number);
        expect(dive).toMatchObject({
          duration_min: 47,
          max_depth_m: 9.4,
          site: { id: SITE.id },
          people_ids: [KNOWN.id],
        });
        expectDrawn(dive.map_annotation, mapNote);
        expect(stateOf(dive, KNOWN.id)).toBe('open');
        const seen = await (await fetch(link)).text();
        expect(seen, 'the buddy gets the dived part with the first mail').toContain(mapNote);
        expect(seen).toContain('logged this dive with you. Sign it:');
        await assertOnlyTestAddresses();
        await settle(page);
      });
    } finally {
      keep(testInfo, spent);
      await tidy(device, made);
    }
  },
);

// ── A site without a map, and a mail that went out before the drawing ──

async function mapsOf(device: Device, site: string): Promise<StoredMap[]> {
  const { maps } = await api<{ maps: { drawn?: StoredMap | null }[] }>(
    device,
    'GET',
    `sites/${site}`,
  );
  return maps.flatMap((map) => map.drawn ?? []);
}

/** Three stations of a new cave line: the phone's editor fills the screen, the laptop's is in the page. */
async function drawAMap(device: Device, page: Page, tap: (target: Target) => Promise<void>) {
  await tap(page.getByRole('button', { name: 'Blank stick map' }));
  if (device.phone) {
    const frame = page.locator('dialog.map-frame[aria-label="Map editor"]');
    const art = frame.locator('svg.sitemap');
    await expect(frame.locator('.hint')).toContainText('Tap where the entrance is');
    for (const [x, y] of [
      [60, 200],
      [150, 150],
      [230, 110],
    ] as const)
      await tap({ in: art, at: { x, y } });
    await tap(frame.getByRole('button', { name: 'Save', exact: true }));
    await expect(frame.locator('.status')).toHaveText('Saved', { timeout: 15_000 });
    return;
  }
  const surface = page
    .getByRole('group', { name: 'Drawing canvas' })
    .locator('svg[role="application"]');
  await surface.scrollIntoViewIfNeeded();
  const box = (await surface.boundingBox())!;
  for (const [x, y] of [
    [0.2, 0.6],
    [0.5, 0.45],
    [0.8, 0.3],
  ] as const)
    await tap({ in: surface, at: { x: box.width * x, y: box.height * y } });
  await tap(page.getByRole('button', { name: 'Save map' }));
  await expect(page.getByText('Map saved').first()).toBeVisible();
}

test(
  'a site without a map: the buddies are asked first, the map and the dived part come later',
  {
    tag: [
      '@04-1.2',
      '@04-2.1',
      '@05-3.6',
      '@05-3.9',
      '@07-1.1',
      '@07-1.3',
      '@07-2.1',
      '@07-4.1',
      '@07-5.1',
      '@07-6.1',
      '@07-7.1',
      '@skip:safari',
    ],
  },
  async ({ device, journey }, testInfo) => {
    test.setTimeout(device.phone ? 480_000 : 180_000);
    const { page, hand } = device;
    const u = stamp();
    const site = { id: `nld-doodle-${u}`, name: `Doodle pit ${u}` };
    const made = { dives: [0], people: [], maps: [] as string[], sites: [] as string[] };
    const { part, spent } = workflow(journey);
    const ui = form(page);
    const editor = routeEditor(device);
    const buddy = signBox(page);
    const noMap = page.getByText(`No drawn map for ${site.name} yet.`);
    const drawLink = page.getByRole('link', { name: /^Draw a map/ });
    let number = 0;
    let link = '';
    let map: StoredMap | undefined;

    try {
      if (!device.phone) page.setDefaultTimeout(15_000);
      await api(device, 'POST', 'sites', {
        site_id: site.id,
        name: site.name,
        country: 'NLD',
        type: 'quarry',
        water: 'fresh',
        lat: 52.3,
        lon: 6.6,
      });
      made.sites.push(site.id);
      number = (await api<{ number: number }>(device, 'GET', 'dives/next-number')).number;
      await api(device, 'POST', 'dives', {
        number,
        date: new Date().toISOString().slice(0, 10),
        duration_min: 41,
        max_depth_m: 12,
        visibility: 'public',
        site_id: site.id,
        people_ids: [KNOWN.id],
      });
      made.dives[0] = number;
      await begin(device);
      await page.goto(`/admin/dives/${number}`);
      await expect(ui.save).toBeVisible();

      const since = new Date();
      await part('1 ask for the doodle while the site has no map', async () => {
        await reach(device, noMap);
        await expect(noMap).toBeVisible();
        await expect(drawLink).toHaveAttribute('target', '_blank');
        await expect(editor.open).toHaveCount(0);
        await journey.look('a dive on a site without a map');
        await press(device, ui.ask);
        await press(device, ui.save);
        await expect(ui.toast(`Sent to ${KNOWN.first}`)).toBeVisible();
      });
      link = await mailTo(BUDDY, number, since);
      await settle(page);

      await device.signedOut();
      await journey.step('the buddy opens the mail before anything is drawn', async () => {
        await page.goto(link);
        await expect(buddy.box.getByRole('heading', { name: /^Hi Evelien/ })).toBeVisible();
        await expect(page.locator('article.dive svg.sitemap')).toHaveCount(0);
        await expect(buddy.map).toHaveCount(0);
        await expect(buddy.toMap, 'no map, so nothing points at one').toHaveCount(0);
        await journey.look('the buddy sees a dive without a map');
      });

      // Dennis again, in his own browser: it remembers that "On the map" was open.
      await device.signIn();
      await page.goto('/admin');
      await page.evaluate(() => localStorage.setItem('dl-disclosure:dive-form-map', '1'));
      await page.goto(`/admin/dives/${number}`);
      await expect(ui.save).toBeVisible();

      await part('2 draw the map of the site, from the dive', async () => {
        await reach(device, drawLink);
        if (device.phone) {
          // The link opens a new tab, which the driver cannot follow: the same page, in this tab.
          const href = (await drawLink.getAttribute('href'))!;
          expect(href).toBe(`/admin/sites/${site.id}/maps`);
          countAction();
          await page.goto(href);
          await drawAMap(device, page, (target) => hand.tap(target));
        } else {
          const [tab] = await Promise.all([
            page.context().waitForEvent('page'),
            hand.tap(drawLink),
          ]);
          await tab.waitForURL(new RegExp(`/admin/sites/${site.id}/maps$`));
          await drawAMap(device, tab, async (target) => {
            countAction();
            if ('in' in target) await target.in.click({ position: target.at });
            else if (!('x' in target)) await target.click();
          });
          await tab.close();
        }
        [map] = await mapsOf(device, site.id);
        expect(map, 'the map is stored').toBeDefined();
        made.maps.push(map!.id);
      });

      await journey.step('the map has an entrance and two stations', async () => {
        expect(map!.nodes.map((node) => node.type)).toEqual(['entrance', 'station', 'station']);
        expect(map!.edges).toHaveLength(2);
      });

      await part('3 back on the dive, draw the dived part', async () => {
        if (device.phone) {
          // Back to the tab with the dive through Safari's tab view: two taps.
          await settle(page);
          countAction(2);
          await page.goto(`/admin/dives/${number}`);
          await expect(ui.save).toBeVisible();
        }
        await press(device, page.getByRole('button', { name: /Refresh maps/ }));
        await expect(noMap).toHaveCount(0);
        if (device.phone) await press(device, editor.open);
        const last = map!.nodes.at(-1)!.id;
        const root = device.phone ? editor.frame : page.locator('.route-editor');
        await expect(editor.art).toBeVisible();
        if (!device.phone) await editor.art.scrollIntoViewIfNeeded();
        await hand.tap(root.locator(`.node[data-id="${last}"] .hit`));
        await hand.tap(editor.turned);
        await journey.look('the dived part on the new map', { axe: false });
        if (device.phone) {
          await hand.tap(editor.finish);
          await expect(editor.status).toHaveText('Dive saved', { timeout: 15_000 });
          await hand.tap(editor.close);
        } else {
          await hand.tap(ui.save);
          await expect(page.getByText(/^Saved \d\d:\d\d/)).toBeVisible();
        }
      });

      await journey.step(
        'the route follows the line to the last station and turns there',
        async () => {
          const dive = await stored(device, number);
          const ids = map!.nodes.map((node) => node.id);
          expect(dive.map_annotation).toMatchObject({ map_id: map!.id, turn: ids[2] });
          expect(dive.map_annotation!.route.map((leg) => leg.to)).toEqual(ids.slice(1));
          expect(stateOf(dive, KNOWN.id), 'the request stands while the dive changes').toBe('open');
          await settle(page);
        },
      );

      await device.signedOut();
      await part('4 the buddy opens the same mail again and doodles', async () => {
        countAction();
        await page.goto(link);
        await expect(buddy.box.getByRole('heading', { name: /^Hi Evelien/ })).toBeVisible();
        await toTheMapAndBack(device, journey, async () => {
          await expect(buddy.map).toContainText('way in');
          await expect(buddy.map.locator('svg.sitemap .edge.on-route')).toHaveCount(2);
          await expect(buddy.map.locator('svg.sitemap .turn-ring')).toBeAttached();
        });
        await doodle(device, 1);
        await bring(device, buddy.sign);
        await hand.tap(buddy.sign);
        await expect(buddy.box.getByRole('heading', { name: 'Thank you, Evelien' })).toBeVisible();
      });

      await journey.step('the doodle is stored beside the route', async () => {
        const dive = await stored(device, number);
        expect(noteOf(dive, KNOWN.id)!.strokes).toHaveLength(1);
        expect(dive.map_annotation!.map_id).toBe(map!.id);
        await device.signedOut();
        await page.goto(`/dive/${number}`);
        await expect(buddy.map.locator('svg.sitemap')).toBeAttached();
        await expect(
          buddy.notes.getByRole('img', { name: `Signature of ${KNOWN.first}` }),
        ).toBeAttached();
        await assertOnlyTestAddresses();
      });
    } finally {
      keep(testInfo, spent);
      await tidy(device, made);
    }
  },
);

// ── A request that is out while the dive changes ──

/** What the mailed link answers, read as the buddy's phone would get it. */
async function linkShows(link: string) {
  const answer = await fetch(link);
  const html = await answer.text();
  return {
    status: answer.status,
    signBox: html.includes('logged this dive with you. Sign it:'),
    expired: html.includes(EXPIRED),
  };
}

test(
  'a request is out and the dive changes: a buddy off and on, a draft, another number',
  { tag: ['@04-3.1', '@05-3.2', '@05-3.4', '@05-3.6', '@06-3.2', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(device.phone ? 420_000 : 180_000);
    const { page } = device;
    const made = { dives: [0, 0], people: [], maps: [], sites: [] };
    const ui = form(page);
    const buddies = page.getByRole('combobox', { name: 'Buddies' });
    const links = { first: '', second: '' };
    let number = 0;
    const change = async (fields: object) => {
      const dive = await stored(device, number);
      await api(device, 'PUT', `dives/${number}`, { ...dive, ...fields });
    };

    try {
      if (!device.phone) page.setDefaultTimeout(15_000);
      number = (await api<{ number: number }>(device, 'GET', 'dives/next-number')).number;
      await api(device, 'POST', 'dives', {
        number,
        date: new Date().toISOString().slice(0, 10),
        duration_min: 38,
        max_depth_m: 11,
        visibility: 'public',
        site_id: SITE.id,
        people_ids: [KNOWN.id],
      });
      made.dives[0] = number;
      let since = new Date();
      await api(device, 'POST', `dives/${number}/sign-requests`, { people: null, resend: false });
      links.first = await mailTo(BUDDY, number, since);
      expect(await linkShows(links.first)).toEqual({ status: 200, signBox: true, expired: false });
      await begin(device);
      await page.goto(`/admin/dives/${number}`);
      await expect(ui.save).toBeVisible();

      await journey.step('the buddy is taken off the dive: the mailed link stops', async () => {
        // A tap before the page has come to life is lost: wait, and see the buddy go.
        await settle(page);
        await press(device, page.getByRole('button', { name: `Remove ${KNOWN.first}` }));
        await expect(page.getByRole('button', { name: `Remove ${KNOWN.first}` })).toHaveCount(0);
        await expect(ui.unsaved).toBeVisible();
        await keyboardAway(device);
        await press(device, ui.save);
        await expect(page.getByText(/^Saved \d\d:\d\d/)).toBeVisible();
        const dive = await stored(device, number);
        expect(dive.people_ids).toEqual([]);
        expect(dive.sign_requests).toEqual([]);
        expect(await linkShows(links.first)).toEqual({
          status: 200,
          signBox: false,
          expired: true,
        });
        await settle(page);
      });

      await journey.step(
        'back on the dive the buddy counts as not asked, and gets a new mail',
        async () => {
          await choose(
            device,
            buddies,
            KNOWN.first,
            page.getByRole('option', { name: new RegExp(`^${KNOWN.first}`) }).first(),
          );
          await keyboardAway(device);
          await openNotes(device);
          await expect(
            ui.notes.getByText(`Save the dive before you ask ${KNOWN.first}`),
          ).toBeVisible();
          await expect(ui.row(KNOWN.first).getByRole('button', { name: /^Ask/ })).toHaveCount(0);
          await press(device, ui.save);
          await expect(page.getByText(/^Saved \d\d:\d\d/)).toBeVisible();
          await settle(page);
          // Closed while nobody is asked: that says nothing about a request still to come.
          await press(device, ui.notesHead);
          await expect(ui.notes).toBeHidden();
          await press(device, ui.ask);
          await press(device, ui.save);
          await expect(ui.toast(`Sent to ${KNOWN.first}`)).toBeVisible();
          await expect(ui.notes, 'asking opens the notes that were closed before').toBeVisible();
          await settle(page);
          await page.goto(`/admin/dives/${number}`);
          await expect(ui.save).toBeVisible();
          await settle(page);
          await expect(ui.notes, 'closing before the request is forgotten').toBeVisible();
          await expect(ui.notesHead).toContainText('0 of 1 signed');
          // Closed by hand while the request is out, they stay closed on this visit.
          await press(device, ui.notesHead);
          await expect(ui.notes).toBeHidden();
          await settle(page);
          await page.goto(`/admin/dives/${number}`);
          await expect(ui.save).toBeVisible();
          await settle(page);
          await expect(ui.notes, 'the notes stay closed after Dennis closed them').toBeHidden();
          await openNotes(device);
          // Withdraw and ask again, each with the button in the notes.
          const evelien = ui.row(KNOWN.first);
          await press(device, evelien.getByRole('button', { name: /^Withdraw/ }));
          await device.hand.tap(
            page.getByRole('dialog').getByRole('button', { name: 'Withdraw', exact: true }),
          );
          await expect(evelien).toContainText('not asked');
          await expect
            .poll(() => focusOf(page), 'after Withdraw the focus is on what took its place')
            .toBe(`Ask ${KNOWN.first} to sign`);
          await settle(page);
          since = new Date();
          await press(device, evelien.getByRole('button', { name: /^Ask/ }));
          await expect(evelien).toContainText(/asked on \d+ \w+/);
          await expect
            .poll(() => focusOf(page), 'after Ask the focus is on what took its place')
            .toBe(`Resend to ${KNOWN.first}`);
          await expect(ui.notesHead).toContainText('0 of 1 signed');
          links.second = await mailTo(BUDDY, number, since);
          expect(stateOf(await stored(device, number), KNOWN.id)).toBe('open');
          expect(await linkShows(links.first), 'the first mail stays dead').toMatchObject({
            signBox: false,
            expired: true,
          });
          expect(await linkShows(links.second)).toEqual({
            status: 200,
            signBox: true,
            expired: false,
          });
          await settle(page);
        },
      );

      await journey.step('a draft closes the link, publishing opens it again', async () => {
        await change({ visibility: 'draft' });
        expect(await linkShows(links.second)).toEqual({
          status: 410,
          signBox: false,
          expired: true,
        });
        await change({ visibility: 'public' });
        expect(await linkShows(links.second)).toEqual({
          status: 200,
          signBox: true,
          expired: false,
        });
      });

      const renumbered = number + 500;
      await journey.step('the dive gets another number', async () => {
        await page.goto(`/admin/dives/${number}`);
        await expect(ui.save).toBeVisible();
        // A field typed in before the page has come to life keeps its old text in front of the new.
        await settle(page);
        await expect(page.getByLabel('Number')).toHaveValue(String(number));
        await typeIn(device, page.getByLabel('Number'), String(renumbered));
        await expect(page.getByLabel('Number')).toHaveValue(String(renumbered));
        await keyboardAway(device);
        await press(device, ui.save);
        await page.waitForURL(new RegExp(`/admin/dives/${renumbered}$`));
        made.dives[1] = renumbered;
        number = renumbered;
        await expect(ui.save).toBeVisible();
        await openNotes(device);
        await expect(ui.row(KNOWN.first), 'Dennis reads that the request is out').toContainText(
          /asked on \d+ \w+, expires on \d+ \w+/,
        );
        expect(stateOf(await stored(device, number), KNOWN.id)).toBe('open');
        await journey.look('the request after another number');
        await settle(page);
      });

      await journey.step('the mailed link still leads the buddy to the dive', async () => {
        // In the first round this link answered 404 "Nothing at this depth", with the request open.
        const old = new URL(links.second);
        expect(old.pathname).toBe(`/dive/${renumbered - 500}`);
        await device.signedOut();
        await page.goto(links.second);
        await expect(page).toHaveURL(
          new RegExp(`/dive/${renumbered}\\?sign=${old.searchParams.get('sign')}$`),
        );
        await expect(signBox(page).box).toBeVisible();
        await expect(page.locator('article.dive')).toContainText(`Dive #${renumbered}`);
        await journey.look('the mailed link after another number', { axe: false });
        expect(
          await linkShows(links.second),
          'the request is open, so the link in the mail has to sign',
        ).toEqual({ status: 200, signBox: true, expired: false });
      });
    } finally {
      await tidy(device, made);
    }
  },
);

// ── The list under a search box, with the keyboard open ──

test(
  'the site that matches stays in reach above the keyboard, with the field in the middle',
  { tag: ['@06-3.1', '@skip:chrome', '@skip:safari'] },
  async ({ device, journey }, testInfo) => {
    const { page, hand } = device;
    const site = page.getByRole('combobox', { name: 'Site' });
    const match = page.getByRole('option', { name: /Grasbroek/ }).first();
    await begin(device);
    await page.goto('/admin/dives/new');
    await expect(page.getByRole('form', { name: 'New dive' })).toBeVisible();
    try {
      await journey.step('the field in the middle of what the keyboard leaves', async () => {
        await reach(device, site);
        await hand.tap(site);
        await expect.poll(() => keyboardIsOpen(page)).toBe(true);
        await page.waitForTimeout(700);
        // Where a swipe may leave the field: as much room above it as below.
        await site.evaluate((field: Element) => {
          const box = field.getBoundingClientRect();
          window.scrollBy(0, box.top + box.height / 2 - window.visualViewport!.height / 2);
        });
        await page.waitForTimeout(700);
        await expect(site).toBeFocused();
      });
      await journey.step('type the name of a site that is in the log', async () => {
        await hand.typeOn(SITE.typed);
        await match.waitFor();
        await page.waitForTimeout(600);
        await journey.look('the list of sites after typing a name', { axe: false });
        // In the first round "+ New site “Grasbroek”" lay over the match here.
        expect(await coveredBy(match), 'what lies over the site that matches').toBeNull();
        const at = await placeOf(match);
        const list = await placeOf(page.locator('.dl-combobox-popup').first());
        measures['the match above the keyboard'] = { match: at, list };
        expect(at.top, 'the match starts on the screen').toBeGreaterThanOrEqual(0);
        expect(at.bottom, 'the match ends above the keyboard').toBeLessThanOrEqual(at.screen);
        expect(at.height, 'the match is high enough for a finger').toBeGreaterThanOrEqual(44);
        expect(at.screen, 'the keyboard is open').toBeLessThan(500);
        await hand.tap(match);
        await expect(site).toHaveValue(/Grasbroek/);
      });
    } finally {
      keep(testInfo, {});
      await page.evaluate(() => {
        (document.activeElement as HTMLElement | null)?.blur();
        localStorage.clear();
      });
    }
  },
);

// ── The remembered box and a dive of years ago ──

test(
  'an old dive is corrected while the box is remembered on: nobody gets a mail',
  { tag: ['@05-3.6', '@05-3.2', '@06-3.2', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(device.phone ? 300_000 : 120_000);
    const { page } = device;
    const made = { dives: [0], people: [], maps: [], sites: [] };
    const ui = form(page);
    const section = `north wall ${stamp()}`;
    const remembered = () => page.evaluate(() => localStorage.getItem('dl-dive-ask-buddies'));
    /** A new dive with a buddy on it: the box shows only when there is someone to ask. */
    const newDive = async () => {
      await page.goto('/admin/dives/new');
      await expect(page.getByRole('form', { name: 'New dive' })).toBeVisible();
      await settle(page);
      await choose(
        device,
        page.getByRole('combobox', { name: 'Buddies' }),
        KNOWN.first,
        page.getByRole('option', { name: new RegExp(`^${KNOWN.first}`) }).first(),
      );
      await keyboardAway(device);
    };
    let number = 0;

    try {
      if (!device.phone) page.setDefaultTimeout(15_000);
      number = (await api<{ number: number }>(device, 'GET', 'dives/next-number')).number;
      await api(device, 'POST', 'dives', {
        number,
        date: '2022-07-10',
        duration_min: 44,
        max_depth_m: 10,
        visibility: 'public',
        site_id: SITE.id,
        people_ids: [KNOWN.id],
      });
      made.dives[0] = number;
      await begin(device);

      await journey.step(
        'the box is ticked on a new dive, and a new dive remembers it',
        async () => {
          await newDive();
          await expect(ui.ask).not.toBeChecked();
          await press(device, ui.ask);
          await expect(ui.ask).toBeChecked();
          expect(await remembered()).toBe('1');
          // The form keeps what was typed: the new dive comes back with its buddy.
          await page.goto('/admin/dives/new');
          await expect(page.getByRole('button', { name: `Remove ${KNOWN.first}` })).toBeVisible();
          await expect(ui.ask, 'the next new dive starts with the box on').toBeChecked();
        },
      );

      const since = new Date();
      await journey.step('an old dive opens with the box off', async () => {
        await page.goto(`/admin/dives/${number}`);
        await expect(ui.save).toBeVisible();
        await settle(page);
        expect(await remembered(), 'the browser still remembers the box as on').toBe('1');
        // In the first round the box was on here, and the save below mailed the buddy.
        await expect(ui.ask).not.toBeChecked();
        await journey.look('an old dive while the box is remembered on');
      });

      await journey.step('another field is corrected and saved: no mail to anyone', async () => {
        await typeIn(device, page.getByLabel('Section / line'), section);
        await keyboardAway(device);
        await press(device, ui.save);
        await expect(page.getByText(/^Saved \d\d:\d\d/)).toBeVisible();
        await settle(page);
        expect(await mailedSince(since), 'mail since the old dive was opened').toEqual([]);
        const dive = await stored(device, number);
        expect(dive.section).toBe(section);
        expect(stateOf(dive, KNOWN.id)).toBe('none');
      });

      await journey.step('a box ticked on the old dive is not kept for the next one', async () => {
        await page.evaluate(() => localStorage.setItem('dl-dive-ask-buddies', '0'));
        await page.goto(`/admin/dives/${number}`);
        await expect(ui.save).toBeVisible();
        await settle(page);
        await press(device, ui.ask);
        await expect(ui.ask).toBeChecked();
        expect(await remembered(), 'ticking on a stored dive is for that save alone').toBe('0');
        await press(device, ui.ask);
        expect(await mailedSince(since)).toEqual([]);
        await assertOnlyTestAddresses();
      });
    } finally {
      await page.evaluate(() => localStorage.clear());
      await tidy(device, made);
    }
  },
);

// ── A buddy without an e-mail address ──

test(
  'a buddy without an address: Dennis copies the sign link and sends it himself',
  { tag: ['@04-1.2', '@04-2.1', '@04-3.1', '@05-3.6', '@06-3.2', '@skip:safari'] },
  async ({ device, journey }, testInfo) => {
    test.setTimeout(device.phone ? 480_000 : 180_000);
    const { page, hand } = device;
    const made = { dives: [0], people: [] as string[], maps: [], sites: [] };
    const fresh = { first: `Link${stamp()}`, id: '', slug: '', mail: '' };
    const other = { first: `Other${stamp()}`, id: '' };
    fresh.mail = `${fresh.first.toLowerCase()}@example.org`;
    const section = `south bank ${stamp()}`;
    const { part, spent } = workflow(journey);
    const ui = form(page);
    const buddy = signBox(page);
    const row = ui.row(fresh.first);
    const copy = row.getByRole('button', { name: `Copy link for ${fresh.first}` });
    const shown = row.getByRole('textbox', { name: `Sign link for ${fresh.first}` });
    const links = { first: '', second: '' };
    let number = 0;
    let signedAt = new Date();

    try {
      if (!device.phone) page.setDefaultTimeout(15_000);
      const person = await api<Person>(device, 'POST', 'people', { first_name: fresh.first });
      Object.assign(fresh, { id: person.id, slug: person.slug });
      made.people.push(fresh.id);
      other.id = (await api<Person>(device, 'POST', 'people', { first_name: other.first })).id;
      made.people.push(other.id);
      number = (await api<{ number: number }>(device, 'GET', 'dives/next-number')).number;
      await api(device, 'POST', 'dives', {
        number,
        date: new Date().toISOString().slice(0, 10),
        duration_min: 39,
        max_depth_m: 8,
        visibility: 'public',
        site_id: SITE.id,
        people_ids: [KNOWN.id, fresh.id, other.id],
      });
      made.dives[0] = number;
      await begin(device);
      await page.goto(`/admin/dives/${number}`);
      await expect(ui.save).toBeVisible();
      await settle(page);
      const since = new Date();

      await journey.step('a change that is not saved yet', async () => {
        await typeIn(device, page.getByLabel('Section / line'), section);
        await keyboardAway(device);
        await expect(ui.unsaved).toBeVisible();
      });

      await journey.step(
        'by the Save button: two address fields open, and an address that is none stops the save',
        async () => {
          const bar = ui.saveBar;
          await press(device, ui.ask);
          await expect(ui.askHint).toHaveText(
            `No e-mail address for ${fresh.first} and ${other.first}, so not asked.`,
          );
          await expect(ui.askHint.getByRole('link')).toHaveCount(0);
          await press(device, ui.addAddress(fresh.first));
          await expect(ui.address(bar, fresh.first)).toBeFocused();
          await keyboardAway(device);
          await press(device, ui.addAddress(other.first));
          const field = ui.address(bar, other.first);
          await expect(field).toBeFocused();
          await expect(ui.address(bar, fresh.first), 'the first field stays open').toBeVisible();
          await hand.typeOn('no address at all');
          await keyboardAway(device);
          await press(device, ui.save);
          const error = bar.locator('.dl-field-error');
          await expect(error).toHaveText('This is not an e-mail address');
          await expect(bar).toContainText(
            `Dive not saved: check the e-mail address for ${other.first}.`,
          );
          await expect(field, 'the focus is at the field that is wrong').toBeFocused();
          await page.waitForTimeout(700);
          await expectInView(field, 'the field that is wrong shows');
          await expectInView(error, 'its error shows');
          const at = { error: await placeOf(error), field: await placeOf(field) };
          measures['malformed address by the Save button'] = {
            ...at,
            keyboard: device.phone && (await keyboardIsOpen(page)),
          };
          expect(at.error.bottom, 'the error stands above the input').toBeLessThanOrEqual(
            at.field.top,
          );
          await journey.look('by the Save button: an address that is none', { axe: false });
          await settle(page);
          expect((await stored(device, number)).section ?? null, 'not saved').toBeNull();
          expect(await mailedSince(since)).toEqual([]);
          await keyboardAway(device);
          for (let field = 0; field < 2; field += 1)
            await press(device, bar.getByRole('button', { name: 'Cancel' }).first());
          await keyboardAway(device);
          await press(device, ui.ask);
          await expect(ui.ask).not.toBeChecked();
        },
      );

      await part('1 copy the sign link of the buddy without an address', async () => {
        await openNotes(device);
        await expect(ui.notesHead).toContainText('nobody asked yet');
        await press(device, copy);
        await expect(ui.toast(`Link for ${fresh.first} copied; no mail was sent`)).toBeVisible();
        await expect(shown).toHaveValue(new RegExp(`/dive/${number}\\?sign=`));
        links.first = await shown.inputValue();
        await expect.poll(() => clipboard(device), 'what was copied').toBe(links.first);
        await expect
          .poll(() => focusOf(page), 'the focus stays on the button that was used')
          .toBe(`Copy link for ${fresh.first}`);
        await expectClearOfBars(shown, 'the new link shows above the Save bar');
        await journey.look('a sign link to send by hand', { axe: false });
      });

      await journey.step('the link is out: the heading counts it, nobody was mailed', async () => {
        await expect(ui.notesHead).toContainText('0 of 1 signed');
        await expect(row).toContainText(/asked on \d+ \w+, expires on \d+ \w+/);
        expect(stateOf(await stored(device, number), fresh.slug)).toBe('open');
        expect(await linkShows(links.first)).toEqual({
          status: 200,
          signBox: true,
          expired: false,
        });
        expect(await mailedSince(since)).toEqual([]);
      });

      await part('2 make a new link, after the question', async () => {
        await settle(page);
        await press(device, copy);
        const dialog = page.getByRole('dialog');
        await expect(dialog).toContainText(`Make a new link for ${fresh.first}?`);
        await expect(dialog).toContainText('No mail is sent');
        await journey.look('the question before a new link');
        await hand.tap(dialog.getByRole('button', { name: 'Make new link' }));
        await expect(shown).not.toHaveValue(links.first);
        links.second = await shown.inputValue();
        // The copy starts after the dialog and after the answer of the server: Safari's hard case.
        await expect
          .poll(() => clipboard(device), 'what was copied after the question')
          .toBe(links.second);
        await expect(row).toContainText('Copied. Send it');
        await expect
          .poll(() => focusOf(page), 'the focus is back on the button after the question')
          .toBe(`Copy link for ${fresh.first}`);
        await expectClearOfBars(shown, 'the new link still shows above the Save bar');
      });

      await journey.step('the earlier link is dead, the new one signs', async () => {
        expect(await linkShows(links.first)).toMatchObject({ signBox: false, expired: true });
        expect(await linkShows(links.second)).toEqual({
          status: 200,
          signBox: true,
          expired: false,
        });
      });

      await journey.step('an address that is none stops the save of the dive', async () => {
        const field = ui.address(row, fresh.first);
        // The message about the copied link lies over the field for some seconds: put it away.
        await reach(device, field);
        if (await coveredBy(field)) {
          measures['a message lay over the address field'] = true;
          await hand.tap(page.locator('.toast button').first());
          await expect(page.locator('.toast')).toHaveCount(0);
        }
        await typeIn(device, field, 'no address at all');
        await keyboardAway(device);
        await press(device, ui.save);
        const error = row.locator('.dl-field-error');
        await expect(error).toHaveText('This is not an e-mail address');
        await page.waitForTimeout(700);
        await expectClearOfBars(field, 'the field that is wrong shows');
        await expectClearOfBars(error, 'its error shows');
        const at = { error: await placeOf(error), field: await placeOf(field) };
        measures['malformed address in the notes'] = at;
        expect(at.error.bottom, 'the error stands above the input').toBeLessThanOrEqual(
          at.field.top,
        );
        await expect(ui.saveBar).toContainText(
          `Dive not saved: check the e-mail address for ${fresh.first}.`,
        );
        await expect(field, 'the focus is at the field that is wrong').toBeFocused();
        await journey.look('a save stopped by an address that is none', { axe: false });
        await settle(page);
        const dive = await stored(device, number);
        expect(dive.section ?? null, 'the dive is not saved').toBeNull();
        expect((await personNamed(device, fresh.first))!.email ?? null).toBeNull();
        await expect(ui.unsaved).toBeVisible();
      });

      await part('3 give the buddy an address in the notes, without leaving the dive', async () => {
        await settle(page);
        const field = ui.address(row, fresh.first);
        await typeIn(device, field, fresh.mail);
        if (device.phone) await expectInView(field, 'the address field shows above the keyboard');
        await press(device, ui.saveAddress(row));
        await expect(
          ui.toast(`E-mail address of ${fresh.first} saved; no mail was sent`),
        ).toBeVisible();
        await expect(field).toHaveCount(0);
        await expect(page).toHaveURL(new RegExp(`/admin/dives/${number}$`));
        await expect
          .poll(() => focusOf(page), 'the focus goes on to the next thing to do for this buddy')
          .toBe(`Resend to ${fresh.first}`);
        await keyboardAway(device);
      });

      await journey.step('the unsaved change and the link are still there', async () => {
        await expect(page.getByLabel('Section / line')).toHaveValue(section);
        await expect(ui.unsaved).toBeVisible();
        await expect(shown, 'the link made on this visit still shows').toHaveValue(links.second);
        await expect(row.getByRole('button', { name: /^Resend/ })).toBeEnabled();
        expect((await personNamed(device, fresh.first))!.email).toBe(fresh.mail);
        const dive = await stored(device, number);
        expect(dive.section ?? null, 'the dive itself is not saved by the way').toBeNull();
        expect(stateOf(dive, fresh.slug)).toBe('open');
        expect(await mailedSince(since)).toEqual([]);
        await journey.look('an address saved in the notes, the dive still unsaved', { axe: false });
        await press(device, ui.save);
        await expect(page.getByText(/^Saved \d\d:\d\d/)).toBeVisible();
        expect((await stored(device, number)).section).toBe(section);
        expect(await mailedSince(since), 'a save without the box mails nobody').toEqual([]);
        await settle(page);
      });

      await device.signedOut();
      await part('4 the buddy opens the link Dennis sent and doodles', async () => {
        countAction();
        await page.goto(links.second);
        await expect(
          buddy.box.getByRole('heading', {
            name: `Hi ${fresh.first}, Dennis logged this dive with you. Sign it:`,
          }),
        ).toBeVisible();
        await doodle(device, 1);
        await bring(device, buddy.sign);
        signedAt = new Date();
        await hand.tap(buddy.sign);
        await expect(
          buddy.box.getByRole('heading', { name: `Thank you, ${fresh.first}` }),
        ).toBeVisible();
      });

      await journey.step('the doodle is stored and Dennis hears of it', async () => {
        const dive = await stored(device, number);
        expect(noteOf(dive, fresh.slug)!.strokes).toHaveLength(1);
        expect(stateOf(dive, fresh.slug)).toBe('signed');
        expect(stateOf(dive, KNOWN.id), 'the other buddy was never asked').toBe('none');
        await ownerHears(fresh.first, number, signedAt);
        await noMailTo(BUDDY, since);
        await noMailTo(fresh.mail, since);
        await device.signIn();
        await page.goto('/admin');
        await expect(listRow(page, number).signed).toHaveText('1 of 1 signed');
        await assertOnlyTestAddresses();
      });
    } finally {
      keep(testInfo, spent);
      await tidy(device, made);
    }
  },
);
