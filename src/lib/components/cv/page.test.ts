import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cvPapers, type CvView } from '#lib/cv.js';
import { load } from '../../../routes/cv/+page.js';
import Page from '../../../routes/cv/+page.svelte';

vi.mock('$app/navigation', () => ({
  afterNavigate: vi.fn(),
  beforeNavigate: vi.fn(),
  onNavigate: vi.fn(),
}));

type LoadEvent = Parameters<typeof load>[0];
const dataFor = (search: string) =>
  load({ url: new URL(`https://dennisbakhuis.nl/cv${search}`) } as LoadEvent) as {
    view: CvView;
    variantMeta: { title: string; description: string };
  };

let page: ReturnType<typeof mount> | undefined;
function render(search: string) {
  page = mount(Page, { target: document.body, props: { data: dataFor(search) } as never });
  flushSync();
}
const texts = (selector: string) =>
  [...document.querySelectorAll(selector)].map((element) => element.textContent?.trim());

afterEach(async () => {
  if (page) await unmount(page);
  page = undefined;
});

describe('the version switch', () => {
  it('shows the business version at the plain address', () => {
    render('');
    expect(texts('nav [aria-current="page"]')).toEqual(['Business']);
    expect(texts('h2')[0]).toBe('Work');
    expect(document.querySelectorAll('.papers')).toHaveLength(0);
  });

  it('shows the academic version with all papers', () => {
    render('?view=academia');
    expect(texts('nav [aria-current="page"]')).toEqual(['Academia']);
    expect(texts('h2').slice(0, 3)).toEqual(['Research', 'Education', 'Publications']);
    expect(document.querySelectorAll('.papers li')).toHaveLength(cvPapers.length);
    expect(texts('.papers strong')).toEqual(cvPapers.map(() => 'D.\u00a0Bakhuis'));
  });

  it('is made of links, so it works without scripts and can be sent', () => {
    render('');
    const links = [...document.querySelectorAll('nav[aria-label="Version of this CV"] a')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/cv', '/cv?view=academia']);
  });

  it('has a title per version, which the router reads out after a switch', () => {
    expect(dataFor('').variantMeta.title).toBe('CV for business — Dennis Bakhuis');
    expect(dataFor('?view=academia').variantMeta.title).toBe('CV for academia — Dennis Bakhuis');
  });
});
