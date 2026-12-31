import { urls } from '#lib/divelog-config.js';
import type { GoTarget } from '#lib/go-targets.js';

export const SITE_URL = 'https://dennisbakhuis.nl';

export const site = {
  name: 'Dennis Bakhuis',
  role: 'AI & Emerging Technology Expert',
  employer: 'TenneT',
  intro: 'I also dive, and every dive since 2005 is in the dive log on this site.',
  location: 'Enschede, the Netherlands',
  coordinates: '52°13′N 6°54′E',
  projects: { name: 'Dinkellabs', href: 'https://dinkellabs.com' },
  social: {
    linkedin: 'https://linkedin.com/in/dennisbakhuis',
    github: 'https://github.com/dennisbakhuis',
    medium: 'https://medium.com/@dennisbakhuis',
    bluesky: '',
  },
} as const;

/** A link on the home page: an address, or an outbound target counted through /go/<target>. */
export type WorkLink = { label: string } & (
  { href: string; external?: boolean } | { go: GoTarget; from: string }
);

export type WorkItem = {
  title: string;
  description: string;
  year: string;
  /** The first link is the title's; every link is also shown as a visible cue. */
  links: WorkLink[];
  /** The one item that is set bigger, above the list. */
  featured?: boolean;
};

/** Under the list of work: the CV on this site, then LinkedIn and GitHub. */
export const cvLink: WorkLink = { label: 'My CV', href: '/cv' };
export const linkedInLink: WorkLink = { label: 'LinkedIn', go: 'linkedin', from: 'home-cv' };
export const githubLink: WorkLink = { label: 'GitHub', go: 'github', from: 'home-cv' };

export const work: WorkItem[] = [
  {
    title: 'divelog',
    description:
      'The dive log on this site, as open source: a SvelteKit kit and a Python server, with self-hosted vector maps. It holds every dive since 2005, the profiles from my dive computer and 203 drawn site maps.',
    year: '2026',
    featured: true,
    links: [
      {
        label: 'Source on GitHub',
        href: 'https://github.com/dennisbakhuis/divelog',
        external: true,
      },
      { label: 'The dive log', href: urls.log() },
    ],
  },
  {
    title: 'ovenbird',
    description:
      'A controller for heat pumps. Once a minute it decides which water temperature the pump should run on, and it says why.',
    year: '2026',
    links: [
      {
        label: 'Source on GitHub',
        href: 'https://github.com/dennisbakhuis/ovenbird',
        external: true,
      },
    ],
  },
  {
    title: 'pigeonXT',
    description:
      'A Jupyter widget to label text and images quickly, with the keyboard. It was a fun tool.',
    year: '2020',
    links: [
      {
        label: 'Source on GitHub',
        href: 'https://github.com/dennisbakhuis/pigeonXT',
        external: true,
      },
    ],
  },
  {
    title: 'Python 10 Minutes a Day',
    description: 'A Python course in 25 parts on Towards Data Science, ten minutes per part.',
    year: '2020',
    links: [
      {
        label: 'Read the series',
        href: 'https://towardsdatascience.com/tagged/python-10-minutes-a-day',
        external: true,
      },
    ],
  },
  {
    title: 'PhD in fluid dynamics',
    description:
      'At the University of Twente: experiments on turbulent flow with bubbles, particles and rough walls.',
    year: '2015 – 2019',
    links: [
      {
        label: 'Thesis at the University of Twente',
        href: 'https://research.utwente.nl/en/publications/multiphase-wall-bounded-turbulence/',
        external: true,
      },
    ],
  },
];

/**
 * Real soundings for the hero's shoal: the deepest logged depth at a few
 * sites, from the dive log. Water names are set in italic on the chart.
 */
export const soundings: { site: string; depth: number }[] = [
  { site: "'t Grasbroek, Bornerbroek", depth: 16 },
  { site: 'Bussloo', depth: 11.9 },
  { site: 'Zandeiland 4, Vinkeveen', depth: 20.5 },
  { site: 'De Beldert', depth: 21.1 },
  { site: 'Cenote Tajma Ha', depth: 16.2 },
  { site: 'Slijk-Ewijk', depth: 29.2 },
  { site: 'Cenote Mayan Blue', depth: 23.8 },
  { site: 'Wied il-Mielaħ, Malta', depth: 44.4 },
];
