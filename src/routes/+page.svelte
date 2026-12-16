<script lang="ts">
  import { onMount } from 'svelte';
  import { skills, work, likes, tinkering, cvLink, type WorkLink } from '$lib/site';
  import { goHref } from '$lib/go-targets';
  import { startDescent, type DescentState } from '$lib/anim/descent';
  import { ZONE_THEME_COLOR } from '$lib/zone';
  import { DivelogProvider } from '@divelog/kit';
  import { formatDate, latestMatches } from '@divelog/kit/core';
  import { DiveTile } from '@divelog/kit/widgets';
  import Hero from '$lib/components/home/Hero.svelte';
  import DepthGauge from '$lib/components/home/DepthGauge.svelte';
  import Bubbles from '$lib/components/home/Bubbles.svelte';
  import Fish from '$lib/components/home/Fish.svelte';
  import { divelogConfig, diveTile, urls } from '$lib/divelog-config';
  import { WritingTile } from '@blog/kit/widgets';
  import { blogConfig, blogUrls } from '$lib/blog-config';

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
  const tinker = likes.find((l) => l.id === 'tinkering');
  const ordered = [...work.filter((w) => w.featured), ...work.filter((w) => !w.featured)];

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
  const middleZone = $derived<'surface' | 'depth'>(
    typeof window !== 'undefined' &&
      descent.deep.top <= window.innerHeight / 2 &&
      descent.deep.bottom > window.innerHeight / 2
      ? 'depth'
      : 'surface',
  );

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
    >{link.label}{#if isExternal(link)}{@render arrow()}<span class="visually-hidden">
        (opens in a new tab)</span
      >{/if}</a
  >
{/snippet}

{#snippet contour(label: string)}
  <div class="contour" aria-hidden="true"><span class="num">{label}</span></div>
{/snippet}

<div class="descent" bind:this={root}>
  <Bubbles
    depth={descent.depth}
    {maxDepth}
    zone={middleZone}
    surfaced={descent.phase === 'surfaced'}
  />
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
        <h2>From physics PhD to making data useful</h2>
        <div class="about-body">
          <p>
            I'm a data scientist and engineer at TenneT, the Dutch–German grid operator, with a PhD
            in experimental physics from the University of Twente: turbulence, bubbles and a lot of
            laser light. That is where the habit of measuring things properly comes from.
          </p>
          <p>
            Fifteen-plus years of Python later, I build end-to-end machine-learning systems: the
            model, the pipeline around it, and the boring parts that make it survive contact with
            production. Lately that means LLMs, and Rust when Python is too slow.
          </p>
          <p>
            I write it down under <a href={blogUrls.list()}>Writing</a>, in longer articles and
            short <a href={blogUrls.list({ kind: 'til' })}>TIL</a> notes, and I spend as much time as
            I can underwater.
          </p>
          <p class="skills">
            <span class="visually-hidden">Skills:</span>
            {#each skills as skill (skill)}
              <span class="tag">{skill}</span>
            {/each}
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
      <h2>The bit that isn't on LinkedIn</h2>
      <div class="bento">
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
        {#if tinker}
          <div class="tile tile-tinker">
            <h3 class="tile-title">{tinker.title}</h3>
            <dl class="tinker">
              {#each tinkering as item (item.title)}
                <div>
                  <dt>{item.title}</dt>
                  <dd>
                    {item.text}
                    {#if item.link}{@render cue(item.link)}{/if}
                  </dd>
                </div>
              {/each}
            </dl>
          </div>
        {/if}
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
      <div class="work-head">
        <h2>Selected things I've built</h2>
        <p class="deepest">Deepest sounding <span class="num">{maxDepth.toFixed(1)} m</span></p>
      </div>
      <div class="work-grid">
        {#each ordered as item (item.title)}
          <article class="card work-card" class:featured={item.featured}>
            <p class="work-year num">{item.year}</p>
            <h3>{item.title}</h3>
            <p class="work-desc">{item.description}</p>
            <p class="work-tags">
              {#each item.tags as tag (tag)}
                <span class="tag">{tag}</span>
              {/each}
            </p>
            <p class="work-links">
              {#each item.links as link (link.label)}
                {@render cue(link)}
              {/each}
            </p>
          </article>
        {/each}
      </div>
      <p class="cv">
        <a
          class="btn btn-ghost"
          href={linkHref(cvLink)}
          target="_blank"
          rel="noopener"
          data-sveltekit-reload>{cvLink.label}{@render arrow()}</a
        >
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
    class="band section surface-interval"
    id="contact"
    data-band="surface-light"
    data-zone="surface"
    data-depth="0"
    data-phase="surfaced"
  >
    <div class="container">
      <h2>Surface interval</h2>
      <p class="interval-text">
        Interesting problem, a talk, a dive trip? I'm open to new projects, and the contact form
        reaches my inbox directly.
      </p>
      <div class="cta-row">
        <a class="btn btn-solid" href="/contact">Send a message</a>
        <a class="btn btn-ghost" href={goHref('linkedin', 'home-cta')} data-sveltekit-reload
          >LinkedIn</a
        >
      </div>
      {#if data.summary?.last_dive}
        <p class="last-dive">
          Last dive
          {#if lastDiveHref}
            <a class="num" href={lastDiveHref}>{lastDiveText}</a>.
          {:else}
            <span class="num">{lastDiveText}</span>.
          {/if}
          {#if surfaceDays !== null}
            Surface interval so far: <span class="num"
              >{surfaceDays} {surfaceDays === 1 ? 'day' : 'days'}</span
            >.
          {/if}
        </p>
      {/if}
    </div>
  </section>
</div>

<style>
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
    margin: 0 0 0.5em;
    font-size: var(--text-h1);
    font-weight: 700;
    font-stretch: var(--head-wdth);
    letter-spacing: -0.025em;
    line-height: 1.02;
    max-width: 18ch;
    text-wrap: balance;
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
  .strip,
  .rung {
    position: relative;
    height: 48px;
  }
  .strip > .container,
  .rung > .container {
    height: 100%;
  }
  .rung.stop {
    height: 96px;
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
  .skills {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 6px;
    margin: 24px 0 0;
  }

  .bento {
    display: grid;
    gap: 16px;
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
  .tile {
    grid-column: span 2;
    min-height: 200px;
    padding: 22px 24px;
    display: flex;
    flex-direction: column;
    background: var(--color-bg-elevated);
    border: var(--rule-hair) solid var(--color-border-strong);
    border-radius: var(--radius);
  }
  .tile-dive {
    grid-column: span 4;
    grid-row: span 2;
  }
  .tile-title {
    margin: 0 0 12px;
    font-size: 22px;
  }
  .tinker {
    margin: 0;
    display: grid;
    gap: 14px;
  }
  .tinker dt {
    font-weight: 600;
    font-size: var(--text-sm);
  }
  .tinker dd {
    margin: 2px 0 0;
    font-size: var(--text-sm);
    line-height: 1.5;
    color: var(--color-text-muted);
    text-wrap: pretty;
  }
  .tinker .cue {
    margin-left: 4px;
  }

  .work {
    position: relative;
  }
  .work-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px 32px;
  }
  .deepest {
    margin: 0 0 1.5em;
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }
  .deepest .num {
    color: var(--color-text);
    font-size: 1.1em;
  }
  .work-grid {
    display: grid;
    gap: 16px;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .work-card {
    display: flex;
    flex-direction: column;
    padding: 22px 24px;
  }
  .work-card.featured {
    grid-column: span 2;
  }
  .work-card h3 {
    margin: 4px 0 10px;
    font-size: var(--text-h3);
  }
  .work-year {
    margin: 0;
    font-size: var(--text-label);
    color: var(--color-text-muted);
  }
  .work-desc {
    margin: 0 0 14px;
    font-size: var(--text-sm);
    line-height: 1.6;
    color: var(--color-text-muted);
    max-width: 62ch;
  }
  .work-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 6px;
    margin: 0 0 18px;
  }
  .work-links {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 20px;
    margin: auto 0 0;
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
    margin: 28px 0 0;
  }

  .surface-interval {
    padding-top: var(--space-section);
    padding-bottom: calc(var(--space-section) + 24px);
  }
  .surface-interval h2 {
    font-size: var(--text-section);
    line-height: 1;
  }
  .interval-text {
    max-width: 48ch;
    font-size: var(--text-lede);
    line-height: 1.4;
    color: var(--color-text-muted);
  }
  .cta-row {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin: 28px 0;
  }
  .last-dive {
    margin: 0;
    font-size: var(--text-sm);
    color: var(--color-text-muted);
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
    .work-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (max-width: 880px) {
    .about-grid {
      grid-template-columns: 1fr;
      gap: 8px;
    }
    .bento {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .tile,
    .tile-dive {
      grid-column: span 2;
      grid-row: auto;
    }
  }
  @media (max-width: 620px) {
    .work-grid {
      grid-template-columns: 1fr;
    }
    .work-card.featured {
      grid-column: auto;
    }
  }
</style>
