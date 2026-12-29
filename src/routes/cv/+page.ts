import type { PageLoad } from './$types';
import { cvViewFrom } from '#lib/cv.js';
import { cvMeta } from '#lib/seo.js';

export const load: PageLoad = ({ url }) => {
  const view = cvViewFrom(url.searchParams);
  return { view, variantMeta: cvMeta[view] };
};
