<script lang="ts">
  import { cvReaderLabel, saysMore, toldIn, yearsOf, type CvEntry, type CvView } from '#lib/cv.js';

  let { entry, views }: { entry: CvEntry; views: CvView[] } = $props();

  const tellings = $derived(
    views.flatMap((view) => {
      const told = toldIn(entry, view);
      return told ? [{ view, told }] : [];
    }),
  );
  const pair = $derived(views.length > 1);
  const full = $derived(tellings.some(({ told }) => told.weight === 'full'));
</script>

<li class={['entry', full ? 'full' : 'short']} data-anchor={entry.id}>
  <h3>{entry.title}</h3>
  {#if yearsOf(entry)}<p class="years num">{yearsOf(entry)}</p>{/if}
  {#if entry.org}
    <p class="org">{entry.org}{entry.place ? `, ${entry.place}` : ''}</p>
  {/if}
  <div class={['tellings', { pair }]}>
    {#each tellings as { view, told } (view)}
      {#if !saysMore(told)}
        {#if pair}
          <div class="side empty">
            <p class="visually-hidden">{cvReaderLabel[view]}, nothing more than the title.</p>
          </div>
        {/if}
      {:else}
        <div class={['side', told.weight]}>
          {#if pair}<p class="who">{cvReaderLabel[view]}</p>{/if}
          {#if told.details.length}
            <dl class="details">
              {#each told.details as detail (detail.label)}
                <div>
                  <dt>{detail.label}</dt>
                  <dd>
                    {#if detail.href}
                      <a href={detail.href} target="_blank" rel="noopener">
                        {detail.value}<span class="visually-hidden"> (opens in a new tab)</span>
                      </a>
                    {:else}
                      {detail.value}
                    {/if}
                  </dd>
                </div>
              {/each}
            </dl>
          {/if}
          {#if told.text}<p class="text">{told.text}</p>{/if}
          {#if told.questions}
            <p class="text">{told.questions.lead}</p>
            <ul class="questions">
              {#each told.questions.items as question (question)}
                <li>{question}</li>
              {/each}
            </ul>
          {/if}
          {#if told.strands}
            <dl class="strands">
              {#each told.strands as strand (strand.title)}
                <div>
                  <dt>{strand.title}</dt>
                  <dd>{strand.text}</dd>
                </div>
              {/each}
            </dl>
          {/if}
          {#if told.points}
            <ul class="points">
              {#each told.points as point (point)}
                <li>{point}</li>
              {/each}
            </ul>
          {/if}
          {#if told.closing}<p class="text">{told.closing}</p>{/if}
        </div>
      {/if}
    {/each}
  </div>
  {#if entry.links}
    <p class="links">
      {#each entry.links as link (link.href)}
        <a
          href={link.href}
          data-print={link.external
            ? link.href.replace('https://', '')
            : `dennisbakhuis.nl${link.href}`}
          target={link.external ? '_blank' : undefined}
          rel={link.external ? 'noopener' : undefined}
        >
          <span class="label">{link.label}</span>{#if link.external}<span class="visually-hidden">
              (opens in a new tab)
            </span>{/if}
        </a>
      {/each}
    </p>
  {/if}
</li>

<style>
  .entry {
    --top: 24px;
    position: relative;
    padding: var(--top) 0 26px;
    border-top: var(--rule-hair) solid var(--color-border-strong);
  }
  .entry.short {
    --top: 16px;
    padding-bottom: 18px;
  }
  /* The section's own rule stands above the first entry. */
  .entry:first-child {
    --top: 2px;
    border-top: 0;
  }
  h3 {
    margin: 0;
    font-size: 24px;
    line-height: 1.2;
  }
  .short h3 {
    font-size: 18px;
    line-height: 1.3;
  }
  /* The years hang in the column left of the text, on the line of the title. */
  .years {
    position: absolute;
    top: calc(var(--top) + 3px);
    left: calc(-1 * var(--cv-years));
    margin: 0;
    font-size: 18px;
    font-weight: 500;
    line-height: 1.4;
    white-space: nowrap;
  }
  .short .years {
    top: calc(var(--top) + 1px);
    font-size: 16px;
  }
  .org {
    margin: 2px 0 0;
    font-size: var(--text-sm);
    line-height: 1.5;
    color: var(--color-text-muted);
  }
  .side {
    font-size: var(--text-base);
    line-height: 1.6;
  }
  .side.short {
    font-size: var(--text-sm);
  }
  .tellings:not(.pair) .side {
    max-width: 66ch;
  }
  .text {
    margin: 12px 0 0;
  }
  .short .text {
    margin-top: 6px;
  }
  .questions {
    margin: 14px 0 0;
    padding: 0;
    list-style: none;
    border-bottom: var(--rule-hair) solid var(--color-border-strong);
  }
  .questions li {
    padding: 8px 0 9px;
    border-top: var(--rule-hair) solid var(--color-border-strong);
    font-family: var(--font-display);
    font-stretch: var(--ui-wdth);
    font-size: 20px;
    font-weight: 600;
    line-height: 1.3;
  }
  .strands {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px 32px;
    margin: 18px 0 0;
  }
  .pair .strands {
    grid-template-columns: minmax(0, 1fr);
  }
  .strands dt {
    font-weight: 600;
  }
  .strands dd {
    margin: 0;
    font-size: var(--text-sm);
    line-height: 1.55;
  }
  .points {
    margin: 10px 0 0;
    padding-left: 18px;
    list-style: disc;
  }
  .points li {
    margin-top: 6px;
    text-wrap: pretty;
  }
  .points li::marker {
    color: var(--color-text-faint);
  }
  .details {
    margin: 10px 0 0;
    font-size: var(--text-sm);
    line-height: 1.5;
  }
  .short .details {
    margin-top: 4px;
  }
  .details > div {
    display: grid;
    grid-template-columns: 88px minmax(0, 1fr);
    gap: 12px;
    padding: 2px 0;
  }
  .details dt {
    color: var(--color-text-muted);
  }
  .details dd {
    margin: 0;
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0 20px;
    margin: 6px 0 0;
    font-size: var(--text-sm);
    font-weight: 500;
  }
  .links a {
    display: inline-flex;
    align-items: center;
    min-height: 32px;
  }

  @media screen and (max-width: 860px) {
    .entry {
      --top: 20px;
      padding-bottom: 22px;
    }
    .entry.short {
      --top: 14px;
      padding-bottom: 16px;
    }
    .entry:first-child {
      --top: 2px;
    }
    h3 {
      font-size: 22px;
    }
    .years,
    .short .years {
      position: static;
      padding-top: 2px;
      font-size: 16px;
    }
    .strands {
      grid-template-columns: minmax(0, 1fr);
    }
    .questions li {
      font-size: 19px;
    }
    .links a {
      min-height: 44px;
    }
  }

  @media print {
    /* Paper cannot be clicked: the address itself, next to the title it belongs to. */
    .links .label {
      display: none;
    }
    .links a::after {
      content: attr(data-print);
      font-weight: 400;
    }
    .entry,
    .entry.short {
      display: grid;
      grid-template-columns: 21mm auto minmax(0, 1fr);
      align-items: baseline;
      column-gap: 4mm;
      padding: 1.1mm 0 1.2mm;
      break-inside: avoid;
      border-color: #a9c0ce;
    }
    .entry.full {
      break-inside: auto;
    }
    .side.empty > * {
      display: none;
    }
    h3,
    .short h3 {
      grid-column: 2;
      grid-row: 1;
      font-size: 11pt;
      break-after: avoid;
    }
    .years,
    .short .years {
      position: static;
      grid-column: 1;
      grid-row: 1;
      font-size: 10pt;
    }
    /* On paper the employer or school shares the line of the title. */
    .org {
      grid-column: 3;
      grid-row: 1;
      margin: 0;
      font-size: 9pt;
    }
    .tellings {
      grid-column: 2 / -1;
    }
    .tellings:not(.pair) .side,
    .tellings .side,
    .tellings .side.short,
    .strands dd,
    .details {
      max-width: none;
      font-size: 9pt;
      line-height: 1.36;
    }
    /* A project has no employer: its address stands there. */
    .links {
      grid-column: 3;
      grid-row: 1;
      gap: 0 5mm;
      margin: 0;
      font-size: 9pt;
    }
    .details,
    .short .details {
      margin-top: 0.6mm;
    }
    .details > div {
      grid-template-columns: 20mm minmax(0, 1fr);
      gap: 2mm;
      padding: 0;
    }
    .text,
    .short .text {
      margin-top: 1mm;
    }
    .questions {
      margin-top: 1.2mm;
    }
    .questions li {
      padding: 0.4mm 0 0.5mm;
      font-size: 10pt;
    }
    .strands {
      gap: 1mm 6mm;
      margin-top: 1.6mm;
    }
    .points {
      margin-top: 0.8mm;
      padding-left: 4mm;
    }
    .points li {
      margin-top: 0.4mm;
    }
    .links a {
      min-height: 0;
    }
  }
</style>
