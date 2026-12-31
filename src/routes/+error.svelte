<script lang="ts">
  import { page } from '$app/state';
  import { urls } from '#lib/divelog-config.js';
</script>

<svelte:head>
  <title>{page.status} — Dennis Bakhuis</title>
</svelte:head>

<section class="error container narrow">
  <p class="status num">{page.status}</p>
  {#if page.status === 404}
    <h1>Nothing at this depth</h1>
    <p class="lede">The page you were looking for has moved, or never existed.</p>
  {:else if page.status === 410}
    <h1>This link no longer works</h1>
    <p class="lede">{page.error?.message}</p>
  {:else}
    <h1>Something went wrong</h1>
    <p class="lede">{page.error?.message}</p>
  {/if}
  <div class="cta-row">
    <a class="btn btn-solid" href="/">Back to the surface</a>
    <a class="btn btn-ghost" href={urls.log()}>Dive log</a>
  </div>
</section>

<style>
  .error {
    padding: 120px var(--space-page-x) 140px;
    text-align: center;
  }
  .status {
    font-size: var(--text-status);
    font-weight: 500;
    line-height: 1;
    color: var(--color-text);
    margin: 0 0 12px;
  }
  h1 {
    text-wrap: balance;
  }
  .lede {
    color: var(--color-text-muted);
    font-size: var(--text-lede);
    margin: 0 auto 32px;
    max-width: 40ch;
    text-wrap: balance;
  }
  .cta-row {
    display: flex;
    gap: 12px;
    justify-content: center;
    flex-wrap: wrap;
  }
</style>
