<script lang="ts">
  import '#lib/styles/theme.css';
  import '@divelog/kit/styles/tokens.css';
  import '@divelog/kit/styles/divelog.css';
  import '@blog/kit/styles/tokens.css';
  import '@blog/kit/styles/blog.css';
  import { page } from '$app/state';
  import { site } from '#lib/site.js';
  import {
    metaFor,
    canonicalUrl,
    cvPersonLD,
    personLD,
    jsonLdScript,
    ogImageFor,
  } from '#lib/seo.js';
  import { urls } from '#lib/divelog-config.js';
  import { blogConfig, blogUrls } from '#lib/blog-config.js';
  import { goHref } from '#lib/go-targets.js';
  import { ZONE_THEME_COLOR, zoneFor } from '#lib/zone.js';
  import { version } from '$app/env';
  import { onMount } from 'svelte';
  import { Toast, reducedMotion, setMapWorkerUrl } from '@divelog/kit';
  import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

  let { children, data } = $props();

  setMapWorkerUrl(mapWorkerUrl);

  // Warm the anime.js chunk once so the first scroll reveal is not delayed by
  // a network round trip; the reveal/counter actions import it lazily.
  onMount(() => {
    if (!reducedMotion()) void import('animejs');
  });

  // app.html loads a page ahead on hover. A finger has no hover: Safari sends its hover just before
  // the click, and drops the click when the page changes in between.
  onMount(() => {
    if (matchMedia('(hover: none)').matches) document.body.dataset.sveltekitPreloadData = 'false';
  });

  let scrollY = $state(0);
  const isHome = $derived(page.url.pathname === '/');
  const isAdmin = $derived(page.url.pathname.startsWith(urls.admin.base));
  const zone = $derived(zoneFor(page.url.pathname, page.status));

  // hooks.server.ts stamps the first paint; this keeps <html> in step on client navigation.
  $effect(() => {
    document.documentElement.dataset.zone = zone;
  });
  const overHero = $derived(isHome && scrollY < 80);
  // `variantMeta`: a page that tells one address in more than one way (the CV) names the one shown.
  const meta = $derived(
    page.status === 200
      ? (page.data.variantMeta ?? metaFor(page.url.pathname, page.data.meta))
      : undefined,
  );
  const canonical = $derived(canonicalUrl(page.url.pathname));
  const ogImage = $derived(ogImageFor(page.url.pathname, meta));
  const isCv = $derived(page.url.pathname === '/cv');
  const jsonLd = $derived(jsonLdScript(isCv ? cvPersonLD() : personLD()));
  const nav = [
    { href: urls.log(), label: 'Dive log' },
    { href: blogUrls.list(), label: 'Writing' },
    { href: '/cv', label: 'CV' },
    { href: '/contact', label: 'Contact' },
  ];

  /**
   * One skip link for the whole site, the first stop on every page: it lands on the dive log's
   * own content (`#dl-main`, past the log's navigation) where there is one, else on <main>.
   */
  function skipToContent(e: MouseEvent) {
    const target = document.getElementById('dl-main') ?? document.getElementById('main');
    if (!target) return;
    e.preventDefault();
    target.focus();
    target.scrollIntoView({ block: 'start' });
  }

  function isActive(href: string): boolean {
    return page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);
  }

  // A page that has an editor advertises it through `editHref` in its data;
  // otherwise the pill just opens the admin.
  const editHref = $derived((page.data.editHref as string | undefined) ?? urls.admin.root());
</script>

<svelte:head>
  <meta name="theme-color" content={ZONE_THEME_COLOR[zone]} data-page-zone={zone} />
  {#if meta}
    <title>{meta.title}</title>
    <meta name="description" content={meta.description} />
    <link rel="canonical" href={canonical} />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content={site.name} />
    <meta property="og:locale" content="en_GB" />
    <meta property="og:title" content={meta.title} />
    <meta property="og:description" content={meta.description} />
    <meta property="og:url" content={canonical} />
    <meta property="og:image" content={ogImage} />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <link
      rel="alternate"
      type="application/rss+xml"
      title={blogConfig.copy.feedTitle}
      href={blogUrls.feed()}
    />
    {#if isHome || isCv}
      <!-- eslint-disable-next-line svelte/no-at-html-tags -- JSON.stringify output with `<` escaped -->
      {@html jsonLd}
    {/if}
  {/if}
</svelte:head>

<svelte:window bind:scrollY />

<a class="skip-link" href="#main" onclick={skipToContent}>Skip to content</a>

{#if !isAdmin}
  <header class={['site-header', { 'on-hero': overHero, descending: isHome && !overHero }]}>
    <div class="header-inner container">
      <a class="brand" href="/" aria-label="{site.name}, home">
        <span class="brand-name">{site.name}</span>
      </a>
      <nav class="primary-nav" aria-label="Site">
        {#each nav as item (item.href)}
          <a href={item.href} aria-current={isActive(item.href) ? 'page' : undefined}>
            {item.label}
          </a>
        {/each}
        {#if data.owner}
          <a
            class="owner-pill"
            href={editHref}
            title="Signed in as the owner: open the editor"
            aria-label="Owner: open the editor"
          >
            <svg class="owner-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path
                d="M11.3 2.3a1.4 1.4 0 0 1 2 2L5.6 12l-2.8.8.8-2.8z"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linejoin="round"
              />
            </svg><span class="owner-label">owner</span>
          </a>
        {/if}
      </nav>
    </div>
  </header>
{/if}

<main id="main" tabindex="-1" class={{ 'below-header': !isHome && !isAdmin }}>
  {@render children()}
</main>

{#if !isAdmin}
  <footer class="site-footer">
    <div class="footer-inner container">
      <div class="footer-col">
        <p class="footer-name">{site.name}</p>
        <p class="footer-role">{site.role} at {site.employer}</p>
        <p class="footer-meta num">
          v{version}
          {#if data.owner}
            · <a href={urls.admin.root()}>admin</a>
          {/if}
        </p>
      </div>
      <div class="footer-col">
        <h3>Site</h3>
        <a href={urls.log()}>Dive log</a>
        <a href={urls.gear()}>Dive gear</a>
        <a href={blogUrls.list()}>Writing</a>
        <a href={blogUrls.list({ kind: 'til' })}>TIL</a>
        <a href={blogUrls.feed()}>RSS</a>
        <a href="/cv">CV</a>
      </div>
      <div class="footer-col">
        <h3>Elsewhere</h3>
        <a href={goHref('github', 'footer')} data-sveltekit-reload rel="me">GitHub</a>
        <a href={goHref('linkedin', 'footer')} data-sveltekit-reload rel="me">LinkedIn</a>
        <a href={goHref('medium', 'footer')} data-sveltekit-reload rel="me">Medium</a>
        <p class="footer-copyright">
          © {new Date().getFullYear()}
          {site.name} · <a href="/privacy">Privacy</a>
        </p>
      </div>
    </div>
  </footer>
{/if}

<Toast />

<style>
  .skip-link {
    position: absolute;
    left: 12px;
    top: 12px;
    z-index: 10000;
    padding: 8px 16px;
    border-radius: var(--radius-sm);
    background: var(--color-button-bg);
    color: var(--color-button-text);
    font-family: var(--font-display);
    font-weight: 600;
    text-decoration: none;
    transform: translateY(-200%);
  }
  .skip-link:focus,
  .skip-link:focus-visible {
    transform: none;
  }
  main:focus {
    outline: none;
  }
  .site-header {
    position: fixed;
    inset: 0 0 auto;
    z-index: 20;
    background: color-mix(in srgb, var(--color-bg) 82%, transparent);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border-bottom: 1px solid var(--color-border);
    transition:
      background-color 0.4s ease,
      border-color 0.4s ease;
  }
  .site-header.on-hero {
    background: transparent;
    border-color: transparent;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
  .site-header.descending {
    background: color-mix(in srgb, var(--descent-bg, var(--color-bg)) 78%, transparent);
    border-color: color-mix(in srgb, var(--descent-ink, var(--color-text)) 12%, transparent);
  }
  .header-inner {
    min-height: var(--header-h);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    text-decoration: none;
    color: var(--descent-ink, var(--color-text));
    font-family: var(--font-display);
    font-stretch: 112%;
    font-weight: 700;
    font-size: 17px;
    letter-spacing: -0.01em;
  }
  .primary-nav {
    display: flex;
    gap: 22px;
    align-items: center;
    font-size: var(--text-sm);
  }
  .brand,
  .primary-nav a {
    white-space: nowrap;
  }
  .primary-nav a {
    color: var(--descent-ink, var(--color-text-muted));
    text-decoration: none;
    padding: 4px 0;
    transition: color 0.15s ease;
  }
  .primary-nav a:hover {
    color: var(--descent-ink, var(--color-text));
    text-decoration: underline;
  }
  .primary-nav a[aria-current='page'] {
    color: var(--color-text);
    box-shadow: inset 0 calc(-1 * var(--rule-mark)) 0 var(--color-accent2);
  }
  .primary-nav .owner-pill {
    font-size: var(--text-label);
    color: var(--descent-ink, var(--color-link));
    border: var(--rule-hair) solid var(--color-border-control);
    border-radius: var(--radius);
    padding: 2px 8px;
    display: inline-flex;
    align-items: center;
  }
  .owner-icon {
    display: none;
  }
  @media (max-width: 480px) {
    .primary-nav {
      gap: 16px;
    }
    .primary-nav .owner-pill {
      min-width: 32px;
      min-height: 32px;
      justify-content: center;
      padding: 0;
    }
    .owner-icon {
      display: block;
    }
    .owner-label {
      display: none;
    }
  }
  @media (max-width: 430px) {
    .header-inner:has(.owner-pill) {
      gap: 10px;
    }
    .header-inner:has(.owner-pill) .brand {
      font-stretch: 100%;
    }
    .header-inner:has(.owner-pill) .primary-nav {
      gap: 11px;
    }
    .primary-nav .owner-pill {
      min-width: 30px;
    }
  }
  main {
    flex: 1 0 auto;
  }
  main.below-header {
    padding-top: var(--header-h);
  }

  .site-footer {
    background: var(--color-surface);
    border-top: var(--rule-ink) solid var(--color-border-strong);
    color: var(--color-text-muted);
    font-size: var(--text-sm);
  }
  .footer-inner {
    padding-top: 56px;
    padding-bottom: 48px;
    display: grid;
    gap: 40px;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  }
  .footer-col {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }
  .footer-col h3 {
    color: var(--color-text);
    font-size: var(--text-sm);
    margin: 0 0 12px;
  }
  .footer-col a {
    color: var(--color-text);
    text-decoration: none;
    padding: 4px 0;
  }
  .footer-col a:hover {
    color: var(--color-link);
    text-decoration: underline;
  }
  .footer-name {
    font-family: var(--font-display);
    font-stretch: 112%;
    font-weight: 700;
    color: var(--color-text);
    margin: 0 0 4px;
    font-size: var(--text-base);
  }
  .footer-role {
    max-width: 30ch;
    text-wrap: balance;
  }
  .footer-meta {
    font-size: var(--text-label);
    color: var(--color-text-faint);
  }
  .footer-meta a {
    color: inherit;
  }
  .footer-copyright {
    margin-top: 12px;
    font-size: var(--text-label);
    color: var(--color-text-faint);
  }
  .footer-copyright a {
    color: inherit;
    text-decoration: underline;
  }

  @media (max-width: 640px) {
    .brand-name {
      font-size: 15px;
    }
    .primary-nav {
      gap: 14px;
      font-size: var(--text-label);
    }
  }

  /* The narrowest phones: four links still share the row with the name. */
  @media (max-width: 379px) {
    .header-inner,
    .header-inner:has(.owner-pill) {
      gap: 8px;
    }
    .brand,
    .header-inner:has(.owner-pill) .brand {
      font-stretch: 88%;
    }
    .primary-nav,
    .header-inner:has(.owner-pill) .primary-nav {
      gap: 8px;
      font-size: var(--text-micro);
    }
  }
</style>
