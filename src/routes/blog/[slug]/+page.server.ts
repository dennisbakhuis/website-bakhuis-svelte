import type { PageServerLoad } from './$types';
import { loadPostNeighbours } from '@blog/kit/server';
import { blog } from '$lib/blog';

/** The newer and older post of the same kind, for the links under a post. */
export const load: PageServerLoad = async ({ params }) => ({
  neighbours: await loadPostNeighbours(blog, params.slug),
});
