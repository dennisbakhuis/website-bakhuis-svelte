<script lang="ts">
  import { DiveNav, DivelogProvider } from '@divelog/kit';
  import { divelogConfig } from '#lib/divelog-config.js';

  let { children } = $props();
</script>

<DivelogProvider config={divelogConfig} skipLink={false}>
  <DiveNav />
  {@render children()}
</DivelogProvider>
