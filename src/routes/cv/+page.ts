import type { PageLoad } from './$types';
import { cvModeFrom } from '#lib/cv.js';
import { cvMeta } from '#lib/seo.js';

export const load: PageLoad = ({ url }) => {
  const mode = cvModeFrom(url.searchParams);
  return { mode, variantMeta: cvMeta[mode] };
};
