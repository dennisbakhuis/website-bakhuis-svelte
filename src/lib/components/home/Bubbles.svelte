<script lang="ts">
  import { onMount } from 'svelte';
  import { reducedMotion } from '@divelog/kit';

  let {
    depth,
    maxDepth,
    zone,
    surfaced = false,
  }: {
    depth: number;
    maxDepth: number;
    /** The zone of the band in the middle of the screen: bubbles take its ink. */
    zone: 'surface' | 'depth';
    /** Back at the surface for good: the water is empty over the contact block and the footer. */
    surfaced?: boolean;
  } = $props();

  const COUNT = 14;
  const CONTAINER_MAX = 1160;
  const EDGE = 4;
  const seeds = Array.from({ length: COUNT }, (_, i) => ({
    id: i,
    spread: ((i * 37) % 92) / 92,
    size: 6 + ((i * 7) % 16),
    delay: (i * 530) % 6000,
  }));

  let gutter = $state(0);

  /** Bubbles rise in the water beside the content column, never across its text. */
  const bubbles = $derived(
    seeds.map((seed) => {
      const size = Math.max(4, Math.min(seed.size, gutter - 2 * EDGE));
      const room = Math.max(0, gutter - size - 2 * EDGE);
      const offset = EDGE + seed.spread * room;
      const onRight = seed.id % 2 === 1;
      return { ...seed, size, left: onRight ? null : offset, right: onRight ? offset : null };
    }),
  );

  function measureGutter() {
    const pad = Math.min(32, Math.max(16, window.innerWidth * 0.04));
    gutter = Math.max(0, (window.innerWidth - CONTAINER_MAX) / 2) + pad;
  }

  let layer = $state<HTMLElement>();

  // Fewer bubbles the deeper the visitor is: they are a surface thing.
  const visible = $derived(
    Math.min(
      gutter < 40 ? 4 : COUNT,
      Math.max(2, Math.round(COUNT * (1 - depth / Math.max(1, maxDepth)))),
    ),
  );

  onMount(() => {
    measureGutter();
    window.addEventListener('resize', measureGutter);
    const unlisten = () => window.removeEventListener('resize', measureGutter);
    if (reducedMotion() || !layer) return unlisten;
    let cancelled = false;
    void import('animejs').then(({ animate }) => {
      if (cancelled || !layer) return;
      const nodes = layer.querySelectorAll<HTMLElement>('.bubble');
      nodes.forEach((node, i) => {
        animate(node, {
          translateY: ['110vh', '-10vh'],
          translateX: [0, (i % 2 ? 1 : -1) * Math.min(8 + (i % 5) * 2, gutter / 5)],
          opacity: [0, 0.85, 0],
          duration: 9000 + (i % 4) * 2200,
          delay: bubbles[i].delay,
          ease: 'linear',
          loop: true,
        });
      });
    });
    return () => {
      cancelled = true;
      unlisten();
    };
  });
</script>

<div
  class="bubbles"
  class:deep={zone === 'depth'}
  class:surfaced
  bind:this={layer}
  aria-hidden="true"
>
  {#each bubbles as b (b.id)}
    <span
      class="bubble"
      class:hidden={b.id >= visible}
      style="{b.left === null
        ? `right: ${b.right}px`
        : `left: ${b.left}px`}; width: {b.size}px; height: {b.size}px"
    ></span>
  {/each}
</div>

<style>
  .bubbles {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 1;
    overflow: hidden;
    transition: opacity 0.2s ease;
  }
  .bubbles.surfaced {
    opacity: 0;
  }
  .bubble {
    position: absolute;
    top: 0;
    border-radius: 50%;
    border: var(--rule-hair) solid color-mix(in srgb, var(--c-ink-surface) 55%, transparent);
    opacity: 0;
    transform: translateY(110vh);
    transition: visibility 0.3s;
  }
  .deep .bubble {
    border-color: color-mix(in srgb, var(--c-ink-depth) 70%, transparent);
  }
  .bubble.hidden {
    visibility: hidden;
  }
</style>
