# The two map editors on an iPhone

A goal of its own: both editors work very well on an iPhone in Safari: easy, efficient and clear without explanation. Passing journeys are not enough.

- **Map editor:** draws the map of a site (`SiteMapEditor.svelte`, in the site's Maps tab).
- **Route editor:** draws on that map what was dived: route, turning point and pins (`DiveRouteEditor.svelte`, in the dive form).

Both live in the kit and share the map view (`SiteMapView.svelte`). They should feel like one tool: the same gestures, words, icons and places for undo, zoom, done and save.

## Tasks

Each is a journey in the ios lane, starting from the page where Dennis would start. Write the shortest path for each in the flow docs.

| ID  | Map editor                                                                         |
| --- | ---------------------------------------------------------------------------------- |
| M1  | New map from OpenStreetMap; add the entry and two points with a depth; save        |
| M2  | Cave line map of eight stations with depths and one side passage; save             |
| M3  | Trace over an uploaded picture: place it, scale it, draw five points; save         |
| M4  | Correct a map: move a point, change its depth, delete a line, undo two steps; save |
| M5  | Add an area, a line and an object with a name; save                                |
| M6  | Open the largest map in the test data, find a point, change it; save               |

| ID  | Route editor                                                                         |
| --- | ------------------------------------------------------------------------------------ |
| R1  | Route along six existing stations with a turning point and one pin with a note; save |
| R2  | Free-drawn route on an open-water map; save                                          |
| R3  | Correct a saved route: remove the last part, move a pin, change its note; save       |
| R4  | Site with several maps: pick the right one, change your mind, choose none; save      |
| R5  | Route on the largest map, with zooming and panning on the way; save                  |

## What must be true

Every number is a [DEFAULT]. All hold in portrait on the ios lane; M4 and R1 also in landscape.

1. **Works by touch.** Every task can be finished with one thumb, plus an optional pinch. Everything a gesture does also has a visible button.
2. **Efficient.** Count taps, drags and text entries per task and keep the first version as the baseline (measured on 2026-12-28, see `07-editors.md`; measure M1 when Overpass is stubbed). No task takes more actions than its baseline, and none needs a step that adds nothing (a needless dialog, choosing the same tool again, a trip to another screen).
3. **Hits what you mean.** Controls are at least 44 px. A tap 12 px beside a station still picks it, also zoomed out. Dragging the map never moves or adds a point; placing a point never pans.
4. **Forgiving.** Every change can be undone and redone, one step at a time. Deleting needs no dialog because it can be undone.
5. **Nothing is lost.** Unsaved work survives a reload, another app in front, a dropped connection and an expired session, and is offered again on return. It is always clear whether the work is saved.
6. **Nothing in the way.** The keyboard, address bar, notch and home bar never cover the field in use, the tools or Save. The page behind never scrolls or zooms.
7. **Quick.** On the largest map a tap or drag shows its effect within 100 ms.
8. **Clear.** The active tool and the next step are visible without a manual. An empty map says how to begin.
9. **Safe.** Existing maps and routes open and look the same, and saving without a change changes nothing in the file. The laptop version and the keyboard keep working.

## First-use test

"Clear" is judged by someone who doesn't know the editor. Per task a new agent gets only the task in Dennis's words and a screenshot. It says what it would tap or drag; you do that on the phone and show the next screenshot. It never sees the code, these docs or earlier attempts.

- **Pass:** it finishes the task without a hint in at most 1.5 times the actions of the shortest path.
- Two different agents per task must pass on the same version.
- Every hesitation or wrong tap is a finding, also in a passed test.

Repeat it only for tasks whose editor code changed since the last pass.

## Improving

- After the baseline, have the design review agent use both editors at phone size and compare them with good drawing and map apps. It gives a ranked list of what to change, each tied to a task or a point above.
- You may change the layout, controls, gestures and wording of these two editors and the parts they share. Start from what the measurements show, not from taste. Prefer removing steps over adding options.
- Work in rounds: a few related changes, then the tasks and the first-use test again. Keep before and after screenshots and action counts.
- What `FIXING.md` reserves for Dennis still applies, the file format above all. So does a full rewrite of an editor.

## Real touch

- One finger: send real touches to the simulator (`idb ui tap`, `idb ui swipe`). Clicks made by script don't count for these tasks.
- Pinch: test with real multi-touch events in Chrome at phone size, and put it on the manual checklist for the iPhone.

## Done

The editors count as done when M1 to M6 and R1 to R5 have a clean pass, points 1 to 9 hold, every task has passed the first-use test, and the design review has no major problem left. This is the best a machine can judge. The final report therefore asks Dennis to do M2, M4, R1 and R3 on the real iPhone, with the action counts before and after.
