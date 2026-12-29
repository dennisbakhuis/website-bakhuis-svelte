<script lang="ts">
  import { yearsOf, type PlacedEntry } from '#lib/cv.js';

  let { entry }: { entry: PlacedEntry } = $props();
</script>

<li class={['entry', entry.weight]} data-anchor={entry.id} data-travels="cv-{entry.id}">
  <h3>{entry.title}</h3>
  {#if yearsOf(entry)}<p class="years num">{yearsOf(entry)}</p>{/if}
  <div class="body">
    {#if entry.org}
      <p class="org">{entry.org}{entry.place ? `, ${entry.place}` : ''}</p>
    {/if}
    {#if entry.details?.length}
      <dl class="details">
        {#each entry.details as detail (detail.label)}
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
    {#if entry.text}<p class="text">{entry.text}</p>{/if}
    {#if entry.points}
      <ul class="points">
        {#each entry.points as point (point)}
          <li>{point}</li>
        {/each}
      </ul>
    {/if}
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
  </div>
</li>

<style>
  .entry {
    display: grid;
    grid-template-columns: 112px minmax(0, 1fr);
    column-gap: 24px;
    padding: 24px 0 26px;
    border-top: var(--rule-hair) solid var(--color-border-strong);
  }
  .entry.short {
    padding: 16px 0 18px;
  }
  h3 {
    grid-column: 2;
    margin: 0;
    font-size: 24px;
    line-height: 1.2;
  }
  .short h3 {
    font-size: 18px;
  }
  .years {
    grid-column: 1;
    grid-row: 1 / span 2;
    margin: 0;
    padding-top: 3px;
    font-size: 18px;
    font-weight: 500;
    line-height: 1.4;
    color: var(--color-text);
    white-space: nowrap;
  }
  .short .years {
    padding-top: 0;
    font-size: 16px;
  }
  .body {
    grid-column: 2;
    max-width: 66ch;
    font-size: var(--text-base);
    line-height: 1.6;
  }
  .short .body {
    font-size: var(--text-sm);
  }
  .org {
    margin: 2px 0 0;
    font-size: var(--text-sm);
    line-height: 1.5;
    color: var(--color-text-muted);
  }
  .text {
    margin: 12px 0 0;
  }
  .short .text {
    margin-top: 6px;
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

  @media screen and (max-width: 720px) {
    .entry,
    .entry.short {
      display: flex;
      flex-direction: column;
      padding: 20px 0 22px;
    }
    .entry.short {
      padding: 14px 0 16px;
    }
    h3 {
      font-size: 22px;
    }
    .short h3 {
      font-size: 18px;
    }
    .years,
    .short .years {
      padding-top: 2px;
      font-size: 16px;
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
      grid-template-columns: 21mm auto minmax(0, 1fr);
      align-items: baseline;
      column-gap: 4mm;
      padding: 1.5mm 0 1.7mm;
      break-inside: avoid;
      border-color: #a9c0ce;
    }
    h3,
    .short h3 {
      font-size: 11pt;
    }
    .years,
    .short .years {
      grid-row: 1;
      padding: 0;
      font-size: 10pt;
    }
    /* On paper the employer or school shares the line of the title. */
    .body {
      display: contents;
    }
    .body > * {
      grid-column: 2 / -1;
      font-size: 9pt;
      line-height: 1.4;
    }
    .body > .org {
      grid-column: 3;
      grid-row: 1;
      margin: 0;
    }
    /* A project has no employer: its address stands there. */
    .body > .links {
      grid-column: 3;
      grid-row: 1;
      gap: 0 5mm;
      margin: 0;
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
