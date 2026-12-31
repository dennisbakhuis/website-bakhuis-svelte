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
    bio: `I work on AI at ${site.employer} and have a PhD in fluid dynamics. Python since 2009, diving since 2005.`,
    links: [
      { label: 'LinkedIn', href: site.social.linkedin },
      { label: 'GitHub', href: site.social.github },
    ],
  },
  copy: {
    title: 'Writing',
    kindTitles: { til: 'TIL' },
    lede: 'Longer articles and short TIL (today I learned) notes.',
    pageTitle: 'Writing',
    description: `Articles and short TIL notes by ${site.name}.`,
    feedTitle: `Writing by ${site.name}`,
    feedDescription: `Articles and TIL notes by ${site.name}`,
    backLabel: 'All writing',
    kindBackLabels: { til: 'All TIL' },
  },
});

export const blogUrls = createUrls(blogConfig);
