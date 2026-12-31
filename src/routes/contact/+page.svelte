<script lang="ts">
  import ContactForm from '#lib/components/ContactForm.svelte';
  import { goHref } from '#lib/go-targets.js';
  import { site } from '#lib/site.js';

  let { data } = $props();

  const [lat, lon] = site.coordinates.split(' ');
</script>

{#snippet out()}
  <svg class="out" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M3 9 L9 3 M4 3 H9 V8" />
  </svg>
{/snippet}

<section class="page container">
  <div class="intro">
    <h1>Contact</h1>
    <p class="lede">
      For a question or a message, use the form. Project work goes through
      <a href={site.projects.href} target="_blank" rel="noopener">
        {site.projects.name}<span class="visually-hidden"> (opens in a new tab)</span>
      </a>, my IT consultancy in Enschede.
    </p>
    <dl class="facts">
      <div>
        <dt>Based in</dt>
        <dd>{site.location}</dd>
      </div>
      <div>
        <dt>Elsewhere</dt>
        <dd class="elsewhere">
          <a href={goHref('linkedin', 'contact')} data-sveltekit-reload>
            LinkedIn{@render out()}<span class="visually-hidden"> (opens LinkedIn)</span>
          </a>
          <a href={goHref('github', 'contact')} data-sveltekit-reload>
            GitHub{@render out()}<span class="visually-hidden"> (opens GitHub)</span>
          </a>
        </dd>
      </div>
    </dl>
  </div>

  <div class="chart">
    <p class="margin" aria-hidden="true">
      <span class="num">{lat}</span>
      <span class="num">{lon}</span>
    </p>
    <div class="frame">
      <div class="sheet">
        <ContactForm data={data.form} />
      </div>
    </div>
  </div>
</section>

<style>
  .page {
    padding-top: 64px;
    padding-bottom: var(--space-section);
    display: grid;
    gap: 64px;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    align-items: start;
  }
  h1 {
    font-size: var(--text-h1);
    text-wrap: balance;
  }
  .lede {
    color: var(--color-text-muted);
    font-size: var(--text-lede);
    max-width: 32ch;
    text-wrap: pretty;
  }

  /* A chart's title block: label and value on hairline rules. */
  .facts {
    margin: 40px 0 0;
    max-width: 380px;
    border-top: var(--rule-ink) solid var(--color-text);
  }
  .facts > div {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr);
    gap: 16px;
    align-items: baseline;
    padding: 14px 0;
    border-bottom: var(--rule-hair) solid var(--color-border-strong);
  }
  .facts dt {
    font-size: var(--text-label);
    font-weight: 500;
    color: var(--color-text-muted);
  }
  .facts dd {
    margin: 0;
    font-size: var(--text-sm);
    color: var(--color-text);
  }
  .elsewhere {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 20px;
  }
  .elsewhere a {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 24px;
  }
  .out {
    width: 12px;
    height: 12px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
  }

  /* The form is a sheet inside a chart's graduated border: alternating ink bars between two
     neat lines, with Enschede's position printed in the margin. */
  .chart {
    position: relative;
  }
  .margin {
    display: flex;
    justify-content: space-between;
    margin: 0 0 6px;
    padding: 0 2px;
    font-size: var(--text-label);
    color: var(--color-text-muted);
  }
  .frame {
    --tick: 4px;
    --seg: 36px;
    --bar: linear-gradient(90deg, var(--color-text) 50%, transparent 50%);
    --bar-v: linear-gradient(180deg, var(--color-text) 50%, transparent 50%);
    padding: var(--tick);
    border: var(--rule-hair) solid var(--color-text);
    background-color: var(--color-bg-elevated);
    background-image: var(--bar), var(--bar), var(--bar-v), var(--bar-v);
    background-position:
      0 0,
      0 100%,
      0 0,
      100% 0;
    background-size:
      calc(var(--seg) * 2) var(--tick),
      calc(var(--seg) * 2) var(--tick),
      var(--tick) calc(var(--seg) * 2),
      var(--tick) calc(var(--seg) * 2);
    /* round: a whole number of bars on every edge, so each side ends where it began. */
    background-repeat:
      round no-repeat,
      round no-repeat,
      no-repeat round,
      no-repeat round;
    background-origin: padding-box;
  }
  .sheet {
    padding: clamp(24px, 3.5vw, 40px);
    border: var(--rule-hair) solid var(--color-text);
    background: var(--color-bg-elevated);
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

  @media (max-width: 860px) {
    .page {
      grid-template-columns: 1fr;
      gap: 40px;
    }
    .lede {
      max-width: 40ch;
    }
  }
  @media (max-width: 480px) {
    .page {
      padding-top: 40px;
    }
    .frame {
      --tick: 3px;
      --seg: 28px;
    }
  }
</style>
