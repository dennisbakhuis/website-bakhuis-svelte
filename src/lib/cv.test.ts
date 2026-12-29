import { describe, expect, it } from 'vitest';
import {
  CV_AUTHOR,
  CV_VIEWS,
  cvEntries,
  cvHref,
  cvInterests,
  cvLanes,
  cvPapers,
  cvProfile,
  cvSections,
  cvSkills,
  cvViewFrom,
  entriesIn,
  isFirstAuthor,
  skillsIn,
  yearsOf,
  type CvView,
} from './cv';

const shown = (view: CvView) =>
  cvSections[view].flatMap((section) =>
    entriesIn(view, section.id).map((entry) => ({ ...entry, section: section.id })),
  );

describe('one CV, two tellings', () => {
  it.each(CV_VIEWS)('shows every entry once in %s, or says why not', (view) => {
    const ids = shown(view).map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { id, tellings } of cvEntries) {
      const telling = tellings[view];
      if (telling.weight === 'out') {
        expect(telling.why, `${id} is left out of ${view}`).not.toBe('');
        expect(ids).not.toContain(id);
      } else expect(ids, `${id} is missing from ${view}`).toContain(id);
    }
  });

  it('keeps all jobs and studies in both versions', () => {
    const lived = cvEntries.filter((entry) => entry.kind !== 'project').map((entry) => entry.id);
    expect(lived).toHaveLength(10);
    for (const view of CV_VIEWS)
      expect(shown(view).map((entry) => entry.id)).toEqual(expect.arrayContaining(lived));
  });

  it('gives an entry the same title, place and years in both', () => {
    const facts = (view: CvView) =>
      Object.fromEntries(
        shown(view).map(({ id, title, org, place, from, to }) => [
          id,
          { title, org, place, from, to },
        ]),
      );
    expect(facts('academia')).toEqual(facts('business'));
  });

  it('has years that can be true', () => {
    for (const { id, from, to } of cvEntries) {
      if (from === undefined || to === undefined) continue;
      expect(from, id).toBeGreaterThan(2000);
      if (to !== null) expect(to, id).toBeGreaterThanOrEqual(from);
    }
    expect(cvEntries.filter((entry) => entry.to === null).map((entry) => entry.id)).toEqual([
      'tennet',
    ]);
  });

  it('puts work first for business, and research and education for academia', () => {
    expect(cvSections.business[0].id).toBe('work');
    expect(cvSections.academia.slice(0, 2).map((section) => section.id)).toEqual([
      'research',
      'education',
    ]);
    expect(entriesIn('business', 'work').map((entry) => entry.id)).toEqual([
      'tennet',
      'ecare',
      'belastingdienst',
      'postdoc',
      'phd-research',
      'micronit',
    ]);
    expect(entriesIn('academia', 'research').map((entry) => entry.id)).toEqual([
      'postdoc',
      'phd-research',
    ]);
  });

  it('draws every dated job and study on the time strip, the PhD once', () => {
    const drawn = cvLanes.flatMap((lane) => lane.entries).sort();
    const lived = cvEntries.filter((entry) => entry.kind !== 'project').map((entry) => entry.id);
    expect(drawn).toEqual(lived.filter((id) => id !== 'phd' && id !== 'bed').sort());
  });

  it('shows the teaching degree without years', () => {
    const bed = cvEntries.find((entry) => entry.id === 'bed');
    expect(bed).toBeDefined();
    expect(yearsOf(bed!)).toBe('');
  });

  it('uses every skill', () => {
    for (const skill of cvSkills) expect(skill.business ?? skill.academia, skill.name).toBeTruthy();
    for (const view of CV_VIEWS)
      for (const group of skillsIn(view))
        expect(group.names.length, group.title).toBeGreaterThan(0);
  });

  it('writes years as a range, a single year or up to now', () => {
    expect(yearsOf({ from: 2015, to: 2019 })).toBe('2015–2019');
    expect(yearsOf({ from: 2019, to: 2019 })).toBe('2019');
    expect(yearsOf({ from: 2022, to: null })).toBe('2022–now');
  });
});

describe('the papers', () => {
  it('are 13, five as first author, each with Dennis among the authors', () => {
    expect(cvPapers).toHaveLength(13);
    expect(cvPapers.filter(isFirstAuthor)).toHaveLength(5);
    for (const paper of cvPapers)
      expect(paper.authors.filter((author) => author === CV_AUTHOR)).toHaveLength(1);
  });

  it('are listed once, newest first, with an arXiv number', () => {
    expect(new Set(cvPapers.map((paper) => paper.arxiv)).size).toBe(cvPapers.length);
    for (const paper of cvPapers) expect(paper.arxiv).toMatch(/^\d{4}\.\d{5}$/);
    const years = cvPapers.map((paper) => paper.year);
    expect(years).toEqual([...years].sort((a, b) => b - a));
  });
});

describe('the address', () => {
  it('names the version, business by default', () => {
    expect(cvViewFrom(new URLSearchParams())).toBe('business');
    expect(cvViewFrom(new URLSearchParams('view=academia'))).toBe('academia');
    expect(cvViewFrom(new URLSearchParams('view=toString'))).toBe('business');
    for (const view of CV_VIEWS)
      expect(cvViewFrom(new URL(cvHref(view), 'https://x.test').searchParams)).toBe(view);
  });
});

describe('what stays off the page', () => {
  const all = JSON.stringify([cvEntries, cvProfile, cvSections, cvInterests, cvSkills]);

  it('has no e-mail address, phone number or postcode', () => {
    expect(all).not.toMatch(/[\w.]+@[\w.]+/);
    expect(all).not.toMatch(/\+\d{2}|\b06[ -]?\d/);
    expect(all).not.toMatch(/\b\d{4} ?[A-Z]{2}\b/);
  });

  it('keeps dashes out of the running text', () => {
    expect(all).not.toMatch(/[–—]/);
  });
});
