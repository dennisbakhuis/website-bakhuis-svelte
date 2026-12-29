# The two editors, on every device Dennis uses

A goal of its own: drawing a map and drawing what was dived are a pleasure, on an iPhone in Safari and on a Mac in Safari and Chrome. Easy, quick and clear without explanation. Passing journeys are not enough.

- **Map editor:** draws the map of a site (`SiteMapEditor.svelte`, in the site's Maps tab).
- **Overlay editor:** draws on it what one dive did (`DiveRouteEditor.svelte`; "route editor" in `07-editors.md`).
- **The jobs** Dennis does with them are in `EDITOR-JOBS.md`, 120 in all. That list is the scope. The objects and marks they use are in `EDITOR-OBJECTS.md`.

Both live in the kit and share the map view (`SiteMapView.svelte`). Together they are one tool: the same frame, gestures, words, icons and places for undo, zoom, done and save, on both devices.

## Platforms

| Platform         | How it is tested                                                                               |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| iPhone, Safari   | lane `ios`: the simulator, upright; the jobs marked in the log as hard to fit also on its side |
| Mac, Chrome      | lane `chrome`: 1440 x 900 with mouse, wheel and keyboard, and once at 680 x 800                |
| Mac, Safari      | lane `webkit` (to be built): the same journeys in Playwright's desktop WebKit                  |
| Mac, real Safari | lane `safari`, only with `safari free=yes`: a short list with one job of every section         |

WebKit is not Safari. What only the real one can show (trackpad pinch and rotate, focus after a click on a button, a Dutch keyboard) goes on `manual-checklist.md` until the lane has run.

## What must be true

Every number is a [DEFAULT].

1. **Every job works on every platform**, within its Max in `EDITOR-JOBS.md`, and no job takes more actions than before. A Mac may need fewer, never more than one extra.
2. **Works with what you hold.** iPhone: one thumb, plus an optional pinch. Mac: mouse or trackpad, or the keyboard alone. Everything a gesture, a shortcut or a right click does also has a visible button.
3. **Hits what you mean.** On the phone controls are at least 44 px, and a tap 12 px beside a thing picks it, also zoomed out. On the Mac the pointer shows what a click will do, and the thing under it lights up. Panning never changes the drawing; placing never pans.
4. **Forgiving.** Every change is one step back and forward. Deleting asks nothing, except for something that cannot be undone.
5. **Nothing is lost.** Unsaved work survives a reload, another app, no connection and an expired session. It is always clear whether the work is saved.
6. **Nothing in the way.** Drawing, tools, hint and Save fit in view together, without scrolling the page: at 1440 x 900, at 680 x 800, and on the phone with the keyboard open.
7. **Quick.** On the largest map an action shows within 100 ms.
8. **Clear.** The active tool and the next step are visible. An empty map says how to begin. Words are Dennis's: line, station, object, route, note; no ids.
9. **Keys on the Mac**, the same in both editors, listed under "?": Cmd+Z, Shift+Cmd+Z, Delete, Escape (one level back, never losing work), Enter to finish, arrows to nudge, Cmd+S, Cmd+D, + and -, 0 for the whole map, Shift to select several. Digits typed with a station selected become its depth. A field being typed in keeps its keys.
10. **Numbers as people type them.** A comma and a point both work, in every field, browser and language.
11. **Safe.** Existing maps and overlays open and look the same. Saving without a change changes nothing in the file.

## Overlays stand on their own

An overlay is a record of a dive, not a decoration of a map. So:

- It can be opened, drawn and saved by itself, from the public page of the dive as well as from the form, also when the rest of the form is not complete or has unsaved changes.
- It never needs lines on the map. Free lines, marks and notes work on every map, and on the locator map when the site has no drawn map.
- It follows the map where the map still knows the way, and keeps its own shape where it does not: see "Smart overlays". What visitors see is never broken.
- It can hold free parts and parts along the map's lines, and more than one part.
- Every part of it can be corrected afterwards: bends, start, end, a piece in the middle, notes.
- It reads well without the map: the text under it is made of whole sentences.

## Smart overlays

Dennis's wish: an ordinary correction of a map must not cost him anything on the dives drawn on it. Only a map that was drawn anew needs him.

**What an overlay keeps.** Per point an anchor and, beside it, the place where it was drawn:

- on a station or object: its id;
- on a line: the two stations and how far along (halfway a leg is a normal place to turn);
- loose, in open water: only the place, and the ids of the objects and lines it was tapped on.

Also the whole shape as drawn and the map revision, so the dive can always be shown as it was.

**How it is placed.** Worked out each time it is shown, from the anchors and the map of now. The dive file is not rewritten by a change of the map, so undoing that change undoes everything.

| Change of the map                                      | The overlay                                                                     |
| ------------------------------------------------------ | ------------------------------------------------------------------------------- |
| A station or object is moved                           | moves along                                                                     |
| A T, jump or extra station is put in a line            | runs through it, same route; a point on the line stays at the same distance     |
| A new line, area or object beside it                   | does not change                                                                 |
| A station is renamed, or replaced                      | follows (`renamed_nodes`)                                                       |
| A station in the middle is removed                     | runs between its neighbours                                                     |
| A second way appears (a loop)                          | keeps to the way it was drawn: compare the length and the shape                 |
| The whole map is moved, turned or scaled               | all of it goes along, loose points and notes too: fit it on the shared stations |
| Part of the route is gone, or the ways differ too much | that part keeps the shape as drawn, the rest follows; marked for a look         |
| The map is drawn anew, few shared stations             | keeps the shape as drawn on the old revision of the map; marked for a look      |

- **Sure or not.** Follow without asking only when there is one way, about as long as the leg was (within 15 % or 5 m [DEFAULT]) and close to the shape as drawn. In doubt keep the drawn shape: a wrong route is worse than an old one.
- **Loose points stay put** when one object nearby is corrected. They move only with the whole map, or when they were tapped on that object.
- **On saving a map** the editor says in one line what happens: "4 dives follow, 1 needs a look", with that one as a before and after. Nothing to answer when all follow.
- The rules are one function with its own tests, used by the kit and the server alike, with a case per row of the table and one with several changes in a row. Try it on the largest map and on a copy of every map in the test data: random edits never give a route through a part that was not dived.

## What you may change

- Layout, controls, gestures and wording of both editors, what they share, and the ways into them. Start from what the measurements show, not from taste. Prefer removing steps over adding options: 120 jobs must not become 120 buttons. A tool shows only what fits the thing selected.
- On the Mac the full-screen frame of the phone may replace the editor inside the page. The JSON box and the survey fields stay reachable.
- **The file format, for these jobs only** (approved by Dennis with this goal): new optional fields for overlays (parts, free lines on any map, kinds of legs, the shape as it was drawn, an overlay on the locator map, kinds of marks) and for maps (turn and size of an object, place of a name, new kinds of objects). Old files read and look exactly the same, a file without the new things is written as before, `docs/FORMAT.md`, the validator, the server, the kit and the API types change together, and no file is converted. Anything else about the format waits for Dennis.
- Not without Dennis: removing a feature, a new dependency, a full rewrite, changing files in bulk.

## Known on 29 December 2026

Seen in Chrome and WebKit; reproduce each and give it a test first.

Bugs:

1. Removing a station that an overlay uses gives no warning, and the public page of the dive shows a broken route.
2. "6,5" in the depth field of the Mac panel becomes 65 m in desktop WebKit.
3. A station tapped on a line lies on top of it and does not join it.
4. The text under a map breaks off ("deepest 11 m at") when a station has no name.
5. Cmd+Z, Delete and Escape do nothing in the overlay editor and in the full-screen frame, and Cmd+Z stops in the map editor after a click beside the panel.

Hard to use on the Mac: the map editor does not fit in 900 px; no "Find a station"; the pointer travels about 600 px to type each depth; the overlay editor opens on the whole cave; no trackpad pan, and scrolling the page dims the map; 946 tab stops on the largest map; right click gives the browser's menu; the note field lies half under the Save bar; other words and places than on the phone.

Actions then, phone and Mac: M1 8/11, M2 21/30, M3 16/24, M4 10/11, M5 16/18, M6 8/10, R1 15/10, R2 10/8, R3 11/9, R4 11/8, R5 10/9 (M1, M3, R3, R4 and R5 on the Mac were counted from the code).

`07-editors.md` describes the phone and hardly the Mac, and misses: M6 and R5 take one action more than it says, the laptop's status texts and tools, the points too far out, the picture types, and what a changed map does to an overlay.

## Order of work

1. **Measure.** Build the `webkit` lane. Give every job a flow in `07-editors.md` (steps, Mac and phone) and an entry in the flow map. Extend `pnpm journeys status` with a line per job and platform: works, actions, Max; a job without a counted clean pass in a lane is open. Test that extension like the rest of the selection script. Run what works today and correct "Today".
2. **Bugs** above.
3. **One frame for both editors on both devices**, with the keys and the finding. A design agent draws it first, for the hardest jobs on a phone and at 1440 x 900, and names what each screen leaves out.
4. **Overlays on their own**: the format first, then drawing, correcting, the smart part (its function and tests before any screen).
5. **The rest of the jobs**, most used first: B, E and D before F, N and O.
6. **Polish in rounds:** a few related changes, the jobs again, then the first-use test and the design review.

## First-use test

"Clear" is judged by someone who doesn't know the editor. A new agent gets only the job in Dennis's words and a screenshot. It says what it would tap, click, drag or type; you do that and show the next screenshot. It never sees the code, these docs or earlier attempts.

- **What:** the tasks M1 to M6 and R1 to R5 of `07-editors.md`, plus these stories: a line found in a known cave, from the middle of the old line, with an object beside it (B3, D1); tidy a crowded map (E1, E6, D6, E10); a free route on a lake, two bends corrected and one added (J1, L1, L2); a cave dive with a piece off the line and a second part (I6, I7); a dive on a site without a map (H7); a scooter dive with the drop and the pick-up marked (J6, K6); a map corrected, then drawn anew, after three dives were drawn on it (T2, T7). Each on the phone and on the Mac.
- **Pass:** finished without a hint in at most 1.5 times the actions of the shortest path, by two different agents on the same version.
- Every hesitation or wrong tap is a finding, also in a passed test. Repeat it only for stories whose editor code changed.

## Design review

A new agent uses both editors on both devices and compares them with good drawing and map apps. It gives a ranked list, each point tied to a job or a rule above. Major points are fixed; the rest is listed.

## Real touch, real keys

- iPhone: real touches in the simulator (`idb ui tap`, `idb ui swipe`). Clicks made by script don't count.
- Mac: real mouse moves, wheel events and key presses through the browser driver, never `element.click()` or setting a value.
- Pinch: real multi-touch in Chrome at phone size, and the manual checklist for the iPhone.

## Done

Every job works in the lanes `ios`, `chrome` and `webkit` within its Max; the eleven rules and "Overlays stand on their own" hold; the tasks and stories passed the first-use test on both devices; no major point of the design review is open. This is the best a machine can judge, so the final report asks Dennis to do six jobs himself, three on the iPhone and three on the Mac in Safari, with the counts before and after.
