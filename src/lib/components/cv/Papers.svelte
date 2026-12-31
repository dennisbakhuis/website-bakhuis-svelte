<script lang="ts">
  import { CV_AUTHOR, cvPapers, isFirstAuthor } from '#lib/cv.js';

  /** `hang`: the years stand in the column left of the text, as those of the entries do. */
  let { hang = false }: { hang?: boolean } = $props();

  const first = cvPapers.filter(isFirstAuthor).length;
  /** Initials stay on the line of their surname. */
  const unbroken = (name: string) => name.replaceAll(' ', '\u00a0');
  const filters = [
    { id: 'all', label: 'All', count: cvPapers.length },
    { id: 'first', label: 'First author', count: first },
    { id: 'co', label: 'Co-author', count: cvPapers.length - first },
  ];
</script>

<!-- The filter is a plain radio group that CSS reads, so it works before and without scripts. -->
<div class={['papers', { hang }]}>
  <fieldset>
    <legend>Show papers</legend>
    {#each filters as filter (filter.id)}
      <label>
        <input type="radio" name="papers" value={filter.id} defaultChecked={filter.id === 'all'} />
        {filter.label} <span class="num">{filter.count}</span>
      </label>
    {/each}
  </fieldset>
  <ol>
    {#each cvPapers as paper (paper.arxiv)}
      <li data-role={isFirstAuthor(paper) ? 'first' : 'co'}>
        <p class="year num">{paper.year}</p>
        <div>
          <p class="title">
            {#if paper.href}
              <a href={paper.href} target="_blank" rel="noopener">
                {paper.title}<span class="visually-hidden"> (opens in a new tab)</span>
              </a>
            {:else}
              {paper.title}
            {/if}
          </p>
          <p class="authors">
            {#each paper.authors as author, i (author)}
              {i > 0 ? ', ' : ''}{#if author === CV_AUTHOR}<strong>
                  {unbroken(author)}
                </strong>{:else}{unbroken(author)}{/if}{/each}
          </p>
          <p class="where">
            <span>{paper.journal} <span class="num">{paper.ref}</span></span>
            {#if paper.openAccess}<span>Open access</span>{/if}
            {#if paper.note}<span>{paper.note}</span>{/if}
            <a href="https://arxiv.org/abs/{paper.arxiv}" target="_blank" rel="noopener">
              arXiv {paper.arxiv}<span class="visually-hidden"> (opens in a new tab)</span>
            </a>
          </p>
        </div>
      </li>
    {/each}
  </ol>
</div>

<style>
  fieldset {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 24px;
    margin: 0;
    padding: 0 0 8px;
    border: 0;
  }
  legend {
    float: left;
    margin-right: 24px;
    padding: 0;
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    font-size: var(--text-sm);
    cursor: pointer;
  }
  label .num {
    color: var(--color-text-muted);
  }
  input {
    width: 18px;
    height: 18px;
    margin: 0;
  }
  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    position: relative;
    display: grid;
    grid-template-columns: 44px minmax(0, 1fr);
    column-gap: 16px;
    padding: 16px 0 18px;
    border-top: var(--rule-hair) solid var(--color-border-strong);
  }
  p {
    margin: 0;
  }
  .year {
    font-size: 16px;
    font-weight: 500;
    line-height: 1.6;
  }
  .hang li {
    display: block;
  }
  .hang .year {
    position: absolute;
    left: calc(-1 * var(--cv-years));
  }
  .title {
    max-width: 62ch;
    font-size: var(--text-base);
    font-weight: 500;
    line-height: 1.45;
  }
  .authors,
  .where {
    margin-top: 4px;
    font-size: var(--text-sm);
    line-height: 1.5;
    color: var(--color-text-muted);
  }
  .authors strong {
    font-weight: 650;
    color: var(--color-text);
  }
  .where {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 16px;
  }
  .where a {
    display: inline-flex;
    align-items: center;
    min-height: 32px;
  }

  @media screen {
    .papers:has(input[value='first']:checked) li[data-role='co'],
    .papers:has(input[value='co']:checked) li[data-role='first'] {
      display: none;
    }
  }

  @media screen and (max-width: 860px) {
    fieldset {
      gap: 0 18px;
    }
    legend {
      width: 100%;
      margin: 0;
    }
    li {
      display: block;
    }
    .hang .year {
      position: static;
    }
    .where a {
      min-height: 44px;
    }
  }

  @media print {
    fieldset {
      display: none;
    }
    li,
    .hang li {
      display: grid;
      grid-template-columns: 21mm minmax(0, 1fr);
      column-gap: 4mm;
      padding: 1.1mm 0 1.2mm;
      break-inside: avoid;
      border-color: #a9c0ce;
    }
    .year,
    .title {
      font-size: 9pt;
      line-height: 1.35;
    }
    .hang .year {
      position: static;
    }
    .title {
      max-width: none;
    }
    .authors,
    .where {
      margin-top: 0.3mm;
      font-size: 8.5pt;
      line-height: 1.35;
    }
    .where {
      gap: 0 4mm;
    }
    .where a {
      min-height: 0;
    }
  }
</style>
