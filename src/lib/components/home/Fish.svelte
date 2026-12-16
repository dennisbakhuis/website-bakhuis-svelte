<script lang="ts">
  import { onMount } from 'svelte';
  import { reducedMotion } from '@divelog/kit';
  import {
    clearSchool,
    createSchool,
    headingDeg,
    stepSchool,
    type Bounds,
    type Rect,
    type Predator,
  } from '$lib/anim/fish';

  let {
    scroll = 0,
    deep = { top: Infinity, bottom: Infinity },
    avoid,
  }: {
    scroll?: number;
    /** The stretch printed in depth ink, in viewport pixels: silhouettes there take that ink. */
    deep?: { top: number; bottom: number };
    /** The hero's text block: the school keeps clear of it. */
    avoid?: HTMLElement;
  } = $props();

  /** The cave belongs to the surface scene: gone after the first 360 px of scrolling. */
  const CAVE_FADE_PX = 360;
  const caveFade = $derived(Math.max(0, Math.min(1, 1 - scroll / CAVE_FADE_PX)));
  /** The school lives in the hero: it thins out over the first screen of scrolling. */
  const SCHOOL_FADE_PX = 720;

  type Visitor = 'diver' | 'grouper';
  type Event = 'shark' | Visitor;

  const COUNT = 16;
  const STILL_WARMUP_STEPS = 240;
  const SHARK_WIDTH = 240;
  const FIRST_EVENT_MS = [7000, 13000];
  const NEXT_EVENT_MS = [18000, 34000];
  const EVENT_WEIGHTS: [Event, number][] = [
    ['shark', 0.45],
    ['diver', 0.3],
    ['grouper', 0.25],
  ];
  const bounds: Bounds = { width: 1200, height: 800, avoid: [] };
  const school = createSchool(COUNT, bounds, 7);
  const shark: Predator & { dir: 1 | -1 } = { x: -SHARK_WIDTH, y: 0, active: false, dir: 1 };
  const visitor: Predator & { kind: Visitor; fade: number } = {
    x: -200,
    y: 0,
    active: false,
    radius: 170,
    strength: 2.4,
    kind: 'diver',
    fade: 1,
  };
  const mouth = { x: 0, y: 0 };
  let still = $state(false);
  let swimming = $state(false);

  let layer = $state<HTMLElement>();
  let sharkEl = $state<SVGSVGElement>();
  let caveEl = $state<SVGSVGElement>();
  let diverEl = $state<SVGSVGElement>();
  let grouperEl = $state<SVGSVGElement>();
  let fishEls: SVGSVGElement[] = $state([]);

  const opacity = $derived(Math.max(0, Math.min(1, 1 - scroll / SCHOOL_FADE_PX)));
  let visible = $derived(opacity > 0);
  let deepTop = $derived(deep.top);
  let deepBottom = $derived(deep.bottom);

  function between(range: number[]): number {
    return range[0] + Math.random() * (range[1] - range[0]);
  }

  function pickEvent(): Event {
    let roll = Math.random();
    for (const [kind, weight] of EVENT_WEIGHTS) {
      roll -= weight;
      if (roll <= 0) return kind;
    }
    return 'shark';
  }

  function measure() {
    bounds.width = window.innerWidth;
    bounds.height = window.innerHeight;
    measureMouth();
    measureAvoid();
  }

  function measureMouth() {
    if (caveEl) {
      const rect = caveEl.getBoundingClientRect();
      mouth.x = rect.left + rect.width * 0.47;
      mouth.y = rect.top + rect.height * 0.86;
    }
  }

  /** The whole text block, for the shark's and the divers' lanes. */
  let textBox: Rect | undefined;

  /** The avoided boxes in document coordinates, measured on layout changes; the scroll is applied per frame. */
  let textDoc: Rect | undefined;
  let avoidDoc: Rect[] = [];

  function shifted(rect: Rect, dy: number): Rect {
    return { left: rect.left, top: rect.top + dy, right: rect.right, bottom: rect.bottom + dy };
  }

  /** Put the measured boxes in viewport coordinates for the current scroll, without touching layout. */
  function syncAvoid() {
    const dy = -window.scrollY;
    textBox = textDoc && shifted(textDoc, dy);
    bounds.avoid = avoidDoc.map((rect) => shifted(rect, dy));
  }

  /** The ink of one child of the text block: its text and controls, not the empty line after them. */
  function inkRect(el: Element): Rect {
    const range = document.createRange();
    range.selectNodeContents(el);
    const r = range.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  }

  /** Read the text block's layout: on resize, font load, the end of the intro and when the block resizes. */
  function measureAvoid() {
    if (!avoid) return;
    const dy = window.scrollY;
    const rect = avoid.getBoundingClientRect();
    textDoc = shifted(
      { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
      dy,
    );
    // On a phone the text fills the width: the school swims above and below it.
    if (bounds.width < 768) {
      avoidDoc = [
        shifted(
          { left: -bounds.width, top: rect.top, right: bounds.width * 2, bottom: rect.bottom },
          dy,
        ),
      ];
      syncAvoid();
      return;
    }
    // On a wide screen the block is as wide as its widest line, so the water beside the name stays open.
    // One box, not one per line: a fish must never be wedged between two lines.
    const inks = [...avoid.children]
      .map(inkRect)
      .filter((r) => r.right > r.left && r.bottom > r.top);
    if (!inks.length) return;
    avoidDoc = [
      shifted(
        {
          left: Math.min(...inks.map((r) => r.left)),
          top: rect.top,
          right: Math.max(...inks.map((r) => r.right)),
          bottom: rect.bottom,
        },
        dy,
      ),
    ];
    syncAvoid();
  }

  /** With reduced motion the school hangs still in one frame, clear of the text. */
  function settleStill() {
    if (!still) return;
    clearSchool(school, bounds.avoid);
    for (let i = 0; i < STILL_WARMUP_STEPS; i++) stepSchool(school, [], bounds, 1 / 60, i / 60);
    render(0);
  }

  function remeasure() {
    measureAvoid();
    settleStill();
  }

  $effect(() => {
    if (!avoid) return;
    const observer = new ResizeObserver(remeasure);
    observer.observe(avoid);
    remeasure();
    return () => observer.disconnect();
  });

  /** A lane for the shark: below the text block if there is room, else above it. */
  function sharkLane(): number {
    const text = textBox;
    const floor = bounds.height - 90;
    if (!text || floor - (text.bottom + 60) >= 80) {
      const top = text ? text.bottom + 60 : bounds.height * 0.2;
      return top + Math.random() * (floor - top);
    }
    return Math.max(90, text.top - 60 - Math.random() * 60);
  }

  /** One-step ink: a silhouette below the contour takes the depth ink. */
  function inDeep(y: number): boolean {
    return y >= deepTop && y < deepBottom;
  }

  function render(time: number) {
    school.forEach((fish, i) => {
      const el = fishEls[i];
      if (!el) return;
      const { angle, flip } = headingDeg(fish.vel);
      el.style.transform = `translate(${fish.pos.x}px, ${fish.pos.y}px) scale(${fish.size}) scaleX(${flip ? -1 : 1}) rotate(${angle}deg)`;
      el.classList.toggle('panic', fish.panic > 0.25);
      el.classList.toggle('deep', inDeep(fish.pos.y));
    });
    if (sharkEl) {
      const bob = Math.sin(time * 0.9) * 10;
      sharkEl.style.transform = `translate(${shark.x}px, ${shark.y + bob}px) scaleX(${shark.dir})`;
      sharkEl.style.visibility = shark.active ? 'visible' : 'hidden';
      sharkEl.classList.toggle('deep', inDeep(shark.y));
    }
    const visitorEl = visitor.kind === 'diver' ? diverEl : grouperEl;
    for (const el of [diverEl, grouperEl]) {
      if (!el) continue;
      if (el !== visitorEl || !visitor.active) {
        el.style.visibility = 'hidden';
        continue;
      }
      const bob = Math.sin(time * (visitor.kind === 'diver' ? 0.6 : 1.1)) * 6;
      el.style.transform = `translate(${visitor.x}px, ${visitor.y + bob}px)`;
      el.style.opacity = String(visitor.fade);
      el.style.visibility = 'visible';
      el.classList.toggle('deep', inDeep(visitor.y));
    }
  }

  onMount(() => {
    if (!layer) return;
    measure();
    clearSchool(school, bounds.avoid);
    const onResize = () => {
      measure();
      settleStill();
    };
    const onIntroEnd = () => remeasure();
    window.addEventListener('resize', onResize);
    window.addEventListener('hero-intro-end', onIntroEnd);
    void document.fonts?.ready.then(remeasure);
    const stopListening = () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('hero-intro-end', onIntroEnd);
    };
    if (reducedMotion()) {
      still = true;
      swimming = true;
      settleStill();
      return stopListening;
    }
    render(0);

    let frame = 0;
    let last = 0;
    let running = false;
    let cancelled = false;
    let eventTimer: ReturnType<typeof setTimeout> | undefined;
    let tween: { cancel(): void } | undefined;

    const loop = (now: number) => {
      if (!running) return;
      const dt = last ? (now - last) / 1000 : 1 / 60;
      last = now;
      syncAvoid();
      stepSchool(school, [shark, visitor], bounds, dt, now / 1000);
      render(now / 1000);
      swimming = true;
      frame = requestAnimationFrame(loop);
    };
    const start = () => {
      if (running || cancelled || document.hidden || !visible) return;
      running = true;
      last = 0;
      frame = requestAnimationFrame(loop);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(frame);
    };

    const scheduleEvent = (range: number[]) => {
      clearTimeout(eventTimer);
      eventTimer = setTimeout(runEvent, between(range));
    };
    const runEvent = () => {
      if (cancelled || shark.active || visitor.active) return;
      if (document.hidden || !visible) {
        scheduleEvent([4000, 8000]);
        return;
      }
      void import('animejs').then(({ animate }) => {
        if (cancelled) return;
        const kind = pickEvent();
        if (kind === 'shark') {
          shark.dir = Math.random() < 0.5 ? 1 : -1;
          const from = shark.dir === 1 ? -SHARK_WIDTH : bounds.width + SHARK_WIDTH;
          const to = shark.dir === 1 ? bounds.width + SHARK_WIDTH : -SHARK_WIDTH;
          shark.x = from;
          syncAvoid();
          shark.y = sharkLane();
          shark.active = true;
          tween = animate(shark, {
            x: [from, to],
            y: [shark.y, shark.y + (Math.random() - 0.5) * 40],
            duration: 11000 + Math.random() * 4000,
            ease: 'linear',
            onComplete: () => {
              shark.active = false;
              scheduleEvent(NEXT_EVENT_MS);
            },
          });
          return;
        }
        measureMouth();
        syncAvoid();
        visitor.kind = kind;
        visitor.x = -220;
        const clear = (textBox?.bottom ?? 110) + 40;
        visitor.y = Math.min(mouth.y - 40, Math.max(clear, mouth.y - 160 - Math.random() * 140));
        visitor.fade = 1;
        visitor.active = true;
        const settle = { x: mouth.x - 150, y: mouth.y - 120 };
        tween = animate(visitor, {
          x: [
            { to: settle.x, duration: 13000 },
            { to: mouth.x + 20, duration: 3200 },
          ],
          y: [
            { to: settle.y, duration: 13000 },
            { to: mouth.y - 10, duration: 3200 },
          ],
          fade: [
            { to: 1, duration: 14600 },
            { to: 0, duration: 1600 },
          ],
          ease: 'inOutSine',
          onComplete: () => {
            visitor.active = false;
            scheduleEvent(NEXT_EVENT_MS);
          },
        });
      });
    };

    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);
    start();
    scheduleEvent(FIRST_EVENT_MS);

    const unwatch = $effect.root(() => {
      $effect(() => {
        if (visible) start();
        else stop();
      });
    });

    return () => {
      cancelled = true;
      stop();
      unwatch();
      clearTimeout(eventTimer);
      tween?.cancel();
      document.removeEventListener('visibilitychange', onVisibility);
      stopListening();
    };
  });
</script>

<div class="sea" aria-hidden="true">
  <div
    class="school"
    class:swimming
    bind:this={layer}
    style:opacity
    style:transform={still ? `translateY(${-scroll}px)` : undefined}
    hidden={!visible}
  >
    {#each school as fish, i (fish.id)}
      <svg
        bind:this={fishEls[i]}
        class="fish"
        viewBox="0 0 44 22"
        style="opacity: {0.4 + fish.layer * 0.35}; --wag: {0.55 + fish.layer * 0.35}s"
      >
        <path class="tail" d="M13 11 L1 3 L4 11 L1 19 Z" />
        <path d="M42 11 C35 3 22 2 12 11 C22 20 35 19 42 11 Z" />
        <path d="M18 5.5 C22 1 28 1 32 4.5 Z" />
        <circle class="eye" cx="36" cy="9.5" r="1.3" />
      </svg>
    {/each}

    <svg bind:this={sharkEl} class="shark" viewBox="0 0 220 90">
      <path class="tail" d="M46 44 L6 6 L24 44 L18 76 Z" />
      <path
        d="M218 48 C200 34 160 24 120 26 C95 27 70 34 44 44 C70 52 95 60 120 62 C160 64 200 60 218 48 Z"
      />
      <path d="M98 27 L116 2 L134 27 Z" />
      <path d="M170 29 L178 20 L186 30 Z" />
      <path d="M112 60 L98 86 L140 66 Z" />
      <circle class="eye" cx="200" cy="44" r="2" />
    </svg>

    <svg bind:this={grouperEl} class="grouper" viewBox="0 0 120 60">
      <path class="tail" d="M32 30 L4 12 L12 30 L4 48 Z" />
      <path d="M112 30 C100 10 60 6 30 22 C20 27 22 34 30 38 C60 54 100 50 112 30 Z" />
      <path d="M45 16 C60 2 85 4 98 15 Z" />
      <path d="M60 40 L50 56 L76 46 Z" />
      <circle class="eye" cx="100" cy="26" r="2.5" />
    </svg>

    <svg bind:this={diverEl} class="diver" viewBox="0 0 160 70">
      <path class="beam" d="M150 41 L268 18 L268 64 Z" />
      <path class="fin" d="M52 36 L22 40 L10 33 L0 44 L16 51 L54 45 Z" />
      <rect x="46" y="9" width="54" height="14" rx="7" />
      <rect x="98" y="12" width="9" height="7" rx="2" />
      <path d="M48 26 C70 20 100 22 120 30 C116 44 72 47 48 41 Z" />
      <circle cx="128" cy="33" r="9" />
      <rect class="mask" x="131" y="29" width="8" height="7" rx="2" />
      <path d="M108 34 L140 40 L142 46 L112 45 Z" />
      <rect x="138" y="38" width="13" height="7" rx="2" />
    </svg>
  </div>

  <!-- The cave in section, as a chart draws it: hachured rock in chart blue, the
       flooded passage in the shallow band's blue and the guideline running in. -->
  <svg
    bind:this={caveEl}
    class="cave"
    viewBox="0 0 400 260"
    preserveAspectRatio="xMaxYMax meet"
    class:gone={caveFade <= 0}
    style:opacity={caveFade}
  >
    <defs>
      <pattern id="cave-hachure" width="9" height="9" patternUnits="userSpaceOnUse">
        <path d="M-2 11 L11 -2" />
      </pattern>
    </defs>
    <path
      class="rock"
      d="M0 260 C34 252 64 238 90 214 C116 190 126 150 160 128 C196 104 214 70 262 52 C302 38 350 40 400 30 L400 260 Z"
    />
    <path
      class="hachure"
      d="M0 260 C34 252 64 238 90 214 C116 190 126 150 160 128 C196 104 214 70 262 52 C302 38 350 40 400 30 L400 260 Z"
    />
    <path
      class="passage"
      d="M128 260 C130 226 150 196 184 188 C214 182 246 196 272 214 C300 232 330 236 366 230 C384 228 396 232 400 236 L400 260 Z"
    />
    <path
      class="outline"
      d="M0 260 C34 252 64 238 90 214 C116 190 126 150 160 128 C196 104 214 70 262 52 C302 38 350 40 400 30"
    />
    <path
      class="outline"
      d="M128 260 C130 226 150 196 184 188 C214 182 246 196 272 214 C300 232 330 236 366 230 C384 228 396 232 400 236"
    />
    <path class="line" d="M150 252 L176 222 L232 218 L300 238 L400 246" />
    <path class="arrow" d="M158 236 L150 252 L166 246" />
  </svg>
</div>

<style>
  .sea {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 1;
    overflow: hidden;
  }
  .school {
    position: absolute;
    inset: 0;
    visibility: hidden;
  }
  .school.swimming {
    visibility: visible;
  }
  .school[hidden] {
    display: none;
  }
  .fish,
  .shark,
  .grouper,
  .diver {
    position: absolute;
    top: 0;
    left: 0;
    overflow: visible;
    fill: var(--c-ink-surface);
    will-change: transform;
  }
  .fish:global(.deep),
  .shark:global(.deep),
  .grouper:global(.deep),
  .diver:global(.deep) {
    fill: var(--c-ink-depth);
  }
  .fish {
    width: 44px;
    height: 22px;
    margin: -11px 0 0 -22px;
  }
  .shark {
    width: 240px;
    height: 98px;
    margin: -49px 0 0 -120px;
    visibility: hidden;
    opacity: 0.55;
  }
  .grouper {
    width: 150px;
    height: 75px;
    margin: -37px 0 0 -75px;
    visibility: hidden;
    opacity: 0.55;
  }
  .diver {
    width: 190px;
    height: 83px;
    margin: -41px 0 0 -95px;
    visibility: hidden;
    opacity: 0.7;
  }
  .diver .beam {
    fill: var(--color-accent-soft);
    opacity: 0.7;
  }
  .diver .fin {
    transform-box: fill-box;
    transform-origin: right center;
    animation: kick 1.4s ease-in-out infinite alternate;
  }
  .eye,
  .mask {
    fill: var(--c-surface-light);
  }
  :global(.deep) .eye,
  :global(.deep) .mask {
    fill: var(--c-mid);
  }
  .cave {
    position: absolute;
    right: 0;
    bottom: 0;
    width: clamp(160px, 30vw, 460px);
    height: auto;
    aspect-ratio: 400 / 260;
  }
  .cave.gone {
    display: none;
  }
  .cave .rock {
    fill: var(--color-bg-elevated);
  }
  .cave pattern path {
    stroke: var(--color-accent);
    stroke-width: 1;
    opacity: 0.45;
  }
  .cave .hachure {
    fill: url(#cave-hachure);
  }
  .cave .passage {
    fill: var(--c-shallow);
  }
  .cave .outline {
    fill: none;
    stroke: var(--color-accent);
    stroke-width: var(--rule-ink);
    vector-effect: non-scaling-stroke;
  }
  .cave .line,
  .cave .arrow {
    fill: none;
    stroke: var(--c-ink-depth);
    stroke-width: var(--rule-ink);
    vector-effect: non-scaling-stroke;
  }
  .cave .line {
    stroke-dasharray: 6 4;
  }
  .tail {
    transform-box: fill-box;
    transform-origin: right center;
    animation: wag var(--wag, 0.7s) ease-in-out infinite alternate;
  }
  .fish:global(.panic) .tail {
    animation-duration: 0.18s;
  }
  .shark .tail {
    animation-duration: 1.6s;
  }
  .grouper .tail {
    animation-duration: 1.1s;
  }
  @keyframes wag {
    from {
      transform: rotate(-14deg);
    }
    to {
      transform: rotate(14deg);
    }
  }
  @keyframes kick {
    from {
      transform: rotate(-9deg);
    }
    to {
      transform: rotate(9deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .tail,
    .diver .fin {
      animation: none;
    }
  }
</style>
