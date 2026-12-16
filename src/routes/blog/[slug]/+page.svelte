<script lang="ts">
  import { BlogPostPage } from '@blog/kit';
  import { blogConfig, blogUrls } from '$lib/blog-config';

  let { data } = $props();
</script>

<BlogPostPage post={data.post} neighbours={data.neighbours} config={blogConfig} urls={blogUrls} />
