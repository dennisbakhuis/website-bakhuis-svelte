import { describe, expect, it, vi } from 'vitest';
import {
  bandAt,
  bandColors,
  profileAt,
  startDescent,
  type Anchor,
  type DescentState,
} from './descent';

const profile: Anchor[] = [
  { y: 0, depth: 0, phase: 'surface' },
  { y: 600, depth: 0, phase: 'descending' },
  { y: 1000, depth: 10, phase: 'descending' },
  { y: 3000, depth: 40, phase: 'bottom' },
  { y: 3400, depth: 44.4, phase: 'ascending' },
  { y: 4000, depth: 5, phase: 'safety stop' },
  { y: 4100, depth: 5, phase: 'ascending' },
  { y: 4300, depth: 0, phase: 'surfaced' },
];

describe('profileAt', () => {
  it('stays at the surface over the hero', () => {
    expect(profileAt(300, profile)).toEqual({ depth: 0, phase: 'surface' });
  });

  it('interpolates between anchors and keeps one decimal', () => {
    expect(profileAt(800, profile)).toEqual({ depth: 5, phase: 'descending' });
    expect(profileAt(3200, profile)).toEqual({ depth: 42.2, phase: 'bottom' });
  });

  it('reaches the deepest point, holds the safety stop and surfaces', () => {
    expect(profileAt(3400, profile)).toEqual({ depth: 44.4, phase: 'ascending' });
    expect(profileAt(4050, profile)).toEqual({ depth: 5, phase: 'safety stop' });
    expect(profileAt(4300, profile)).toEqual({ depth: 0, phase: 'surfaced' });
    expect(profileAt(9000, profile)).toEqual({ depth: 0, phase: 'surfaced' });
  });

  it('does not depend on the anchor order and copes with no anchors', () => {
    expect(profileAt(800, [...profile].reverse()).depth).toBe(5);
    expect(profileAt(800, [])).toEqual({ depth: 0, phase: 'surface' });
  });
});

describe('bands', () => {
  const bands = [
    { top: 0, bottom: 900, band: 'surface-light', zone: 'surface' as const },
    { top: 900, bottom: 1800, band: 'shallow', zone: 'depth' as const },
  ];

  it('finds the band under a point and its ink in one step', () => {
    expect(bandColors(bandAt(899, bands))).toEqual({
      bg: 'var(--c-surface-light)',
      ink: 'var(--c-ink-surface)',
      zone: 'surface',
    });
    expect(bandColors(bandAt(900, bands))).toEqual({
      bg: 'var(--c-shallow)',
      ink: 'var(--c-ink-depth)',
      zone: 'depth',
    });
  });
});

describe('startDescent', () => {
  it('reads the profile from the page and follows the scroll', () => {
    const root = document.createElement('div');
    const place = (el: HTMLElement, top: number, height: number) => {
      el.getBoundingClientRect = () =>
        ({ top: top - window.scrollY, bottom: top + height - window.scrollY, height }) as DOMRect;
      root.append(el);
    };
    const hero = document.createElement('section');
    hero.dataset.depth = '0';
    hero.dataset.phase = 'surface';
    hero.dataset.band = 'surface-light';
    hero.dataset.zone = 'surface';
    place(hero, 0, 1000);
    const about = document.createElement('section');
    about.dataset.depth = '10';
    about.dataset.phase = 'descending';
    about.dataset.band = 'shallow';
    about.dataset.zone = 'depth';
    about.dataset.contour = 'in';
    place(about, 1000, 1000);
    const start = document.createElement('i');
    start.dataset.depth = '0';
    start.dataset.depthAt = 'bottom';
    start.dataset.phase = 'descending';
    place(start, 0, 600);

    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    const states: DescentState[] = [];
    const stop = startDescent(root, (s) => states.push(s));
    expect(states[0]).toMatchObject({ scroll: 0, depth: 0, phase: 'surface' });
    expect(states[0].deep.top).toBe(1000);
    expect(states[0].header.ink).toBe('var(--c-ink-surface)');

    Object.defineProperty(window, 'scrollY', { value: 1000, configurable: true });
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 1;
    });
    window.dispatchEvent(new Event('scroll'));
    const last = states.at(-1)!;
    expect(last).toMatchObject({ scroll: 1000, depth: 10, phase: 'descending' });
    expect(last.deep.top).toBe(0);
    expect(last.header).toEqual({
      bg: 'var(--c-shallow)',
      ink: 'var(--c-ink-depth)',
      zone: 'depth',
    });
    stop();
  });
});
