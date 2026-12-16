/**
 * The front page is a chart's cross-section: static bathymetric bands painted
 * down the page (see DESIGN.md, "The descent"). The page marks them up and this
 * module reads them back while scrolling:
 *
 * - `[data-depth]` anchors give the dive profile the gauge follows: the depth
 *   at the element's top (or `data-depth-at="middle|bottom"`), and with
 *   `data-phase` the phase of the stretch that starts there.
 * - `[data-band]` elements are the bands; the header takes the band under it.
 * - `[data-contour="in"|"out"]` are the two hard contour edges where the ink
 *   switches from chart ink to depth ink and back, in one step.
 */

export type Phase = 'surface' | 'descending' | 'bottom' | 'ascending' | 'safety stop' | 'surfaced';

export type Anchor = { y: number; depth: number; phase: Phase };

export type Zone = 'surface' | 'depth';

export type Band = { top: number; bottom: number; band: string; zone: Zone };

export type DescentState = {
  /** How far the page is scrolled, in CSS pixels. */
  scroll: number;
  /** The gauge reading at the reading line (the middle of the viewport), in metres. */
  depth: number;
  phase: Phase;
  /** The stretch printed in depth ink, in viewport pixels; empty when it is out of view. */
  deep: { top: number; bottom: number };
  /** The band under the header: CSS values for `--descent-bg` and `--descent-ink`, and its colour zone. */
  header: { bg: string; ink: string; zone: Zone };
};

const PHASES: Phase[] = ['surface', 'descending', 'bottom', 'ascending', 'safety stop', 'surfaced'];

function asPhase(value: string | undefined, fallback: Phase): Phase {
  return PHASES.includes(value as Phase) ? (value as Phase) : fallback;
}

/** Depth and phase at document position `y` on a piecewise-linear profile. */
export function profileAt(y: number, anchors: Anchor[]): { depth: number; phase: Phase } {
  if (!anchors.length) return { depth: 0, phase: 'surface' };
  const sorted = [...anchors].sort((a, b) => a.y - b.y);
  if (y <= sorted[0].y) return { depth: sorted[0].depth, phase: sorted[0].phase };
  let i = 0;
  while (i < sorted.length - 1 && sorted[i + 1].y <= y) i++;
  const from = sorted[i];
  const to = sorted[i + 1];
  if (!to || to.y === from.y) return { depth: from.depth, phase: from.phase };
  const t = (y - from.y) / (to.y - from.y);
  const depth = from.depth + (to.depth - from.depth) * t;
  return { depth: Math.round(depth * 10) / 10, phase: from.phase };
}

/** The band containing document position `y`, or the nearest one above it. */
export function bandAt(y: number, bands: Band[]): Band | undefined {
  let found: Band | undefined;
  for (const band of bands) {
    if (band.top <= y && (!found || band.top >= found.top)) found = band;
  }
  return found;
}

/** For the header: the band's own token, the ink of its zone and the zone itself. */
export function bandColors(band: Band | undefined): { bg: string; ink: string; zone: Zone } {
  if (!band) return { bg: 'var(--c-surface-light)', ink: 'var(--c-ink-surface)', zone: 'surface' };
  const zone = band.zone;
  return {
    bg: `var(--c-${band.band})`,
    ink: zone === 'depth' ? 'var(--c-ink-depth)' : 'var(--c-ink-surface)',
    zone,
  };
}

const AT: Record<string, number> = { top: 0, middle: 0.5, bottom: 1 };

/** Read the profile, bands and contours from the page, in document pixels. */
export function measure(root: HTMLElement, scrollY: number) {
  const docY = (el: Element, at = 0) => {
    const rect = el.getBoundingClientRect();
    return rect.top + scrollY + rect.height * at;
  };
  const anchors: Anchor[] = [];
  let phase: Phase = 'surface';
  root.querySelectorAll<HTMLElement>('[data-depth]').forEach((el) => {
    phase = asPhase(el.dataset.phase, phase);
    anchors.push({
      y: docY(el, AT[el.dataset.depthAt ?? 'top'] ?? 0),
      depth: Number(el.dataset.depth) || 0,
      phase,
    });
  });
  const bands: Band[] = [];
  root.querySelectorAll<HTMLElement>('[data-band]').forEach((el) => {
    const rect = el.getBoundingClientRect();
    bands.push({
      top: rect.top + scrollY,
      bottom: rect.bottom + scrollY,
      band: el.dataset.band ?? 'surface-light',
      zone: el.dataset.zone === 'depth' ? 'depth' : 'surface',
    });
  });
  const contourIn = root.querySelector('[data-contour="in"]');
  const contourOut = root.querySelector('[data-contour="out"]');
  const deep = {
    top: contourIn ? docY(contourIn) : Infinity,
    bottom: contourOut ? docY(contourOut) : Infinity,
  };
  return { anchors, bands, deep };
}

/**
 * Follow the scroll: the gauge reading at the middle of the viewport, the band
 * under the header and where the depth ink starts and stops on screen.
 *
 * A plain scroll listener, one measurement per frame. It keeps working with
 * reduced motion because the gauge is content, not decoration.
 */
export function startDescent(
  root: HTMLElement,
  onChange: (state: DescentState) => void,
  headerHeight = 68,
): () => void {
  let ticking = false;

  const update = () => {
    ticking = false;
    const scroll = Math.max(0, window.scrollY);
    const { anchors, bands, deep } = measure(root, scroll);
    const { depth, phase } = profileAt(scroll + window.innerHeight / 2, anchors);
    onChange({
      scroll,
      depth,
      phase,
      deep: { top: deep.top - scroll, bottom: deep.bottom - scroll },
      header: bandColors(bandAt(scroll + headerHeight / 2, bands)),
    });
  };

  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };

  update();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(onScroll);
  observer?.observe(root);
  return () => {
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    observer?.disconnect();
  };
}
