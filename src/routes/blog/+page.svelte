<script lang="ts">
  import { BlogListPage } from '@blog/kit';
  import { blogConfig, blogUrls } from '#lib/blog-config.js';

  let { data } = $props();
</script>

<!-- prettier-ignore -->
<BlogListPage {data} config={blogConfig} urls={blogUrls}>
  {#snippet lede()}Things I made, worked out or lived through. The short ones are marked <abbr title="Today I learned">TIL</abbr>.{/snippet}
</BlogListPage>
