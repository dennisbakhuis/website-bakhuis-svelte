<script lang="ts">
  import { onMount } from 'svelte';
  import { reducedMotion } from '@divelog/kit';

  let {
    depth,
    maxDepth,
    zone,
  }: {
    depth: number;
    maxDepth: number;
    /** The zone of the band in the middle of the screen: bubbles take its ink. */
    zone: 'surface' | 'depth';
  } = $props();

  const COUNT = 14;
  const bubbles = Array.from({ length: COUNT }, (_, i) => ({
    id: i,
    x: 4 + ((i * 37) % 92),
    size: 6 + ((i * 7) % 16),
    delay: (i * 530) % 6000,
  }));

  let layer = $state<HTMLElement>();

  // Fewer bubbles the deeper the visitor is: they are a surface thing.
  const visible = $derived(Math.max(2, Math.round(COUNT * (1 - depth / Math.max(1, maxDepth)))));

  onMount(() => {
    if (reducedMotion() || !layer) return;
    let cancelled = false;
    void import('animejs').then(({ animate }) => {
      if (cancelled || !layer) return;
      const nodes = layer.querySelectorAll<HTMLElement>('.bubble');
      nodes.forEach((node, i) => {
        animate(node, {
          translateY: ['110vh', '-10vh'],
          translateX: [0, (i % 2 ? 1 : -1) * (10 + (i % 5) * 6)],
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
    };
  });
</script>

<div class="bubbles" class:deep={zone === 'depth'} bind:this={layer} aria-hidden="true">
  {#each bubbles as b (b.id)}
    <span
      class="bubble"
      class:hidden={b.id >= visible}
      style="left: {b.x}%; width: {b.size}px; height: {b.size}px"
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
