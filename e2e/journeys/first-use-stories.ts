import {
  admin,
  type Overlay,
  type OverlayPoint,
  type Station,
  type StoredMap,
} from './support/editor.ts';
import type { Point } from './support/device/types.ts';
import type { Lane } from './types.ts';

/**
 * The first-use items of docs/flows/EDITORS.md: the tasks M1 to M6 and R1 to R5 of
 * 07-editors.md, then the stories S1 to S7. `words` is all a tester is told, `start` puts the
 * data right for a new one and names the page to begin on, `check` says what is still wrong.
 *
 * `start` removes every map that is not from the commons or the content on the sites it uses, so
 * never run it while journeys run on the same stack.
 */

export interface Story {
  id: string;
  words: string;
  start(lane: Lane): Promise<string>;
  shortest(phone: boolean): number;
  check(lane: Lane): Promise<string[]>;
}

const POOL = 'nld-zwembad';
const VINKEVEEN = 'nld-vinkeveen';
const CAVE = 'fra-cabouy';
const TOWER = 'nld-diveworld';
const LAKE = 'nld-grasbroek';
const LARGE = 'mex-fenomeno';
const BARE = 'nld-clipper-anna';
const MERE = 'nld-bronsbergen';

/** Maps that came with the content and are not from the commons. */
const KEPT = ['Cabouy sump 1', 'Fenomeno cave lines'];

// ── Data ──

type Api = ReturnType<typeof admin>;

const annotate = (api: Api, dive: number, annotation: Overlay | null) =>
  api.api('PUT', `dives/${dive}/map-annotation`, { map_annotation: annotation });

/** Take the drawings off these dives, then every map an earlier tester made on the site. */
async function clean(lane: Lane, site: string, dives: number[] = []): Promise<Api> {
  const api = admin(lane);
  for (const dive of dives) await annotate(api, dive, null);
  for (const map of await api.mapsOf(site)) {
    if (map['from_commons'] || KEPT.includes(map.title)) continue;
    const used = await api.api<{ number: number }[]>('GET', `maps/${map.id}/dives`);
    for (const dive of used) await annotate(api, dive.number, null);
    await api.api('DELETE', `maps/${map.id}`);
  }
  return api;
}

const ownMaps = async (lane: Lane, site: string): Promise<StoredMap[]> =>
  (await admin(lane).mapsOf(site)).filter(
    (map) => !map['from_commons'] && !KEPT.includes(map.title),
  );

const node = (
  id: string,
  x: number,
  y: number,
  depth: number | null,
  label = '',
  type = 'station',
) => ({
  id,
  x,
  y,
  type,
  label,
  depth,
  object_kind: null as string | null,
  left: null,
  right: null,
  color: null,
});

const thing = (id: string, kind: string, label: string, x: number, y: number) => ({
  ...node(id, x, y, null, label, 'object'),
  object_kind: kind,
});

const leg = (from: string, to: string) => ({
  from,
  to,
  distance: null,
  azimuth: null,
  note: '',
  style: 'line',
});

const chain = (...ids: string[]) => ids.slice(1).map((id, at) => leg(ids[at]!, id));

/** A drawing over a map, in one part, with the old fields empty. */
const drawing = (map: StoredMap, points: OverlayPoint[]): Overlay => ({
  map_id: map.id,
  revision: map.revision,
  route: [],
  turn: null,
  path: [],
  turn_at: null,
  note: '',
  pins: [],
  parts: [{ id: '1', points }],
});

const mapTitled = async (lane: Lane, site: string, title: string): Promise<StoredMap> => {
  const found = (await admin(lane).mapsOf(site)).find((map) => map.title === title);
  if (!found) throw new Error(`there is no map "${title}" on ${site}`);
  return found;
};

const EIGHT = [1, 2, 3, 4, 5, 6, 7, 8];

/** Eight points 20 m apart in a zigzag, as in the journey of M4. */
const zigzag = () => ({
  nodes: EIGHT.map((n) =>
    node(`n${n}`, (n - 1) * 20, (n - 1) % 2 ? 15 : 0, 2 + n, '', n === 1 ? 'entrance' : 'station'),
  ),
  edges: chain(...EIGHT.map((n) => `n${n}`)),
});

// ── Judging ──

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const has = (text: unknown, words: string) =>
  String(text ?? '')
    .toLowerCase()
    .includes(words.toLowerCase());

function judge() {
  const wrong: string[] = [];
  return {
    wrong,
    that(good: unknown, what: string): boolean {
      if (!good) wrong.push(what);
      return Boolean(good);
    },
  };
}

const neighbours = (map: StoredMap, id: string): string[] =>
  map.edges.flatMap((edge) => (edge.from === id ? [edge.to] : edge.to === id ? [edge.from] : []));

const joined = (map: StoredMap, a: string, b: string) => neighbours(map, a).includes(b);

const nodeOf = (map: StoredMap, id: string) => map.nodes.find((found) => found.id === id);

/** The one map the tester was to make, or what is wrong. */
async function madeMap(
  lane: Lane,
  site: string,
  kind: 'stickmap' | 'sitemap',
  j: ReturnType<typeof judge>,
): Promise<StoredMap | undefined> {
  const maps = await ownMaps(lane, site);
  if (!j.that(maps.length, 'no new map is saved')) return undefined;
  j.that(maps.length === 1, `there are ${maps.length} new maps, one is wanted`);
  const map = maps.at(-1)!;
  j.that(
    map.kind === kind,
    kind === 'stickmap' ? 'the map is not a cave map' : 'the map is not an open water map',
  );
  return map;
}

const overlayOf = async (lane: Lane, dive: number) => (await admin(lane).dive(dive)).map_annotation;

const nodesOf = (overlay: Overlay) =>
  (overlay.parts ?? []).map((part) => part.points.map((point) => point.node ?? '*'));

/** The points of a drawing lie at these places, one after another. */
function along(
  j: ReturnType<typeof judge>,
  points: Point[],
  places: [string, number, number][],
  within: number,
): void {
  j.that(
    points.length === places.length,
    `the route has ${points.length} points, ${places.length} are wanted`,
  );
  places.forEach(([name, x, y], at) => {
    const point = points[at];
    if (point) j.that(gap(point, { x, y }) <= within, `point ${at + 1} is not at ${name}`);
  });
}

/**
 * The drawing passes these places in this order, from the first to the last. Points between them
 * are allowed: a route follows a line of the map where there is one. Gives the index of each.
 */
function passes(
  j: ReturnType<typeof judge>,
  points: Point[],
  places: [string, number, number][],
  within: number,
): number[] {
  const found: number[] = [];
  for (const [name, x, y] of places) {
    const from = found.length ? found.at(-1)! + 1 : 0;
    const at = points.findIndex((point, i) => i >= from && gap(point, { x, y }) <= within);
    if (!j.that(at >= 0, `the route does not pass ${name} in its turn`)) return found;
    found.push(at);
  }
  j.that(found[0] === 0, `the route does not start at ${places[0]![0]}`);
  j.that(found.at(-1) === points.length - 1, `the route does not end at ${places.at(-1)![0]}`);
  return found;
}

/** Cabouy's line from the entrance: index 0 is the entrance, 6 the sixth station after it. */
function mainLine(map: StoredMap, steps: number): Station[] {
  const way = [map.nodes.find((found) => found.type === 'entrance')!];
  while (way.length <= steps) {
    const next = neighbours(map, way.at(-1)!.id)
      .map((id) => nodeOf(map, id)!)
      .find((found) => !way.includes(found));
    if (!next) break;
    way.push(next);
  }
  return way;
}

const cabouy = (lane: Lane) => mapTitled(lane, CAVE, 'Cabouy sump 1');

const SAVED = 'You are done when it is saved.';

// ── The tasks of 07-editors.md ──

const M1: Story = {
  id: 'M1',
  words:
    'I want a first map of Vinkeveen, starting from what OpenStreetMap already knows about the lake. We get in at the land end of the little jetty on the west side. Add two more spots with their depth: one right beside the wreck, 9.5 m, and one in open water halfway between the jetty and the wreck, 5 m. ' +
    SAVED,
  async start(lane) {
    await clean(lane, VINKEVEEN);
    return `/admin/sites/${VINKEVEEN}/maps`;
  },
  // Start from OpenStreetMap, entry, point, [depth field on the phone], type, point, type, save.
  shortest: (phone) => (phone ? 8 : 7),
  async check(lane) {
    const j = judge();
    const map = await madeMap(lane, VINKEVEEN, 'sitemap', j);
    if (!map) return j.wrong;
    j.that(map.lines.length + map.areas.length, 'the shore of the lake is not on the map');
    const spots = map.nodes.filter((found) => found.type !== 'object');
    j.that(spots.length === 3, `there are ${spots.length} spots, three are wanted`);
    const entry = spots.find((found) => found.type === 'entry');
    j.that(entry && entry.x < -170 && Math.abs(entry.y) < 70, 'we do not get in at the jetty');
    const deep = spots.find((found) => found.depth === 9.5);
    j.that(deep && gap(deep, { x: 90, y: -60 }) < 80, 'no spot of 9.5 m beside the wreck');
    const half = spots.find((found) => found.depth === 5);
    j.that(half && half.x > -190 && half.x < 40, 'no spot of 5 m between the jetty and the wreck');
    return j.wrong;
  },
};

const DEPTHS = [3, 5, 8, 11, 11.5, 14, 12, 9];

const M2: Story = {
  id: 'M2',
  words:
    'Put a new cave map of the pool on record. From the entrance, at the far left, the guideline runs to the right in a gentle zigzag through eight survey points in all, the entrance included, with depths 3, 5, 8, 11, 11.5, 14, 12 and 9 m in that order. At the fourth point a short side passage goes off downwards to one more point, depth unknown. ' +
    SAVED,
  async start(lane) {
    await clean(lane, POOL);
    return `/admin/sites/${POOL}/maps`;
  },
  // Blank stick map, first point, [depth field], type, 7 x (point, type), point 4, side point, save.
  shortest: (phone) => (phone ? 21 : 20),
  async check(lane) {
    const j = judge();
    const map = await madeMap(lane, POOL, 'stickmap', j);
    if (!map) return j.wrong;
    j.that(map.nodes.length === 9, `there are ${map.nodes.length} points, nine are wanted`);
    j.that(map.edges.length === 8, `there are ${map.edges.length} stretches of line, not eight`);
    const entrance = map.nodes.find((found) => found.type === 'entrance');
    if (!j.that(entrance, 'there is no entrance')) return j.wrong;
    const way = [entrance!];
    for (const depth of DEPTHS.slice(1)) {
      const next = neighbours(map, way.at(-1)!.id)
        .map((id) => nodeOf(map, id)!)
        .find((found) => found.depth === depth && !way.includes(found));
      if (!j.that(next, `the line does not go on to a point of ${depth} m`)) return j.wrong;
      way.push(next!);
    }
    j.that(entrance!.depth === 3, 'the entrance is not at 3 m');
    j.that(way.at(-1)!.x > entrance!.x, 'the line does not run to the right');
    const side = neighbours(map, way[3]!.id)
      .map((id) => nodeOf(map, id)!)
      .find((found) => !way.includes(found));
    j.that(side && side.depth === null, 'no side passage without a depth at the fourth point');
    if (side) j.that(side.y > way[3]!.y, 'the side passage does not go downwards');
    return j.wrong;
  },
};

const M3: Story = {
  id: 'M3',
  words:
    'I have a site plan of the pool as a picture; it is ready on your device. Make a new open water map (not a cave) traced over it, at its true size: the yellow oval is 40 m from its left edge to its right edge. Put five spots on it, no depths: the middle of the oval and its leftmost, rightmost, top and bottom edge. ' +
    SAVED,
  async start(lane) {
    await clean(lane, POOL);
    return `/admin/sites/${POOL}/maps`;
  },
  // Blank site map, More, picture (2), drag, two spots, distance, [Done on the Mac], tool, 5 spots, save.
  shortest: (phone) => (phone ? 15 : 16),
  async check(lane) {
    const j = judge();
    const map = await madeMap(lane, POOL, 'sitemap', j);
    if (!map) return j.wrong;
    const scale = map.underlay?.scale;
    if (j.that(scale, 'the picture is not under the map'))
      j.that(Math.abs(scale! / (40 / 240) - 1) < 0.15, 'the oval is not 40 m wide on the map');
    const spots = map.nodes.filter((found) => found.type !== 'object');
    if (!j.that(spots.length === 5, `there are ${spots.length} spots, five are wanted`))
      return j.wrong;
    const middle = {
      x: spots.reduce((sum, spot) => sum + spot.x, 0) / 5,
      y: spots.reduce((sum, spot) => sum + spot.y, 0) / 5,
    };
    for (const [name, x, y] of [
      ['in the middle', 0, 0],
      ['on the left edge', -20, 0],
      ['on the right edge', 20, 0],
      ['on the top edge', 0, -16.7],
      ['on the bottom edge', 0, 16.7],
    ] as const)
      j.that(
        spots.some((spot) => gap(spot, { x: middle.x + x, y: middle.y + y }) < 8),
        `no spot ${name} of the oval`,
      );
    return j.wrong;
  },
};

const M4: Story = {
  id: 'M4',
  words:
    'Open the map "Cave line" of the pool. The third survey point from the entrance (the left end) is drawn too high: move it a good bit downwards. Then, as a try, give it a depth of 7.5 m and take away the stretch of line between the sixth and seventh survey point. Having seen that, you were wrong about both: get the depth and the line back as they were, but leave the third one where you moved it. ' +
    SAVED,
  async start(lane) {
    const api = await clean(lane, POOL);
    await api.makeMap(POOL, 'Cave line', zigzag());
    return `/admin/sites/${POOL}/maps`;
  },
  // Edit, [select on the phone], drag, [depth field], type, line, delete, undo, undo, save.
  shortest: (phone) => (phone ? 10 : 8),
  async check(lane) {
    const j = judge();
    const map = (await ownMaps(lane, POOL)).find((found) => found.title === 'Cave line');
    if (!j.that(map, 'the map "Cave line" is gone')) return j.wrong;
    j.that(map!.revision > 1, 'nothing is saved');
    const made = zigzag();
    const moved = nodeOf(map!, 'n3');
    j.that(moved && moved.y > 5, 'the third point is not moved downwards');
    j.that(moved?.depth === 5, 'the depth of the third point is not 5 m as it was');
    j.that(map!.edges.length === 7 && joined(map!, 'n6', 'n7'), 'the line is not whole');
    j.that(map!.nodes.length === 8, 'the number of points changed');
    for (const before of made.nodes.filter((found) => found.id !== 'n3')) {
      const now = nodeOf(map!, before.id);
      j.that(
        now && gap(now, before) < 1 && now.depth === before.depth,
        `point ${before.id.slice(1)} was changed and should not have been`,
      );
    }
    return j.wrong;
  },
};

const M5: Story = {
  id: 'M5',
  words:
    'Make a new open water map (not a cave) of the pool with three things on it. In the upper part a triangle-shaped patch, from the middle downwards a bit a rope running from left to right with one bend in it, and near the bottom an old boat that we call "The old sloop". ' +
    SAVED,
  async start(lane) {
    await clean(lane, POOL);
    return `/admin/sites/${POOL}/maps`;
  },
  // Blank map, area tool, 3 corners, line tool, 3 points, object tool, tap, name, save.
  shortest: () => 13,
  async check(lane) {
    const j = judge();
    const map = await madeMap(lane, POOL, 'sitemap', j);
    if (!map) return j.wrong;
    const area = map.areas[0];
    const rope = map.lines[0];
    const boat = map.nodes.find((found) => found.type === 'object');
    j.that(map.areas.length === 1, `there are ${map.areas.length} patches, one is wanted`);
    j.that(area && area.points.length === 3, 'the patch is not a triangle');
    j.that(map.lines.length === 1, `there are ${map.lines.length} ropes, one is wanted`);
    j.that(rope && rope.points.length === 3, 'the rope does not have one bend');
    j.that(boat && has(boat.label, 'old sloop'), 'there is no boat named "The old sloop"');
    j.that(boat?.['object_kind'] === 'boat', 'it is not a boat');
    const height = (points: Point[]) =>
      points.reduce((sum, point) => sum + point.y, 0) / points.length;
    if (area && rope && boat) {
      j.that(height(area.points) < height(rope.points), 'the patch is not above the rope');
      j.that(boat.y > height(rope.points), 'the boat is not below the rope');
    }
    return j.wrong;
  },
};

const M6: Story = {
  id: 'M6',
  words:
    'On the big cave map of Cenote Fenomeno there is a place called "Breakdown Room". It is 14.5 m deep; put that right. ' +
    SAVED,
  async start(lane) {
    const api = admin(lane);
    const map = await mapTitled(lane, LARGE, 'Fenomeno cave lines');
    if (map.revision > 1) await api.api('POST', `maps/${map.id}/versions/1/restore`);
    return `/admin/sites/${LARGE}/maps`;
  },
  // Edit, find, type the name, pick, [depth field], type, save.
  shortest: (phone) => (phone ? 7 : 6),
  async check(lane) {
    const j = judge();
    const api = admin(lane);
    const map = await mapTitled(lane, LARGE, 'Fenomeno cave lines');
    const first = await api.api<StoredMap>('GET', `maps/${map.id}/versions/1`);
    const room = map.nodes.find((found) => found.label === 'Breakdown Room');
    j.that(room?.depth === 14.5, 'the Breakdown Room is not saved at 14.5 m');
    const changed = first.nodes.filter((before) => {
      const now = nodeOf(map, before.id);
      return (
        before.label !== 'Breakdown Room' &&
        (!now || gap(now, before) > 0.01 || now.depth !== before.depth)
      );
    });
    j.that(!changed.length, `${changed.length} other points of the map were changed`);
    j.that(map.nodes.length === first.nodes.length, 'the number of points changed');
    return j.wrong;
  },
};

const R1: Story = {
  id: 'R1',
  words:
    'Draw dive #640 on the cave map. We swam in from the entrance along the line, past the spot labelled "p.100 m", and turned round at the sixth survey point after the entrance, which is the third one past that label. Write "found the jump" on the map, somewhere beside the line near the entrance. ' +
    SAVED,
  async start(lane) {
    await clean(lane, CAVE, [640]);
    return '/admin/dives/640';
  },
  // 3 swipes (1 scroll on the Mac), open, sixth station, turned, mark tool, tap, type, save.
  shortest: (phone) => (phone ? 10 : 8),
  async check(lane) {
    const j = judge();
    const overlay = await overlayOf(lane, 640);
    if (!j.that(overlay, 'nothing is saved on the dive')) return j.wrong;
    const map = await cabouy(lane);
    const way = mainLine(map, 6);
    const [part, ...more] = nodesOf(overlay!);
    j.that(!more.length, 'the route is in more than one part');
    j.that(
      part?.join() === way.map((found) => found.id).join(),
      'the route is not from the entrance to the sixth point after it',
    );
    const turned = overlay!.turned;
    j.that(turned && part?.[turned.point] === way[6]!.id, 'the turn is not at the sixth point');
    const note = overlay!.pins.find((pin) => has(pin.note, 'found the jump'));
    j.that(note, 'there is no note "found the jump"');
    if (note) j.that(gap(note, way[1]!) < 60, 'the note is not near the entrance');
    return j.wrong;
  },
};

const R2_PLACES: [string, number, number][] = [
  ['the Steiger', 4, 44],
  ['the Oefenplatform', 12, -7],
  ['the Twents Onderwaterhuis', -48, -13],
  ['the Containers', -54, 31],
  ['the Tegelrif', -39, 34],
];

const R2: Story = {
  id: 'R2',
  words:
    'Draw dive #641 on the map of the lake. We got in at the Steiger, swam to the Oefenplatform, on to the Twents Onderwaterhuis, then to the Containers and finished at the Tegelrif. ' +
    SAVED,
  async start(lane) {
    await clean(lane, LAKE, [641]);
    return '/admin/dives/641';
  },
  // 3 swipes (1 scroll on the Mac), open, five taps, save.
  shortest: (phone) => (phone ? 10 : 8),
  async check(lane) {
    const j = judge();
    const overlay = await overlayOf(lane, 641);
    if (!j.that(overlay?.parts?.length, 'no route is saved on the dive')) return j.wrong;
    j.that(overlay!.parts!.length === 1, 'the route is in more than one part');
    passes(j, overlay!.parts![0]!.points, R2_PLACES, 10);
    return j.wrong;
  },
};

const R3: Story = {
  id: 'R3',
  words:
    'The drawing of dive #640 is not right. We did not get that far: we went only to the first survey point past the label "p.100 m", so everything after it has to go, the turn there included. The remark now belongs close to that new end of the route, and it should read "the jump, on the left". ' +
    SAVED,
  async start(lane) {
    const api = await clean(lane, CAVE, [640]);
    const map = await cabouy(lane);
    const way = mainLine(map, 6);
    await api.setOverlay(640, {
      map_id: map.id,
      revision: map.revision,
      route: way.slice(1).map((to, at) => ({ from: way[at]!.id, to: to.id })),
      turn: way[6]!.id,
      path: [],
      turn_at: null,
      pins: [{ id: 'p1', x: way[2]!.x, y: way[2]!.y + 30, note: 'found the jump' }],
      note: '',
    });
    return '/admin/dives/640';
  },
  // 3 swipes (1 scroll), open, station, End here, [select pin], drag, text field, type, save.
  shortest: (phone) => (phone ? 11 : 8),
  async check(lane) {
    const j = judge();
    const overlay = await overlayOf(lane, 640);
    if (!j.that(overlay, 'the drawing is gone')) return j.wrong;
    const way = mainLine(await cabouy(lane), 6);
    const [part, ...more] = nodesOf(overlay!);
    j.that(
      !more.length &&
        part?.join() ===
          way
            .slice(0, 5)
            .map((found) => found.id)
            .join(),
      'the route does not end at the first survey point past "p.100 m"',
    );
    j.that(!overlay!['turn'] && !overlay!.turned, 'a turn is still marked');
    j.that(overlay!.pins.length === 1, `there are ${overlay!.pins.length} remarks, one is wanted`);
    const pin = overlay!.pins[0];
    j.that(
      pin?.note.trim().toLowerCase() === 'the jump, on the left',
      'the remark reads otherwise',
    );
    if (pin) j.that(gap(pin, way[4]!) < 25, 'the remark is not close to the end of the route');
    return j.wrong;
  },
};

const R4: Story = {
  id: 'R4',
  words:
    'Dive #645 has a route drawn on the map "Practice line", which is the wrong one. Have a look at how the dive tower\'s own map "Duiktoren" shows, go back to "Practice line" once to be sure, and then decide against drawing anything: this dive is to have no route on any map. ' +
    SAVED,
  async start(lane) {
    const api = await clean(lane, TOWER, [645]);
    const map = await api.makeMap(TOWER, 'Practice line', zigzag());
    await api.setOverlay(
      645,
      drawing(
        map,
        zigzag()
          .nodes.slice(0, 3)
          .map(({ x, y, id }) => ({ x, y, node: id })),
      ),
    );
    return '/admin/dives/645';
  },
  // 3 swipes (1 scroll), open, other map, other map, close, remove route, save.
  shortest: (phone) => (phone ? 9 : 7),
  async check(lane) {
    const j = judge();
    j.that(!(await overlayOf(lane, 645)), 'the dive still has a route');
    return j.wrong;
  },
};

const R5: Story = {
  id: 'R5',
  words:
    'Draw dive #602 on the big cave map. We swam from the entrance (Cenote Fenomeno) along the line to the place called "Breakdown Room", and that is where the drawn route ends. ' +
    SAVED,
  async start(lane) {
    await clean(lane, LARGE, [602]);
    return '/admin/dives/602';
  },
  // 3 swipes (1 scroll on the Mac), open, find, type, pick, tap the station, save.
  shortest: (phone) => (phone ? 9 : 7),
  async check(lane) {
    const j = judge();
    const overlay = await overlayOf(lane, 602);
    if (!j.that(overlay?.parts?.length, 'no route is saved on the dive')) return j.wrong;
    const map = await mapTitled(lane, LARGE, 'Fenomeno cave lines');
    const room = map.nodes.find((found) => found.label === 'Breakdown Room')!;
    const [part, ...more] = nodesOf(overlay!);
    j.that(!more.length, 'the route is in more than one part');
    j.that(part?.[0] === 'cenote', 'the route does not start at the entrance');
    j.that(part?.at(-1) === room.id, 'the route does not end at the Breakdown Room');
    return j.wrong;
  },
};

// ── The stories of EDITORS.md ──

const S1_NODES = () => [
  node('n1', 0, 0, 3, 'Way in', 'entrance'),
  node('n2', 20, 0, 5, 'Arch'),
  node('n3', 45, 0, 8, 'Big room'),
  node('n4', 63, 0, 10, 'Far end'),
];

const S1: Story = {
  id: 'S1',
  words:
    'In the cave on the map "Known cave" we found a new line. It leaves the old line halfway between "Arch" and "Big room" and goes downwards on the screen: two new survey points, first 9 m deep, then 11 m. An old boat lies right beside the new line, not on it; call it "Sloepie". ' +
    SAVED,
  async start(lane) {
    const api = await clean(lane, POOL);
    await api.makeMap(POOL, 'Known cave', {
      nodes: S1_NODES(),
      edges: chain('n1', 'n2', 'n3', 'n4'),
    });
    return `/admin/sites/${POOL}/maps`;
  },
  // Edit, object tool, tap, name + Return, station tool, on the line, point, [field], type, point, type, save.
  shortest: (phone) => (phone ? 12 : 11),
  async check(lane) {
    const j = judge();
    const map = (await ownMaps(lane, POOL)).find((found) => found.title === 'Known cave');
    if (!j.that(map, 'the map "Known cave" is gone')) return j.wrong;
    j.that(map!.revision > 1, 'nothing is saved');
    for (const before of S1_NODES()) {
      const now = nodeOf(map!, before.id);
      j.that(
        now && gap(now, before) < 1.5 && now.depth === before.depth,
        `"${before.label}" was moved or changed`,
      );
    }
    const added = map!.nodes.filter((found) => !['n1', 'n2', 'n3', 'n4'].includes(found.id));
    const boat = added.find((found) => found.type === 'object');
    const nine = added.find((found) => found.type !== 'object' && found.depth === 9);
    const eleven = added.find((found) => found.type !== 'object' && found.depth === 11);
    const split = added.find(
      (found) =>
        found.type !== 'object' && joined(map!, 'n2', found.id) && joined(map!, found.id, 'n3'),
    );
    j.that(split && !joined(map!, 'n2', 'n3'), 'the new line does not leave from the old line');
    if (split) j.that(split.x > 25 && split.x < 40, 'it does not leave halfway');
    j.that(nine && eleven, 'the two new points of 9 and 11 m are not both there');
    if (split && nine && eleven) {
      j.that(
        joined(map!, split.id, nine.id) && joined(map!, nine.id, eleven.id),
        'not joined in order',
      );
      j.that(nine.y > 3 && eleven.y > nine.y, 'the new line does not go downwards');
    }
    j.that(boat && has(boat.label, 'sloepie'), 'there is no boat named "Sloepie"');
    if (boat) {
      j.that(!neighbours(map!, boat.id).length, 'the boat is joined to the line');
      j.that(
        [split, nine, eleven].some((found) => found && gap(found, boat) < 18),
        'the boat is not beside the new line',
      );
    }
    j.that(added.length === 4, `${added.length} things were added, four are wanted`);
    return j.wrong;
  },
};

const S2_NODES = () => [
  thing('bus', 'bus', 'Bus', -20, -10),
  thing('boat', 'boat', 'Boat', -12, -10),
  thing('car', 'car', 'Car', -4, -10),
  thing('wreck', 'wreck', 'Wreck', 16, -10),
  thing('tree', 'tree', 'Old tree', 0, 14),
  thing('net', 'net', 'Net', -24, 26),
  thing('pipe', 'pipe', 'Pipe', 30, 26),
];

const S2_ROPE = [
  { x: -24, y: 4 },
  { x: -8, y: 8 },
  { x: 8, y: 2 },
  { x: 24, y: 6 },
];

const S2: Story = {
  id: 'S2',
  words:
    'Tidy up the map "Crowded pool". The boat really lies to the right of the wreck, about as far from it as the bus is from the car. The rope runs below the old tree, not above it; its shape is right. The car was never there. And the word "Bus" should stand well above the bus, with some space between them, instead of where it is now. ' +
    SAVED,
  async start(lane) {
    const api = await clean(lane, POOL);
    await api.makeMap(POOL, 'Crowded pool', {
      kind: 'sitemap',
      to_scale: true,
      nodes: S2_NODES(),
      lines: [
        { id: 'rope', kind: 'line', label: 'Rope', depth: null, closed: false, points: S2_ROPE },
      ],
    });
    return `/admin/sites/${POOL}/maps`;
  },
  // Edit, [boat], drag, [rope], drag, [name], drag, car, delete, save.
  shortest: (phone) => (phone ? 10 : 7),
  async check(lane) {
    const j = judge();
    const map = (await ownMaps(lane, POOL)).find((found) => found.title === 'Crowded pool');
    if (!j.that(map, 'the map "Crowded pool" is gone')) return j.wrong;
    j.that(map!.revision > 1, 'nothing is saved');
    const boat = nodeOf(map!, 'boat');
    j.that(
      boat && boat.x > 18 && boat.x < 40 && Math.abs(boat.y + 10) < 7,
      'the boat is not just right of the wreck',
    );
    j.that(!nodeOf(map!, 'car'), 'the car is still there');
    const bus = nodeOf(map!, 'bus');
    j.that(bus && Number(bus['label_dy'] ?? 0) < -2, 'the word "Bus" does not stand above the bus');
    const rope = map!.lines.find((line) => line.id === 'rope');
    if (j.that(rope && rope.points.length === 4, 'the rope lost its shape')) {
      const by = { x: rope!.points[0]!.x - S2_ROPE[0]!.x, y: rope!.points[0]!.y - S2_ROPE[0]!.y };
      j.that(
        rope!.points.every(
          (point, at) => gap(point, { x: S2_ROPE[at]!.x + by.x, y: S2_ROPE[at]!.y + by.y }) < 1.5,
        ),
        'the rope lost its shape',
      );
      j.that(
        Math.min(...rope!.points.map((point) => point.y)) > 14,
        'the rope is not below the tree',
      );
    }
    for (const before of S2_NODES().filter((found) => !['boat', 'car'].includes(found.id))) {
      const now = nodeOf(map!, before.id);
      j.that(now && gap(now, before) < 1.5, `"${before.label}" was moved or removed`);
    }
    return j.wrong;
  },
};

const S3_STORED = [
  { x: 4, y: 44 },
  { x: 36, y: 20 },
  { x: 34, y: -28 },
  { x: -48, y: -13 },
  { x: -39, y: 34 },
];

const S3_PLACES: [string, number, number][] = [
  ['the Steiger', 4, 44],
  ['the Wrakje zeilboot', 12, 21],
  ['the Oefenplatform', 12, -7],
  ['the Twents Onderwaterhuis', -48, -13],
  ['the Containers', -54, 31],
  ['the Tegelrif', -39, 34],
];

const S3: Story = {
  id: 'S3',
  words:
    'The route on dive #641 is partly wrong. The first place where it bends after the Steiger should be at the "Wrakje zeilboot", and the next bend at the "Oefenplatform". Also, between the Twents Onderwaterhuis and the Tegelrif we swam past the Containers, so the route has to bend there too. ' +
    SAVED,
  async start(lane) {
    const api = await clean(lane, LAKE, [641]);
    const [map] = await api.mapsOf(LAKE);
    await api.setOverlay(641, drawing(map!, S3_STORED));
    return '/dive/641';
  },
  // Open the drawing, [select the route on the phone], drag, drag, drag a middle dot, save.
  shortest: (phone) => (phone ? 6 : 5),
  async check(lane) {
    const j = judge();
    const overlay = await overlayOf(lane, 641);
    if (!j.that(overlay?.parts?.length, 'the route is gone')) return j.wrong;
    j.that(overlay!.parts!.length === 1, 'the route is in more than one part');
    along(j, overlay!.parts![0]!.points, S3_PLACES, 8);
    return j.wrong;
  },
};

const S4_MAP = () => ({
  nodes: [
    node('e', 0, 0, 3, 'Way in', 'entrance'),
    node('a', 12, 0, 6, '', 't'),
    node('u', 32, -18, 9),
    node('l1', 24, 16, 11),
    node('l2', 42, 16, 12),
    node('b', 52, 0, 10, 'Fork', 't'),
    node('c', 66, 0, 14, 'Hall', 't'),
    node('d', 80, 0, 16, 'Deep end'),
    node('f', 80, -24, 2, 'Chimney', 'entrance'),
    node('f1', 62, -26, 5, 'Shelf'),
  ],
  edges: [
    ...chain('e', 'a', 'u', 'b', 'c', 'd'),
    ...chain('a', 'l1', 'l2', 'b'),
    ...chain('f', 'f1'),
  ],
});

const S4: Story = {
  id: 'S4',
  words:
    'Draw dive #640 on the map "Two entrances". We went in at "Way in" and followed the upper of the two ways to "Fork". There we left the line and swam through a room just above it, coming back to the line at "Hall", where we stopped. On the same dive we also swam from the other entrance, "Chimney", to "Shelf"; that bit is not connected to the first. ' +
    SAVED,
  async start(lane) {
    const api = await clean(lane, CAVE, [640]);
    await api.makeMap(CAVE, 'Two entrances', S4_MAP());
    return '/dive/640';
  },
  // Open the drawing, pick the map, Fork, free line, 2 spots, Hall, new part, 2 points, save.
  shortest: () => 11,
  async check(lane) {
    const j = judge();
    const overlay = await overlayOf(lane, 640);
    if (!j.that(overlay?.parts?.length, 'no route is saved on the dive')) return j.wrong;
    const map = (await ownMaps(lane, CAVE)).find((found) => found.title === 'Two entrances');
    j.that(map && overlay!.map_id === map.id, 'it is not drawn on "Two entrances"');
    const parts = overlay!.parts!;
    j.that(parts.length === 2, `the route has ${parts.length} parts, two are wanted`);
    const words = nodesOf(overlay!);
    const first = words.findIndex((part) => part.includes('e'));
    const second = words.findIndex((part) => part.includes('f'));
    j.that(
      second >= 0 && ['f,f1', 'f1,f'].includes(words[second]!.join()),
      'no separate part from "Chimney" to "Shelf"',
    );
    if (!j.that(first >= 0, 'no part starts at "Way in"')) return j.wrong;
    const main = words[first]!;
    const fork = main.indexOf('b');
    const hall = main.lastIndexOf('c');
    j.that(main.slice(0, 4).join() === 'e,a,u,b', 'it does not take the upper way to "Fork"');
    j.that(hall === main.length - 1, 'it does not end at "Hall"');
    if (fork >= 0 && hall > fork) {
      const loose = parts[first]!.points.slice(fork + 1, hall);
      j.that(
        loose.length && loose.every((point) => !point.node) && loose.some((point) => point.y < -3),
        'no stretch off the line, above it, between "Fork" and "Hall"',
      );
    }
    return j.wrong;
  },
};

const S5: Story = {
  id: 'S5',
  words:
    'Dive #275 was from a boat, and nobody has a map of that spot. Draw it anyway: we started where the boat lay, in the middle of what you see at first, swam straight up (north) a good way, then turned right (east) and swam about as far again. At the end we saw a pike; write "big pike" there. ' +
    SAVED,
  async start(lane) {
    await clean(lane, BARE, [275]);
    return '/dive/275';
  },
  // Open the drawing, 3 taps, mark tool, tap, type, save.
  shortest: () => 8,
  async check(lane) {
    const j = judge();
    const overlay = await overlayOf(lane, 275);
    if (!j.that(overlay, 'nothing is saved on the dive')) return j.wrong;
    const points = overlay!.parts?.[0]?.points ?? [];
    j.that(overlay!.parts?.length === 1, 'there is not one route');
    if (j.that(points.length >= 3, 'the route does not go north and then east')) {
      const [from, to] = [points[0]!, points.at(-1)!];
      const corner = points.reduce((best, point) =>
        point.x + point.y < best.x + best.y ? point : best,
      );
      const up = from.y - corner.y;
      const right = to.x - corner.x;
      j.that(up > 0 && Math.abs(corner.x - from.x) < up / 2, 'the first stretch does not go north');
      j.that(right > 0 && Math.abs(to.y - corner.y) < right / 2, 'the second does not go east');
      j.that(up > 0 && right > up / 2 && right < up * 2, 'the two stretches differ too much');
      const pike = overlay!.pins.find((pin) => has(pin.note, 'big pike'));
      j.that(pike, 'there is no "big pike"');
      if (pike) j.that(gap(pike, to) < Math.max(up, right) / 2, '"big pike" is not at the end');
    }
    return j.wrong;
  },
};

const S6: Story = {
  id: 'S6',
  words:
    'Draw dive #641 on the map of the lake. From the Steiger to the Oefenplatform we rode our scooters. We left them at the platform, just left of it, and swam on to the Twents Onderwaterhuis. Afterwards we picked the scooters up again, just right of the platform. Draw the route only up to the Twents Onderwaterhuis, not the way back. The map must show which stretch was by scooter, where the scooters were left and where they were picked up. ' +
    SAVED,
  async start(lane) {
    await clean(lane, LAKE, [641]);
    return '/dive/641';
  },
  // Open, 3 taps, select tool, first stretch, scooter, mark tool, scooter, spot, spot, save.
  shortest: () => 12,
  async check(lane) {
    const j = judge();
    const overlay = await overlayOf(lane, 641);
    if (!j.that(overlay?.parts?.length, 'no route is saved on the dive')) return j.wrong;
    j.that(overlay!.parts!.length === 1, 'the route is in more than one part');
    const part = overlay!.parts![0]!;
    const [, ride] = passes(
      j,
      part.points,
      [
        ['the Steiger', 4, 44],
        ['the Oefenplatform', 12, -7],
        ['the Twents Onderwaterhuis', -48, -13],
      ],
      10,
    );
    const kinds = (part['legs'] ?? []) as { at: number; kind: string }[];
    j.that(
      ride &&
        kinds.length === ride &&
        kinds.every((found) => found.kind === 'scooter' && found.at < ride),
      'not exactly the stretch to the platform is marked as by scooter',
    );
    const platform = { x: 12, y: -7 };
    const left = overlay!.pins.find((pin) => pin['kind'] === 'scooter_left');
    const up = overlay!.pins.find((pin) => pin['kind'] === 'scooter_picked_up');
    j.that(
      left && gap(left, platform) < 18,
      'it is not marked at the platform that they were left',
    );
    j.that(
      up && gap(up, platform) < 18,
      'it is not marked at the platform that they were picked up',
    );
    // Both may snap to the platform itself, and then neither is on a side.
    if (left && up) j.that(left.x <= up.x, 'left and picked up are on the wrong sides');
    return j.wrong;
  },
};

const S7_NODES = () => [
  node('e', 0, 0, 3, 'Way in', 'entrance'),
  node('a', 20, 0, 6, 'Alpha'),
  node('b', 40, 0, 9, 'Bravo'),
];

const S7_DIVES = [31, 32, 33];

const S7: Story = {
  id: 'S7',
  words:
    'Three dives are drawn on the lake map "Survey line". First correct the map: "Bravo" lies a good bit further down than drawn. Keep that and see what that does to those dives. Later the whole line was surveyed again from nothing: throw the old points away and put down three new ones, from left to right about where the old line ran, 4, 7 and 10 m deep, joined as one line. Last, make dive #32, which went from the left end to the middle point, follow the new map. You are done when the new map and dive #32 are saved.',
  async start(lane) {
    const api = await clean(lane, MERE, S7_DIVES);
    const map = await api.makeMap(MERE, 'Survey line', {
      to_scale: true,
      origin: { lat: 52.117507, lon: 6.211426 },
      nodes: S7_NODES(),
      edges: chain('e', 'a', 'b'),
    });
    const [e, a, b] = S7_NODES().map(({ x, y, id }) => ({ x, y, node: id }));
    await annotate(api, 31, drawing(map, [e!, a!, b!]));
    await annotate(api, 32, drawing(map, [e!, a!]));
    await annotate(api, 33, drawing(map, [e!, a!, b!]));
    return `/admin/sites/${MERE}/maps`;
  },
  // Edit, [select], drag, save, show, close (6); More, remove everything, 3 x point + depth, save (10);
  // show, open dive 32, open drawing, place on the new map, save (5). Estimate: not run.
  shortest: (phone) => (phone ? 22 : 20),
  async check(lane) {
    const j = judge();
    const map = (await ownMaps(lane, MERE)).find((found) => found.title === 'Survey line');
    if (!j.that(map, 'the map "Survey line" is gone')) return j.wrong;
    j.that(map!.revision >= 3, 'the map was not saved both times');
    const old = map!.nodes.filter((found) => ['e', 'a', 'b'].includes(found.id));
    j.that(!old.length, 'points of the old survey are still there');
    const fresh = map!.nodes.filter((found) => found.type !== 'object').sort((p, q) => p.x - q.x);
    j.that(
      fresh.map((found) => found.depth).join() === '4,7,10',
      'the new points are not 4, 7 and 10 m from left to right',
    );
    j.that(
      fresh.length === 3 &&
        joined(map!, fresh[0]!.id, fresh[1]!.id) &&
        joined(map!, fresh[1]!.id, fresh[2]!.id),
      'the new points are not one line',
    );
    const overlay = await overlayOf(lane, 32);
    if (!j.that(overlay, 'dive #32 lost its drawing')) return j.wrong;
    j.that(overlay!.revision === map!.revision, 'dive #32 is not saved on the new map');
    j.that(
      fresh.length === 3 &&
        overlay!.parts?.[0]?.points.map((point) => point.node).join() ===
          `${fresh[0]!.id},${fresh[1]!.id}`,
      'dive #32 does not go from the left point to the middle one',
    );
    return j.wrong;
  },
};

export const STORIES: Story[] = [
  M1,
  M2,
  M3,
  M4,
  M5,
  M6,
  R1,
  R2,
  R3,
  R4,
  R5,
  S1,
  S2,
  S3,
  S4,
  S5,
  S6,
  S7,
];

export function storyOf(id: string): Story {
  const found = STORIES.find((story) => story.id === id.toUpperCase());
  if (!found)
    throw new Error(`no such item: ${id}. There are ${STORIES.map((s) => s.id).join(' ')}`);
  return found;
}
