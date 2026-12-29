<script lang="ts">
  import { cvEntries, cvLanes, type CvEntry, type CvView } from '#lib/cv.js';

  /**
   * All the years on one scale, drawn like the border of a chart: a lane for each strand, inked
   * where the version shown puts its weight. A picture of what the entries below already say.
   */
  let { view }: { view: CvView } = $props();

  type Dated = CvEntry & { from: number; to: number | null };
  const dated = cvEntries.filter((entry): entry is Dated => entry.from !== undefined);
  const START = Math.min(...dated.map((entry) => entry.from));
  const END = new Date().getFullYear() + 1;
  const SHORTEST = 0.6;

  /** What a bar is called; a bar too short for its name has it `before` or `after` it. */
  const names: Record<string, { name: string; at?: 'before' | 'after' }> = {
    tennet: { name: 'TenneT' },
    ecare: { name: 'Ecare' },
    belastingdienst: { name: 'Belastingdienst', at: 'before' },
    micronit: { name: 'Micronit' },
    'phd-research': { name: 'PhD' },
    postdoc: { name: 'Postdoc', at: 'after' },
    bsc: { name: 'BSc' },
    msc: { name: 'MSc' },
  };

  const lanes = cvLanes.map((lane) => ({
    ...lane,
    bars: dated
      .filter((entry) => lane.entries.includes(entry.id))
      .map((entry) => ({
        id: entry.id,
        ...names[entry.id],
        from: entry.from - START,
        span: Math.max(SHORTEST, (entry.to ?? END) - entry.from),
      })),
  }));
  const years = Array.from({ length: END - START }, (_, i) => START + i);
</script>

<div class="strip" style:--years={years.length} aria-hidden="true">
  <div class="scale">
    {#each years as year, i (year)}
      <span class={{ ink: i % 2 === 0 }}>
        {#if year % 5 === 0}<i class="num">{year}</i>{/if}
      </span>
    {/each}
  </div>
  {#each lanes as lane (lane.id)}
    <div class={['lane', { told: lane.view === view }]}>
      <span class="lane-name">{lane.title}</span>
      <div class="track">
        {#each lane.bars as bar (bar.id)}
          <span class={['bar', bar.at]} style:--from={bar.from} style:--span={bar.span}>
            <span class="name">{bar.name}</span>
          </span>
        {/each}
      </div>
    </div>
  {/each}
</div>

<style>
  .strip {
    --name-col: 88px;
    margin-top: 40px;
    font-size: var(--text-label);
    line-height: 1;
  }
  .scale {
    display: grid;
    grid-template-columns: repeat(var(--years), minmax(0, 1fr));
    height: 8px;
    margin: 0 0 30px var(--name-col);
    border: var(--rule-hair) solid var(--color-text);
    background: var(--color-bg-elevated);
  }
  .scale span {
    position: relative;
  }
  .scale .ink {
    background: var(--color-text);
  }
  .scale i {
    position: absolute;
    top: 13px;
    left: 0;
    color: var(--color-text-muted);
  }
  .lane {
    display: grid;
    grid-template-columns: var(--name-col) minmax(0, 1fr);
    align-items: center;
    border-top: var(--rule-hair) solid var(--color-border);
  }
  .lane-name {
    color: var(--color-text-muted);
    transition: color 0.4s ease;
  }
  .told .lane-name {
    color: var(--color-text);
    font-weight: 600;
  }
  .track {
    position: relative;
    height: 38px;
  }
  .bar {
    position: absolute;
    top: 6px;
    bottom: 6px;
    left: calc(var(--from) / var(--years) * 100%);
    width: calc(var(--span) / var(--years) * 100% - 2px);
    display: flex;
    align-items: center;
    border: var(--rule-hair) solid var(--color-border-control);
    background: var(--color-surface);
    color: var(--color-text);
    transition:
      background-color 0.4s ease,
      border-color 0.4s ease,
      color 0.4s ease;
  }
  .told .bar {
    border-color: var(--color-text);
    background: var(--color-text);
    color: var(--color-bg);
  }
  .name {
    padding: 0 8px;
    white-space: nowrap;
  }

  .before .name,
  .after .name {
    position: absolute;
    padding: 0 6px;
    color: var(--color-text);
  }
  .before .name {
    right: 100%;
  }
  .after .name {
    left: 100%;
  }

  /* On a phone the years run down the page, so every bar keeps its name. */
  @media (max-width: 720px) {
    .strip {
      --year: 11px;
      display: grid;
      grid-template-columns: 52px repeat(4, minmax(0, 1fr));
      column-gap: 6px;
      margin-top: 28px;
    }
    .scale {
      grid-template-columns: none;
      grid-template-rows: repeat(var(--years), var(--year));
      justify-self: end;
      width: 8px;
      height: auto;
      margin: 25px 0 0;
    }
    .scale i {
      top: -1px;
      right: 14px;
      left: auto;
    }
    .lane {
      display: block;
      border-top: 0;
    }
    .lane-name {
      display: block;
      height: 26px;
    }
    .track {
      height: calc(var(--years) * var(--year));
      border-left: var(--rule-hair) solid var(--color-border);
    }
    .bar {
      top: calc(var(--from) * var(--year));
      bottom: auto;
      left: 0;
      width: 100%;
      height: calc(var(--span) * var(--year) - 2px);
      align-items: flex-start;
    }
    .name {
      padding: 4px 6px;
    }
    .before .name,
    .after .name {
      left: 0;
      right: auto;
      padding: 4px 1px;
    }
    .before .name {
      bottom: 100%;
      font-family: var(--font-display);
      font-stretch: 68%;
    }
    .after .name {
      top: 100%;
    }
  }

  @media print {
    .strip {
      display: none;
    }
  }
</style>
