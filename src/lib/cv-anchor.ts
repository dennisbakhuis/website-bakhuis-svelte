/**
 * Keep the reader's place when the CV changes version: the entry under the reading line stays
 * where it is on the screen, and tells its other story there.
 */

export type CvAnchor = { id: string; section: string; top: number };

function anchors(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('[data-anchor]')];
}

function sectionOf(element: HTMLElement): string {
  return element.closest<HTMLElement>('[data-section]')?.dataset.section ?? '';
}

/**
 * The entry at `line` px from the top of the window, or null above the first one. An entry that
 * begins within `reach` px under the line is the place too: its title is the first thing read.
 */
export function anchorAt(root: HTMLElement, line: number, reach = 0): CvAnchor | null {
  const passed = anchors(root).filter(
    (element) => element.getBoundingClientRect().top <= line + reach,
  );
  const element = passed.at(-1);
  if (!element?.dataset.anchor) return null;
  return {
    id: element.dataset.anchor,
    section: sectionOf(element),
    top: element.getBoundingClientRect().top,
  };
}

/** How far to scroll so the anchor, or else its section, is back where it was. */
export function shiftTo(root: HTMLElement, anchor: CvAnchor): number {
  const target =
    anchors(root).find((element) => element.dataset.anchor === anchor.id) ??
    root.querySelector(`[data-section="${anchor.section}"]`);
  return target ? target.getBoundingClientRect().top - anchor.top : 0;
}
