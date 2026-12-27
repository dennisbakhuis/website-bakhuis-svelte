/**
 * This site's blog configuration: where the blog lives, whose it is and its
 * copy. Free of post modules, so the list page can import it without
 * shipping the posts to the browser.
 */
import { DEFAULT_KINDS, createUrls, resolveConfig } from '@blog/kit/core';
import { SITE_URL, site } from '#lib/site.js';

export const blogConfig = resolveConfig({
  siteName: site.name,
  siteUrl: SITE_URL,
  authorName: site.name,
  titleSuffix: site.name,
  kinds: DEFAULT_KINDS.map((k) => (k.kind === 'til' ? { ...k, plural: 'TIL' } : k)),
  author: {
    bio: 'Data scientist and engineer in Enschede. Physics PhD, cave diver, keeps logs of everything.',
    links: [
      { label: 'LinkedIn', href: site.social.linkedin },
      { label: 'GitHub', href: site.social.github },
    ],
  },
  copy: {
    title: 'Writing',
    kindTitles: { til: 'TIL' },
    lede: 'Longer articles on Python, machine learning, data engineering and diving, mixed with short TIL notes: one command, one gotcha, one thing that cost an hour.',
    pageTitle: 'Writing',
    description:
      'Articles on Python, machine learning, data engineering and diving, plus short TIL notes.',
    feedTitle: `${site.name} — writing`,
    feedDescription: `Articles and TIL notes by ${site.name}`,
    backLabel: 'All writing',
    kindBackLabels: { til: 'All TIL' },
  },
});

export const blogUrls = createUrls(blogConfig);
