<script lang="ts">
  import { onMount } from 'svelte';
  import { afterNavigate, beforeNavigate } from '$app/navigation';
  import Entry from '#lib/components/cv/Entry.svelte';
  import Papers from '#lib/components/cv/Papers.svelte';
  import { anchorAt, shiftTo, type CvAnchor } from '#lib/cv-anchor.js';
  import {
    CV_MODES,
    cvHref,
    cvInterests,
    cvLanguages,
    cvModeLabel,
    cvPapers,
    cvProfile,
    cvReaderLabel,
    cvRole,
    isFirstAuthor,
    sectionsOf,
    skillsIn,
    viewsOf,
  } from '#lib/cv.js';
  import { goHref } from '#lib/go-targets.js';
  import { site } from '#lib/site.js';

  let { data } = $props();

  const mode = $derived(data.mode);
  const views = $derived(viewsOf(mode));
  const pair = $derived(views.length > 1);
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
    anchor = anchorAt(root, bar.getBoundingClientRect().bottom + 40, 200);
  });

  afterNavigate(() => {
    if (root && anchor) window.scrollBy({ top: shiftTo(root, anchor), behavior: 'instant' });
    anchor = null;
  });
</script>

<article class="cv container" bind:this={root}>
  <div class="sheet">
    <header class="head">
      <h1>{site.name}</h1>
      <p class="print-only">
        <a href="https://dennisbakhuis.nl{cvHref(mode)}">dennisbakhuis.nl{cvHref(mode)}</a>
        <a href={site.social.linkedin}>{site.social.linkedin.replace('https://', '')}</a>
        <a href={site.social.github}>{site.social.github.replace('https://', '')}</a>
      </p>
    </header>

    <div class="bar" bind:this={bar}>
      <div class="controls">
        <nav aria-label="Version of this CV">
          {#each CV_MODES as option (option)}
            <a
              href={cvHref(option)}
              aria-current={option === mode ? 'page' : undefined}
              data-sveltekit-reset="false"
            >
              {cvModeLabel[option]}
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
          PDF
        </button>
      </div>
      {#if pair}
        <p class="heads" aria-hidden="true">
          {#each views as view (view)}<span>{cvReaderLabel[view]}</span>{/each}
        </p>
      {/if}
    </div>

    <div class={['tellings', 'about', { pair }]}>
      {#each views as view (view)}
        <div class="side">
          {#if pair}<p class="who">{cvReaderLabel[view]}</p>{/if}
          <p class="role">{cvRole[view]}</p>
          {#each cvProfile[view] as paragraph (paragraph)}
            <p class="profile">{paragraph}</p>
          {/each}
        </div>
      {/each}
    </div>

    {#each sectionsOf(mode) as section (section.id)}
      <section
        id={section.id}
        data-section={section.id}
        data-anchor={section.entries.length ? undefined : `section-${section.id}`}
        aria-labelledby="{section.id}-title"
      >
        <h2 id="{section.id}-title">{section.title}</h2>
        {#if section.intro}<p class="intro">{section.intro}</p>{/if}
        {#if section.id === 'skills'}
          <div class={['tellings', { pair }]}>
            {#each views as view (view)}
              <div class="side">
                {#if pair}<p class="who">{cvReaderLabel[view]}</p>{/if}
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
              </div>
            {/each}
          </div>
        {:else if section.id === 'publications'}
          <div class={['tellings', { pair }]}>
            {#each views as view (view)}
              <div class="side">
                {#if pair}<p class="who">{cvReaderLabel[view]}</p>{/if}
                {#if view === 'academia'}
                  <Papers hang={!pair} />
                {:else}
                  <p class="plain">
                    {cvPapers.length} papers in scientific journals, {firstAuthored} of them as first
                    author, Nature Physics and Physical Review Letters among the journals.
                    {#if !pair}
                      <a
                        href="{cvHref('academia')}#publications"
                        data-print="dennisbakhuis.nl{cvHref('academia')}"
                      >
                        All papers are in the academic version
                      </a>.
                    {/if}
                  </p>
                {/if}
              </div>
            {/each}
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
            {#each section.entries as entry (entry.id)}
              <Entry {entry} {views} />
            {/each}
          </ul>
        {/if}
      </section>
    {/each}

    <p class="reach">
      <a class="btn btn-solid" href="/contact">Get in touch</a>
      <a class="btn btn-ghost" href={goHref('linkedin', 'cv')} data-sveltekit-reload>LinkedIn</a>
    </p>
  </div>
</article>

<style>
  .cv {
    /* The column of the years, left of everything that is read. */
    --cv-years: 136px;
    --cv-seam: 28px;
    padding-top: 64px;
    padding-bottom: var(--space-section);
    overflow-anchor: none;
  }
  .sheet {
    padding-left: var(--cv-years);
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
  .role {
    margin: 10px 0 0;
    font-family: var(--font-display);
    font-stretch: var(--ui-wdth);
    font-size: clamp(20px, 1.2vw + 14px, 26px);
    font-weight: 600;
    line-height: 1.2;
  }
  .profile {
    max-width: 62ch;
    margin: 12px 0 0;
    font-size: 19px;
    line-height: 1.55;
  }
  .profile + .profile {
    margin-top: 8px;
  }
  .pair .profile {
    font-size: var(--text-base);
  }
  .print-only {
    display: none;
  }

  /* Two versions next to each other: one column each, with a rule between them. */
  .cv :global(.who) {
    margin: 10px 0 0;
    font-size: var(--text-label);
    font-weight: 600;
    line-height: 1.4;
    color: var(--color-text-muted);
  }
  .cv :global(.pair) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    margin-top: 6px;
  }
  .cv :global(.pair > .side:first-child) {
    padding-right: var(--cv-seam);
  }
  .cv :global(.pair > .side + .side) {
    padding-left: var(--cv-seam);
    border-left: var(--rule-hair) solid var(--color-border-strong);
  }
  @media screen and (min-width: 861px) {
    /* The headings in the bar stay in view, so a row does not repeat them for the eye. */
    .cv :global(.who) {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }

  .bar {
    position: sticky;
    top: var(--header-h);
    z-index: 10;
    margin: 16px calc(-1 * var(--space-page-x)) 0 calc(-1 * (var(--space-page-x) + var(--cv-years)));
    padding: 12px var(--space-page-x) 12px calc(var(--space-page-x) + var(--cv-years));
    background: var(--color-bg);
  }
  /* The bar sticks inside the scroll padding, so focus in it must not scroll the page. */
  .bar :is(a, button) {
    scroll-margin-top: calc(-1 * var(--header-h) - 92px);
  }
  .controls {
    display: flex;
    align-items: stretch;
    gap: 12px;
  }
  .bar nav {
    display: flex;
    box-sizing: border-box;
    height: 48px;
    border: var(--rule-ink) solid var(--color-text);
    border-radius: var(--radius);
    background: var(--color-bg-elevated);
  }
  .bar nav a {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 116px;
    padding: 0 18px;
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
  .bar nav a[aria-current]::after {
    content: '';
    position: absolute;
    inset: auto 0 0;
    height: 4px;
    background: var(--color-accent2);
  }
  .print {
    visibility: hidden;
    box-sizing: border-box;
    height: 48px;
    min-height: 0;
    padding: 0 16px;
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
  .heads {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    margin: 12px 0 0;
    font-size: var(--text-label);
    font-weight: 600;
    line-height: 1.4;
    color: var(--color-text-muted);
  }
  .heads span + span {
    padding-left: calc(var(--cv-seam) + var(--rule-hair));
  }

  section {
    margin: clamp(40px, 5vw, 64px) 0 0 calc(-1 * var(--cv-years));
    padding: 20px 0 0 var(--cv-years);
    border-top: var(--rule-ink) solid var(--color-text);
  }
  .about + section {
    margin-top: 36px;
  }
  h2 {
    margin: 0 0 18px;
    font-size: 30px;
    line-height: 1.1;
  }
  .entries {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .plain,
  .intro {
    max-width: 66ch;
    margin: 0;
    line-height: 1.6;
  }
  .intro {
    margin-bottom: 22px;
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
  .pair .skills > div {
    grid-template-columns: minmax(0, 1fr);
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
    white-space: normal;
  }
  .reach {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin: 56px 0 0;
  }

  /* The site cuts transitions to one frame here, which is still a frame of the old layout: the
     place to scroll back to has to be measured in the new one. */
  @media (prefers-reduced-motion: reduce) {
    .cv :global(*) {
      transition-property: none !important;
    }
  }

  @media screen and (max-width: 860px) {
    .cv {
      --cv-years: 0px;
      padding-top: 40px;
    }
    .bar {
      margin-top: 10px;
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
    .heads {
      display: none;
    }
    .profile {
      font-size: var(--text-base);
    }
    /* On a narrow screen the two versions stand under each other, each with its name. */
    .cv :global(.pair) {
      display: block;
    }
    .cv :global(.pair > .side:first-child),
    .cv :global(.pair > .side + .side) {
      padding: 0;
      border: 0;
    }
    .cv :global(.pair > .side:not(.empty) + .side:not(.empty)) {
      margin-top: 16px;
      border-top: var(--rule-hair) dashed var(--color-border-strong);
    }
    h2 {
      font-size: 28px;
    }
    .skills > div,
    .languages > div {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media print {
    :global(html:has(.cv) :is(.site-header, .site-footer, .skip-link)),
    .bar,
    .reach {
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
      --cv-years: 0px;
      --cv-seam: 4mm;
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
    .role {
      margin-top: 3mm;
      font-size: 12pt;
    }
    .profile,
    .pair .profile {
      max-width: none;
      margin-top: 1.5mm;
      font-size: 9.5pt;
      line-height: 1.45;
    }
    .profile + .profile {
      margin-top: 1mm;
    }
    .cv :global(.who) {
      margin-top: 1mm;
      font-size: 8.5pt;
    }
    section,
    .about + section {
      margin-top: 2.6mm;
      padding-top: 1.6mm;
    }
    h2 {
      margin-bottom: 1mm;
      font-size: 12.5pt;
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
    .pair .skills > div {
      grid-template-columns: minmax(0, 1fr);
      gap: 0;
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
      margin: 10mm 16mm 10mm;
    }
  }
</style>
