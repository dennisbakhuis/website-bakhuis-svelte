<script lang="ts">
  import { onMount } from 'svelte';
  import { afterNavigate, beforeNavigate, onNavigate } from '$app/navigation';
  import { reducedMotion } from '@divelog/kit';
  import Entry from '#lib/components/cv/Entry.svelte';
  import Papers from '#lib/components/cv/Papers.svelte';
  import TimeStrip from '#lib/components/cv/TimeStrip.svelte';
  import { anchorAt, shiftTo, type CvAnchor } from '#lib/cv-anchor.js';
  import {
    CV_VIEWS,
    cvHref,
    cvInterests,
    cvLanguages,
    cvPapers,
    cvProfile,
    cvSections,
    cvViewLabel,
    entriesIn,
    isFirstAuthor,
    skillsIn,
  } from '#lib/cv.js';
  import { goHref } from '#lib/go-targets.js';
  import { site } from '#lib/site.js';

  let { data } = $props();

  const view = $derived(data.view);
  const firstAuthored = cvPapers.filter(isFirstAuthor).length;

  let root = $state<HTMLElement>();
  let bar = $state<HTMLElement>();
  let canPrint = $state(false);
  let anchor: CvAnchor | null = null;

  onMount(() => {
    canPrint = true;
  });

  type Move = { from: { url: URL } | null; to: { url: URL | null } | null; type: string };
  const isSwitch = ({ from, to }: Move) =>
    from?.url.pathname === '/cv' && to?.url?.pathname === '/cv';

  beforeNavigate((navigation) => {
    anchor = null;
    if (!root || !bar || !isSwitch(navigation)) return;
    // A link to a section goes there, and coming back from one the router restores the scroll.
    const leavesSection = navigation.type === 'popstate' && navigation.from?.url.hash;
    if (navigation.to?.url?.hash || leavesSection) return;
    anchor = anchorAt(root, bar.getBoundingClientRect().bottom + 40);
  });

  afterNavigate(() => {
    if (root && anchor) window.scrollBy({ top: shiftTo(root, anchor), behavior: 'instant' });
    anchor = null;
  });

  const travellers = () => [...(root?.querySelectorAll<HTMLElement>('[data-travels]') ?? [])];

  function inWindow(element: HTMLElement): boolean {
    const { top, bottom } = element.getBoundingClientRect();
    return bottom > 0 && top < window.innerHeight;
  }

  // What was on the screen travels to its new place while its words change; the rest fades. Only
  // that: with every entry on the move, a dozen of them would cross the window at once. Without
  // the browser's view transitions, or with reduced motion, the other version is simply there.
  onNavigate((navigation) => {
    if (!isSwitch(navigation) || !document.startViewTransition || reducedMotion()) return;
    const seen = new Set(
      travellers()
        .filter(inWindow)
        .map((element) => element.dataset.travels),
    );
    const name = (names: Set<string | undefined>) => {
      for (const element of travellers()) {
        const { travels = '' } = element.dataset;
        element.style.viewTransitionName = names.has(travels) ? travels : '';
      }
    };
    name(seen);
    return new Promise((resolve) => {
      const transition = document.startViewTransition(async () => {
        resolve();
        await navigation.complete;
        name(seen);
      });
      void transition.finished.finally(() => name(new Set()));
    });
  });
</script>

<article class="cv container" bind:this={root}>
  <header class="head">
    <h1>{site.name}</h1>
    <p class="screen-only lede">The same years, told for two kinds of readers.</p>
    <p class="print-only">
      <a href="https://dennisbakhuis.nl{cvHref(view)}">dennisbakhuis.nl{cvHref(view)}</a>
      <a href={site.social.linkedin}>{site.social.linkedin.replace('https://', '')}</a>
      <a href={site.social.github}>{site.social.github.replace('https://', '')}</a>
    </p>
  </header>

  <div class="bar" bind:this={bar}>
    <nav aria-label="Version of this CV">
      {#each CV_VIEWS as option (option)}
        <a
          href={cvHref(option)}
          aria-current={option === view ? 'page' : undefined}
          data-sveltekit-reset="false"
        >
          {cvViewLabel[option]}{#if option === view}<span class="here" aria-hidden="true"
            ></span>{/if}
        </a>
      {/each}
    </nav>
    <button
      class={['btn btn-ghost print', { ready: canPrint }]}
      type="button"
      aria-label="Print or save as PDF"
      onclick={() => window.print()}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M4.5 6V2h7v4M4.5 12H2V6h12v6h-2.5M4.5 9.5h7V14h-7z" />
      </svg>
      <span class="long">Print or save as PDF</span><span class="brief">PDF</span>
    </button>
  </div>

  <div class="profile">
    {#each cvProfile[view] as paragraph (paragraph)}
      <p>{paragraph}</p>
    {/each}
  </div>

  <TimeStrip {view} />

  {#each cvSections[view] as section (section.id)}
    <section
      id={section.id}
      data-section={section.id}
      data-anchor={['skills', 'publications', 'languages', 'interests'].includes(section.id)
        ? `section-${section.id}`
        : undefined}
      aria-labelledby="{section.id}-title"
    >
      <h2 id="{section.id}-title" data-travels="cv-head-{section.id}">
        {section.title}
      </h2>
      <div class="content">
        {#if section.intro}<p class="intro">{section.intro}</p>{/if}
        {#if section.id === 'skills'}
          <dl class="skills">
            {#each skillsIn(view) as group (group.title)}
              <div>
                <dt>{group.title}</dt>
                <dd>
                  {#each group.names as name (name)}<span class="tag">{name}</span>{/each}
                </dd>
              </div>
            {/each}
          </dl>
        {:else if section.id === 'publications'}
          <div>
            {#if view === 'academia'}
              <Papers />
            {:else}
              <p class="plain">
                {cvPapers.length} papers in scientific journals, {firstAuthored} of them as first author,
                Nature Physics and Physical Review Letters among the journals.
                <a
                  href="{cvHref('academia')}#publications"
                  data-print="dennisbakhuis.nl{cvHref('academia')}"
                >
                  All papers are in the academic version
                </a>.
              </p>
            {/if}
          </div>
        {:else if section.id === 'languages'}
          <dl class="languages">
            {#each cvLanguages as language (language.name)}
              <div>
                <dt>{language.name}</dt>
                <dd>{language.level}</dd>
              </div>
            {/each}
          </dl>
        {:else if section.id === 'interests'}
          <p class="plain">{cvInterests}</p>
        {:else}
          <ul class="entries">
            {#each entriesIn(view, section.id) as entry (entry.id)}
              <Entry {entry} />
            {/each}
          </ul>
        {/if}
      </div>
    </section>
  {/each}

  <p class="reach">
    <a class="btn btn-solid" href="/contact">Get in touch</a>
    <a class="btn btn-ghost" href={goHref('linkedin', 'cv')} data-sveltekit-reload>LinkedIn</a>
  </p>
</article>

<style>
  .cv {
    padding-top: 56px;
    padding-bottom: var(--space-section);
    overflow-anchor: none;
  }
  /* Room for the header and the switch above whatever is scrolled to or focused. */
  :global(html:has(.cv)) {
    scroll-padding-top: calc(var(--header-h) + 92px);
  }
  h1 {
    margin: 0;
    font-size: var(--text-h1);
    letter-spacing: -0.025em;
    line-height: 1.02;
  }
  .lede {
    margin: 14px 0 0;
    font-size: var(--text-lede);
    line-height: 1.4;
    color: var(--color-text-muted);
  }
  .print-only {
    display: none;
  }

  .bar {
    position: sticky;
    top: var(--header-h);
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin: 20px calc(-1 * var(--space-page-x)) 0;
    padding: 12px var(--space-page-x);
    background: var(--color-bg);
    view-transition-name: cv-bar;
  }
  /* The bar sticks inside the scroll padding, so focus in it must not scroll the page. */
  .bar :is(a, button) {
    scroll-margin-top: calc(-1 * var(--header-h) - 92px);
  }
  .bar nav {
    display: flex;
    border: var(--rule-ink) solid var(--color-text);
    border-radius: var(--radius);
    background: var(--color-bg-elevated);
  }
  .bar nav a {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 132px;
    min-height: 46px;
    padding: 0 20px;
    font-family: var(--font-display);
    font-stretch: var(--ui-wdth);
    font-weight: 600;
    font-size: 17px;
    text-decoration: none;
  }
  .bar nav a + a {
    border-left: var(--rule-hair) solid var(--color-border-strong);
  }
  .bar nav a:hover {
    text-decoration: underline;
  }
  .bar nav a[aria-current] {
    color: var(--color-text);
    text-decoration: none;
  }
  .here {
    position: absolute;
    inset: auto 0 0;
    height: 4px;
    background: var(--color-accent2);
    view-transition-name: cv-here;
  }
  .print {
    visibility: hidden;
    font-size: var(--text-sm);
  }
  .print.ready {
    visibility: visible;
  }
  .print svg {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
  }
  .brief {
    display: none;
  }

  .profile {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 40px;
    margin-top: 24px;
    font-size: 19px;
    line-height: 1.55;
    view-transition-name: cv-profile;
  }
  .profile p {
    margin: 0;
    max-width: 52ch;
  }

  section {
    display: grid;
    grid-template-columns: minmax(0, 3fr) minmax(0, 9fr);
    gap: 0 32px;
    margin-top: clamp(44px, 5vw, 68px);
    padding-top: 20px;
    border-top: var(--rule-ink) solid var(--color-text);
  }
  h2 {
    margin: 0;
    font-size: 30px;
    line-height: 1.1;
  }
  .entries {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  /* The section's own rule stands above the first entry. */
  .entries > :global(.entry:first-child) {
    padding-top: 2px;
    border-top: 0;
  }
  .plain,
  .intro {
    max-width: 66ch;
    margin: 0;
    line-height: 1.6;
  }
  .intro {
    margin-bottom: 28px;
  }
  .intro + .entries > :global(.entry:first-child) {
    padding-top: 24px;
    border-top: var(--rule-hair) solid var(--color-border-strong);
  }
  dl {
    margin: 0;
  }
  .skills > div,
  .languages > div {
    display: grid;
    grid-template-columns: 230px minmax(0, 1fr);
    gap: 2px 24px;
    padding: 14px 0;
    border-top: var(--rule-hair) solid var(--color-border-strong);
  }
  .languages > div {
    padding: 10px 0;
  }
  .skills > div:first-child,
  .languages > div:first-child {
    padding-top: 4px;
    border-top: 0;
  }
  dt {
    font-weight: 600;
    line-height: 1.5;
  }
  dd {
    margin: 0;
    line-height: 1.5;
  }
  .skills dd {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 6px;
  }
  .skills .tag {
    font-size: 16px;
    color: var(--color-text);
  }
  .reach {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin: 56px 0 0;
  }

  /* The switch: the old words leave before the new ones come, so they are never read through
     each other, and what travels is opaque like a slip of paper. */
  :global(html:has(.cv) .site-header) {
    view-transition-name: site-header;
  }
  :global(html:has(.cv)::view-transition-group(*)) {
    animation-duration: 0.5s;
    animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    background: var(--color-bg);
  }
  :global(html:has(.cv)::view-transition-old(*)),
  :global(html:has(.cv)::view-transition-new(*)) {
    height: 100%;
    mix-blend-mode: normal;
    object-fit: none;
    object-position: 0 0;
    overflow: clip;
  }
  :global(html:has(.cv)::view-transition-old(*)) {
    animation-duration: 0.14s;
  }
  :global(html:has(.cv)::view-transition-new(*)) {
    animation-duration: 0.3s;
    animation-delay: 0.12s;
    animation-fill-mode: both;
  }
  /* These do not change their words, so they do not blink either. */
  :global(html:has(.cv)::view-transition-old(site-header)),
  :global(html:has(.cv)::view-transition-old(cv-bar)),
  :global(html:has(.cv)::view-transition-old(cv-here)) {
    animation: none;
    opacity: 0;
  }
  :global(html:has(.cv)::view-transition-new(site-header)),
  :global(html:has(.cv)::view-transition-new(cv-bar)),
  :global(html:has(.cv)::view-transition-new(cv-here)) {
    animation: none;
  }

  /* The site cuts transitions to one frame here, which is still a frame of the old layout: the
     place to scroll back to has to be measured in the new one. */
  @media (prefers-reduced-motion: reduce) {
    .cv :global(*) {
      transition-property: none !important;
    }
  }

  @media screen and (max-width: 720px) {
    .cv {
      padding-top: 32px;
    }
    .bar {
      margin-top: 12px;
    }
    .bar nav {
      flex: 1;
    }
    .bar nav a {
      flex: 1;
      min-width: 0;
      padding: 0 8px;
      font-size: 16px;
    }
    .print {
      padding: 0 12px;
      min-height: 49px;
    }
    .long {
      display: none;
    }
    .brief {
      display: inline;
    }
    .profile {
      display: block;
      margin-top: 12px;
      font-size: var(--text-base);
    }
    .profile p + p {
      margin-top: 12px;
    }
    section {
      display: block;
    }
    h2 {
      margin-bottom: 18px;
      font-size: 28px;
    }
    .skills > div,
    .languages > div {
      grid-template-columns: 1fr;
    }
  }

  @media print {
    :global(html:has(.cv) :is(.site-header, .site-footer, .skip-link)),
    .bar,
    .reach,
    .screen-only {
      display: none !important;
    }
    :global(html:has(.cv)),
    :global(html:has(.cv) :is(body, main)) {
      display: block;
      min-height: 0;
      padding: 0 !important;
      background: #fff;
      font-size: 9pt;
    }
    .cv {
      max-width: none;
      padding: 0;
    }
    .cv :global(a) {
      color: var(--color-text);
      text-decoration-color: var(--color-border-control);
    }
    .plain a[data-print]::after {
      content: ' (' attr(data-print) ')';
    }
    h1 {
      font-size: 24pt;
    }
    .print-only {
      display: flex;
      flex-wrap: wrap;
      gap: 0 6mm;
      margin: 1.5mm 0 0;
      font-size: 9pt;
    }
    .profile {
      display: block;
      margin-top: 4mm;
      font-size: 9.5pt;
      line-height: 1.45;
    }
    .profile p {
      max-width: none;
    }
    .profile p + p {
      margin-top: 1mm;
    }
    section {
      display: block;
      margin-top: 3.6mm;
      padding-top: 1.6mm;
    }
    h2 {
      margin-bottom: 1.5mm;
      font-size: 13pt;
      break-after: avoid;
    }
    .plain,
    .intro {
      max-width: none;
      font-size: 9pt;
      line-height: 1.4;
    }
    .intro {
      margin-bottom: 1.5mm;
    }
    .intro + .entries > :global(.entry:first-child) {
      padding-top: 1.5mm;
    }
    .skills > div,
    .languages > div,
    .skills > div:first-child,
    .languages > div:first-child {
      grid-template-columns: 46mm minmax(0, 1fr);
      gap: 3mm;
      padding: 0.5mm 0;
      break-inside: avoid;
      border: 0;
    }
    dt,
    dd {
      font-size: 9pt;
      line-height: 1.4;
    }
    .skills .tag {
      font-size: 9.5pt;
    }
    @page {
      size: A4;
      margin: 12mm 16mm 11mm;
    }
  }
</style>
