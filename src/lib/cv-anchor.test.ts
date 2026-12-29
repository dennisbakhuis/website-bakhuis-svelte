import { describe, expect, it } from 'vitest';
import { anchorAt, shiftTo } from './cv-anchor';

/** Sections of entries, laid out at the given tops. */
function page(sections: Record<string, Record<string, number>>): HTMLElement {
  const root = document.createElement('div');
  for (const [name, entries] of Object.entries(sections)) {
    const section = root.appendChild(document.createElement('section'));
    section.dataset.section = name;
    const tops = Object.entries(entries);
    section.getBoundingClientRect = () => ({ top: tops[0][1] }) as DOMRect;
    for (const [id, top] of tops) {
      const entry = section.appendChild(document.createElement('div'));
      entry.dataset.anchor = id;
      entry.getBoundingClientRect = () => ({ top }) as DOMRect;
    }
  }
  return root;
}

describe('the reading place', () => {
  const before = page({ work: { tennet: -400, ecare: 120, tax: 600 } });

  it('is the last entry that began above the line', () => {
    expect(anchorAt(before, 180)).toEqual({ id: 'ecare', section: 'work', top: 120 });
  });

  it('is an entry that begins just under the line, when the line reaches that far', () => {
    const rows = page({ work: { tennet: -400, ecare: 320, tax: 900 } });
    expect(anchorAt(rows, 180)?.id).toBe('tennet');
    expect(anchorAt(rows, 180, 200)?.id).toBe('ecare');
  });

  it('is nothing at the top of the page', () => {
    expect(anchorAt(page({ work: { tennet: 700 } }), 180)).toBeNull();
  });

  it('comes back to the same height', () => {
    const anchor = anchorAt(before, 180)!;
    expect(shiftTo(page({ research: { phd: 100 }, work: { ecare: 2120 } }), anchor)).toBe(2000);
  });

  it('falls back to the section, then stays put', () => {
    const anchor = anchorAt(before, 180)!;
    expect(shiftTo(page({ work: { tennet: 900 } }), anchor)).toBe(780);
    expect(shiftTo(page({ research: { phd: 100 } }), anchor)).toBe(0);
  });
});
