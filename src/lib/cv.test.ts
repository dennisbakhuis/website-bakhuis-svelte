import { describe, expect, it } from 'vitest';
import {
  CV_AUTHOR,
  CV_MODES,
  CV_VIEWS,
  cvBothSections,
  cvEntries,
  cvHref,
  cvInterests,
  cvModeFrom,
  cvPapers,
  cvProfile,
  cvRole,
  cvSections,
  cvSkills,
  entriesIn,
  isFirstAuthor,
  saysMore,
  sectionsOf,
  skillsIn,
  toldIn,
  viewsOf,
  yearsLine,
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

  it('names the title that stands under the name', () => {
    const tennet = cvEntries.find((entry) => entry.id === 'tennet')!;
    expect(cvRole.business).toBe(`${tennet.title} at TenneT`);
    expect(cvRole.academia).toBe('Experimental physicist, now working on AI');
  });

  it('tells TenneT as three questions and four named parts of the work', () => {
    const told = toldIn(
      cvEntries.find((entry) => entry.id === 'tennet')!,
      'business',
    )!;
    expect(told.questions?.lead).toContain('I help set the direction for agentic AI');
    expect(told.questions?.items).toHaveLength(3);
    for (const question of told.questions!.items) expect(question).toMatch(/\?$/);
    expect(told.strands?.map((strand) => strand.title)).toEqual([
      'AI Gateway',
      'Technology scouting',
      'Innovation process',
      'Document AI',
    ]);
  });

  it('shows a detail only in the version it is meant for', () => {
    const msc = cvEntries.find((entry) => entry.id === 'msc')!;
    expect(toldIn(msc, 'academia')!.details.map((detail) => detail.label)).toEqual([
      'Thesis',
      'Supervisors',
    ]);
    expect(toldIn(msc, 'business')!.details).toEqual([]);
    expect(saysMore(toldIn(msc, 'business')!)).toBe(false);
    expect(saysMore(toldIn(msc, 'academia')!)).toBe(true);
  });

  it('shows the teaching degree without years', () => {
    const bed = cvEntries.find((entry) => entry.id === 'bed');
    expect(bed).toBeDefined();
    expect(yearsOf(bed!)).toBe('');
  });

  it('keeps the business skills to a short list in three groups', () => {
    const groups = skillsIn('business');
    expect(groups.map((group) => group.title)).toEqual([
      'AI and language',
      'Innovation and people',
      'Building and running it',
    ]);
    const names = groups.flatMap((group) => group.names);
    expect(names.length).toBeGreaterThanOrEqual(12);
    expect(names.length).toBeLessThanOrEqual(16);
    expect(names).toEqual(
      expect.arrayContaining(['Generative and agentic AI', 'Technology scouting']),
    );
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

describe('both versions side by side', () => {
  it('shows one version, or the two next to each other', () => {
    expect(viewsOf('business')).toEqual(['business']);
    expect(viewsOf('academia')).toEqual(['academia']);
    expect(viewsOf('both')).toEqual(['business', 'academia']);
  });

  it('puts every job and study on one line of years, the newest first', () => {
    expect(yearsLine().map((entry) => entry.id)).toEqual([
      'tennet',
      'ecare',
      'belastingdienst',
      'postdoc',
      'phd-research',
      'phd',
      'micronit',
      'msc',
      'bsc',
      'bed',
    ]);
  });

  it('keeps the side projects in a section of their own, and shows every entry once', () => {
    const sections = sectionsOf('both');
    expect(sections.map((section) => section.id)).toEqual(cvBothSections.map(({ id }) => id));
    expect(sections[0].entries).toEqual(yearsLine());
    expect(sections[1].entries.map((entry) => entry.id)).toEqual([
      'ovenbird',
      'divelog',
      'pigeonxt',
      'python-series',
    ]);
    const ids = sections.flatMap((section) => section.entries.map((entry) => entry.id));
    expect(ids.sort()).toEqual(cvEntries.map((entry) => entry.id).sort());
  });

  it('gives a single version its own sections and order', () => {
    for (const view of CV_VIEWS) {
      const sections = sectionsOf(view);
      expect(sections.map((section) => section.id)).toEqual(cvSections[view].map(({ id }) => id));
      for (const section of sections) expect(section.entries).toEqual(entriesIn(view, section.id));
    }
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
    expect(cvModeFrom(new URLSearchParams())).toBe('business');
    expect(cvModeFrom(new URLSearchParams('view=academia'))).toBe('academia');
    expect(cvModeFrom(new URLSearchParams('view=both'))).toBe('both');
    expect(cvModeFrom(new URLSearchParams('view=toString'))).toBe('business');
    expect(cvHref('business')).toBe('/cv');
    for (const mode of CV_MODES)
      expect(cvModeFrom(new URL(cvHref(mode), 'https://x.test').searchParams)).toBe(mode);
  });
});

describe('what stays off the page', () => {
  const all = JSON.stringify([
    cvEntries,
    cvProfile,
    cvRole,
    cvSections,
    cvBothSections,
    cvInterests,
    cvSkills,
  ]);

  it('has no e-mail address, phone number or postcode', () => {
    expect(all).not.toMatch(/[\w.]+@[\w.]+/);
    expect(all).not.toMatch(/\+\d{2}|\b06[ -]?\d/);
    expect(all).not.toMatch(/\b\d{4} ?[A-Z]{2}\b/);
  });

  it('keeps dashes out of the running text', () => {
    expect(all).not.toMatch(/[–—]/);
  });
});
