import { urls } from '#lib/divelog-config.js';
import type { GoTarget } from '#lib/go-targets.js';

export const SITE_URL = 'https://dennisbakhuis.nl';

export const site = {
  name: 'Dennis Bakhuis',
  role: 'Data scientist & engineer',
  tagline: 'Turning turbulent data into things that work.',
  location: 'Enschede, the Netherlands',
  coordinates: '52°13′N 6°54′E',
  timezone: 'Europe/Amsterdam',
  availability: 'Open to interesting projects',
  social: {
    linkedin: 'https://linkedin.com/in/dennisbakhuis',
    github: 'https://github.com/dennisbakhuis',
    medium: 'https://medium.com/@dennisbakhuis',
    bluesky: '',
  },
} as const;

export const skills = [
  'Python',
  'Machine learning',
  'LLMs & GenAI',
  'Data engineering',
  'MLOps',
  'Rust',
  'Docker',
  'Svelte',
  'Open source',
] as const;

/** A link on the home page: an address, or an outbound target counted through /go/<target>. */
export type WorkLink = { label: string } & (
  { href: string; external?: boolean } | { go: GoTarget; from: string }
);

export type WorkItem = {
  title: string;
  description: string;
  tags: string[];
  year: string;
  /** The first link is the title's; every link is also shown as a visible cue. */
  links: WorkLink[];
  featured?: boolean;
};

/** Under the work cards: the CV on this site, and LinkedIn next to it. */
export const cvLink: WorkLink = { label: 'My CV', href: '/cv' };
export const linkedInLink: WorkLink = { label: 'LinkedIn', go: 'linkedin', from: 'home-cv' };

export const work: WorkItem[] = [
  {
    title: 'divelog',
    description:
      'The dive log on this site, as open source: a SvelteKit kit, a Python server and self-hosted vector maps. Every dive since 2005, real computer profiles and 203 hand-traced site maps.',
    tags: ['SvelteKit', 'Python', 'Maps', 'Open source'],
    year: '2026',
    featured: true,
    links: [
      {
        label: 'Source on GitHub',
        href: 'https://github.com/dennisbakhuis/divelog',
        external: true,
      },
      { label: 'The live log', href: urls.log() },
    ],
  },
  {
    title: 'pigeonXT',
    description:
      'A Jupyter widget for fast, keyboard-driven labelling of text and images. Used by data teams that would rather label than build labelling tools.',
    tags: ['Open source', 'Python'],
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
    title: 'ovenbird',
    description:
      'An open-source controller for heat pumps. Once a minute it decides which water temperature the pump should run on, and it tells you why in plain language.',
    tags: ['Open source'],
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
    title: 'Python 10 Minutes a Day',
    description:
      'A 25-part series on Towards Data Science taking readers from zero to comfortable Python, ten minutes at a time.',
    tags: ['Writing', 'Teaching'],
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
    title: 'PhD in turbulence',
    description:
      'Experimental fluid dynamics at the University of Twente: bubbles, boundary layers and a lot of laser light. Where the data habit started.',
    tags: ['Physics', 'Research'],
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

export type Like = {
  id: 'diving' | 'writing' | 'tinkering';
  title: string;
  blurb: string;
  href?: string;
};

export const likes: Like[] = [
  {
    id: 'diving',
    title: 'Diving',
    blurb: 'Cold Dutch water, French caves, a scooter when the line is long enough.',
    href: urls.log(),
  },
  {
    id: 'writing',
    title: 'Writing',
    blurb: 'Longer articles and short TIL notes.',
    href: '/blog',
  },
  {
    id: 'tinkering',
    title: 'Tinkering',
    blurb: 'Open source and a house full of sensors.',
  },
];

/** The two halves of the Tinkering tile: what Dennis builds when nobody asks. */
export const tinkering: { title: string; text: string; link?: WorkLink }[] = [
  {
    title: 'Open source',
    text: 'Small tools that scratch a real itch: pigeonXT, the divelog kit and server, and the odd script.',
    link: { label: 'Projects on GitHub', go: 'github', from: 'home-likes' },
  },
  {
    title: 'Home automation',
    text: 'Home Assistant, a heat pump that reports to Grafana, too many sensors.',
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
