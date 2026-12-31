import type { Page } from '@playwright/test';
import { SITE_URL } from '../support/paths.ts';
import { expect, test } from '../support/journey.ts';

/** docs/flows/02-reader.md. The posts are the test content's two articles and three TIL notes. */

const PRODUCTION = 'https://dennisbakhuis.nl';
const ARTICLE = 'Why I log every dive (and built a website to do it)';
const OLDER = 'From turbulence to tensors';
const TIL = 'uv can run a script with inline dependencies';
const TITLES = [
  TIL,
  ARTICLE,
  'JSONB containment beats LIKE for tag columns',
  'Svelte actions should return a destroy function',
  OLDER,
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
  'a reader lands on an article, follows it into the dive log and goes on to the older one',
  { tag: ['@02-3.1', '@02-1.1', '@02-1.2', '@02-1.3'] },
  async ({ device, journey }) => {
    const { page, hand } = device;
    await device.signedOut();
    const article = page.locator('article');
    const prose = page.locator('.blog-prose');
    const post = `${SITE_URL}/blog/why-i-log-every-dive`;

    await journey.step('the top of the article', async () => {
      await page.goto('/blog/why-i-log-every-dive');
      await expect(page).toHaveTitle(`${ARTICLE} — Dennis Bakhuis`);
      await expect(article.getByRole('link', { name: 'All writing' })).toHaveCount(2);
      await expect(article.getByRole('link', { name: 'All writing' }).first()).toHaveAttribute(
        'href',
        '/blog',
      );
      await expect(article.locator('.blog-meta')).toHaveText(
        /^\s*Sunday, 30 August 2026\s+· 4 min read\s*$/,
      );
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(ARTICLE);
      await expect(article.locator('.blog-summary')).toContainText('A paper logbook is a nice');
      await expect(article.locator('header .blog-tag')).toHaveText(['diving', 'data', 'meta']);
      await expect(prose).toContainText('buddy’s signature');
      await journey.look('article');
    });

    await journey.step('the code block', async () => {
      const block = prose.locator('pre');
      await expect(block).toContainText('def hours_underwater');
      const colours = await block.evaluate((pre) => [
        ...new Set([...pre.querySelectorAll('span span')].map((el) => getComputedStyle(el).color)),
      ]);
      expect(colours.length).toBeGreaterThan(2);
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
      const site = prose.getByRole('link', { name: 'Bussloo' });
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
      await expect(end.locator('a[rel="prev"]')).toContainText(OLDER);
      await expect(end.locator('a[rel="next"]')).toHaveCount(0);
      await expect(end).toContainText('Written by Dennis Bakhuis');
      await expect(end).toContainText(
        'I do corporate AI and I dive. I have a PhD in fluid dynamics and have been writing Python since 2009.',
      );
      const author = end.locator('.blog-author-links a');
      await expect(author).toHaveText(['LinkedIn', 'GitHub', 'RSS feed']);
      await expect(author.last()).toHaveAttribute('href', '/feed.xml');
    });

    await journey.step('the older article', async () => {
      const older = article.locator('a[rel="prev"]');
      await older.scrollIntoViewIfNeeded();
      await hand.tap(older);
      await expect(page).toHaveURL(`${SITE_URL}/blog/turbulence-to-tensors`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(OLDER);
      await expect(page).toHaveTitle(`${OLDER} — Dennis Bakhuis`);
      await expect(article.locator('a[rel="prev"]')).toHaveCount(0);
      await expect(article.locator('a[rel="next"]')).toContainText(ARTICLE);
      await journey.look('older article');
    });
  },
);

test(
  'a reader goes from a TIL note through the list and its filters to a second post',
  { tag: ['@02-1.1', '@02-2.1', '@02-2.2', '@02-1.3', '@02-1.2', '@skip:safari'] },
  async ({ device, journey }) => {
    const { page } = device;
    await device.signedOut();
    const article = page.locator('article');

    await journey.step('a TIL note', async () => {
      await page.goto('/blog/uv-run-scripts-with-inline-deps');
      await expect(page).toHaveTitle(`TIL: ${TIL} — Dennis Bakhuis`);
      await expect(article.locator('.blog-summary code')).toHaveText('uv run script.py');
      await expect(article.locator('a[rel="next"]')).toHaveCount(0);
      await expect(article.locator('a[rel="prev"]')).toContainText('JSONB containment');
      await journey.look('TIL note');
    });

    await journey.step('back to all TIL', async () => {
      await article.getByRole('link', { name: 'All TIL' }).first().click();
      await expect(page).toHaveURL(`${SITE_URL}/blog?kind=til`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('TIL');
      await expect(count(page)).toHaveText(/^\s*3\s+posts · TIL\s*$/);
      await expect(rows(page)).toHaveCount(3);
      await expect(page.locator('.blog-post-summary, .blog-reading')).toHaveCount(0);
      await journey.look('TIL list');
    });

    await journey.step('the whole list', async () => {
      await openList(page);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Writing');
      await expect(page.locator('.blog-lede')).toContainText(
        'Longer articles and short TIL (today I learned) notes.',
      );
      await expect(count(page)).toHaveText(/^\s*5\s+posts\s*$/);
      await expect(page.locator('.blog-year')).toHaveText(['2026']);
      await expect(page.locator('.blog-post-title')).toHaveText(
        TITLES.map((title) => new RegExp(`${title.replaceAll(/[()]/g, '\\$&')}\\s*$`)),
      );
      await expect(page.locator('.blog-kind-badge')).toHaveText(['TIL', 'TIL', 'TIL']);
      const first = rows(page).nth(0);
      await expect(first).toHaveAttribute('href', '/blog/uv-run-scripts-with-inline-deps');
      await expect(first.locator('.blog-post-date')).toHaveText(/2 Sept? 2026/);
      await expect(first.locator('.blog-post-summary code')).toHaveText('uv run script.py');
      await expect(first.locator('.blog-tag')).toHaveText(['python', 'uv']);
      await expect(first.locator('.blog-reading')).toHaveText('1 min');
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
      await expect(panel(page).getByText('Tags')).toHaveCount(0);
      await journey.look('filters');
      await kind(page, 'Articles').click();
      await expect(page).toHaveURL(`${SITE_URL}/blog?kind=blog`);
      await expect(count(page)).toHaveText(/^\s*2\s+posts · Articles\s*$/);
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
      await expect(count(page)).toHaveText(/^\s*3\s+posts · TIL\s*$/);
    });

    await journey.step('a tag from a post', async () => {
      await rows(page).filter({ hasText: TIL }).click();
      await expect(page).toHaveURL(`${SITE_URL}/blog/uv-run-scripts-with-inline-deps`);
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
      await expect(count(page)).toHaveText(/^\s*5\s+posts\s*$/);
      await expect(page.getByRole('link', { name: 'Clear' })).toHaveCount(0);
    });

    await journey.step('a tag only one article has', async () => {
      await rows(page).filter({ hasText: ARTICLE }).click();
      await article.getByRole('link', { name: 'diving', exact: true }).click();
      await expect(page).toHaveURL(`${SITE_URL}/blog?tag=diving`);
      await expect(count(page)).toHaveText(/^\s*1\s+post · diving\s*$/);
      await openFilters(page);
      await expect(panel(page).locator('.blog-tag-row')).toHaveText([/all/, /diving\s*1/]);
    });

    await journey.step('filters with nothing or nonsense', async () => {
      await openList(page, '?kind=til&tag=diving');
      await expect(count(page)).toHaveText(/^\s*0\s+posts · TIL · diving\s*$/);
      await expect(rows(page)).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'Clear' })).toBeVisible();
      await journey.look('empty list');
      await openList(page, '?kind=zzz');
      await expect(count(page)).toHaveText(/^\s*5\s+posts\s*$/);
      await openList(page, '?tag=zzz');
      await expect(count(page)).toHaveText(/^\s*0\s+posts · zzz\s*$/);
    });

    await journey.step('a second post, then Writing in the header', async () => {
      await openList(page);
      await rows(page).filter({ hasText: OLDER }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(OLDER);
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
        ['/til/postgres-jsonb-containment', '/blog/postgres-jsonb-containment'],
        ['/til/zzz', '/blog/zzz'],
      ]) {
        const answer = await fetch(`${SITE_URL}${from}`, { redirect: 'manual' });
        expect([answer.status, answer.headers.get('location')]).toEqual([301, to]);
      }
    });

    await journey.step('an old bookmark', async () => {
      await page.goto('/til');
      await expect(page).toHaveURL(`${SITE_URL}/blog?kind=til`);
      await expect(count(page)).toHaveText(/^\s*3\s+posts · TIL\s*$/);
      await page.goto('/til?tag=python');
      await expect(count(page)).toHaveText(/^\s*1\s+post · TIL · python\s*$/);
      await page.goto('/til/postgres-jsonb-containment');
      await expect(page).toHaveURL(`${SITE_URL}/blog/postgres-jsonb-containment`);
      await expect(page.getByRole('heading', { level: 1 })).toContainText('JSONB containment');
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
      await expect(count(page)).toHaveText(/^\s*5\s+posts\s*$/);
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
        TITLES.map((title) => (title === ARTICLE || title === OLDER ? title : `TIL: ${title}`)),
      );
      const first = items[1]!;
      expect(field(first, 'link')).toBe(`${PRODUCTION}/blog/why-i-log-every-dive`);
      expect(field(first, 'guid')).toBe(`${PRODUCTION}/blog/why-i-log-every-dive`);
      expect(field(first, 'pubDate')).toBe('Sun, 30 Aug 2026 08:00:00 GMT');
      expect(field(first, 'description')).toContain('A paper logbook is a nice object.');
      expect(first).toContain('def');
      expect(first).toContain('the fun part');
      expect([...first.matchAll(/<category>([^<]*)<\/category>/g)].map((m) => m[1])).toEqual([
        'diving',
        'data',
        'meta',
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
        ['why-i-log-every-dive', `${ARTICLE} — Dennis Bakhuis`, '2026-08-30'],
        ['uv-run-scripts-with-inline-deps', `TIL: ${TIL} — Dennis Bakhuis`, '2026-09-02'],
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
