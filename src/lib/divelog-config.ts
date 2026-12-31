/**
 * This site's dive log configuration: the one place to change where the log,
 * the editor, the API and the media live, and the log's personal copy. The
 * kit's defaults are neutral, so everything that makes it this site's log is
 * set here.
 */
import { DEFAULT_CONFIG, createUrls, type DivelogConfig } from '@divelog/kit/core';

export const divelogConfig: DivelogConfig = {
  ...DEFAULT_CONFIG,
  siteName: 'dennisbakhuis.nl',
  ownerName: 'Dennis',
  siteUrl: 'https://dennisbakhuis.nl',
  titleSuffix: 'Dennis Bakhuis',
  copy: {
    logTitle: 'Dive log',
    logLede: 'All my dives since the first one in 2005.',
    sitesLede:
      'All sites, grouped by country and region. Each page has a locator map, my dives there and, where I have drawn one, a map of the site.',
    peopleTitle: 'Dive buddies',
    peopleLede: 'The people I dived with. First names only, unless someone prefers a nickname.',
    gearTitle: 'What I dive with',
    gearLede:
      'Setups are the combinations I dive with, items are the separate pieces. The number is how many logged dives have that setup.',
  },
};

export const urls = createUrls(divelogConfig);

/** The home page's dive tile: the numbers speak, so there is no text under the heading. */
export const diveTile = { title: 'Diving', blurb: '' };
