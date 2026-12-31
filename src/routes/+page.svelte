<script lang="ts">
  import { onMount } from 'svelte';
  import { work, cvLink, linkedInLink, githubLink, type WorkLink } from '#lib/site.js';
  import { goHref } from '#lib/go-targets.js';
  import { startDescent, type DescentState } from '#lib/anim/descent.js';
  import { ZONE_THEME_COLOR } from '#lib/zone.js';
  import { DivelogProvider } from '@divelog/kit';
  import { formatDate, latestMatches } from '@divelog/kit/core';
  import { DiveTile } from '@divelog/kit/widgets';
  import Hero from '#lib/components/home/Hero.svelte';
  import DepthGauge from '#lib/components/home/DepthGauge.svelte';
  import Fish from '#lib/components/home/Fish.svelte';
  import { divelogConfig, diveTile, urls } from '#lib/divelog-config.js';
  import { WritingTile } from '@blog/kit/widgets';
  import { blogConfig, blogUrls } from '#lib/blog-config.js';

  let { data } = $props();

  const DAY_MS = 86_400_000;

  const maxDepth = $derived(data.summary?.max_depth_m ?? 40);
  const lastDiveText = $derived(
    data.summary?.last_dive
      ? `${formatDate(data.summary.last_dive)}${data.summary.last_dive_site ? ` · ${data.summary.last_dive_site}` : ''}`
      : '',
  );
  const lastDiveHref = $derived(
    data.timeline?.latest && latestMatches(data.timeline, data.summary?.last_dive ?? null)
      ? urls.dive(data.timeline.latest.number)
      : null,
  );
  const surfaceDays = $derived.by(() => {
    const last = data.summary?.last_dive ? Date.parse(data.summary.last_dive) : NaN;
    return Number.isNaN(last) ? null : Math.max(0, Math.floor((Date.now() - last) / DAY_MS));
  });
  const lead = work.find((w) => w.featured);
  const rest = work.filter((w) => !w.featured);

  function linkHref(link: WorkLink): string {
    return 'go' in link ? goHref(link.go, link.from) : link.href;
  }
  function isExternal(link: WorkLink): boolean {
    return 'go' in link || !!link.external;
  }

  let descent = $state<DescentState>({
    scroll: 0,
    depth: 0,
    phase: 'surface',
    deep: { top: Infinity, bottom: Infinity },
    header: { bg: 'var(--c-surface-light)', ink: 'var(--c-ink-surface)', zone: 'surface' },
  });
  let root = $state<HTMLElement>();
  let heroText = $state<HTMLElement>();

  // The header lives outside this page, so the band under it and that band's zone go on
  // <html> for it to pick up (the zone gives it the focus ring and borders of that band); cleared again when navigating away.
  onMount(() => {
    if (!root) return;
    const html = document.documentElement;
    // Safari tints its bars with theme-color: follow the band under the header, so the
    // status bar never stays paper-white over the abyss.
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    let lastBg = '';
    const stop = startDescent(root, (s) => {
      descent = s;
      html.style.setProperty('--descent-bg', s.header.bg);
      html.style.setProperty('--descent-ink', s.header.ink);
      html.dataset.headerZone = s.header.zone;
      if (meta && s.header.bg !== lastBg) {
        lastBg = s.header.bg;
        const token = /var\((--[\w-]+)\)/.exec(s.header.bg)?.[1];
        const colour = token && getComputedStyle(html).getPropertyValue(token).trim();
        if (colour) meta.content = colour;
      }
    });
    return () => {
      stop();
      html.style.removeProperty('--descent-bg');
      html.style.removeProperty('--descent-ink');
      delete html.dataset.headerZone;
      // After the next page has set its zone on <html>, put back that zone's colour.
      setTimeout(() => {
        const zone = html.dataset.zone === 'depth' ? 'depth' : 'surface';
        if (meta) meta.content = ZONE_THEME_COLOR[zone];
      });
    };
  });
</script>

{#snippet arrow()}
  <svg class="arrow" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M3 9 L9 3 M4 3 H9 V8" />
  </svg>
{/snippet}

{#snippet cue(link: WorkLink)}
  <a
    class="cue"
    href={linkHref(link)}
    target={isExternal(link) ? '_blank' : undefined}
    rel={isExternal(link) ? 'noopener' : undefined}
    data-sveltekit-reload={'go' in link ? true : undefined}
  >
    {link.label}{#if isExternal(link)}{@render arrow()}<span class="visually-hidden">
        (opens in a new tab)
      </span>{/if}
  </a>
{/snippet}

{#snippet contour(label: string)}
  <div class="contour" aria-hidden="true"><span class="num">{label}</span></div>
{/snippet}

<div class="descent" bind:this={root}>
  <Fish scroll={descent.scroll} deep={descent.deep} avoid={heroText} />
  <DepthGauge depth={descent.depth} phase={descent.phase} {maxDepth} deep={descent.deep} />

  <Hero bind:textBlock={heroText} />

  <section
    class="band section"
    id="about"
    data-band="shallow"
    data-zone="depth"
    data-contour="in"
    data-depth="20"
    data-phase="descending"
  >
    <div class="container">
      {@render contour('20 m')}
      <div class="about-grid">
        <div class="about-head">
          <h2>About</h2>
          <figure class="logbook">
            <a href={urls.dive(1)}>
              <img
                src="/logbook/first-dive-w800.webp"
                srcset="/logbook/first-dive-w800.webp 800w, /logbook/first-dive-w1600.webp 1600w"
                sizes="(max-width: 860px) 90vw, 420px"
                width="800"
                height="320"
                loading="lazy"
                alt="Part of a Dutch paper logbook page for dives 1 and 2: 26-6-05, Bussloo, 8 metres, 2 metres of visibility, a dive profile and two handwritten lines."
              />
            </a>
            <figcaption>
              My first dive outside a pool, 26 June 2005 at Bussloo. I saw not much more than sand
              and a couple of plants.
            </figcaption>
          </figure>
        </div>
        <div class="about-body">
          <p>
            My background is in fluid dynamics, with a PhD from the University of Twente. Work in
            academia was not easy to get, so I became a data scientist. The field interested me, and
            it had quite some overlap with the data processing and modelling I did for my
            experiments. It was a fantastic choice, as so much has happened since.
          </p>
          <p>
            I trained language models, learned how to get models into production and built larger
            systems around them. At TenneT, the grid operator, I started with a pipeline that
            validates documents and then worked on an AI gateway with a chat frontend. Now I am in
            an innovation team, and my biggest project is agentic AI and how to use it in a secure
            way. I built a full prototype to learn what such a system needs, but getting everyone
            aligned and arranging the governance is more work than building it.
          </p>
          <p>
            The first time I breathed underwater was in a pool at Center Parcs, 1.2 m deep. My
            parents had given my girlfriend (now my wife) and me an experience package, and we could
            choose between this, climbing and other things. I always found caves fascinating, but I
            thought diving in them was crazy. Then two friends did a cave diving course and started
            sharing their adventures, and a few years later we did the same. We blame it on "foute
            vrienden" (bad friends). By now we have also been in about 20 dry caves.
          </p>
          <p>
            I write articles and short
            <a href={blogUrls.list({ kind: 'til' })}>TIL</a> notes under
            <a href={blogUrls.list()}>Writing</a>.
          </p>
        </div>
      </div>
    </div>
  </section>

  <section
    class="band section"
    id="likes"
    data-band="mid"
    data-zone="depth"
    data-depth="30"
    data-phase="descending"
  >
    <div class="container">
      {@render contour('30 m')}
      <h2>Diving and writing</h2>
      <div class="tiles">
        <div class="tile tile-dive">
          <DivelogProvider config={divelogConfig} skipLink={false}>
            <DiveTile
              summary={data.summary}
              timeline={data.timeline}
              title={diveTile.title}
              blurb={diveTile.blurb}
            />
          </DivelogProvider>
        </div>
        <div class="tile">
          <WritingTile posts={data.writing} config={blogConfig} />
        </div>
      </div>
    </div>
  </section>

  <div
    class="band strip"
    data-band="deep"
    data-zone="depth"
    data-depth="40"
    data-phase="descending"
    aria-hidden="true"
  >
    <div class="container">{@render contour('40 m')}</div>
  </div>

  <section class="band section work" id="work" data-band="abyss" data-zone="depth">
    <div class="container">
      <i class="mark" style="top: 30%" data-depth={maxDepth} data-phase="bottom"></i>
      <i class="mark" style="top: 70%" data-depth={maxDepth} data-phase="ascending"></i>
      <h2>Things I built</h2>
      {#if lead}
        <article class="work-lead">
          <p class="work-year num">{lead.year}</p>
          <h3>{lead.title}</h3>
          <p class="work-desc">{lead.description}</p>
          <p class="work-links">
            {#each lead.links as link (link.label)}
              {@render cue(link)}
            {/each}
          </p>
        </article>
      {/if}
      <ul class="work-list">
        {#each rest as item (item.title)}
          <li class="work-item">
            <p class="work-year num">{item.year}</p>
            <div>
              <h3>{item.title}</h3>
              <p class="work-desc">{item.description}</p>
            </div>
            <p class="work-links">
              {#each item.links as link (link.label)}
                {@render cue(link)}
              {/each}
            </p>
          </li>
        {/each}
      </ul>
      <p class="cv">
        <a class="btn btn-solid" href={linkHref(cvLink)}>{cvLink.label}</a>
        {#each [linkedInLink, githubLink] as link (link.label)}
          <a
            class="btn btn-ghost"
            href={linkHref(link)}
            target="_blank"
            rel="noopener"
            data-sveltekit-reload
          >
            {link.label}{@render arrow()}<span class="visually-hidden"> (opens in a new tab) </span>
          </a>
        {/each}
      </p>
    </div>
  </section>

  <div class="rise" aria-hidden="true">
    <div class="band rung" data-band="deep" data-zone="depth">
      <div class="container">{@render contour('20 m')}</div>
      <i class="mark" style="top: 50%" data-depth="20" data-phase="ascending"></i>
    </div>
    <div class="band rung" data-band="mid" data-zone="depth">
      <div class="container">{@render contour('10 m')}</div>
      <i class="mark" style="top: 50%" data-depth="10" data-phase="ascending"></i>
    </div>
    <div class="band rung stop" data-band="shallow" data-zone="depth">
      <div class="container">{@render contour('5 m · safety stop')}</div>
      <i class="mark" style="top: 0" data-depth="5" data-phase="safety stop"></i>
      <i class="mark" style="top: 100%" data-depth="5" data-phase="ascending"></i>
    </div>
    <div class="band rung" data-band="shoal-2" data-zone="surface" data-contour="out">
      <div class="container">{@render contour('2 m')}</div>
      <i class="mark" style="top: 50%" data-depth="2" data-phase="ascending"></i>
    </div>
  </div>

  <section
    class="band section surfaced"
    id="surface"
    data-band="surface-light"
    data-zone="surface"
    data-depth="0"
    data-phase="surfaced"
    aria-label="Back at the surface"
  >
    <div class="container">
      {@render contour('0 m · surfaced')}
      {#if surfaceDays !== null && data.summary?.last_dive}
        <p class="interval">
          <span class="interval-days num">
            {surfaceDays}&nbsp;{surfaceDays === 1 ? 'day' : 'days'}
          </span>
          <span class="interval-text">
            surface interval since the last dive,
            {#if lastDiveHref}
              <a class="num" href={lastDiveHref}>{lastDiveText}</a>.
            {:else}
              <span class="num">{lastDiveText}</span>.
            {/if}
          </span>
        </p>
      {/if}
    </div>
  </section>
</div>

<style>
  .logbook {
    margin: 0 0 24px;
    max-width: 420px;
  }
  .logbook img {
    display: block;
    width: 100%;
    height: auto;
  }
  .logbook figcaption {
    margin-top: 10px;
    font-size: var(--text-label);
    color: var(--color-text-muted);
  }
  .descent {
    position: relative;
    --gauge-clear: 150px;
  }
  /* Keep content out from under the fixed gauge on the right. */
  .descent :global(.container) {
    --pad-right: max(
      var(--space-page-x),
      calc(var(--gauge-clear) - max(0px, (100vw - var(--container-max)) / 2))
    );
    padding-right: var(--pad-right);
  }

  .band {
    color: var(--color-text);
  }
  .band > :global(.container) {
    position: relative;
    z-index: 2;
  }
  .band[data-band='surface-light'] {
    background-color: var(--c-surface-light);
  }
  .band[data-band='shoal-2'] {
    background-color: var(--c-shoal-2);
  }
  .band[data-band='shallow'] {
    background-color: var(--c-shallow);
  }
  .band[data-band='mid'] {
    background-color: var(--c-mid);
  }
  .band[data-band='deep'] {
    background-color: var(--c-deep);
  }
  .band[data-band='abyss'] {
    background-color: var(--c-abyss);
  }

  .section {
    --section-pad-top: clamp(72px, 9vw, 120px);
    padding-top: var(--section-pad-top);
    padding-bottom: var(--space-section);
  }
  .section h2 {
    margin: 0 0 0.8em;
    font-size: var(--text-h2);
    font-weight: 700;
    font-stretch: var(--head-wdth);
    letter-spacing: -0.02em;
    line-height: 1.1;
  }
  .section p {
    text-wrap: pretty;
  }

  .contour {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: clamp(28px, 4vw, 48px);
    font-size: var(--text-label);
    font-weight: 500;
    color: var(--color-text-muted);
  }
  .section .contour {
    position: absolute;
    top: calc(12px - var(--section-pad-top));
    left: var(--space-page-x);
    right: var(--pad-right);
    margin: 0;
  }
  .contour::after {
    content: '';
    flex: 1;
    height: var(--rule-hair);
    background: currentColor;
    opacity: 0.45;
  }
  .strip .contour,
  .rung .contour {
    margin: 0;
    height: 100%;
  }
  .strip {
    position: relative;
    height: 48px;
  }
  .rung {
    position: relative;
    height: 32px;
  }
  .strip > .container,
  .rung > .container {
    height: 100%;
  }
  .rung.stop {
    height: 56px;
  }
  .mark {
    position: absolute;
    left: 0;
    width: 0;
    height: 0;
  }

  .about-grid {
    display: grid;
    gap: 40px;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    align-items: start;
  }
  .about-body {
    font-size: var(--text-base);
    line-height: 1.65;
    max-width: 62ch;
  }
  .about-body > :first-child {
    margin-top: 0;
  }
  .about-body > :last-child {
    margin-bottom: 0;
  }

  .tiles {
    display: grid;
    gap: 16px;
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  }
  .tile {
    padding: 22px 24px;
    display: flex;
    flex-direction: column;
    background: var(--color-bg-elevated);
    border: var(--rule-hair) solid var(--color-border-strong);
    border-radius: var(--radius);
  }

  .work {
    position: relative;
    padding-bottom: clamp(48px, 6vw, 72px);
  }
  .work-lead {
    margin: 0 0 clamp(32px, 4vw, 48px);
  }
  .work-lead h3 {
    margin: 4px 0 12px;
    font-size: var(--text-h1);
    font-stretch: var(--head-wdth);
    letter-spacing: -0.025em;
    line-height: 1.02;
  }
  .work-lead .work-desc {
    margin: 0 0 16px;
    font-size: var(--text-base);
    line-height: 1.65;
    color: var(--color-text);
  }
  .work-list {
    margin: 0;
    padding: 0;
    list-style: none;
    border-top: var(--rule-ink) solid var(--color-text);
  }
  .work-item {
    display: grid;
    grid-template-columns: 7.5em minmax(0, 1fr) auto;
    gap: 4px 24px;
    align-items: baseline;
    padding: 16px 0;
    border-bottom: var(--rule-hair) solid var(--color-border-strong);
  }
  .work-item h3 {
    margin: 0 0 4px;
    font-size: var(--text-lede);
  }
  .work-year {
    margin: 0;
    font-size: var(--text-label);
    color: var(--color-text-muted);
  }
  .work-desc {
    margin: 0;
    font-size: var(--text-sm);
    line-height: 1.6;
    color: var(--color-text-muted);
    max-width: 62ch;
  }
  .work-links {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 20px;
    margin: 0;
  }
  .cue {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: var(--text-sm);
    font-weight: 500;
    color: var(--color-link);
    text-decoration: underline;
    text-decoration-thickness: var(--rule-hair);
    text-underline-offset: 3px;
  }
  .cue:hover {
    color: var(--color-link-hover);
    text-decoration-thickness: var(--rule-mark);
  }
  .arrow {
    width: 12px;
    height: 12px;
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
  }
  .cv {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin: 28px 0 0;
  }

  .surfaced {
    --section-pad-top: 72px;
    padding-bottom: 72px;
  }
  .interval {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 20px;
    margin: 0;
  }
  .interval-days {
    font-size: var(--text-h1);
    font-weight: 600;
    line-height: 1;
    color: var(--color-text);
  }
  .interval-text {
    max-width: 52ch;
    font-size: var(--text-base);
    color: var(--color-text-muted);
  }
  .interval-text .num {
    white-space: nowrap;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  @media (max-width: 1023px) {
    .descent {
      --gauge-clear: 28px;
    }
  }
  @media (max-width: 880px) {
    .about-grid {
      grid-template-columns: 1fr;
      gap: 0;
    }
    .tiles {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 620px) {
    .work-item {
      grid-template-columns: 1fr;
    }
  }
</style>
