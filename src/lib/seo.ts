import { SITE_URL, site } from '#lib/site.js';
import { diveMetaFor, diveOgImageFor, type PageMeta } from '@divelog/kit/server';
import { blogPageMeta, jsonLdScript } from '@blog/kit/core';
import { urls } from '#lib/divelog-config.js';
import { blogConfig, blogUrls } from '#lib/blog-config.js';
import { DEFAULT_CV_MODE, cvEntries, cvLanguages, type CvMode } from '#lib/cv.js';

export { SITE_URL };

export { diveMetaFor, diveOgImageFor, jsonLdScript, type PageMeta };

/** Every version of the CV shares one canonical address; the title tells them apart. */
export const cvMeta: Record<CvMode, PageMeta> = {
  business: {
    title: `CV for business — ${site.name}`,
    description:
      'AI and emerging technology expert at TenneT with a PhD in fluid dynamics. Work, skills, projects and education, with an academic version one click away.',
  },
  both: {
    title: `CV for business and academia — ${site.name}`,
    description:
      'The same years told twice, for a business reader and for a researcher, side by side. AI at TenneT, turbulence research at the University of Twente and 13 journal papers.',
  },
  academia: {
    title: `CV for academia — ${site.name}`,
    description:
      'Turbulence research at the University of Twente. Research, thesis, 13 journal papers and teaching, with a business version one click away.',
  },
};

export const pageMeta: Record<string, PageMeta> = {
  '/': {
    title: `${site.name} — ${site.role}`,
    description: `${site.role} at ${site.employer}, with a PhD in fluid dynamics. On this site: my dive log with every dive since 2005, articles and short TIL notes.`,
  },
  ...diveMetaFor(urls, site.name),
  [blogUrls.base]: blogPageMeta(blogConfig),
  '/cv': cvMeta[DEFAULT_CV_MODE],
  '/contact': {
    title: `Contact — ${site.name}`,
    description: `A contact form. Project work goes through ${site.projects.name}.`,
  },
  '/privacy': {
    title: `Privacy — ${site.name}`,
    description: 'What this site stores about visitors, and why.',
  },
};

export function metaFor(pathname: string, fallback?: PageMeta): PageMeta {
  return pageMeta[pathname] ?? fallback ?? pageMeta['/'];
}

export function canonicalUrl(pathname: string): string {
  return `${SITE_URL}${pathname === '/' ? '' : pathname.replace(/\/$/, '')}`;
}

/**
 * Absolute Open Graph image for a page: an explicit `meta.image` wins, dive
 * and site pages get their generated card, everything else the default.
 */
export function ogImageFor(pathname: string, meta?: PageMeta): string {
  const explicit = meta?.image;
  if (explicit) return explicit.startsWith('http') ? explicit : `${SITE_URL}${explicit}`;
  const card = diveOgImageFor(urls, pathname);
  if (card) return `${SITE_URL}${card}`;
  return `${SITE_URL}/og-image.png`;
}

export function personLD(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: site.name,
    url: `${SITE_URL}/`,
    jobTitle: site.role,
    address: { '@type': 'PostalAddress', addressLocality: 'Enschede', addressCountry: 'NL' },
    sameAs: Object.values(site.social).filter(Boolean),
  };
}

/** The person record of the CV: with work, studies and languages, and without the town. */
export function cvPersonLD(): Record<string, unknown> {
  const schools = cvEntries.filter((entry) => entry.kind === 'study').map((entry) => entry.org);
  return {
    ...personLD(),
    address: { '@type': 'PostalAddress', addressCountry: 'NL' },
    mainEntityOfPage: canonicalUrl('/cv'),
    worksFor: { '@type': 'Organization', name: 'TenneT' },
    alumniOf: [...new Set(schools)].map((name) => ({ '@type': 'CollegeOrUniversity', name })),
    knowsLanguage: cvLanguages.map(({ name }) => name),
  };
}
