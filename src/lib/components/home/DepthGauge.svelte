<!--
  @component
  The depth gauge: a chart neatline graduated in metres down the right edge, with a
  magenta needle that follows the page's dive profile. It is drawn twice, once in
  chart ink and once in depth ink, and each face is clipped to the part of the screen
  over its own bands, so the ink switches in one step exactly at the contour.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import type { Phase } from '$lib/anim/descent';

  let {
    depth,
    phase,
    maxDepth,
    deep,
  }: {
    depth: number;
    phase: Phase;
    maxDepth: number;
    /** The stretch printed in depth ink, in viewport pixels. */
    deep: { top: number; bottom: number };
  } = $props();

  const SEGMENT_M = 2;
  const OVERHANG = 24;

  const scale = $derived(Math.max(10, maxDepth));
  const ticks = $derived([0, 10, 20, 30, 40, 50, 60].filter((t) => t <= scale));
  const segments = $derived(
    Array.from({ length: Math.ceil(scale / SEGMENT_M) }, (_, i) => i).filter((i) => i % 2 === 0),
  );
  const needle = $derived(Math.max(0, Math.min(1, depth / scale)));

  let gauge = $state<HTMLElement>();
  let box = $state({ top: 0, height: 0 });

  function measure() {
    if (!gauge) return;
    const rect = gauge.getBoundingClientRect();
    box = { top: rect.top, height: rect.height };
  }

  onMount(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  });

  const hole = $derived.by(() => {
    const lo = -OVERHANG;
    const hi = box.height + OVERHANG;
    const top = Math.max(lo, Math.min(hi, deep.top - box.top));
    const bottom = Math.max(top, Math.min(hi, deep.bottom - box.top));
    return { top, bottom, hi };
  });
  const measured = $derived(box.height > 0);
  const depthClip = $derived(
    measured
      ? `inset(${hole.top}px -${OVERHANG}px ${box.height - hole.bottom}px -${OVERHANG * 4}px)`
      : 'inset(50%)',
  );
  const depthFaceEmpty = $derived(!measured || hole.bottom <= hole.top);
  const surfaceFaceEmpty = $derived(measured && hole.top <= -OVERHANG && hole.bottom >= hole.hi);
  const surfaceClip = $derived.by(() => {
    if (!measured) return 'none';
    const l = `-${OVERHANG * 4}px`;
    const r = `calc(100% + ${OVERHANG}px)`;
    const t = `-${OVERHANG}px`;
    const b = `calc(100% + ${OVERHANG}px)`;
    return `polygon(evenodd, ${l} ${t}, ${r} ${t}, ${r} ${b}, ${l} ${b}, ${l} ${t}, ${l} ${hole.top}px, ${r} ${hole.top}px, ${r} ${hole.bottom}px, ${l} ${hole.bottom}px, ${l} ${hole.top}px)`;
  });
</script>

<aside
  class="gauge"
  class:surfaced={phase === 'surfaced'}
  aria-label="Depth gauge: {depth.toFixed(1)} metres, {phase}"
  bind:this={gauge}
>
  {#each ['surface', 'depth'] as zone (zone)}
    <div
      class="face"
      class:overlay={zone === 'depth'}
      data-zone={zone}
      aria-hidden="true"
      style:clip-path={zone === 'depth' ? depthClip : surfaceClip}
      style:visibility={(zone === 'depth' ? depthFaceEmpty : surfaceFaceEmpty)
        ? 'hidden'
        : undefined}
    >
      <div class="rail">
        {#each segments as i (i)}
          <span
            class="seg"
            style:top="{((i * SEGMENT_M) / scale) * 100}%"
            style:height="{(Math.min(SEGMENT_M, scale - i * SEGMENT_M) / scale) * 100}%"
          ></span>
        {/each}
        {#each ticks as t (t)}
          <span class="tick" style:top="{(t / scale) * 100}%"><span class="num">{t}</span></span>
        {/each}
        <svg class="needle" viewBox="0 0 12 16" style:top="{needle * 100}%">
          <path d="M1 1 L11 8 L1 15 Z" />
        </svg>
      </div>
      <div class="readout">
        <span class="reading num">{depth.toFixed(1)}<small> m</small></span>
        <span class="phase">{phase}</span>
      </div>
    </div>
  {/each}
</aside>

<style>
  .gauge {
    position: fixed;
    z-index: 15;
    right: clamp(14px, 2.4vw, 36px);
    top: 50%;
    height: min(46vh, 380px);
    transform: translateY(-50%);
    pointer-events: none;
    transition:
      opacity 0.2s ease,
      visibility 0.2s;
  }
  .gauge.surfaced {
    opacity: 0;
    visibility: hidden;
  }
  .face {
    display: flex;
    gap: 14px;
    height: 100%;
    color: var(--color-text);
  }
  .face.overlay {
    position: absolute;
    inset: 0;
  }
  .rail {
    position: relative;
    flex: none;
    width: 10px;
    box-sizing: border-box;
    border: var(--rule-ink) solid var(--color-text);
    background: var(--color-bg-elevated);
  }
  .seg {
    position: absolute;
    left: 0;
    right: 0;
    background: var(--color-text);
  }
  .tick {
    position: absolute;
    right: 100%;
    width: 6px;
    height: var(--rule-hair);
    background: var(--color-text);
  }
  .tick .num {
    position: absolute;
    right: 16px;
    top: 50%;
    transform: translateY(-50%);
    font-size: var(--text-micro);
    line-height: 1;
    color: var(--color-text-muted);
  }
  .needle {
    position: absolute;
    left: -14px;
    width: 12px;
    height: 16px;
    overflow: visible;
    fill: var(--color-accent2);
    stroke: var(--color-text);
    stroke-width: 1.5px;
    stroke-linejoin: round;
    paint-order: stroke;
    transform: translateY(-50%);
  }
  .readout {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 64px;
  }
  .reading {
    font-size: var(--text-lede);
    font-weight: 600;
    line-height: 1.1;
  }
  .reading small {
    font-size: var(--text-label);
  }
  .phase {
    font-family: var(--font-display);
    font-style: italic;
    font-stretch: var(--sounding-wdth);
    font-size: var(--text-micro);
    color: var(--color-text-muted);
    white-space: nowrap;
  }

  @media (max-width: 1023px) {
    .gauge {
      right: 8px;
      top: calc(var(--header-h) + 56px);
      height: min(46vh, 380px);
      transform: none;
    }
    .face {
      flex-direction: column-reverse;
      align-items: center;
      gap: 8px;
    }
    .rail {
      flex: 1;
      width: 6px;
      border-width: var(--rule-hair);
    }
    .tick {
      display: none;
    }
    .needle {
      left: -10px;
      width: 9px;
      height: 12px;
    }
    .readout {
      min-width: 0;
      writing-mode: vertical-rl;
    }
    .reading {
      font-size: var(--text-label);
      font-weight: 600;
    }
    .reading small {
      font-size: var(--text-micro);
    }
    .phase {
      display: none;
    }
  }
</style>
