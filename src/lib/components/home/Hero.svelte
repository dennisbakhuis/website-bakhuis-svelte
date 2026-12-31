<script lang="ts">
  import { onMount } from 'svelte';
  import { site, soundings } from '#lib/site.js';
  import { reducedMotion } from '@divelog/kit';
  import { urls } from '#lib/divelog-config.js';

  let { textBlock = $bindable() }: { textBlock?: HTMLElement } = $props();

  const words = site.name.split(' ').map((word) => word.split(''));
  let heroEl = $state<HTMLElement>();

  /** Where the soundings sit on the shoal, as left / bottom percentages; `wide` ones hide on phones. */
  const SOUNDING_SPOTS = [
    { left: 9, bottom: 50.9 },
    { left: 27, bottom: 53.6, wide: true },
    { left: 47, bottom: 23.6 },
    { left: 63, bottom: 25.5 },
    { left: 86, bottom: 52.7, wide: true },
    { left: 18, bottom: 1.8 },
    { left: 57, bottom: 25.5, wide: true },
    { left: 46, bottom: 1.8 },
  ];
  const placed = soundings.map((s, i) => {
    const [whole, decimal] = s.depth.toFixed(1).split('.');
    return { ...s, ...SOUNDING_SPOTS[i % SOUNDING_SPOTS.length], whole, decimal };
  });

  /** The text has settled in its final place: the fish school measures it again. */
  function announceIntroEnd() {
    window.dispatchEvent(new CustomEvent('hero-intro-end'));
  }

  onMount(() => {
    if (!reducedMotion() && heroEl && !sessionStorage.getItem('intro-played')) {
      sessionStorage.setItem('intro-played', '1');
      const targets = heroEl.querySelectorAll<HTMLElement>('.letter');
      const rest = heroEl.querySelectorAll<HTMLElement>('[data-hero]');
      targets.forEach((el) => (el.style.opacity = '0'));
      rest.forEach((el) => (el.style.opacity = '0'));
      void import('animejs').then(({ animate, stagger }) => {
        animate(targets, {
          opacity: [0, 1],
          translateY: [28, 0],
          duration: 900,
          delay: stagger(38, { start: 150 }),
          ease: 'outExpo',
          onComplete: announceIntroEnd,
        });
        animate(rest, {
          opacity: [0, 1],
          translateY: [12, 0],
          duration: 800,
          delay: stagger(120, { start: 700 }),
          ease: 'outCubic',
          onComplete: announceIntroEnd,
        });
      });
    }
  });
</script>

<section
  class="hero"
  data-band="surface-light"
  data-zone="surface"
  data-depth="0"
  data-phase="surface"
  bind:this={heroEl}
>
  <div class="hero-inner container">
    <div class="hero-text" bind:this={textBlock}>
      <h1 class="hero-name" aria-label={site.name}>
        {#each words as word, w (w)}
          <span class="word" aria-hidden="true">
            {#each word as letter, i (i)}
              <span class="letter">{letter}</span>
            {/each}
          </span>
        {/each}
      </h1>

      <p class="hero-lede" data-hero>
        <span class="role">{site.role} at {site.employer}.</span>
        {site.intro}
      </p>

      <div class="cta" data-hero>
        <a class="btn btn-solid" href="#work">Things I built</a>
        <a class="btn btn-ghost" href={urls.log()}>Dive log</a>
      </div>

      <p class="hero-meta" data-hero>
        <span class="meta-line">
          {site.location}
          <span class="num">{site.coordinates}</span>
        </span>
        <span class="meta-line">
          Project work goes through
          <a href={site.projects.href} target="_blank" rel="noopener">
            {site.projects.name}<span class="visually-hidden"> (opens in a new tab)</span>
          </a>.
        </span>
      </p>
    </div>
  </div>

  <div class="shoal" aria-hidden="true">
    <svg viewBox="0 0 1440 220" preserveAspectRatio="none">
      <path class="c2" d="M0 60 C 240 40 470 92 760 66 S 1210 34 1440 58 L1440 220 L0 220Z" />
      <path class="c5" d="M0 128 C 300 112 560 150 880 124 S 1290 104 1440 120 L1440 220 L0 220Z" />
      <path
        class="c10"
        d="M0 192 C 320 178 640 208 960 186 S 1320 172 1440 178 L1440 220 L0 220Z"
      />
      <path class="line" d="M0 60 C 240 40 470 92 760 66 S 1210 34 1440 58" />
      <path class="line" d="M0 128 C 300 112 560 150 880 124 S 1290 104 1440 120" />
      <path class="line" d="M0 192 C 320 178 640 208 960 186 S 1320 172 1440 178" />
    </svg>
    <span class="contour num" style="left: 36%; bottom: 68.2%">2</span>
    <span class="contour num" style="left: 74%; bottom: 41.8%">5</span>
    <span class="contour num" style="left: 40%; bottom: 10.9%">10</span>
    {#each placed as s (s.site)}
      <span
        class={['sounding num', { wide: s.wide }]}
        style="left: {s.left}%; bottom: {s.bottom}%"
        title={s.site}
      >
        {s.whole}{#if s.decimal !== '0'}<sub>{s.decimal}</sub>{/if}
      </span>
    {/each}
    <i class="mark" style="top: 0" data-depth="0" data-phase="descending"></i>
    <i class="mark" style="top: 27.3%" data-depth="2" data-phase="descending"></i>
    <i class="mark" style="top: 58.2%" data-depth="5" data-phase="descending"></i>
    <i class="mark" style="top: 87.3%" data-depth="10" data-phase="descending"></i>
  </div>
</section>

<style>
  .hero {
    position: relative;
    min-height: 100svh;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding-top: var(--header-h);
    background-color: var(--c-surface-light);
    color: var(--color-text);
    --shoal-h: 220px;
  }
  .hero::before {
    content: '';
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(to right, var(--color-border) var(--rule-hair), transparent var(--rule-hair)),
      linear-gradient(to bottom, var(--color-border) var(--rule-hair), transparent var(--rule-hair));
    background-size: var(--graticule) var(--graticule);
    opacity: 0.55;
    pointer-events: none;
  }
  .hero-inner {
    position: relative;
    z-index: 2;
    padding-top: 32px;
    padding-bottom: calc(var(--shoal-h) + 24px);
  }
  .hero-text {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: clamp(20px, 2.6vw, 28px);
    max-width: 640px;
  }
  .hero-name {
    margin: 0 0 4px;
    font-size: var(--text-display);
    font-weight: 700;
    font-stretch: var(--display-wdth);
    letter-spacing: -0.03em;
    line-height: 0.92;
    display: flex;
    flex-wrap: wrap;
    column-gap: 0.24em;
  }
  .word {
    display: inline-flex;
    white-space: nowrap;
  }
  .letter {
    display: inline-block;
  }
  .hero-lede {
    margin: 0;
    max-width: 38ch;
    font-size: var(--text-lede);
    line-height: 1.4;
    color: var(--color-text-muted);
    text-wrap: balance;
  }
  .role {
    display: block;
    color: var(--color-text);
  }
  .cta {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }
  .hero-meta {
    margin: 0;
    font-size: var(--text-sm);
    color: var(--color-text-faint);
    text-wrap: pretty;
  }
  .hero-meta .num {
    font-size: 1.02em;
  }
  .meta-line {
    display: block;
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

  .shoal {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: var(--shoal-h);
  }
  .shoal svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  .shoal .c2 {
    fill: var(--c-shoal);
  }
  .shoal .c5 {
    fill: var(--c-shoal-2);
  }
  .shoal .c10 {
    fill: var(--c-shoal-3);
  }
  .shoal .line {
    fill: none;
    stroke: var(--color-accent);
    stroke-width: var(--rule-hair);
    vector-effect: non-scaling-stroke;
  }
  .contour,
  .sounding {
    position: absolute;
    line-height: 1;
    font-weight: 500;
  }
  .contour {
    padding: 1px 6px;
    font-size: var(--text-label);
    color: var(--color-accent);
    background: var(--c-shoal);
  }
  .sounding {
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }
  .sounding sub {
    font-size: var(--text-micro);
    vertical-align: -2px;
  }
  .mark {
    position: absolute;
    left: 0;
    width: 0;
    height: 0;
  }

  @media (max-width: 720px) {
    .hero {
      --shoal-h: 180px;
    }
    .sounding.wide {
      display: none;
    }
  }
</style>
