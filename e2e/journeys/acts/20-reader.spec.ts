import type { Page } from '@playwright/test';
import { SITE_URL } from '../support/paths.ts';
import { expect, test } from '../support/journey.ts';

/** docs/flows/02-reader.md. The posts are the pinned content's eight articles and four TIL notes. */

const PRODUCTION = 'https://dennisbakhuis.nl';

/** The list from the top: newest story year first. `years` is what the list shows, `date` the file. */
const POSTS = [
  ['a-workbench-drawn-in-python', 'A workbench drawn in Python', 'blog', '2026'],
  [
    'my-grandfather-kept-a-diary-in-the-navy-in-1949',
    'My grandfather kept a diary in the navy in 1949',
    'blog',
    '2026',
  ],
  ['the-house-model-lasted-one-day', 'The house model lasted one day', 'blog', '2026'],
  [
    'we-started-cave-diving-because-of-foute-vrienden',
    'We started cave diving because of foute vrienden',
    'blog',
    '2017–2026 2017 to 2026',
  ],
  [
    'a-photo-of-a-few-mb-needs-a-lot-more-memory-once-opened',
    'A photo of a few MB needs a lot more memory once opened',
    'til',
    '2026',
  ],
  [
    'let-new-software-watch-for-a-while-first',
    'Let new software watch for a while first',
    'til',
    '2026',
  ],
  ['mark-the-words-you-cannot-read', 'Mark the words you cannot read', 'til', '2026'],
  [
    'my-workshop-wall-cannot-carry-a-workbench',
    'My workshop wall cannot carry a workbench',
    'til',
    '2026',
  ],
  ['i-got-a-locked-box-for-my-birthday', 'I got a locked box for my birthday', 'blog', '2022'],
  [
    'the-post-i-wrote-as-a-joke-earned-the-most',
    'The post I wrote as a joke earned the most',
    'blog',
    '2022',
  ],
  [
    'i-scraped-wookieepedia-for-may-the-fourth',
    'I scraped Wookieepedia for May the fourth',
    'blog',
    '2021',
  ],
  [
    'my-first-breath-underwater-was-in-a-pool-of-1-2-metres',
    'My first breath underwater was in a pool of 1.2 metres',
    'blog',
    '2004–2005 2004 to 2005',
  ],
] as const;

const TITLES = POSTS.map(([, title]) => title);
const titlePattern = (title: string) => new RegExp(`${title.replaceAll(/[().]/g, '\\$&')}\\s*$`);

const [BENCH_SLUG, BENCH] = POSTS[0];
const [DIARY_SLUG, DIARY] = POSTS[1];
const [TIL_SLUG, TIL] = POSTS[4];
const [ARTICLE_SLUG, ARTICLE] = POSTS[11];
const [, NEWER] = POSTS[10];
const TAGS = [
  /all/,
  /python\s*5/,
  /diving\s*3/,
  /ai\s*2/,
  /heat pump\s*2/,
  /ovenbird\s*2/,
  /transcription\s*2/,
  /woodworking\s*2/,
];

const panel = (page: Page) => page.locator('aside[aria-label="Filters"]');
const toggle = (page: Page) => page.locator('.blog-filters-toggle');
const count = (page: Page) => page.locator('.blog-count-line');
const rows = (page: Page) => page.locator('.blog-post-link');
const kind = (page: Page, name: string) => panel(page).getByRole('link', { name, exact: true });

/** Make sure the filters can be used: closed on a phone, open at the top of a laptop. */
async function openFilters(page: Page): Promise<void> {
  if ((await panel(page).getAttribute('aria-hidden')) === 'true') await toggle(page).click();
  await expect(panel(page)).toHaveAttribute('aria-hidden', 'false');
}

async function openList(page: Page, query = ''): Promise<void> {
  await page.goto(`/blog${query}`);
  await page.waitForLoadState('networkidle');
}

const metaTag = (html: string, key: string) =>
  new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`).exec(html)?.[1];

test(
  'a reader lands on an article, follows it into the dive log and goes on to the newer one',
  { tag: ['@02-3.1', '@02-1.1', '@02-1.2', '@02-1.3'] },
  async ({ device, journey }) => {
    const { page, hand } = device;
    await device.signedOut();
    const article = page.locator('article');
    const prose = page.locator('.blog-prose');
    const post = `${SITE_URL}/blog/${ARTICLE_SLUG}`;

    await journey.step('the top of the article', async () => {
      await page.goto(`/blog/${ARTICLE_SLUG}`);
      await expect(page).toHaveTitle(`${ARTICLE} — Dennis Bakhuis`);
      await expect(article.getByRole('link', { name: 'All writing' })).toHaveCount(2);
      await expect(article.getByRole('link', { name: 'All writing' }).first()).toHaveAttribute(
        'href',
        '/blog',
      );
      await expect(article.locator('.blog-meta')).toHaveText(
        /^\s*2004–2005\s+2004 to 2005\s+· 2 min read\s*$/,
      );
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(ARTICLE);
      await expect(article.locator('.blog-summary')).toContainText(
        'a pool at Center Parcs, 1.2 m deep',
      );
      await expect(article.locator('header .blog-tag')).toHaveText(['diving']);
      await expect(prose).toContainText('it was the first time I breathed underwater');
      await journey.look('article');
    });

    await journey.step('into the dive log and back', async () => {
      const dive = prose.getByRole('link', { name: 'dive #1' });
      await expect(dive).toHaveAttribute('href', '/dive/1');
      await dive.scrollIntoViewIfNeeded();
      await hand.tap(dive);
      await expect(page).toHaveURL(`${SITE_URL}/dive/1`);
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Bussloo');
      await page.goBack();
      await expect(page).toHaveURL(post);
      await page.waitForTimeout(1000);
      const site = prose.getByRole('link', { name: 'Bussloo', exact: true });
      await expect(site).toHaveAttribute('href', '/dive/sites/nld-bussloo');
      await site.scrollIntoViewIfNeeded();
      await hand.tap(site);
      await expect(page).toHaveURL(`${SITE_URL}/dive/sites/nld-bussloo`);
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Bussloo');
      await page.goBack();
      await expect(page).toHaveURL(post);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(ARTICLE);
      await page.waitForTimeout(1000);
    });

    await journey.step('the end of the article', async () => {
      const end = article.locator('footer');
      await expect(end.locator('a[rel="next"]')).toContainText(NEWER);
      await expect(end.locator('a[rel="prev"]')).toHaveCount(0);
      await expect(end).toContainText('Written by Dennis Bakhuis');
      await expect(end).toContainText(
        'I do corporate AI and I dive. I have a PhD in fluid dynamics and have been writing Python since 2009.',
      );
      const author = end.locator('.blog-author-links a');
      await expect(author).toHaveText(['LinkedIn', 'GitHub', 'RSS feed']);
      await expect(author.last()).toHaveAttribute('href', '/feed.xml');
    });

    await journey.step('the newer article', async () => {
      const newer = article.locator('a[rel="next"]');
      await newer.scrollIntoViewIfNeeded();
      await hand.tap(newer);
      await expect(page).toHaveURL(`${SITE_URL}/blog/i-scraped-wookieepedia-for-may-the-fourth`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(NEWER);
      await expect(page).toHaveTitle(`${NEWER} — Dennis Bakhuis`);
      await expect(article.locator('a[rel="prev"]')).toContainText(ARTICLE);
      await journey.look('newer article');
    });

    await journey.step('the code blocks of another article', async () => {
      await page.goto(`/blog/${BENCH_SLUG}`);
      const python = prose.locator('pre').filter({ hasText: 'TABLE_LENGTH' });
      const colours = await python.evaluate((pre) => [
        ...new Set([...pre.querySelectorAll('span span')].map((el) => getComputedStyle(el).color)),
      ]);
      expect(colours.length).toBeGreaterThan(2);
      const block = prose.locator('pre').filter({ hasText: 'uv run python' });
      const box = await block.evaluate((pre) => ({
        inside: pre.scrollWidth,
        outside: pre.clientWidth,
        overflow: getComputedStyle(pre).overflowX,
        page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      expect(box.overflow).toBe('auto');
      expect(box.page).toBeLessThanOrEqual(1);
      if (device.phone) expect(box.inside).toBeGreaterThan(box.outside);
    });
  },
);

for (const [slug, title, count_] of [
  [BENCH_SLUG, BENCH, 4],
  [DIARY_SLUG, DIARY, 1],
] as const) {
  test(
    slug === BENCH_SLUG
      ? 'the pictures of the workbench article load, are described and move nothing'
      : 'the diary page in the grandfather article loads, is described and moves nothing',
    { tag: ['@02-3.1', '@skip:ios', '@skip:safari', '@skip:webkit'] },
    async ({ device, journey }) => {
      const { page } = device;
      await device.signedOut();
      const pictures = page.locator('.blog-prose img');
      const held: (() => Promise<void>)[] = [];
      let hold = true;
      // An earlier test may have shown the same pictures; a cached one would not be held back.
      const devtools = await page.context().newCDPSession(page);
      await devtools.send('Network.setCacheDisabled', { cacheDisabled: true });
      await page.route(/\/_app\/immutable\/assets\/.+\.(avif|webp|png|jpe?g)$/, async (route) => {
        if (hold) held.push(() => route.continue());
        else await route.continue();
      });
      const layout = () =>
        page.evaluate(() =>
          [...document.querySelectorAll('.blog-prose img, .blog-end')].map((el) => {
            const box = el.getBoundingClientRect();
            return [Math.round(box.top + scrollY), Math.round(box.height)];
          }),
        );

      await journey.step('the room is kept before a picture is there', async () => {
        await page.goto(`/blog/${slug}`, { waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
        await expect(pictures).toHaveCount(count_);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        await page.waitForTimeout(500);
      });

      await journey.step('each picture loads and nothing moves', async () => {
        const before = await layout();
        expect(
          await pictures.evaluateAll((all) =>
            all.map((img) => (img as HTMLImageElement).naturalWidth),
          ),
        ).toEqual(Array(count_).fill(0));
        hold = false;
        await Promise.all(held.splice(0).map((release) => release()));
        for (const picture of await pictures.all()) {
          await picture.scrollIntoViewIfNeeded();
          await expect(picture).toHaveJSProperty('complete', true);
          await expect
            .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth))
            .toBeGreaterThan(0);
          expect((await picture.getAttribute('alt'))!.length).toBeGreaterThan(20);
        }
        const after = await layout();
        for (const [index, [top, height]] of after.entries()) {
          expect(Math.abs(top! - before[index]![0]!), `top of part ${index}`).toBeLessThanOrEqual(
            1,
          );
          expect(
            Math.abs(height! - before[index]![1]!),
            `height of part ${index}`,
          ).toBeLessThanOrEqual(1);
          expect(height).toBeGreaterThan(40);
        }
        await journey.look(`pictures of ${slug}`);
      });
    },
  );
}

test(
  'a reader goes from a TIL note through the list and its filters to a second post',
  { tag: ['@02-1.1', '@02-2.1', '@02-2.2', '@02-1.3', '@02-1.2', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signedOut();
    const article = page.locator('article');

    await journey.step('a TIL note', async () => {
      await page.goto(`/blog/${TIL_SLUG}`);
      await expect(page).toHaveTitle(`TIL: ${TIL} — Dennis Bakhuis`);
      await expect(article.locator('.blog-summary')).toContainText('about 36 MB once it is opened');
      await expect(article.locator('a[rel="next"]')).toHaveCount(0);
      await expect(article.locator('a[rel="prev"]')).toContainText(
        'Let new software watch for a while first',
      );
      await journey.look('TIL note');
    });

    await journey.step('back to all TIL', async () => {
      await article.getByRole('link', { name: 'All TIL' }).first().click();
      await expect(page).toHaveURL(`${SITE_URL}/blog?kind=til`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('TIL');
      await expect(count(page)).toHaveText(/^\s*4\s+posts · TIL\s*$/);
      await expect(rows(page)).toHaveCount(4);
      await expect(page.locator('.blog-post-summary, .blog-reading')).toHaveCount(0);
      await journey.look('TIL list');
    });

    await journey.step('the whole list', async () => {
      await openList(page);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Writing');
      await expect(page.locator('.blog-lede')).toContainText(
        'Things I made, worked out or lived through. The short ones are marked TIL.',
      );
      await expect(count(page)).toHaveText(/^\s*12\s+posts\s*$/);
      await expect(page.locator('.blog-year')).toHaveText(['2026', '2022', '2021', '2005']);
      await expect(page.locator('.blog-post-title')).toHaveText(TITLES.map(titlePattern));
      await expect(page.locator('.blog-post-date')).toHaveText(POSTS.map(([, , , years]) => years));
      await expect(page.locator('.blog-post-link')).not.toContainText([/31 Dec/]);
      await expect(page.locator('.blog-kind-badge')).toHaveText(['TIL', 'TIL', 'TIL', 'TIL']);
      const first = rows(page).nth(0);
      await expect(first).toHaveAttribute('href', `/blog/${BENCH_SLUG}`);
      await expect(first.locator('.blog-post-summary')).toContainText('a CadQuery model in Python');
      await expect(first.locator('.blog-tag')).toHaveText([
        'woodworking',
        'cadquery',
        'python',
        'diving',
      ]);
      await expect(first.locator('.blog-reading')).toHaveText('4 min');
      await journey.look('list of posts');
    });

    await journey.step('the panel opens and closes', async () => {
      const stored = () => page.evaluate(() => localStorage.getItem('blog-filters'));
      if (device.phone) {
        await expect(panel(page)).toHaveAttribute('aria-hidden', 'true');
        await toggle(page).click();
        await expect(panel(page)).toHaveAttribute('aria-hidden', 'false');
        await expect(kind(page, 'Everything')).toBeFocused();
        await panel(page).getByRole('button', { name: 'Hide' }).click();
        await expect(panel(page)).toHaveAttribute('aria-hidden', 'true');
        await expect(toggle(page)).toBeFocused();
        expect(await stored()).toBeNull();
      } else {
        await expect(panel(page)).toHaveAttribute('aria-hidden', 'false');
        await page.evaluate(() => window.scrollTo({ top: 500, behavior: 'instant' }));
        await expect(panel(page)).toHaveAttribute('aria-hidden', 'true');
        // Back up to where the button is on the screen, still past the point where the panel closes.
        await page.evaluate(() => window.scrollTo({ top: 200, behavior: 'instant' }));
        await expect(toggle(page)).toBeInViewport();
        await expect(panel(page)).toHaveAttribute('aria-hidden', 'true');
        await toggle(page).click();
        await expect(panel(page)).toHaveAttribute('aria-hidden', 'false');
        await expect(kind(page, 'Everything')).toBeFocused();
        expect(await stored()).toBe('shown');
        await panel(page).getByRole('button', { name: 'Hide' }).click();
        await expect(panel(page)).toHaveAttribute('aria-hidden', 'true');
        expect(await stored()).toBe('hidden');
        await openList(page);
        await expect(panel(page)).toHaveAttribute('aria-hidden', 'true');
      }
    });

    await journey.step('switch kind', async () => {
      await openFilters(page);
      await expect(panel(page).getByRole('link', { name: 'RSS feed' })).toHaveAttribute(
        'href',
        '/feed.xml',
      );
      await expect(panel(page).locator('.blog-tag-row')).toHaveText(TAGS);
      await journey.look('filters');
      await kind(page, 'Articles').click();
      await expect(page).toHaveURL(`${SITE_URL}/blog?kind=blog`);
      await expect(count(page)).toHaveText(/^\s*8\s+posts · Articles\s*$/);
      await expect(toggle(page)).toHaveText(/Filters \(1\)/);
      await expect(panel(page)).toHaveAttribute('aria-hidden', 'false');
      await expect(kind(page, 'Articles')).toHaveAttribute('aria-current', 'page');
      if (device.phone) {
        await page.reload();
        await page.waitForLoadState('networkidle');
        await expect(panel(page)).toHaveAttribute('aria-hidden', 'true');
        await openFilters(page);
      }
      await kind(page, 'TIL').click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('TIL');
      await expect(count(page)).toHaveText(/^\s*4\s+posts · TIL\s*$/);
      await expect(panel(page).getByText('Tags')).toHaveCount(0);
    });

    await journey.step('a tag from a post', async () => {
      await rows(page).filter({ hasText: TIL }).click();
      await expect(page).toHaveURL(`${SITE_URL}/blog/${TIL_SLUG}`);
      await article.getByRole('link', { name: 'python', exact: true }).click();
      await expect(page).toHaveURL(`${SITE_URL}/blog?kind=til&tag=python`);
      await expect(count(page)).toHaveText(/^\s*1\s+post · TIL · python\s*$/);
      await expect(rows(page)).toHaveCount(1);
      await expect(toggle(page)).toHaveText(/Filters \(2\)/);
      await openFilters(page);
      await expect(panel(page).locator('.blog-tag-row.active')).toHaveText(/python\s*1/);
      await journey.look('list filtered by kind and tag');
    });

    await journey.step('clear the filter', async () => {
      await page.getByRole('link', { name: 'Clear' }).click();
      await expect(page).toHaveURL(`${SITE_URL}/blog`);
      await expect(count(page)).toHaveText(/^\s*12\s+posts\s*$/);
      await expect(page.getByRole('link', { name: 'Clear' })).toHaveCount(0);
    });

    await journey.step('a tag only one article has', async () => {
      await rows(page).filter({ hasText: 'I got a locked box' }).click();
      await article.getByRole('link', { name: 'gps', exact: true }).click();
      await expect(page).toHaveURL(`${SITE_URL}/blog?tag=gps`);
      await expect(count(page)).toHaveText(/^\s*1\s+post · gps\s*$/);
      await openFilters(page);
      await expect(panel(page).locator('.blog-tag-row')).toHaveText([...TAGS, /gps\s*1/]);
    });

    await journey.step('filters with nothing or nonsense', async () => {
      await openList(page, '?kind=til&tag=gps');
      await expect(count(page)).toHaveText(/^\s*0\s+posts · TIL · gps\s*$/);
      await expect(rows(page)).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'Clear' })).toBeVisible();
      await journey.look('empty list');
      await openList(page, '?kind=zzz');
      await expect(count(page)).toHaveText(/^\s*12\s+posts\s*$/);
      await openList(page, '?tag=zzz');
      await expect(count(page)).toHaveText(/^\s*0\s+posts · zzz\s*$/);
    });

    await journey.step('a second post, then Writing in the header', async () => {
      await openList(page);
      await rows(page).filter({ hasText: ARTICLE }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(ARTICLE);
      await page
        .getByRole('navigation', { name: 'Site' })
        .getByRole('link', { name: 'Writing' })
        .click();
      await expect(page).toHaveURL(`${SITE_URL}/blog`);
    });
  },
);

test(
  'old TIL addresses still work and a post that is gone shows the error page',
  { tag: ['@02-2.3', '@02-1.4', '@skip:ios', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signedOut();
    journey.expectErrors(/status of 404/);

    await journey.step('the redirects', async () => {
      for (const [from, to] of [
        ['/til', '/blog?kind=til'],
        ['/til?tag=python', '/blog?kind=til&tag=python'],
        [`/til/${TIL_SLUG}`, `/blog/${TIL_SLUG}`],
        ['/til/zzz', '/blog/zzz'],
      ]) {
        const answer = await fetch(`${SITE_URL}${from}`, { redirect: 'manual' });
        expect([answer.status, answer.headers.get('location')]).toEqual([301, to]);
      }
    });

    await journey.step('an old bookmark', async () => {
      await page.goto('/til');
      await expect(page).toHaveURL(`${SITE_URL}/blog?kind=til`);
      await expect(count(page)).toHaveText(/^\s*4\s+posts · TIL\s*$/);
      await page.goto('/til?tag=python');
      await expect(count(page)).toHaveText(/^\s*1\s+post · TIL · python\s*$/);
      await page.goto(`/til/${TIL_SLUG}`);
      await expect(page).toHaveURL(`${SITE_URL}/blog/${TIL_SLUG}`);
      await expect(page.getByRole('heading', { level: 1 })).toContainText(TIL);
    });

    for (const pathname of ['/blog/nope', '/til/zzz']) {
      await journey.step(`a post that is gone, ${pathname}`, async () => {
        await page.goto(pathname);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
        await expect(page.locator('main').getByRole('link')).toHaveText(['Home', 'Dive log']);
        await journey.look(`missing post ${pathname}`);
      });
    }

    await journey.step('Writing in the header is the way back', async () => {
      await page
        .getByRole('navigation', { name: 'Site' })
        .getByRole('link', { name: 'Writing' })
        .click();
      await expect(page).toHaveURL(`${SITE_URL}/blog`);
      await expect(count(page)).toHaveText(/^\s*12\s+posts\s*$/);
    });
  },
);

test(
  'a feed reader gets the posts in full and a chat app gets their share tags',
  { tag: ['@02-3.2', '@02-3.1', '@skip:ios', '@skip:safari'] },
  async ({ journey }) => {
    const text = async (pathname: string) => {
      const answer = await fetch(`${SITE_URL}${pathname}`);
      return { status: answer.status, headers: answer.headers, body: await answer.text() };
    };

    await journey.step('the feed', async () => {
      const { status, headers, body } = await text('/feed.xml');
      expect(status).toBe(200);
      expect(headers.get('content-type')).toContain('application/rss+xml');
      expect(headers.get('cache-control')).toContain('max-age=3600');
      expect(body).toContain('<rss version="2.0"');
      expect(body).toContain('<title>Writing by Dennis Bakhuis</title>');
      const items = [...body.matchAll(/<item>(.*?)<\/item>/gs)].map((match) => match[1]!);
      const field = (item: string, name: string) =>
        new RegExp(`<${name}[^>]*>(.*?)</${name}>`, 's').exec(item)?.[1] ?? '';
      expect(items.map((item) => field(item, 'title'))).toEqual(
        POSTS.map(([, title, kind]) => (kind === 'til' ? `TIL: ${title}` : title)),
      );
      expect(items.map((item) => field(item, 'pubDate'))).toEqual(
        POSTS.map(() => 'Thu, 31 Dec 2026 08:00:00 GMT'),
      );
      const first = items[0]!;
      expect(field(first, 'link')).toBe(`${PRODUCTION}/blog/${BENCH_SLUG}`);
      expect(field(first, 'guid')).toBe(`${PRODUCTION}/blog/${BENCH_SLUG}`);
      expect(field(first, 'description')).toContain('I designed the workbench for my workshop');
      expect(first).toContain('In March 2026 I started on a workbench');
      expect(first).toContain('TABLE_LENGTH');
      expect(first).toContain('From model to wood');
      expect([...first.matchAll(/<category>([^<]*)<\/category>/g)].map((m) => m[1])).toEqual([
        'woodworking',
        'cadquery',
        'python',
        'diving',
      ]);
      const relative = [...body.matchAll(/href="(\/[^"]*)"/g)].map((match) => match[1]);
      if (relative.length)
        journey.note({
          severity: 'polish',
          category: 'functional',
          title: 'Links inside the feed are relative',
          detail: `A feed reader has no base address for ${[...new Set(relative)].join(', ')}`,
        });
      if (field(items[0]!, 'description').includes('`'))
        journey.note({
          severity: 'polish',
          category: 'functional',
          title: 'A summary shows its backticks in the feed and the share tags',
          detail: field(items[0]!, 'description'),
        });
    });

    await journey.step('the share tags of an article and a TIL note', async () => {
      for (const [slug, title, date] of [
        [ARTICLE_SLUG, `${ARTICLE} — Dennis Bakhuis`, '2026-12-31'],
        [TIL_SLUG, `TIL: ${TIL} — Dennis Bakhuis`, '2026-12-31'],
      ] as const) {
        const { status, body } = await text(`/blog/${slug}`);
        expect(status).toBe(200);
        const address = `${PRODUCTION}/blog/${slug}`;
        expect(body).toContain(`<title>${title}</title>`);
        expect(body).toContain(`<link rel="canonical" href="${address}"`);
        const description = metaTag(body, 'description');
        expect(description).toBeTruthy();
        expect(metaTag(body, 'og:type')).toBe('website');
        expect(metaTag(body, 'og:title')).toBe(title);
        expect(metaTag(body, 'og:description')).toBe(description);
        expect(metaTag(body, 'og:url')).toBe(address);
        expect(metaTag(body, 'og:image')).toBe(`${PRODUCTION}/og-image.png`);
        expect(metaTag(body, 'twitter:card')).toBe('summary_large_image');
        const article = [...body.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
          .map((match) => JSON.parse(match[1]!) as Record<string, unknown>)
          .find((data) => data['@type'] === 'Article');
        expect(article).toMatchObject({
          headline: title.replace('TIL: ', '').replace(' — Dennis Bakhuis', ''),
          description,
          url: address,
          datePublished: date,
          dateModified: date,
          author: { name: 'Dennis Bakhuis' },
        });
      }
    });

    await journey.step('the list, under every filter, and a missing post', async () => {
      const descriptions = new Set<string | undefined>();
      for (const query of ['', '?kind=til', '?tag=diving']) {
        const { body } = await text(`/blog${query}`);
        expect(body).toContain('<title>Writing — Dennis Bakhuis</title>');
        descriptions.add(metaTag(body, 'description'));
      }
      expect(descriptions.size).toBe(1);
      const gone = await text('/blog/nope');
      expect(gone.status).toBe(404);
      expect(gone.body).toContain('<title>404 — Dennis Bakhuis</title>');
      expect(gone.body).not.toMatch(/rel="canonical"|property="og:|application\/ld\+json/);
    });
  },
);
