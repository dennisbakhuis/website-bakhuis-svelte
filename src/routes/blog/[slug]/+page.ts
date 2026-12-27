import type { PageLoad } from './$types';
import { loadBlogPost } from '@blog/kit/core';
import { blog } from '#lib/blog.js';

export const load: PageLoad = async ({ params, data }) => ({
  ...data,
  ...(await loadBlogPost(blog, params.slug)),
});
