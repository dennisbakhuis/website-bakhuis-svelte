import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cvPapers, type CvMode } from '#lib/cv.js';
import { load } from '../../../routes/cv/+page.js';
import Page from '../../../routes/cv/+page.svelte';

vi.mock('$app/navigation', () => ({
  afterNavigate: vi.fn(),
  beforeNavigate: vi.fn(),
}));

type LoadEvent = Parameters<typeof load>[0];
const dataFor = (search: string) =>
  load({ url: new URL(`https://dennisbakhuis.nl/cv${search}`) } as LoadEvent) as {
    mode: CvMode;
    variantMeta: { title: string; description: string };
  };

let page: ReturnType<typeof mount> | undefined;
function render(search: string) {
  page = mount(Page, { target: document.body, props: { data: dataFor(search) } as never });
  flushSync();
}
const texts = (selector: string) =>
  [...document.querySelectorAll(selector)].map((element) =>
    element.textContent?.replace(/[ \n\t]+/g, ' ').trim(),
  );

afterEach(async () => {
  if (page) await unmount(page);
  page = undefined;
});

describe('the version switch', () => {
  it('shows the business version at the plain address', () => {
    render('');
    expect(texts('nav [aria-current="page"]')).toEqual(['Business']);
    expect(texts('.role')).toEqual(['AI & Emerging Technology Expert at TenneT']);
    expect(texts('h2')[0]).toBe('Work');
    expect(texts('.entry h3')[0]).toBe('AI & Emerging Technology Expert');
    expect(texts('.questions li')).toHaveLength(3);
    expect(document.querySelectorAll('.papers')).toHaveLength(0);
    expect(document.querySelectorAll('.who, .heads')).toHaveLength(0);
  });

  it('shows the academic version with research first and all papers', () => {
    render('?view=academia');
    expect(texts('nav [aria-current="page"]')).toEqual(['Academia']);
    expect(texts('.role')).toEqual(['Experimental physicist, now working on AI']);
    expect(texts('h2').slice(0, 3)).toEqual(['Research', 'Education', 'Publications']);
    expect(texts('.entry h3')[0]).toBe('Postdoctoral researcher');
    expect(document.querySelectorAll('.papers li')).toHaveLength(cvPapers.length);
    expect(texts('.papers strong')).toEqual(cvPapers.map(() => 'D.\u00a0Bakhuis'));
  });

  it('shows both versions next to each other along one line of years', () => {
    render('?view=both');
    expect(texts('nav [aria-current="page"]')).toEqual(['Both']);
    expect(texts('.role')).toHaveLength(2);
    expect(texts('h2').slice(0, 2)).toEqual(['Work and education', 'Side projects']);
    expect(texts('.heads span')).toEqual(['For business', 'For academia']);
    const tennet = document.querySelector('[data-anchor="tennet"]')!;
    expect([...tennet.querySelectorAll('.who')].map((who) => who.textContent)).toEqual([
      'For business',
      'For academia',
    ]);
    expect(document.querySelectorAll('.papers li')).toHaveLength(cvPapers.length);
  });

  it('says so to a screen reader where a version adds nothing to the title', () => {
    render('?view=both');
    const msc = document.querySelector('[data-anchor="msc"]')!;
    expect(msc.querySelector('.side.empty')?.textContent?.trim()).toBe(
      'For business, nothing more than the title.',
    );
    expect(msc.querySelectorAll('.side:not(.empty)')).toHaveLength(1);
  });

  it('gives every entry its place and its years', () => {
    render('');
    const tennet = document.querySelector('[data-anchor="tennet"]')!;
    expect(tennet.querySelector('.org')?.textContent).toBe('TenneT, Emerging Technologies, Arnhem');
    expect(tennet.querySelector('.years')?.textContent).toBe('2022–now');
  });

  it('is made of links, so it works without scripts and can be sent', () => {
    render('');
    const links = [...document.querySelectorAll('nav[aria-label="Version of this CV"] a')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/cv',
      '/cv?view=both',
      '/cv?view=academia',
    ]);
  });

  it('has a title per version, which the router reads out after a switch', () => {
    expect(dataFor('').variantMeta.title).toBe('CV for business — Dennis Bakhuis');
    expect(dataFor('?view=both').variantMeta.title).toBe(
      'CV for business and academia — Dennis Bakhuis',
    );
    expect(dataFor('?view=academia').variantMeta.title).toBe('CV for academia — Dennis Bakhuis');
  });
});
