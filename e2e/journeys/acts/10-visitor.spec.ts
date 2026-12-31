import { randomBytes } from 'node:crypto';
import type { Page } from '@playwright/test';
import { assertOnlyTestAddresses, allMail, waitForMail } from '../support/mailpit.ts';
import { SITE_URL } from '../support/paths.ts';
import { expect, test } from '../support/journey.ts';
import { compose, restartService } from '../support/stack.ts';

/**
 * docs/flows/01-visitor.md. The contact form takes five sends in ten minutes from one address,
 * and the whole stack is one address: keep the tests that send in this order, the limit last
 * but for the one that restarts the site.
 */

const CONTACT = 'contact@example.org';
const DAY_MS = 86_400_000;
const LIMITED = 'Too many messages in a row. Try again later, or message me on LinkedIn.';
const SUMMARY = 'Check the highlighted fields and try again.';
const FAILED = 'Sending failed. Try again in a minute, or message me on LinkedIn.';

const gauge = (page: Page) => page.locator('aside.gauge');

/** Put a spot of an element on the reading line, the middle of the screen. */
async function scrollToPart(page: Page, selector: string, fraction: number): Promise<void> {
  await page.evaluate(
    ([target, part]) => {
      const box = document.querySelector(target as string)!.getBoundingClientRect();
      const top = box.top + window.scrollY + box.height * (part as number) - window.innerHeight / 2;
      window.scrollTo({ top, behavior: 'instant' });
    },
    [selector, fraction],
  );
}

const scrollToEnd = (page: Page, end: 'top' | 'bottom') =>
  page.evaluate(
    (where) => window.scrollTo({ top: where === 'top' ? 0 : 1e6, behavior: 'instant' }),
    end,
  );

/** Scroll the whole descent and check every phase the gauge goes through. */
async function followTheGauge(page: Page): Promise<void> {
  await scrollToEnd(page, 'top');
  await expect(gauge(page)).toHaveAttribute('aria-label', 'Depth gauge: 0.0 metres, surface');
  await scrollToPart(page, '#about', 0.5);
  await expect(gauge(page)).toHaveAttribute('aria-label', /: [23]\d\.\d metres, descending$/);
  await scrollToPart(page, '#work', 0.5);
  await expect(gauge(page)).toHaveAttribute('aria-label', 'Depth gauge: 44.4 metres, bottom');
  await scrollToPart(page, '#work', 0.9);
  await expect(gauge(page)).toHaveAttribute('aria-label', /, ascending$/);
  await scrollToPart(page, '.rung.stop', 0.5);
  await expect(gauge(page)).toHaveAttribute('aria-label', 'Depth gauge: 5.0 metres, safety stop');
  await scrollToEnd(page, 'bottom');
  await expect(gauge(page)).toHaveAttribute('aria-label', 'Depth gauge: 0.0 metres, surfaced');
}

/** The links of one part of the page: their words, address and window. */
const linksIn = (page: Page, selector: string) =>
  page.evaluate(
    (target) =>
      [...document.querySelectorAll<HTMLAnchorElement>(`${target} a`)].map((link) => [
        link.textContent!.replace(/\s*\(/g, ' (').replace(/\s+/g, ' ').trim(),
        link.getAttribute('href'),
        link.getAttribute('target'),
      ]),
    selector,
  );

/** The answer to an address of the site, without following where it points. */
async function ask(pathname: string): Promise<{ status: number; location: string | null }> {
  const answer = await fetch(`${SITE_URL}${pathname}`, { redirect: 'manual' });
  return { status: answer.status, location: answer.headers.get('location') };
}

const metaTag = (html: string, key: string) =>
  new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`).exec(html)?.[1];

async function fillForm(page: Page, name: string, email: string, message: string): Promise<void> {
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel(/^E-mail/).fill(email);
  await page.getByLabel('Message').fill(message);
}

/** The contact page, ready for input: typing before hydration is lost. */
async function openContact(page: Page): Promise<void> {
  await page.goto('/contact');
  await page.waitForLoadState('networkidle');
}

/** Waits until a page that is already open asks for nothing more: a full second without a new file. */
async function loadedAll(page: Page): Promise<void> {
  const files = () => page.evaluate(() => performance.getEntriesByType('resource').length);
  let before = -1;
  await expect
    .poll(
      async () => {
        await page.waitForLoadState('networkidle');
        const now = await files();
        const quiet = now === before;
        before = now;
        return quiet;
      },
      { intervals: [1000], timeout: 30_000 },
    )
    .toBe(true);
}

async function noMailSince(since: Date): Promise<void> {
  const mails = await allMail();
  expect(
    mails.filter(
      (mail) => mail.To[0]?.Address === CONTACT && new Date(mail.Created).getTime() >= +since,
    ),
  ).toEqual([]);
}

test(
  'a visitor goes down the front page, reads the privacy page and writes a message',
  { tag: ['@01-1.1', '@01-1.3', '@01-3.1', '@01-2.2', '@01-2.1'] },
  async ({ device, journey }) => {
    const { page, hand } = device;
    await device.signedOut();

    await journey.step('the surface', async () => {
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Dennis Bakhuis');
      const hero = page.locator('.hero-text');
      await expect(hero).toContainText('I do corporate AI and I dive.');
      await expect(hero).toContainText(/Enschede, the Netherlands\s+52°13′N 6°54′E/);
      await expect(hero).toContainText(/Project work goes through\s+Dinkellabs/);
      await expect(hero.getByRole('link', { name: /^Dinkellabs/ })).toHaveAttribute(
        'href',
        'https://dinkellabs.com',
      );
      await expect(hero.getByRole('link', { name: 'Things I built' })).toHaveAttribute(
        'href',
        '#work',
      );
      await expect(hero.getByRole('link', { name: 'Dive log' })).toHaveAttribute('href', '/dive');
      expect(await page.evaluate(() => sessionStorage.getItem('intro-played'))).toBe('1');
      await expect(page.locator('.sounding')).toHaveCount(8);
      await expect(page.locator('.sounding:visible')).toHaveCount(device.phone ? 5 : 8);
      await expect(page.locator('.fish')).toHaveCount(16);
      await expect(page.locator('.bubble')).toHaveCount(0);
      await expect(gauge(page)).toHaveAttribute('aria-label', 'Depth gauge: 0.0 metres, surface');
      await expect
        .poll(() =>
          page
            .locator('.letter')
            .last()
            .evaluate((el) => getComputedStyle(el).opacity),
        )
        .toBe('1');
      await page.waitForTimeout(1500);
      await journey.look('front page surface');
    });

    await journey.step('the depths', async () => {
      await expect(page.getByRole('heading', { level: 2 })).toContainText([
        'About',
        'Diving and writing',
        'Things I built',
      ]);
      await expect(page.locator('#about')).toContainText(
        'My background is in fluid dynamics, with a PhD from the University of Twente.',
      );
      await expect(page.locator('main .tag')).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'Open the log' })).toHaveAttribute(
        'href',
        '/dive',
      );
      await expect(page.getByRole('link', { name: 'All writing' })).toHaveAttribute(
        'href',
        '/blog',
      );
      for (const title of [
        'A workbench drawn in Python',
        'My grandfather kept a diary in the navy in 1949',
        'The house model lasted one day',
      ])
        await expect(page.locator('#likes')).toContainText(title);
      await expect(page.locator('#likes .tiles > .tile')).toHaveCount(2);
      for (const contour of ['20 m', '30 m', '40 m', '5 m · safety stop', '0 m · surfaced'])
        await expect(page.locator('.contour').getByText(contour).first()).toBeAttached();
    });

    await journey.step('the gauge follows the scroll', async () => {
      await followTheGauge(page);
      await scrollToPart(page, '#work', 0.5);
      await expect
        .poll(() =>
          page.evaluate(() => [
            document.querySelector('meta[name="theme-color"]')!.getAttribute('content'),
            getComputedStyle(document.documentElement).getPropertyValue('--c-abyss').trim(),
            document.documentElement.dataset.headerZone,
          ]),
        )
        .toEqual([expect.any(String), expect.any(String), 'depth']);
      const [theme, abyss] = await page.evaluate(() => [
        document.querySelector('meta[name="theme-color"]')!.getAttribute('content'),
        getComputedStyle(document.documentElement).getPropertyValue('--c-abyss').trim(),
      ]);
      expect(theme).toBe(abyss);
      await journey.look('front page at the bottom', { axe: false });
    });

    await journey.step('jump to the work', async () => {
      await scrollToEnd(page, 'top');
      await hand.tap(page.getByRole('link', { name: 'Things I built' }));
      await expect(page).toHaveURL(`${SITE_URL}/#work`);
      await expect
        .poll(() => page.locator('#work').evaluate((el) => el.getBoundingClientRect().top))
        .toBeLessThan(120);
      await expect(page.locator('#work .work-lead')).toHaveCount(1);
      await expect(page.locator('#work .work-item')).toHaveCount(4);
      const newTab = (words: string, href: string) => [
        `${words} (opens in a new tab)`,
        href,
        '_blank',
      ];
      expect(await linksIn(page, '#work')).toEqual([
        newTab('Source on GitHub', 'https://github.com/dennisbakhuis/divelog'),
        ['The dive log', '/dive', null],
        newTab('Source on GitHub', 'https://github.com/dennisbakhuis/ovenbird'),
        newTab('Source on GitHub', 'https://github.com/dennisbakhuis/pigeonXT'),
        newTab('Read the series', 'https://towardsdatascience.com/tagged/python-10-minutes-a-day'),
        newTab(
          'Thesis at the University of Twente',
          'https://research.utwente.nl/en/publications/multiphase-wall-bounded-turbulence/',
        ),
        ['My CV', '/cv', null],
        newTab('LinkedIn', '/go/linkedin?from=home-cv'),
        newTab('GitHub', '/go/github?from=home-cv'),
      ]);
      await journey.look('front page work list', { axe: false });
    });

    await journey.step('back at the surface', async () => {
      await scrollToEnd(page, 'bottom');
      const days = Math.floor((Date.now() - Date.parse('2026-08-08')) / DAY_MS);
      await expect(page.locator('#surface')).toContainText(
        new RegExp(
          `${days}\\s+days\\s+surface interval since the last dive,\\s+8 Aug 2026 · Slijk-Ewijk\\.`,
        ),
      );
      await expect(page.locator('#surface a')).toHaveAttribute('href', '/dive/674');
      await journey.look('front page surfaced');
      expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual(['intro-played']);
      expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
    });

    await journey.step('header, footer and skip link', async () => {
      await scrollToEnd(page, 'top');
      await page.reload();
      await page.keyboard.press('Tab');
      const skip = page.getByRole('link', { name: 'Skip to content' });
      await expect(skip).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator('main')).toBeFocused();
      const header = page.getByRole('navigation', { name: 'Site' });
      await expect(header.getByRole('link')).toHaveText(['Dive log', 'Writing', 'CV', 'Contact']);
      await expect(page.getByRole('link', { name: 'Owner: open the editor' })).toHaveCount(0);
      const tops = await header
        .getByRole('link')
        .first()
        .evaluate((el) => [
          el.getBoundingClientRect().top,
          el.parentElement!.lastElementChild!.getBoundingClientRect().top,
        ]);
      expect(tops[0]).toBe(tops[1]);
      const footer = page.locator('footer');
      await expect(footer).toContainText('AI & Emerging Technology Expert');
      await expect(footer).toContainText(/v\d+\.\d+\.\d+/);
      await expect(footer).toContainText(`© ${new Date().getFullYear()}`);
      expect(await linksIn(page, 'footer')).toEqual([
        ['Dive log', '/dive', null],
        ['Dive gear', '/dive/gear', null],
        ['Writing', '/blog', null],
        ['TIL', '/blog?kind=til', null],
        ['RSS', '/feed.xml', null],
        ['CV', '/cv', null],
        ['GitHub', '/go/github?from=footer', null],
        ['LinkedIn', '/go/linkedin?from=footer', null],
        ['Medium', '/go/medium?from=footer', null],
        ['Privacy', '/privacy', null],
      ]);
      await expect(page.locator('.gauge .phase').first()).toBeVisible({ visible: !device.phone });
    });

    await journey.step('the privacy page', async () => {
      await page.locator('footer').getByRole('link', { name: 'Privacy' }).click();
      await expect(page).toHaveURL(`${SITE_URL}/privacy`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy');
      const main = page.locator('main');
      await expect(main.getByRole('heading', { level: 2 })).toHaveText([
        'Analytics',
        'Contact form',
        'Dive log',
        'Hosting',
      ]);
      await expect(main).toContainText(/no cookies/i);
      await expect(main).toContainText(/ten-minute window/i);
      await expect(main).toContainText(/first name/i);
      expect((await linksIn(page, 'main')).map(([words]) => words)).toEqual([
        expect.stringContaining('Umami'),
        expect.stringContaining('Cap'),
      ]);
      await journey.look('privacy');
    });

    await journey.step('the contact page', async () => {
      await page
        .getByRole('navigation', { name: 'Site' })
        .getByRole('link', { name: 'Contact' })
        .click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contact');
      await expect(
        page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'Contact' }),
      ).toHaveAttribute('aria-current', 'page');
      const main = page.locator('main');
      await expect(main).toContainText('For a question or a message, use the form.');
      await expect(main.getByRole('link', { name: /^Dinkellabs/ })).toHaveAttribute(
        'href',
        'https://dinkellabs.com',
      );
      await expect(main).toContainText('Enschede, the Netherlands');
      expect((await linksIn(page, '.facts')).map(([, href]) => href)).toEqual([
        '/go/linkedin?from=contact',
        '/go/github?from=contact',
      ]);
      expect(await page.content()).not.toMatch(/mailto:|[\w.]+@dennisbakhuis/);
      await expect(page.locator('#message-count')).toHaveText('0 / 4000');
      await expect(page.locator('cap-widget')).toHaveCount(0);
      const email = page.getByLabel(/^E-mail/);
      await expect(email).toHaveAttribute('inputmode', 'email');
      await expect(page.getByLabel('Message')).toHaveAttribute('maxlength', '4000');
      const nameTop = await page.getByLabel('Your name').boundingBox();
      const emailTop = await email.boundingBox();
      if (device.phone) expect(emailTop!.y).toBeGreaterThan(nameTop!.y + 20);
      else expect(emailTop!.y).toBe(nameTop!.y);
      await journey.look('contact');
    });

    const name = `Journey Tester ${Date.now()}`;
    const address = 'visitor@example.org';
    const message = `A message from the visitor journey, ${Date.now()}.`;
    const send = page.getByRole('button', { name: 'Send message' });

    const type = async (label: string | RegExp, text: string) => {
      const field = page.getByLabel(label);
      await page.waitForTimeout(device.phone ? 600 : 0);
      await field.scrollIntoViewIfNeeded();
      await hand.type(field, text);
      await field.evaluate((el: HTMLElement) => el.blur());
    };
    const tapSend = async () => {
      await page.waitForTimeout(device.phone ? 600 : 0);
      await send.scrollIntoViewIfNeeded();
      await hand.tap(send);
    };

    await journey.step('mistakes first', async () => {
      journey.expectErrors(/status of 400/);
      const since = new Date();
      await type('Your name', 'J');
      await type(/^E-mail/, 'nope');
      await type('Message', 'short');
      await tapSend();
      await expect(page.getByText('Please enter your name (at least 2 characters).')).toBeVisible();
      await expect(page.getByText('Please enter a valid e-mail address.')).toBeVisible();
      await expect(page.getByText('Tell me a bit more (at least 10 characters).')).toBeVisible();
      await expect(page.getByText(SUMMARY)).toBeVisible();
      await expect(page.locator('[aria-invalid="true"]')).toHaveCount(3);
      if (!device.phone) await expect(page.getByLabel('Your name')).toBeFocused();
      await expect(page.getByLabel('Your name')).toHaveValue('J');
      await expect(page.getByLabel('Message')).toHaveValue('short');
      await journey.look('contact with mistakes');
      await noMailSince(since);
      await page.getByLabel('Your name').fill('x'.repeat(101));
      await expect(page.getByText('Your name can be at most 100 characters.')).toBeVisible();
      const colour = () =>
        page.locator('#message-count').evaluate((el) => getComputedStyle(el).color);
      const usual = await colour();
      await page.getByLabel('Message').fill('x'.repeat(3601));
      await expect(page.locator('#message-count')).toHaveText('3601 / 4000');
      expect(await colour()).not.toBe(usual);
    });

    await journey.step('send it', async () => {
      await type('Your name', name);
      await type(/^E-mail/, address);
      await type('Message', message);
      await expect(page.locator('[aria-invalid="true"]')).toHaveCount(0);
      await page.evaluate(() => {
        const button = document.querySelector<HTMLButtonElement>('button[type="submit"]')!;
        const seen: string[] = [];
        (window as unknown as { seen: string[] }).seen = seen;
        new MutationObserver(() =>
          seen.push(`${button.textContent!.trim()} ${button.disabled}`),
        ).observe(button, {
          attributes: true,
          childList: true,
          subtree: true,
          characterData: true,
        });
      });
      const since = new Date();
      await tapSend();
      const sent = page.locator('.sent');
      await expect(sent).toContainText('Message sent');
      await expect(sent).toContainText('Thanks, Journey. Your message is in my inbox.');
      await expect(sent).toBeFocused();
      await expect(page.locator('form')).toBeHidden();
      expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toContain(
        'Sending… true',
      );
      await journey.look('message sent');
      const mail = await waitForMail({ to: CONTACT, subject: name, since });
      expect(mail.Subject).toBe(`dennisbakhuis.nl: message from ${name}`);
      expect(mail.ReplyTo?.map((item) => item.Address)).toEqual([address]);
      for (const part of ['Received', 'Name', 'E-mail', 'Message', name, address, message])
        expect(mail.Text).toContain(part);
      expect((await allMail()).filter((item) => item.Subject === mail.Subject)).toHaveLength(1);
      await assertOnlyTestAddresses();
    });

    await journey.step('write another', async () => {
      await page.getByRole('button', { name: 'Write another' }).click();
      await expect(page.getByLabel('Your name')).toBeFocused();
      await expect(page.getByLabel('Your name')).toHaveValue('');
      await expect(page.getByLabel('Message')).toHaveValue('');
    });
  },
);

test.describe('with reduced motion', () => {
  test.use({ chromeOptions: { reducedMotion: 'reduce' } });

  test(
    'the front page stands still and the gauge still reads',
    { tag: ['@01-1.2', '@skip:ios', '@skip:safari'] },
    async ({ device, journey }) => {
      const { page } = device;
      await device.signedOut();

      await journey.step('the text is there at once', async () => {
        await page.goto('/');
        await expect(page.locator('.fish').first()).toBeVisible();
        expect(await page.locator('.letter[style], [data-hero][style]').count()).toBe(0);
        expect(await page.evaluate(() => sessionStorage.getItem('intro-played'))).toBeNull();
        const numbers = page.locator('.tile-dive dd');
        await expect(numbers).toHaveCount(6);
        for (const number of await numbers.all()) await expect(number).toHaveText(/^[1-9]/);
      });

      await journey.step('nothing moves', async () => {
        await page.waitForTimeout(1000);
        const places = () =>
          page.evaluate(() =>
            [...document.querySelectorAll('.fish')].map((el) => {
              const box = el.getBoundingClientRect();
              return `${box.x.toFixed(1)} ${box.y.toFixed(1)}`;
            }),
          );
        const before = await places();
        await page.waitForTimeout(2000);
        expect(await places()).toEqual(before);
        expect(
          await page.evaluate(() =>
            document
              .getAnimations()
              .map((animation) => (animation as CSSAnimation).animationName)
              .filter(Boolean),
          ),
        ).toEqual([]);
        const onTheName = await page.evaluate(() => {
          const name = document.querySelector('h1')!.getBoundingClientRect();
          return [...document.querySelectorAll('.fish')].filter((el) => {
            const box = el.getBoundingClientRect();
            const x = box.x + box.width / 2;
            const y = box.y + box.height / 2;
            return x > name.left && x < name.right && y > name.top && y < name.bottom;
          }).length;
        });
        expect(onTheName).toBe(0);
        const hidden = await page.evaluate(
          () =>
            [...document.querySelectorAll('.tile, .work-lead, .work-item, main h2')].filter(
              (el) => getComputedStyle(el).opacity !== '1',
            ).length,
        );
        expect(hidden).toBe(0);
        await journey.look('front page, reduced motion');
      });

      await journey.step('the gauge goes through every phase', () => followTheGauge(page));
    },
  );
});

test(
  'without reduced motion the front page does move, and the intro plays once a tab',
  { tag: ['@01-1.2', '@01-1.1', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signedOut();

    await journey.step('the first visit fades in and the fish move', async () => {
      await page.goto('/');
      await expect(page.locator('.letter[style]').first()).toBeAttached();
      await expect(page.locator('.tile-dive dd').first()).toHaveText(/^[1-9]/);
      const places = () =>
        page.evaluate(() =>
          ['.fish'].map(
            (selector) => document.querySelector(selector)!.getAttribute('style') ?? '',
          ),
        );
      await page.waitForTimeout(1500);
      const before = await places();
      await page.waitForTimeout(1000);
      const after = await places();
      expect(after[0]).not.toBe(before[0]);
    });

    await journey.step('a later visit skips the intro', async () => {
      await page.reload();
      await page.waitForLoadState('networkidle');
      expect(await page.locator('.letter[style], [data-hero][style]').count()).toBe(0);
    });
  },
);

test(
  'the outbound links lead through /go/ to LinkedIn, GitHub and Medium',
  { tag: ['@01-3.2', '@skip:ios'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signedOut();

    await journey.step('the links on the pages', async () => {
      await page.goto('/');
      const github = page.locator('#work').getByRole('link', { name: /^GitHub/ });
      await expect(github).toHaveAttribute('href', '/go/github?from=home-cv');
      await expect(github).toHaveAttribute('target', '_blank');
      await page.goto('/contact');
      for (const [words, target] of [
        ['LinkedIn (opens LinkedIn)', 'linkedin'],
        ['GitHub (opens GitHub)', 'github'],
      ]) {
        const link = page.locator('main').getByRole('link', { name: words });
        await expect(link).toHaveAttribute('href', `/go/${target}?from=contact`);
        expect(await link.getAttribute('target')).toBeNull();
      }
    });

    await journey.step('where they answer', async () => {
      for (const [pathname, address] of [
        ['/go/linkedin?from=footer', 'https://linkedin.com/in/dennisbakhuis'],
        ['/go/github?from=contact', 'https://github.com/dennisbakhuis'],
        ['/go/medium?from=footer', 'https://medium.com/@dennisbakhuis'],
      ])
        expect(await ask(pathname!)).toEqual({ status: 302, location: address });
      const unknown = await ask('/go/nope');
      expect(unknown.status).toBe(302);
      expect(new URL(unknown.location!, SITE_URL).pathname).toBe('/contact');
    });
  },
);

test(
  'a dead link shows the error page and the way back up',
  { tag: ['@01-4.1', '@01-1.3', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signedOut();
    journey.expectErrors(/status of 404/);

    for (const pathname of ['/nope', '/blog/nope', '/dive/99999']) {
      await journey.step(`the error page of ${pathname}`, async () => {
        expect((await ask(pathname)).status).toBe(404);
        await page.goto(pathname);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
        const main = page.locator('main');
        await expect(main).toContainText('404');
        await expect(main).toContainText('This page does not exist, or it has moved.');
        await expect(main.getByRole('link')).toHaveText(['Home', 'Dive log']);
        await expect(page).toHaveTitle('404 — Dennis Bakhuis');
        await expect(page.locator('header')).toBeVisible();
        await expect(page.locator('footer')).toBeAttached();
        await expect(page.locator('html')).toHaveAttribute('data-zone', 'surface');
        await expect(page.locator('link[rel="canonical"], meta[property^="og:"]')).toHaveCount(0);
        await journey.look(`error page ${pathname}`);
      });
    }

    await journey.step('back to the front page', async () => {
      await page.getByRole('link', { name: 'Home', exact: true }).click();
      await expect(page).toHaveURL(`${SITE_URL}/`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Dennis Bakhuis');
    });

    await journey.step('into the dive log, past its own navigation', async () => {
      await page.goto('/nope');
      await page.locator('main').getByRole('link', { name: 'Dive log' }).click();
      await expect(page).toHaveURL(`${SITE_URL}/dive`);
      await expect(
        page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'Dive log' }),
      ).toHaveAttribute('aria-current', 'page');
      // The globe reports a tile that a reload cuts off as an error, so its tiles have to be in first.
      await expect(page.locator('canvas.maplibregl-canvas').first()).toBeAttached({
        timeout: 30_000,
      });
      await loadedAll(page);
      await page.reload();
      // Before its script runs the link goes to the start of the page, not past the log's own menu.
      await page.waitForLoadState('networkidle');
      await page.keyboard.press('Tab');
      await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator('#dl-main')).toBeFocused();
    });
  },
);

test(
  'a crawler and a share preview get robots, sitemap, health and the tags',
  { tag: ['@01-5.1', '@01-5.2', '@01-3.1', '@skip:ios', '@skip:safari'] },
  async ({ journey }) => {
    const text = async (pathname: string) => {
      const answer = await fetch(`${SITE_URL}${pathname}`);
      return { status: answer.status, headers: answer.headers, body: await answer.text() };
    };

    await journey.step('robots and health', async () => {
      const robots = await text('/robots.txt');
      expect(robots.body).toBe(
        'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: https://dennisbakhuis.nl/sitemap.xml\n',
      );
      const health = await text('/health');
      expect([health.status, JSON.parse(health.body)]).toEqual([200, { status: 'ok' }]);
    });

    await journey.step('the sitemap', async () => {
      const sitemap = await text('/sitemap.xml');
      expect(sitemap.status).toBe(200);
      expect(sitemap.headers.get('cache-control')).toContain('max-age=3600');
      const entries = [
        ...sitemap.body.matchAll(/<loc>([^<]*)<\/loc>\s*<priority>([^<]*)<\/priority>/g),
      ].map((match) => [match[1]!, match[2]!]);
      const paths = entries.map(([address]) => {
        expect(address).toMatch(/^https:\/\/dennisbakhuis\.nl(\/|$)/);
        return address!.replace('https://dennisbakhuis.nl', '') || '/';
      });
      expect(new Set(paths).size).toBe(paths.length);
      const priority = new Map(entries.map(([, value], index) => [paths[index], value]));
      expect(priority.get('/')).toBe('1.0');
      for (const path of ['/blog', '/cv', '/contact', '/dive'])
        expect(priority.get(path)).toBe('0.7');
      for (const path of ['/dive/sites', '/dive/trips', '/dive/gear', '/dive/674', '/dive/1'])
        expect(priority.get(path)).toBe('0.5');
      expect(paths.filter((path) => /^\/blog\/./.test(path)).sort()).toEqual([
        '/blog/a-photo-of-a-few-mb-needs-a-lot-more-memory-once-opened',
        '/blog/a-workbench-drawn-in-python',
        '/blog/i-got-a-locked-box-for-my-birthday',
        '/blog/i-scraped-wookieepedia-for-may-the-fourth',
        '/blog/let-new-software-watch-for-a-while-first',
        '/blog/mark-the-words-you-cannot-read',
        '/blog/my-first-breath-underwater-was-in-a-pool-of-1-2-metres',
        '/blog/my-grandfather-kept-a-diary-in-the-navy-in-1949',
        '/blog/my-workshop-wall-cannot-carry-a-workbench',
        '/blog/the-house-model-lasted-one-day',
        '/blog/the-post-i-wrote-as-a-joke-earned-the-most',
        '/blog/we-started-cave-diving-because-of-foute-vrienden',
      ]);
      expect(paths.filter((path) => /^\/dive\/\d+$/.test(path)).length).toBeGreaterThan(600);
      expect(paths.filter((path) => /^\/dive\/trips\/./.test(path)).length).toBeGreaterThan(20);
      expect(paths).not.toContain('/privacy');
    });

    await journey.step('share tags of the main pages', async () => {
      for (const path of ['/', '/contact', '/privacy']) {
        const { status, headers, body } = await text(path);
        expect(status).toBe(200);
        const canonical = `https://dennisbakhuis.nl${path === '/' ? '' : path}`;
        const title = /<title>([^<]*)<\/title>/.exec(body)?.[1];
        expect(title).toBeTruthy();
        expect(body).toContain(`<link rel="canonical" href="${canonical}"`);
        expect(metaTag(body, 'description')).toBeTruthy();
        expect(metaTag(body, 'og:type')).toBe('website');
        expect(metaTag(body, 'og:title')).toBe(title);
        expect(metaTag(body, 'og:description')).toBe(metaTag(body, 'description'));
        expect(metaTag(body, 'og:url')).toBe(canonical);
        expect(metaTag(body, 'og:image')).toBe('https://dennisbakhuis.nl/og-image.png');
        expect(metaTag(body, 'og:image:width')).toBe('1200');
        expect(metaTag(body, 'og:image:height')).toBe('630');
        expect(metaTag(body, 'twitter:card')).toBe('summary_large_image');
        expect(body).toMatch(
          /<link rel="alternate" type="application\/rss\+xml"[^>]*href="\/feed\.xml"/,
        );
        expect(headers.get('x-frame-options')).toBe('DENY');
        expect(headers.get('x-content-type-options')).toBe('nosniff');
        expect(headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
        expect(headers.get('content-security-policy')).toMatch(
          /script-src 'self' 'wasm-unsafe-eval' 'nonce-[^']+'(;|$)/,
        );
      }
    });

    await journey.step('the person behind the front page and the image', async () => {
      const front = (await text('/')).body;
      const person = JSON.parse(
        /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(front)![1]!,
      ) as Record<string, unknown>;
      expect(person).toMatchObject({
        '@type': 'Person',
        name: 'Dennis Bakhuis',
        jobTitle: 'AI & Emerging Technology Expert',
        address: { addressLocality: 'Enschede' },
      });
      expect(person.sameAs).toHaveLength(3);
      const image = Buffer.from(await (await fetch(`${SITE_URL}/og-image.png`)).arrayBuffer());
      expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1200, 630]);
    });

    await journey.step('an error page has only a title', async () => {
      const { status, body } = await text('/nope');
      expect(status).toBe(404);
      expect(body).toContain('<title>404 — Dennis Bakhuis</title>');
      expect(body).not.toMatch(/rel="canonical"|property="og:|name="twitter:/);
    });
  },
);

test(
  'a send that never reaches the server can be tried again',
  { tag: ['@01-2.3', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signedOut();
    journey.expectErrors(/ERR_INTERNET_DISCONNECTED/, /Failed to fetch/);
    await openContact(page);
    const message = 'This one never leaves the browser.';
    await fillForm(page, 'Offline Visitor', 'visitor@example.org', message);

    await journey.step('send without a connection', async () => {
      await device.offline(true);
      await page.getByRole('button', { name: 'Send message' }).click();
      await expect(page.getByText(FAILED)).toBeVisible();
      await expect(page.getByRole('alert').getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
        'href',
        '/go/linkedin?from=contact-error',
      );
      await expect(page.getByLabel('Message')).toHaveValue(message);
      await device.offline(false);
      await journey.look('contact, sending failed');
    });

    await journey.step('the form can be sent again', async () => {
      await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled();
    });
  },
);

test(
  'a bot fills the hidden field, and a request without the form is too long',
  { tag: ['@01-2.2', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signedOut();
    journey.expectErrors(/status of 400/);
    const since = new Date();
    await openContact(page);
    await fillForm(page, 'A Bot', 'bot@example.org', 'Buy cheap masks today, friend.');

    await journey.step('the hidden Website field is filled', async () => {
      await page.locator('#website').evaluate((field: HTMLInputElement) => {
        field.value = 'https://example.org';
        field.dispatchEvent(new Event('input', { bubbles: true }));
      });
      const answered = page.waitForResponse((answer) => answer.request().method() === 'POST');
      await page.getByRole('button', { name: 'Send message' }).click();
      expect(await (await answered).text()).toContain('"status":400');
      await expect(page.getByText(SUMMARY)).toBeVisible();
      await expect(page.locator('[aria-invalid="true"]')).toHaveCount(0);
      await expect(page.locator('.sent')).toHaveCount(0);
    });

    await journey.step('a message over 4000 characters, posted by hand', async () => {
      const answer = await fetch(`${SITE_URL}/contact`, {
        method: 'POST',
        headers: { origin: SITE_URL, accept: 'application/json', 'x-sveltekit-action': 'true' },
        body: new URLSearchParams({
          name: 'Long Writer',
          email: 'visitor@example.org',
          message: 'x'.repeat(4001),
          website: '',
          capToken: 'disabled',
        }),
      });
      expect(await answer.text()).toContain('Your message can be at most 4000 characters.');
      await noMailSince(since);
    });
  },
);

test(
  'the sixth message in ten minutes is refused',
  { tag: ['@01-2.3', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signedOut();
    journey.expectErrors(/status of (400|429)/);
    const since = new Date();
    await openContact(page);
    const send = page.getByRole('button', { name: 'Send message' });
    const press = async () => {
      const answered = page.waitForResponse((answer) => answer.request().method() === 'POST');
      await send.click();
      await answered;
      await expect(send).toBeEnabled();
    };

    await journey.step('send until the form refuses', async () => {
      for (let sent = 1; sent <= 6; sent += 1) {
        await press();
        if (await page.getByText(LIMITED).isVisible()) break;
      }
      await expect(page.getByText(LIMITED)).toBeVisible();
    });

    await journey.step('a good message is refused too and stays in the form', async () => {
      await fillForm(page, 'Eager Visitor', 'visitor@example.org', 'One message too many, sorry.');
      await press();
      await expect(page.getByText(LIMITED)).toBeVisible();
      await expect(page.getByLabel('Message')).toHaveValue('One message too many, sorry.');
      await expect(page.locator('.sent')).toHaveCount(0);
      await noMailSince(since);
      await journey.look('contact, too many sends');
    });
  },
);

test(
  'five sends exactly, a dead mail server and the human check (needs the stack to itself)',
  { tag: ['@01-2.3', '@01-2.2', '@01-2.1', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }) => {
    test.setTimeout(420_000);
    const { page } = device;
    await device.signedOut();
    journey.expectErrors(/status of (400|429|502)/);
    const plain = { CAP_ENABLED: 'false', CAP_SECRET: '' };
    const send = page.getByRole('button', { name: 'Send message' });
    const press = async () => {
      const answered = page.waitForResponse((answer) => answer.request().method() === 'POST');
      await send.click();
      return (await answered).text();
    };

    try {
      await journey.step('five sends are answered, the sixth is refused', async () => {
        restartService('site', plain);
        await openContact(page);
        for (let sent = 1; sent <= 5; sent += 1) {
          expect(await press()).toContain('"status":400');
          await expect(send).toBeEnabled();
        }
        await expect(page.getByText(LIMITED)).toHaveCount(0);
        expect(await press()).toContain('"status":429');
        await expect(page.getByText(LIMITED)).toBeVisible();
        await expect(page.getByText(SUMMARY)).toBeVisible();
      });

      await journey.step('the mail cannot be sent', async () => {
        restartService('site', plain);
        await assertOnlyTestAddresses();
        compose(['stop', 'mailpit']);
        await openContact(page);
        await fillForm(page, 'Unlucky Visitor', 'visitor@example.org', 'The mail server is down.');
        expect(await press()).toContain('"status":502');
        await expect(page.getByText(FAILED)).toBeVisible();
        await expect(
          page.getByRole('alert').getByRole('link', { name: 'LinkedIn' }),
        ).toHaveAttribute('href', '/go/linkedin?from=contact-error');
        await expect(page.getByLabel('Message')).toHaveValue('The mail server is down.');
        await expect(send).toBeEnabled();
        await journey.look('contact, mail server down');
        compose(['start', 'mailpit']);
      });

      await journey.step('the human check', async () => {
        restartService('site', {
          CAP_ENABLED: 'true',
          CAP_SECRET: randomBytes(32).toString('hex'),
          PUBLIC_CAP_API_ENDPOINT: '/api/cap/',
        });
        await openContact(page);
        await expect(page.locator('cap-widget')).toBeVisible();
        const name = `Human Visitor ${Date.now()}`;
        await fillForm(page, name, 'visitor@example.org', 'I am really a person, I promise.');
        expect(await press()).toContain('"status":400');
        await expect(page.getByText('Please confirm you are human first.')).toBeVisible();
        await page.locator('input[name="capToken"]').evaluate((field: HTMLInputElement) => {
          field.value = 'unknown:token';
          field.dispatchEvent(new Event('input', { bubbles: true }));
        });
        await press();
        await expect(
          page.getByText('The human check expired. Tick it again and resend.'),
        ).toBeVisible();
        await page.reload();
        await page.waitForLoadState('networkidle');
        await fillForm(page, name, 'visitor@example.org', 'I am really a person, I promise.');
        await page.getByText("I'm human").click();
        await expect(page.getByText('Verified', { exact: true })).toBeVisible({ timeout: 60_000 });
        await journey.look('contact with the human check');
        const since = new Date();
        await press();
        await expect(page.locator('.sent')).toContainText('Message sent');
        await waitForMail({ to: CONTACT, subject: name, since });
      });
    } finally {
      compose(['start', 'mailpit']);
      restartService('site', plain);
    }
  },
);
