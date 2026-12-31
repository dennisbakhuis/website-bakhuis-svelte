import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Page } from '@playwright/test';
import type { Device } from './support/device/types.ts';

/**
 * The hand of a first-use test (docs/flows/EDITORS.md): someone who sees only screenshots says
 * what to tap, drag or type, and this does it on the real device and shows the next screenshot.
 *
 *   node e2e/journeys/first-use.ts serve phone|mac <folder>     keeps the browser open
 *   node e2e/journeys/first-use.ts words M1                     the job, and nothing else
 *   node e2e/journeys/first-use.ts <folder> begin M1            its data put right, count at 0
 *   node e2e/journeys/first-use.ts <folder> begin /admin/...    signed in on that page, count at 0
 *   node e2e/journeys/first-use.ts <folder> check               "done", or what is missing
 *   node e2e/journeys/first-use.ts <folder> tap 120 300         in pixels of the last screenshot
 *
 * Also: shift-tap, right-click, hold, hover x y - drag x y x y - stroke x y x y x y ... -
 * type "text" - key Enter - scroll x y dx dy (mac) - zoom x y dy (mac) - choose-picture - look -
 * stop. Everything but look, check and hover is one action. When a file chooser opens on the Mac,
 * the picture of M3 is given to it and counted as one more; on the phone say `choose-picture`
 * after the tap that offers the choice.
 *
 * A stack must be up (`pnpm journeys up`). Never run it beside journeys on the same stack.
 */

const PICTURE = path.join(import.meta.dirname, 'acts/files/phone-photo.jpg');
const OURS = /^\/(admin|dive)([/?#]|$)/;

/** A phone screenshot has this many pixels per point; on the Mac they are the same. */
const PHONE_SCALE = 2;

interface Answer {
  actions: number;
  lines?: string[];
  screenshot?: string;
  error?: string;
}
type Hands = (command: string, numbers: number[], text: string) => Promise<void>;

function macHands(page: Page): Hands {
  const { mouse, keyboard } = page;
  return async (command, [x = 0, y = 0, ...more], text) => {
    if (command === 'type') return keyboard.type(text, { delay: 20 });
    if (command === 'key') return keyboard.press(text);
    await mouse.move(x, y, { steps: 4 });
    if (command === 'tap') return mouse.click(x, y);
    if (command === 'double-tap') return mouse.dblclick(x, y);
    if (command === 'right-click') return mouse.click(x, y, { button: 'right' });
    if (command === 'shift-tap') {
      await keyboard.down('Shift');
      await mouse.click(x, y);
      return keyboard.up('Shift');
    }
    if (command === 'hover') return;
    if (command === 'scroll' || command === 'zoom') {
      if (command === 'zoom') await keyboard.down('Control');
      const [dx, dy] = command === 'zoom' ? [0, more[0]!] : [more[0]!, more[1]!];
      for (let step = 0; step < 5; step += 1) await mouse.wheel(dx / 5, dy / 5);
      if (command === 'zoom') await keyboard.up('Control');
      return;
    }
    if (!['drag', 'stroke', 'hold'].includes(command)) throw new Error(`no such hand: ${command}`);
    await mouse.down();
    if (command === 'hold') await sleep(700);
    for (let at = 0; at < more.length; at += 2)
      await mouse.move(more[at]!, more[at + 1]!, { steps: 10 });
    await mouse.up();
  };
}

async function phoneHands(
  device: Device,
): Promise<{ hands: Hands; picture: (to: string) => void; closeMenu: () => Promise<void> }> {
  const { HomeScreen } = await import('./ios/homeScreen.ts');
  const { journeyIphone, screenshot } = await import('./ios/simulator.ts');
  const { udid } = journeyIphone();
  const screen = new HomeScreen(udid);
  const points = (pixels: number[]) => pixels.map((pixel) => pixel / PHONE_SCALE);
  return {
    async hands(command, numbers, text) {
      const [x = 0, y = 0, ...more] = points(numbers);
      const at = [x, y].map((value) => String(Math.round(value)));
      if (command === 'type') return device.hand.typeOn(text);
      if (command === 'tap') return screen.tapPoint(x, y);
      if (command === 'hold') {
        screen.idb(['ui', 'tap', ...at, '--duration', '0.7']);
        return;
      }
      if (command === 'drag') {
        const to = more.map((value) => String(Math.round(value)));
        screen.idb(['ui', 'swipe', ...at, ...to, '--duration', '0.7', '--delta', '4']);
        return;
      }
      if (command !== 'stroke') throw new Error(`a finger cannot ${command}`);
      const way: [number, number][] = [[x, y]];
      for (let i = 0; i < more.length; i += 2) way.push([more[i]!, more[i + 1]!]);
      screen.stroke(way.map(([a, b]) => [Math.round(a), Math.round(b)]));
    },
    picture(to) {
      screenshot(udid, to);
      const { width } = screen.screenSize();
      spawnSync('sips', ['--resampleWidth', String(width * PHONE_SCALE), to]);
    },
    async closeMenu() {
      if (!screen.findLabel(/^(Photo Library|Choose Files?)$/)) return;
      screen.tapPoint(30, 100);
      await sleep(800);
    },
  };
}

/** A tap can open another tab, and the tester sees that one: go on in the tab on the screen. */
async function followTab(device: Device): Promise<void> {
  const page = device.page as unknown as { reattach(): void };
  const seen = await device.page
    .evaluate(() => document.visibilityState === 'visible')
    .catch(() => false);
  if (!seen) page.reattach();
}

/** Leave the page of the last tester, asking nothing, and forget what it left in the browser. */
async function leave(device: Device): Promise<void> {
  await device.signIn();
  await device.page
    .evaluate(() => {
      window.addEventListener('beforeunload', (event) => event.stopImmediatePropagation(), true);
    })
    .catch(() => undefined);
  await device.page.goto('/admin');
  await device.page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('dl-disclosure:dive-form-map', '1');
  });
}

async function giveRunFolder(): Promise<void> {
  if (process.env.RUN_DIR) return;
  const { REPORTS_DIR } = await import('./support/paths.ts');
  const current = path.join(REPORTS_DIR, 'current-stack');
  if (!existsSync(current)) throw new Error('no stack is up: pnpm journeys up');
  process.env.RUN_DIR = readFileSync(current, 'utf8').trim();
}

async function serve(kind: string, folder: string): Promise<void> {
  if (kind !== 'phone' && kind !== 'mac') throw new Error('serve phone or mac');
  await giveRunFolder();
  mkdirSync(folder, { recursive: true });
  const lane = kind === 'phone' ? 'ios' : 'chrome';
  let device: Device;
  if (kind === 'phone') device = await (await import('./support/device/ios.ts')).openIos();
  else {
    const { chromium } = await import('@playwright/test');
    const browser = await chromium.launch({ channel: 'chrome' });
    device = await (await import('./support/device/chrome.ts')).openDesktop('chrome', browser);
  }
  const phone = kind === 'phone' ? await phoneHands(device) : undefined;
  const hands = phone?.hands ?? macHands(device.page);
  const ask = path.join(folder, 'ask.json');
  const answer = path.join(folder, 'answer.json');
  let actions = 0;
  let shot = 0;
  let item: string | undefined;
  let leaving = false;
  if (!phone) {
    device.page.on('dialog', (dialog) => {
      void (leaving && dialog.type() === 'beforeunload' ? dialog.accept() : dialog.dismiss());
    });
    device.page.on('filechooser', (chooser) => {
      if (item && item !== 'M3') return;
      actions += 1;
      void chooser.setFiles(PICTURE);
    });
  }
  rmSync(ask, { force: true });
  writeFileSync(path.join(folder, 'ready'), '');
  for (;;) {
    if (!existsSync(ask)) {
      await sleep(100);
      continue;
    }
    const [command = '', ...rest] = JSON.parse(readFileSync(ask, 'utf8')) as string[];
    rmSync(ask);
    const reply: Answer = { actions };
    try {
      if (command === 'stop') break;
      if (phone && command !== 'check' && command !== 'look') await followTab(device);
      if (command === 'check') {
        const id = rest[0] ?? item;
        if (!id) throw new Error('check which item?');
        const { storyOf } = await import('./first-use-stories.ts');
        const wrong = await storyOf(id).check(lane);
        reply.lines = wrong.length ? wrong.map((line) => `missing: ${line}`) : ['done'];
      } else {
        if (command === 'begin') {
          const wanted = rest[0] ?? '';
          const story = wanted.startsWith('/')
            ? undefined
            : (await import('./first-use-stories.ts')).storyOf(wanted);
          if (!story && !OURS.test(wanted)) throw new Error('only pages under /admin or /dive');
          item = undefined;
          await phone?.closeMenu();
          leaving = true;
          await leave(device);
          await device.page.goto(story ? await story.start(lane) : wanted);
          leaving = false;
          item = story?.id;
          await sleep(2_500);
          actions = 0;
        } else if (command === 'choose-picture') {
          await phone?.closeMenu();
          const input = device.page.locator('dialog.map-frame input[type="file"]');
          if (!(await input.count())) throw new Error('nothing on the screen asks for a picture');
          await device.upload(input.first(), [PICTURE]);
          actions += 1;
          await sleep(3_000);
        } else if (command !== 'look') {
          const words = command === 'type' || command === 'key';
          await hands(command, words ? [] : rest.map(Number), rest.join(' '));
          if (command !== 'hover') actions += 1;
          await sleep(phone ? 900 : 500);
        }
        reply.screenshot = path.join(folder, `${String((shot += 1)).padStart(3, '0')}.png`);
        if (phone) phone.picture(reply.screenshot);
        else await device.page.screenshot({ path: reply.screenshot });
      }
      reply.actions = actions;
    } catch (error) {
      leaving = false;
      reply.error = String(error).split('\n')[0];
    }
    writeFileSync(`${answer}.part`, JSON.stringify(reply));
    renameSync(`${answer}.part`, answer);
  }
  await device.close();
  process.exit(0);
}

async function send(folder: string, words: string[]): Promise<void> {
  if (!existsSync(path.join(folder, 'ready'))) throw new Error(`nobody serves ${folder}`);
  const answer = path.join(folder, 'answer.json');
  rmSync(answer, { force: true });
  writeFileSync(path.join(folder, 'ask.part'), JSON.stringify(words));
  renameSync(path.join(folder, 'ask.part'), path.join(folder, 'ask.json'));
  if (words[0] === 'stop') return;
  for (let waited = 0; !existsSync(answer); waited += 1) {
    if (waited > 1800) throw new Error('no answer within 3 minutes');
    await sleep(100);
  }
  const { actions, screenshot, error, lines } = JSON.parse(readFileSync(answer, 'utf8')) as Answer;
  if (error) console.log(`not done: ${error}`);
  if (lines) console.log(lines.join('\n'));
  else console.log(`actions so far: ${actions}\nscreenshot: ${screenshot ?? 'none'}`);
}

async function tell(id: string): Promise<void> {
  const { storyOf } = await import('./first-use-stories.ts');
  console.log(storyOf(id).words);
}

const [first, second, ...rest] = process.argv.slice(2);
if (first === 'serve') await serve(second!, rest[0]!);
else if (first === 'words') await tell(second!);
else if (second === 'words') await tell(rest[0]!);
else await send(first!, [second!, ...rest]);
