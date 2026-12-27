import type { CrosslinkResolvers } from '@blog/kit/config';
import { urls } from './divelog-config.ts';

/** `[[dive:409]]` and `[[site:mex-mayan-blue]]` in posts link into the dive log. */
export const crosslinks = {
  dive: (ref: string) => {
    if (!/^\d+$/.test(ref)) return null;
    const number = String(Number(ref));
    return { href: urls.dive(number), text: `dive #${number}` };
  },
  site: (ref: string) => ({ href: urls.site(ref.toLowerCase()) }),
} satisfies CrosslinkResolvers;
