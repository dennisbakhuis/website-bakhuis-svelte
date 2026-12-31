import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { BUDDY } from './paths.ts';

/**
 * What the real log lacks and the journeys need, added to the run's copies: a buddy with a mail
 * address, a commons site nobody dived yet, and a site whose commons record moved on.
 */

const BUDDY_FILE = 'people/evelien.md';
export const BUDDY_NAME = 'Evelien';
export const ADOPTABLE = { id: 'fra-journey-spring', name: 'Source de Test' };

const adoptable = `---
site_id: ${ADOPTABLE.id}
name: ${ADOPTABLE.name}
full_name: ${ADOPTABLE.name}
short_name: Test
region: lot-karst
country: FRA
area: Marcilhac-sur-Célé, Lot
type: cave
lat: 44.55
lon: 1.78
location_visibility: exact
water: fresh
halocline: false
summary: A spring that exists in the journeys only.
geo_source: journey fixture
revision: 1
changelog:
- revision: 1
  date: '2026-12-28'
  author: Journeys
  note: Made for the journeys
---

## The cave

A spring that exists in the journeys only.
`;

function edit(file: string, from: string | RegExp, to: string): void {
  const before = readFileSync(file, 'utf8');
  const after = before.replace(from, to);
  if (after === before) throw new Error(`fixture: ${path.basename(file)} is not what it was`);
  writeFileSync(file, after);
}

export function addFixtures(content: string, commons: string): void {
  edit(path.join(content, BUDDY_FILE), /\n---\s*$/, `\nemail: ${BUDDY}\n---\n`);
  writeFileSync(path.join(commons, 'sites', `${ADOPTABLE.id}.md`), adoptable);
}
