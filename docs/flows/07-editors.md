# 07 Editors

Labels are quoted as on the page, except that this file is plain ASCII: the middle dot between parts of a label is written " - ", an arrow "->", an ellipsis "...", the degree sign "deg" and the minus button "-".

Dennis, after a dive, on his iPhone in Safari. One thumb, tired, and he wants the map or the route done before dinner. He draws the map of a site in the map editor (the Maps tab of a site in the admin) and draws what he dived in the overlay editor ("Draw on the map" on a dive). Success is a saved map or route that looks right on the public page, without fighting the screen.

The editors were rebuilt on 2026-12-29. The flows describe them as they are now; the table keeps the counts of the version before the first redesign (the baseline of `EDITORS.md` point 2). "Phone" notes are the iPhone; "Mac" notes are a browser with a mouse and keys.

## How actions are counted

- One action is one tap, one drag (a swipe to scroll, a pan, a move) or one text entry (a field typed in one go, whatever its length). A long press counts as one tap. Choosing a value in a select counts as two taps (open, pick). Choosing a file counts as two (the button, the choice in the phone's own picker).
- The count starts on the page named under "Starts" and ends with the tap on the save button.
- The baseline was counted at 393 x 852 in Chrome without a keyboard, so it is a lower bound: on a real iPhone the page is shorter and M1 could not be done in 12.

## Tasks

| Task | Record                                          | Before             | Shortest path now  | What made the difference                                                                  |
| ---- | ----------------------------------------------- | ------------------ | ------------------ | ----------------------------------------------------------------------------------------- |
| M1   | site `nld-vinkeveen` (no map yet)               | 12                 | 8                  | no scrolling; the keyboard stays for the next depth                                       |
| M2   | site `nld-zwembad`, new stick map               | 30                 | 20                 | tap, type, tap, type                                                                      |
| M3   | site `nld-zwembad`, new site map over a picture | 34                 | 16                 | the picture is added in the editor, fits the view and leads on to its scale               |
| M4   | a cave line of eight stations                   | 13                 | 10                 | undo in the top bar                                                                       |
| M5   | site `nld-zwembad`, new site map                | 22                 | 13                 | another tool finishes a shape; the name opens by itself                                   |
| M6   | site `mex-fenomeno`, map "Fenomeno cave lines"  | 12                 | 8                  | "Find"                                                                                    |
| R1   | dive 640 (site `fra-cabouy`, 82 stations)       | 19 (24 one by one) | 10 (15 one by one) | opens at the entrance, stations a finger apart; the note field has the keyboard; one save |
| R2   | dive 641 (site `nld-grasbroek`, a site map)     | 11                 | 9                  | one save                                                                                  |
| R3   | dive 640 with a route of six stations           | 22 (workaround)    | 11                 | a station and "End here"; notes can be dragged                                            |
| R4   | dive 645 (site `nld-diveworld`, two maps)       | 11                 | 8                  | each map keeps its drawing while the editor is open                                       |
| R5   | dive 602 (site `mex-fenomeno`, 466 stations)    | 19                 | 10                 | as R1                                                                                     |

The count is the highest of the lanes; the iPhone often takes one or two more than a mouse. The other jobs of the editors are in `EDITOR-JOBS.md`, and each flow below says their shortest paths.

The largest map in the data is "Fenomeno cave lines" on `mex-fenomeno`: 466 stations, 473 lines between them. The site map with the most points is the one on `egy-shaab-samadai` (62 areas, 731 points); it belongs to the commons, so editing it starts with a copy (07-1.6).

## Journeys

| ID  | Journey                                                                                                                     | Flows covered                                                                    | Lanes               | Data                                                              |
| --- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------- | ----------------------------------------------------------------- |
| M1  | New map from OpenStreetMap; add the entry and two points with a depth; save                                                 | 07-1.1, 07-1.2, 07-2.1, 07-4.1                                                   | ios, chrome, webkit | `nld-vinkeveen`; Overpass stubbed                                 |
| M2  | Cave line map of eight stations with depths and one side passage; save                                                      | 07-1.1, 07-1.3, 07-2.1, 07-4.1                                                   | ios, chrome, webkit | `nld-zwembad` or any site; map made in the test                   |
| M3  | Trace over an uploaded picture: place it, scale it, draw five points; save                                                  | 07-1.3, 07-3.1, 07-2.1, 07-4.1                                                   | ios, chrome, webkit | `nld-zwembad`; picture uploaded in the test                       |
| M4  | Correct a map: move a point, change its depth, delete a line, undo two steps; save                                          | 07-1.4, 07-2.2, 07-2.5, 07-4.1                                                   | ios, chrome, webkit | the map made in M2; in landscape too                              |
| M5  | Add an area, a line and an object with a name; save                                                                         | 07-1.3, 07-2.3, 07-2.4, 07-4.1                                                   | ios, chrome, webkit | `nld-zwembad`; map made in the test                               |
| M6  | Open the largest map in the test data, find a point, change it; save                                                        | 07-1.4, 07-2.2, 07-2.6, 07-4.1                                                   | ios, chrome, webkit | `mex-fenomeno`, "Fenomeno cave lines"                             |
| M7  | Keep house on the maps page: several maps, pick the one shown first, reorder, delete, copy a commons map, lose unsaved work | 07-1.5, 07-1.6, 07-4.2                                                           | ios, chrome, webkit | `nld-zwembad` with the maps of M2, M3 and M5; `egy-shaab-samadai` |
| R1  | Route along six existing stations with a turning point and one note; save                                                   | 07-5.1, 07-6.1, 07-6.2, 07-7.1                                                   | ios, chrome, webkit | dive 640; in landscape too                                        |
| R2  | Free-drawn route on an open-water map; save                                                                                 | 07-5.1, 07-6.1, 07-7.1                                                           | ios, chrome, webkit | dive 641                                                          |
| R3  | Correct a saved route: remove the last part, move a note, change its text; save                                             | 07-5.1, 07-6.3, 07-6.2, 07-7.1                                                   | ios, chrome, webkit | dive 640 after R1                                                 |
| R4  | Site with several maps: pick the right one, change your mind, choose none; save                                             | 07-5.2, 07-7.1                                                                   | ios, chrome, webkit | dive 645; second map on `nld-diveworld` made in the test          |
| R5  | Route on the largest map, with zooming and panning on the way; save                                                         | 07-5.1, 07-6.1, 07-6.4, 07-7.1                                                   | ios, chrome, webkit | dive 602                                                          |
| R6  | Lose and get back unsaved route work: reload, leave the page, come back                                                     | 07-7.2                                                                           | ios, chrome, webkit | dive 640                                                          |
| 71  | Draw a map: new maps, stations, branches and loops, survey numbers, lines and areas, by hand                                | 07-1.3, 07-1.7, 07-2.1, 07-2.2, 07-2.3, 07-2.7, 07-2.8, 07-2.9                   | ios, chrome, webkit | `nld-zwembad`; maps made in the test                              |
| 72  | Objects, names and signs                                                                                                    | 07-2.4, 07-2.11                                                                  | ios, chrome, webkit | `nld-zwembad`; maps made in the test                              |
| 73  | Change a map: move and delete, shapes, several at once, see and find, trace                                                 | 07-2.2, 07-2.5, 07-2.6, 07-2.9, 07-2.10, 07-2.12, 07-3.1, 07-3.2                 | ios, chrome, webkit | `nld-twente`, `mex-fenomeno`                                      |
| 74  | Overlays on a cave map                                                                                                      | 07-6.1, 07-6.3, 07-6.4, 07-6.5, 07-6.8, 07-7.1                                   | ios, chrome, webkit | dive 640 (`fra-cabouy`), dive 602 (`mex-fenomeno`)                |
| 75  | Overlays on open water, choosing a map, marks and notes                                                                     | 07-5.1 to 07-5.4, 07-6.1, 07-6.2, 07-6.6, 07-6.7                                 | ios, chrome, webkit | dives 641 (`nld-grasbroek`), 645 (`nld-diveworld`), 275           |
| 76  | Start and keep maps, save and come back, look at a map                                                                      | 07-1.1, 07-1.2, 07-1.4, 07-1.5, 07-1.6, 07-4.1 to 07-4.3, 07-7.1, 07-8.3, 07-8.4 | ios, chrome, webkit | `nld-zandeiland-4` (dive 225), `nld-de-beldert` (dive 533)        |
| 77  | Overlays on a map that changes, and reading an overlay                                                                      | 07-8.1, 07-8.2, 07-8.3                                                           | ios, chrome, webkit | `nld-bronsbergen` (dives 31, 32, 33, 192, 196)                    |

The IDs M1 to R6 are the tasks of act 70; 71 to 77 are the acts that prove the jobs of `EDITOR-JOBS.md`. M7 and R6 are not in `EDITORS.md`: they cover what M1 to M6 and R1 to R5 leave out. Two fingers are tested in the chrome and ios lanes only (WebKit cannot be sent a pinch), turning the phone in the ios lane, with a window as low as that in the browsers, and pointing without touching in the browsers only.

Act 50 (`e2e/journeys/acts/50-admin-desktop-editors.spec.ts`) draws a cave map and a route on a laptop with mouse and keys: the key list, the JSON box, the note, survey numbers and the locator map (07-2.13, 07-3.2).

## The frame both editors share

Both editors fill the whole screen, on every device, over the page, which does not move. The layout follows the size of the window, not the device: under 900 px wide the parts stand under each other; on a phone on its side (under 500 px high) the tools stand at the right; on a wide screen "Find" is a field and the panels stand at the right.

From top to bottom:

1. A bar with "Close" (a cross), the status, "Undo", "Redo", "Find" and "Save". "View" stands under the status when the work is saved. The status of a map: "New, not saved", "Not saved yet", "Saving...", "Saved". Of an overlay: "Nothing drawn yet", "Not saved yet", "Saving...", "Saved", and on a new dive "Goes with the dive when you save it" with "Done" for "Save". Either: "Log in again to save", "No connection, kept on this phone" (or "Mac").
2. The drawing, with "Ruler" (map editor), "Zoom out", "Zoom in" and "Whole map" in its corner (on a wide screen also "Turn left" and "Turn right"). One finger pans; two fingers zoom around the fingers.
3. One line that says what is selected and what to do next.
4. The buttons of what is selected ("Delete", "Details", "Duplicate" and the one next step, such as "Connect" or "Turned here").
5. A strip with the fields and choices of the tool or of what is selected. It keeps its height, so the drawing never jumps.
6. The tools, the active one marked. Map editor: "Select", "Station" or "Point", "Line", "Area", "Object", "More". Overlay editor: "Select", "Route", "Mark", "More".

With the keyboard open the zoom buttons, the hint, the buttons and the tools are hidden. On a phone on its side with next to no height left only the field being typed in stays. What is selected is moved into view; with the keyboard gone the map is back where it was.

"More", "Details" and the pickers are a sheet from below, or a panel at the right on a wide screen. A tap on the drawing puts a sheet away and places nothing.

What holds in both:

- The view stands still: what is tapped stays where it was tapped.
- A tap picks what is near the finger, also zoomed out. A second tap on the same spot takes what lies under it; after "Undo" the next tap takes the thing itself again.
- One finger moves only what was selected before; a mouse drags at once. The exception is a picture being placed (07-3.1). Any other drag pans, so panning never changes the drawing.
- What is selected has a ring around it.
- Every change is one step for "Undo" and "Redo", up to 100. Typing in one field is one step.
- Deleting asks nothing; "Undo" brings it back.
- Escape, or the back step on the keys, lets go one level at a time and never closes the editor.
- Errors and questions appear as a message over the drawing, and nothing is lost by them.
- A click or tap in a number field of the strip or a panel selects the old number, so typing replaces it. The survey numbers and the metres of a picture have a keyboard with Return on the iPhone; a comma counts as a point.

## Flows

### 07-1.1 Open the maps of a site

- **Starts:** the public page of a site, signed in as the owner. Or any page of the admin.
- **Steps:**
  1. On the site page: tap "Maps" at the top, or "Edit map" above the drawn map.
  2. Or in the admin: tap "Sites", tap the site, then the tab "Maps" (it reads "Maps (1)" when the site has one drawn map). The address is `/admin/sites/<id>/maps`.
- **Ends:** from "Edit map": the maps page with that map open in the editor. From the admin: the heading "Drawn maps", the buttons "Start from OpenStreetMap", "Blank site map" and "Blank stick map", and one row per drawn map with its kind, title, a summary ("9 stations - 78 m of line - max 11 m - revision 1"), "Edit" ("Close" while it is open; with unsaved work 07-4.2) and "Delete" (a map from the commons: 07-1.6).
- **Errors and empty states:** with no map: "No drawn maps yet. A site map is a lake, quarry or reef with a shoreline, depth contours, dive paths and objects - start it from OpenStreetMap to get the shore for free. A stick map is a cave line survey: stations, distances, bearings. Both can be traced over the locator map or a reference map." With no coordinates on the site: "This site has no coordinates yet: set them under Details to start from OpenStreetMap and place new maps on the globe." and "Start from OpenStreetMap" is disabled. "Edit map" on a commons map asks first (07-1.6).
- **Phone:** "Edit map" is above the map, some swipes down; "Maps" is at the top. The admin bar is sticky and takes three rows (see 06-1.2). The tab row scrolls sideways. A visitor who opens `/dive/sites/<slug>/map` is sent here, through the sign-in page.
- **Mac:** the same.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/dive/MapPanel.svelte`, `packages/kit/src/lib/routes/admin/AdminSiteEditPage.svelte`, `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/kit/src/lib/routes/public.ts`, `packages/kit/src/lib/server/handle.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/76-maps-keep.spec.ts`.

**Shortest path:** A1 1 action: "Maps".

### 07-1.2 Start a map from OpenStreetMap

- **Starts:** the Maps tab of a site that has coordinates.
- **Steps:**
  1. Tap "Start from OpenStreetMap". The button reads "Fetching from OpenStreetMap..." while the server asks Overpass, up to 15 seconds. The search radius depends on the site type (120 m for a pool, 250 m for a cave, 700 m for a lake, 900 m for the sea).
  2. The answer opens in the editor as a new site map, north up, not saved: shorelines, areas and objects. The tool "Point" is on, "Kind" reads "Entry / exit" and the hint reads "Tap where it is." A toast says "<n> OpenStreetMap features within <radius> m. Check the draft, then save it."
- **Ends:** a draft in the editor. Nothing is stored on the server until "Save" (07-4.1).
- **Errors and empty states:** Overpass does not answer: toast "OpenStreetMap starter map: Overpass did not answer within 15 s (...)". A site without coordinates: the button is disabled (07-1.1). No answer from the server: "Could not reach the server for a starter map". Unsaved work on another map: the question of 07-4.2.
- **Phone:** the first point placed is the entry, also when the starter map brought objects. Points can be placed inside areas and on shorelines.
- **Mac:** the hint says "Click where it is."
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/kit/src/lib/core/dive/sitemap.ts` (`seedDraft`), `packages/server/divelog_server/api/v1/admin.py`, `packages/server/divelog_server/services/overpass.py`, `packages/server/divelog_server/tools/sitemap_osm.py`
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts` and `e2e/journeys/acts/76-maps-keep.spec.ts`.

**Shortest path:** A2 1 action: "Start from OpenStreetMap". M1 8 actions: that button; tap the entry; tap the first point; type its depth; tap the second point; type its depth; "Save" (7 in the browsers).

### 07-1.3 Start a blank map

- **Starts:** the Maps tab of a site.
- **Steps:**
  1. Tap "Blank stick map" or "Blank site map". The editor opens with an empty grid and the tool "Station" or "Point".
  2. Tap where the entrance is (a cave), or the first point (open water).
- **Ends:** one entrance, or one "Entry / exit". "Save" stores the map.
- **Errors and empty states:** the empty map says "Tap where the entrance is." (open water: "Tap the first point, or draw a contour or the shore with Line."). A blank map nobody drew on can be left without a question.
- **Phone:** the same. The link "Create & draw a map" of the new-site form lands here with `?draft=sitemap` or `?draft=stickmap`.
- **Mac:** "Click" for "Tap".
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte` (`startBlank`), `packages/kit/src/lib/components/map/editor/tools/station.ts`, `packages/kit/src/lib/components/map/editor/hints.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/71-map-draw.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** A3 2 actions: "Blank stick map"; tap the entrance. A4 2 actions: "Blank site map"; tap the first point.

### 07-1.4 Open a saved map

- **Starts:** the Maps tab.
- **Steps:** tap "Edit" in the row of the map.
- **Ends:** the map in the editor with the tool "Select", nothing selected, the status "Saved" and "Save" disabled: opening a map changes nothing in it. A small map is in view as a whole. A large map opens at its entrance with the stations about a finger apart. A saved map with nothing on it opens with the tool that places points.
- **Errors and empty states:** another map open with unsaved work: the question of 07-4.2.
- **Phone:** after "Close" the page shows a picture of the map, "Draw on the map", "What changed" and "Save map".
- **Mac:** the same.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/kit/src/lib/components/map/editor/MapEditor.svelte`, `packages/kit/src/lib/core/map/opening.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/76-maps-keep.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** A5 1 action: "Edit".

### 07-1.5 Several maps: shown first, order, delete

- **Starts:** the Maps tab of a site.
- **Steps:**
  1. A second map: close the editor, then "Blank stick map" (or "Blank site map", "Start from OpenStreetMap"), tap the first point, "Save". Both maps stay.
  2. With two or more maps each row has the radio button "Shown first" and two arrows (labels "Move <title> up" and "Move <title> down").
  3. Tap "Shown first" on a row. Toast: "<title> is shown first on the site page". The row moves to the top: that map is always listed first, and arrows that would pass it are disabled.
  4. Tap an arrow to change the order. A screen reader hears "Moved up" or "Moved down".
  5. Tap "Delete" on a row. A dialog asks "Delete "<title>"?" and says "No dive is drawn on it." Tap "Delete".
- **Ends:** the list in its new state. Each of these is stored at once, without "Save".
- **Errors and empty states:** a map with dives on it cannot be deleted. The dialog "<title> cannot be deleted yet" names the dives ("#225 (date)"), says to take the route off first, and has "Keep the map" and "Open dive #225". Else "Could not change the first map", "Could not reorder", "Could not delete the map", or the message of the server.
- **Phone:** the buttons and the label of the radio button are at least 44 px. A deleted map cannot be brought back from the page.
- **Mac:** the same.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte` (`remove`), `packages/kit/src/lib/core/admin/map-save.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/76-maps-keep.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** A7 2 actions: "Blank stick map"; tap. A8 1 action: "Shown first", or an arrow. A9 2 actions: "Delete"; "Delete".

### 07-1.6 A map that belongs to the commons

- **Starts:** the Maps tab of a site whose map comes from the commons, which is most of them. Example: `egy-shaab-samadai`.
- **Steps:**
  1. The row says "from the commons" and has "Edit" but no "Delete".
  2. Tap "Edit". A dialog "This map belongs to the commons" says what a copy means, with "Cancel" and "Make my own copy".
  3. Tap "Make my own copy". The copy opens in the editor and is changed and saved like any map. Toast: "This is your own copy now".
- **Ends:** my own map, shown first on the site. The commons map is unchanged. A dive drawn on it stays on it.
- **Errors and empty states:** "Could not copy the map", or the message of the server. The server also refuses a save on a commons map, and a copy of a map that is personal already.
- **Phone:** the same.
- **Mac:** the same.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/server/divelog_server/api/v1/admin.py`, `packages/server/divelog_server/store/store.py`
- **Checked:** by the journeys in `e2e/journeys/acts/76-maps-keep.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** A10 2 actions: "Edit"; "Make my own copy".

### 07-1.7 Name a map, or change its kind

- **Starts:** a map open in the editor, the tool "Select", nothing selected.
- **Steps:** tap "Title" and type. Or choose "A cave" or "Open water" under "Map of".
- **Ends:** the new title or kind, stored by "Save".
- **Errors and empty states:** none.
- **Phone:** with something selected, or with another tool, tap "Select" and an empty spot first. "More" has the same two fields.
- **Mac:** the same.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/map/editor/Strip.svelte`, `packages/kit/src/lib/components/map/editor/More.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/71-map-draw.spec.ts`.

**Shortest path:** A6 2 actions: "Title"; type. The kind: "Map of"; pick.

### 07-2.1 Lay stations and points

- **Starts:** a map open in the editor, the tool "Station" or "Point".
- **Steps:**
  1. A cave: tap the next spot. The station is joined to the ringed one. Type its depth. The depth field opens by itself when the last depth was typed; on the Mac digits go to the depth.
  2. A new line from a station: with no station ringed, tap the station, then tap the new points. Once a leg is drawn, "End line" lets go of the ringed one, so the next tap starts another line.
  3. Open water: tap, type the depth. Points stand alone. A second entry: tap, then choose "Entry / exit" under "Kind".
- **Ends:** stations with their depths and lines; points without lines. "Save" stores them.
- **Errors and empty states:** text that is no number is not taken over.
- **Phone:** the tools are hidden while the keyboard is up. A comma or a point both work in a number.
- **Mac:** the same, with clicks.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/map/editor/tools/station.ts`, `packages/kit/src/lib/components/map/editor/Strip.svelte`, `packages/kit/src/lib/components/map/NumberField.svelte`, `packages/kit/src/lib/core/dive/sitemap.ts` (`addNode`)
- **Checked:** by the journeys in `e2e/journeys/acts/71-map-draw.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** B1 2 actions each: tap; type the depth (on a map opened again, "Station" and a tap on the last station come first). B2 1 + n: tap the station; tap the points. C1 2: tap; type. C2 4: "Point"; tap; "Kind"; pick. M2 20 actions: "Blank stick map"; eight times tap and type; tap station 4; tap the side passage; "Save".

### 07-2.2 Correct a map: move, change, delete

- **Starts:** a saved map open in the editor, the tool "Select".
- **Steps:**
  1. Move a station or an object. Phone: tap it, then drag it. Mac: drag it at once. The lines follow.
  2. Move it a little. Mac: arrow keys on what is selected (one grid step, Shift for ten). Phone: drag the selected thing again.
  3. Change a depth or a name: tap the thing and type in "Depth, m" or "Name". Or tap the depth or name on the map: the old text is chosen, so typing replaces it. Drag a name to a better place (07-2.11).
  4. A line between two stations: tap it (or the length written on it) for "Length, m", "Bearing, deg" and "Line", "Jump" or "Guessed".
  5. The width of a passage: "Left, m" and "Right, m" in the strip (under "Details" as "Left (m)" and "Right (m)"). A sign on the line: "Kind", pick.
  6. Remove: tap the thing, "Delete" (or the Delete key). A station with two lines joins its neighbours. Nothing is asked.
- **Ends:** the map changed, "Not saved yet" until "Save". When every change is undone it reads "Saved" again.
- **Errors and empty states:** none.
- **Phone:** all buttons are at least 44 by 44. On a cave, while the tool "Station" is on, "Kind" and the widths are under "Details".
- **Mac:** the keys are those of the list under "?" (07-2.13).
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/map/editor/tools/select.ts`, `packages/kit/src/lib/components/map/editor/tools/move.ts`, `packages/kit/src/lib/components/map/editor/state.svelte.ts`, `packages/kit/src/lib/components/map/editor/Details.svelte`, `packages/kit/src/lib/components/map/editor/Strip.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/73-map-change.spec.ts` and `e2e/journeys/acts/71-map-draw.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** E1 2 on the phone, 1 on the Mac. E2 1 on the phone, 2 on the Mac. E9 2; E10 2. B8 2 actions: the length on the line; type (or the line; "Guessed"). B11 2 from a selected station: "Name"; type (a width on the phone 3). M4 10 actions: "Edit"; tap the station; drag it; change the depth; tap the line; "Delete"; "Undo" twice; "Save".

### 07-2.3 Draw a line or an area

- **Starts:** a map open in the editor.
- **Steps:**
  1. Tap "Line" or "Area". The strip shows the kinds ("Kind of line", "Kind of area") and "By hand" (07-2.9).
  2. Tap the points. The hint counts them: "3 points, 12 m. Tap on, or Finish."
  3. Tap "Finish". For a depth contour type the depth, for an area the name: the field is open the first time. Not on a phone after sand, coral, reeds or shallows: those say enough, and the keyboard would hide the tools.
- **Ends:** the line or area, selected, with the tool "Select".
- **Errors and empty states:** "Finish" is off under two points (a line) or three (an area). Another tool or "Save" finishes the shape too; with fewer points another tool drops it, and "Undo" gives it back.
- **Phone:** the same.
- **Mac:** Enter is "Finish".
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/map/editor/tools/shape.ts`, `packages/kit/src/lib/components/map/editor/Strip.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/71-map-draw.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** B10 2 + n actions: "Line" or "Area"; n points; "Finish". C3 3 + n: with the depth typed. C4 3 + n: with the name typed. M5 13 actions: "Blank site map"; "Area", three corners; "Line", three points; "Object", tap, type; "Save".

### 07-2.4 Place an object and name it

- **Starts:** a map open in the editor.
- **Steps:**
  1. Tap "Object", tap beside the line, type the name. The first object is the one last used (at first a boat).
  2. The next one: tap, type.
  3. Another kind: with the object selected tap "Kind" (its sign) and pick from "Which object?". Before placing: a sign in the strip, "Find" or "All objects".
  4. A depth: "Depth, m", type. A colour: "Details", "Colour"; then "Close details".
- **Ends:** the object stands loose; no line changes.
- **Errors and empty states:** none.
- **Phone:** the name field opens by itself the first time and after a named one. The map moves so that the object stays in sight above the keyboard.
- **Mac:** the same.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/map/editor/tools/object.ts`, `packages/kit/src/lib/components/map/editor/Strip.svelte`, `packages/kit/src/lib/components/map/editor/Details.svelte`, `packages/kit/src/lib/components/map/SignPicker.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/72-map-objects.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** D1 3 actions: "Object"; tap; type. D2 2: tap; type. D3 2 from a selected object: "Kind"; pick. D4 2: "Depth, m"; type (a colour 3).

### 07-2.5 Undo and redo

- **Starts:** a map open in the editor with at least one change.
- **Steps:** tap "Undo" or "Redo" in the top bar. On the Mac also Cmd+Z and Shift+Cmd+Z.
- **Ends:** the map one step back or forward, up to 100 steps, points of an unfinished shape included. A removed station comes back with its lines. The next tap takes the thing itself, not what lies under it.
- **Errors and empty states:** the buttons are dimmed when there is nothing to undo or redo.
- **Phone:** both stay in view with the keyboard open, except on a phone on its side with next to no height left.
- **Mac:** the keys work with the drawing or a button in focus.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/map/frame/Frame.svelte`, `packages/kit/src/lib/core/ui/steps.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/73-map-change.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** E11 1 action.

### 07-2.6 Find a station or an object on a large map

- **Starts:** a map open in the editor.
- **Steps:** tap "Find" (Mac: Cmd+F). Type a name, or a kind of object in English or Dutch ("fiets"). Tap the result, or press Enter for the first one.
- **Ends:** the thing is in the middle, selected, with its neighbours a finger apart. Nothing is changed.
- **Errors and empty states:** "Nothing by that name."
- **Phone:** "Find" turns the top bar into a field, with "Close find". On its side with the keyboard open there is no room for the list: the best match stands beside the field.
- **Mac:** "Find" is a field in the top bar on a wide screen.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/map/frame/Find.svelte`, `packages/kit/src/lib/components/map/editor/MapEditor.svelte` (`findList`, `goTo`)
- **Checked:** by the journeys in `e2e/journeys/acts/73-map-see.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** G3 3 actions: "Find"; type; the result. M6 8 actions on the phone, 6 in the browsers: "Edit"; find the point; change its depth; "Save".

### 07-2.7 Stations from survey numbers

- **Starts:** a cave map, the tool "Station", a station ringed.
- **Steps:**
  1. Tap "By numbers". "Distance" has the keyboard.
  2. Type distance, bearing and depth. Return (Mac: Enter) goes to the next field and adds in the last.
  3. Or tap "Add". The depth stays for the next shot.
- **Ends:** a station at that distance and bearing, joined, with length and bearing stored.
- **Errors and empty states:** without distance or bearing nothing is added. "Undo last" takes the last shot back.
- **Phone:** the number fields have a keyboard with Return, and a comma becomes a point.
- **Mac:** the key S is "By numbers".
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/map/editor/Strip.svelte`, `packages/kit/src/lib/components/map/editor/state.svelte.ts` (`shot`), `packages/kit/src/lib/components/map/digits.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/71-map-draw.spec.ts` and `e2e/journeys/acts/50-admin-desktop-editors.spec.ts`.

**Shortest path:** B9 3 actions from "By numbers" on: distance, bearing and depth, ending each with Return (4 with "Add").

### 07-2.8 Branches, loops, joins and a station in a line

- **Starts:** a cave map, the tool "Station" with no station ringed, or "Select".
- **Steps:**
  1. A branch from the middle of a line: tap the line, then tap the new points.
  2. A loop: while drawing, tap an old station. The hint says "Joined to ...". "Branch here" goes on from that station as a new line. A tap on a station of this same run offers "Close the loop" instead.
  3. Join two old stations: with "Select", tap one, "Connect", tap the other. The same again takes the line away.
  4. A jump: join them, then tap "Jump".
  5. An extra station: tap the line with the tool "Station", or select the line and tap "Station here". Its depth shows as a grey guess and is not stored.
- **Ends:** the lines split or joined.
- **Errors and empty states:** two chosen objects are not offered "Connect".
- **Phone:** to have no station ringed: "End line", or "Select", tap an empty spot, "Station".
- **Mac:** the key C is "Connect".
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/map/editor/tools/station.ts`, `packages/kit/src/lib/components/map/editor/tools/select.ts`, `packages/kit/src/lib/core/dive/map-edit.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/71-map-draw.spec.ts`.

**Shortest path:** B3 1 + n actions: tap the line; tap the points. B4 1: tap the old station. B5 3: a station; "Connect"; the other. B6 1: tap the line. B7 4: as B5, then "Jump".

### 07-2.9 Lines and areas: change them, go on, guide lines, drawing by hand

- **Starts:** a map open in the editor. For a change: a saved line or area and the tool "Select".
- **Steps:**
  1. Change a shape: tap the line or area. Its points show, and a dot between two points where there is room. Drag a point to move it. Drag a dot to add a bend. Tap a point, "Delete" to remove it.
  2. Move the whole shape: drag it, away from its points and dots. An area that is wholly in view also moves by its inside.
  3. Go on: select a line that is not closed, "Go on", tap the points.
  4. A guide line: "Line", tap object after object, "Finish". It follows an object that is moved.
  5. By hand: "Line", then drag (Mac). On the phone hold a moment and then draw, or tap "By hand" first.
- **Ends:** the shape changed or drawn, "Not saved yet". A drawn stroke becomes a few points.
- **Errors and empty states:** a line keeps at least two points, an area three.
- **Phone:** points and dots are picked with one finger. A tap on the depth written on a contour opens the depth field.
- **Mac:** a rope, path, wall or pipe moves on a drag at once. A shore, contour or area that is not selected pans: select it first.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/map/editor/tools/shape.ts`, `packages/kit/src/lib/components/map/editor/tools/select.ts`, `packages/kit/src/lib/components/map/editor/tools/move.ts`, `packages/kit/src/lib/core/map/hit.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/73-map-change.spec.ts` and `e2e/journeys/acts/71-map-draw.spec.ts`.

**Shortest path:** E3 2; E4 2; E5 3; E6 2. C5 2 actions: "Line"; draw. C6 2 + n: the line; "Go on"; n points. C7 2 + n: "Line"; n objects; "Finish".

### 07-2.10 Several things at once, a copy, the true size

- **Starts:** a saved map, the tool "Select".
- **Steps:**
  1. Several. Phone: "Several", then drag a box from an empty spot, or tap the things. Mac: Shift+drag a box, Shift+click, or Cmd+A. Drag one of them to move all. The handle above the box turns them. "Delete" removes them. "Done" ends.
  2. A copy of an object: select it, "Duplicate" (Mac: Cmd+D). The copy stands beside it, selected.
  3. The whole map: "Several", "Select all", drag. Or "More", "North (deg)".
  4. True size: tap a line between two stations, type its real length in "Length, m", then "Use for the whole map".
- **Ends:** the map changed, "Not saved yet". With the true size everything is scaled and the map is to scale.
- **Errors and empty states:** "Use for the whole map" shows only when the typed and the drawn length differ. The hint says so: "You typed 12 m, it is drawn as 9 m."
- **Phone:** one finger on nothing draws the box while "Several" is on. After typing a length, put the keyboard away or tap the length on the line, then "Use for the whole map". "Several" is offered only while nothing is selected.
- **Mac:** Shift+drag draws the box and needs no "Several".
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/map/editor/tools/select.ts`, `packages/kit/src/lib/components/map/editor/tools/move.ts`, `packages/kit/src/lib/components/map/editor/state.svelte.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/73-map-change.spec.ts`.

**Shortest path:** E7 3 (Mac 2); E8 3 (Mac 2); E12 1; E13 4 on the phone, 3 on the Mac.

### 07-2.11 Signs, names and words

- **Starts:** a map open in the editor.
- **Steps:**
  1. Turn and size: select the object, drag its round handle. Or "Details", "Turned, degrees" and "Size, m".
  2. Move a name: tap it and drag it (Mac: drag at once). "Put it back" sets it beside its object again.
  3. A name without an object: "Object", "All objects", "Only a name", tap, type.
  4. Find a sign: "Object", "Find", type a word, also in Dutch ("fiets"). Mac: Enter takes the first. Phone: tap the picture, or the search key. Then tap the map.
  5. An "Other object" whose name says what it is: tap it, "Make it a bicycle?".
- **Ends:** as above, stored by "Save".
- **Errors and empty states:** a word that is not found: "Nothing called ...".
- **Phone:** close a panel with its cross ("Close details", "Close which object").
- **Mac:** the same.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/map/editor/tools/move.ts`, `packages/kit/src/lib/components/map/SignPicker.svelte`, `packages/kit/src/lib/core/dive/objects.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/72-map-objects.spec.ts`.

**Shortest path:** D5 1 from a selected object: drag the handle. D6 1 on the Mac, 2 on the phone. D7 5: "Object"; "All objects"; "Only a name"; tap; type. D8 4: "Object"; "Find"; type; tap the map (on the phone the picture is one more; with a last used sign 3). D9 2: the object; "Make it a bicycle?".

### 07-2.12 See the map

- **Starts:** a map open in the editor.
- **Steps:**
  1. Zoom: two fingers, or "Zoom in" and "Zoom out". Mac also + and -, and Cmd with the wheel.
  2. Pan: drag on nothing. Mac also two fingers or the wheel, in both directions.
  3. The whole map: "Whole map" (Mac also 0, whatever is selected).
  4. How long: tap a line; the hint says metres and degrees. "Ruler" and a drag measure any distance ("End the ruler" stops).
  5. Mac: point at a thing; a tag says its name, kind and depth.
- **Ends:** nothing is changed, "Saved" stays.
- **Errors and empty states:** none.
- **Phone:** there is no pointing; a tap selects and the hint says what it is.
- **Mac:** the tag needs no click. A wide screen also has "Turn left" and "Turn right".
- **Safari:** a pinch on a trackpad is not tested: WebKit's test driver cannot send one. It is on `manual-checklist.md`.
- **Code:** `packages/kit/src/lib/components/map/frame/ViewKeys.svelte`, `packages/kit/src/lib/components/map/frame/Frame.svelte`, `packages/kit/src/lib/core/map/say.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/73-map-see.spec.ts`.

**Shortest path:** G1 1; G2 1; G4 1; G5 0 (Mac only).

### 07-2.13 Keys, the file and the other tools of the editor

- **Starts:** a map open in the editor, mostly on the Mac.
- **Steps:**
  1. "More", "Keys" (or "?") lists the keys and holds the switch "Letters without Cmd".
  2. "More", "What changed": a note that is stored with the next save.
  3. "More", "Title", and under "This map": "Map of", "North (deg)", "Notes", "Origin lat", "Origin lon" and "Snapping".
  4. "More", "The file (JSON)" opens a text box with the whole map, with "Apply JSON" and "Close".
  5. "More", "Remove everything" empties the map. "Undo" brings it back.
  6. A right click shows the actions of what is under the pointer.
- **Ends:** as chosen.
- **Errors and empty states:** "Apply JSON" with broken text shows the message of the parser under the box. A text with points that are too far out is not applied.
- **Phone:** "More" is a sheet from below with the same parts.
- **Mac:** "More" is a panel at the right.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/map/editor/More.svelte`, `packages/kit/src/lib/components/map/frame/Keys.svelte`, `packages/kit/src/lib/components/map/frame/Frame.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/50-admin-desktop-editors.spec.ts`.

### 07-3.1 Trace over a picture

- **Starts:** a map open in the editor.
- **Steps:**
  1. "More", "Add a picture", choose it. It is uploaded to the site, seen by the owner only, fits the view and can be placed.
  2. Drag it into place. Its corner handle turns it.
  3. Tap two spots you know the distance between, type "Metres between the spots", then Return on the keyboard (or "Done"). A third tap moves the nearer spot. The ring at a corner of the picture turns it.
  4. Beside the drawing: "Hide" or "Show", "Remove", and a slider that fades it.
- **Ends:** the picture keeps its place and size on the screen. Its place, turn, scale and opacity are saved with the map. A placed picture does not move under a drag. The picture itself is never part of the published drawing.
- **Errors and empty states:** a refused upload shows the message of the server over the drawing, or "Could not upload the picture".
- **Phone:** the keyboard covers "Done"; its Return does the same. "Move the picture" under "More" places the picture again.
- **Mac:** Return in the metres field is "Done".
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/map/editor/tools/picture.ts`, `packages/kit/src/lib/components/map/editor/MapEditor.svelte`, `packages/kit/src/lib/components/map/editor/More.svelte`, `packages/kit/src/lib/core/map/trace.ts`, `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte` (`addPicture`)
- **Checked:** by the journeys in `e2e/journeys/acts/73-map-see.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** F1 3 actions: "More"; "Add a picture"; the choice. F2 5: drag; two spots; type the metres; Return. F4 1. M3 16 actions on the Mac, 15 on the phone: "Blank site map"; "More"; the picture (2); drag; two spots; the metres (Mac: then "Done"); "Point"; five points; "Save".

### 07-3.2 Trace over the locator map

- **Starts:** a map with a position on earth, open in the editor.
- **Steps:** tap "More", "Locator map". The button reads "Drawing the locator map..." and later "Re-render the locator map".
- **Ends:** the basemap lies under the drawing, north up and to scale. "Hide", "Remove" and the slider work as for a picture. It is never saved.
- **Errors and empty states:** "The locator map could not be drawn", or the message of the tile reader. Without a position the button is not there.
- **Phone:** "More" is a sheet from below.
- **Mac:** "More" is a panel at the right.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/map/editor/MapEditor.svelte` (`traceLocator`), `packages/kit/src/lib/components/map/locator-image.ts`, `packages/kit/src/lib/core/map/trace.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/73-map-see.spec.ts` and `e2e/journeys/acts/50-admin-desktop-editors.spec.ts`.

**Shortest path:** F3 2 actions: "More"; "Locator map".

### 07-4.1 Save a map

- **Starts:** a map open in the editor with a change, or a new map.
- **Steps:** tap "Save" in the top bar (Mac: also Cmd+S). Below the drawing, outside the editor, "Save map" does the same, with the note "What changed".
- **Ends:** the status "Saved"; the editor stays open and drawing goes on. Stored: a new map (revision 1) or a new revision, with the note that was typed, else "Created" for a new map and "Updated the drawing" for a new revision. The server commits each save to git. What is drawn while the save is running stays "Not saved yet". A map closed before the answer came gets the toast "The map you closed was saved". With dives on the map the open editor says how they follow (07-8.1).
- **Errors and empty states:** no connection, or no answer within 30 seconds: "No connection. Your drawing is kept in this browser. Try again later." and the status "No connection, kept on this phone" (or "Mac"). Signed out: "You are signed out. Your drawing is kept in this browser. Sign in from another tab, then come back here and save." with "Log in again" (a new tab), and the status "Log in again to save". A browser that cannot keep the drawing: "This browser cannot keep your drawing: do not close this page." A map that was closed before the failure: "The map you closed was not saved: <reason>". Else the message of the server. "Save" is off while there is nothing to save.
- **Phone:** as above.
- **Mac:** the same.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte` (`save`), `packages/kit/src/lib/core/admin/map-save.ts`, `packages/kit/src/lib/core/admin/client.ts`, `packages/server/divelog_server/api/v1/admin.py`
- **Checked:** by the journeys in `e2e/journeys/acts/76-maps-keep.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** N1 1 action: "Save".

### 07-4.2 Leave with unsaved work, and come back

- **Starts:** a map or an overlay with unsaved work.
- **Steps:**
  1. The work is kept in this browser a moment after every change, and at once when the page goes away: reload, another app, another page, a closed tab.
  2. A map: "Close" (the cross) keeps the work and asks nothing. A toast says "Not saved yet. The drawing is kept in this browser." The row of the map says "Not saved yet" ("new - not saved yet" for a new one) with "Go on drawing" and "Discard changes" ("Discard" for a new one); under the drawing stands "Unsaved changes" ("New map, not saved yet"), and "Draw on the map" goes on too.
  3. After a reload the page says "Your unsaved drawing from <date, time> is back." at the top, with "Go on drawing" and "Discard it". In the editor the same message has one quiet button, "Back to the saved one" ("Back to an empty map" when it was never saved). That is one step: "Undo" brings the work back, and after a reload it is there again. The note under "What changed" goes and comes back with the work. "Close" on the saved map settles it: the copy goes, and nothing is said. The button is not there while a save is running. When the map was saved elsewhere since, the message adds "The map was saved elsewhere since then; saving asks which one goes on."
  4. What would replace or drop the work of a map asks "Discard the new map?" or "Discard unsaved changes to the open map?": another map, a new one, "Discard changes" or "Discard" in the row of the map, "Discard it". The focus is on "Cancel". "Close" stands in the row only when there is nothing to lose. With the keyboard, "Close" in the editor leads to "Go on drawing" in the row, and discarding to "Edit".
  5. An overlay: 07-7.2.
- **Ends:** the work is back, or knowingly given up. Saving or undoing every change clears the copy.
- **Errors and empty states:** a browser that cannot keep the drawing, or that already keeps newer work on a map of this site from another tab (then the editor says so while you draw), says on "Close" "Not saved yet, and this browser cannot keep the drawing: save before you leave." or "Not saved yet, and not kept in the browser: another tab has unsaved work here. Save before you leave.", and asks "Leave without saving?" with "Stay" and "Leave" before it is lost.
- **Phone:** another app and back again needs nothing.
- **Mac:** the same.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/kit/src/lib/core/admin/map-draft.ts`, `packages/kit/src/lib/core/admin/overlay-draft.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/76-maps-keep.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** N2 1 action: "Close". N3 1 action: "Go on drawing" after a reload.

### 07-4.3 Two devices and earlier versions

- **Starts:** the same map or overlay on a second device, or a saved map with earlier versions.
- **Steps:**
  1. A map opened on the other device has the same stations, names, tools and status; only the size differs.
  2. A map changed on both: "Save" says "This map was changed on another device. Neither is lost: which one goes on?" with "Save mine on top" and "Take the other". This stands in the open editor. After "Save mine on top" the other one is kept. After "Take the other" mine is under "More", "Earlier versions", "Yours, not saved".
  3. An overlay changed on both: "The drawing of this dive was changed elsewhere." with "Save mine on top", "Take the other" and "Download the other". After "Take the other" the editor says "This is the other drawing. Undo brings yours back."
  4. An earlier version of a map: "More", a picture under "Earlier versions", "Bring back". The editor says "The earlier version is back. Save keeps it, Undo takes it away again."
- **Ends:** nothing is lost. A version brought back is a change; "Save" stores it.
- **Errors and empty states:** "Could not load the earlier versions." with "Try again". "There are no earlier versions of this map."
- **Phone:** the same.
- **Mac:** the same.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/map/after/MapVersions.svelte`, `packages/kit/src/lib/core/admin/map-save.ts`, `packages/kit/src/lib/components/overlay/OverlayEditor.svelte` (`takeTheirs`), `packages/server/divelog_server/store/map_history.py`
- **Checked:** by the journeys in `e2e/journeys/acts/76-maps-keep.spec.ts`.

**Shortest path:** N5 1 action after "Save": "Save mine on top" or "Take the other". N6 3 actions: "More"; the version; "Bring back".

### 07-5.1 Open the overlay editor from the dive form

- **Starts:** the dive in the admin (`/admin/dives/<number>`).
- **Steps:**
  1. Tap "On the map" (the form remembers that it is open), then "Draw on the map".
  2. Or tap "Draw on the map" beside the site, higher up in the form. It opens "On the map" and the editor.
- **Ends:** the overlay editor over the whole screen. With nothing drawn the tool "Route" is on; with a drawing, "Select". A crowded cave map opens at the entrance, or around what is drawn.
- **Errors and empty states:** no site: "Draw on the map" is disabled, with "Pick a site first to draw the route on one of its maps." A site without a drawn map: "No drawn map for <site> yet." with "Draw a map" and "Refresh maps"; the editor then opens on a chart (07-5.4). A map that changed under the dive: "The map has changed since this dive was drawn: have a look."
- **Phone:** swipe to "On the map" first, or use the button beside the site.
- **Mac:** the same.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte`, `packages/kit/src/lib/components/overlay/OverlayEditor.svelte`, `packages/kit/src/lib/components/admin/AnnotationStale.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/75-overlay-water-marks.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** H2 2 actions: "On the map"; "Draw on the map".

### 07-5.2 Choose a map, and change to another

- **Starts:** the overlay editor of a dive whose site has two or more maps.
- **Steps:**
  1. With nothing drawn, "Which map did you dive?" shows a picture of each map. Tap one.
  2. To change: tap "Other map" in the corner of the drawing. The title of the map in use stands beside it, and messages stand under both. With two maps it changes at once; with more it opens "More", "Maps of this site".
  3. The same again to go back. "Remove route" in the dive form takes the overlay away.
- **Ends:** the chosen map. What was drawn on a map is still there when you come back to it, as long as the editor stays open.
- **Errors and empty states:** when not every point can be placed on the other map: "<n> of <n> points are placed. The rest is left out; choose the other map again to have it back." When none can: "What you drew is not on this map. Go back to the other map to have it again."
- **Phone:** the same.
- **Mac:** the same.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/overlay/OverlayEditor.svelte` (`chooseMap`), `packages/kit/src/lib/components/overlay/OverlayMore.svelte`, `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/75-overlay-water-marks.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** H5 1 action: the picture of the map. H6 2 actions with two maps: "Other map" twice. R4 7 actions: swipe, "Draw on the map"; a map; "Other map"; "Close"; "Save".

### 07-5.3 Draw from the dive page or a new dive, and save the drawing alone

- **Starts:** the public page of a dive, signed in; or the dive form.
- **Steps:**
  1. From the dive page: tap "Draw on the map" at the top.
  2. In a new dive with a site chosen: tap "Draw on the map" beside the site.
  3. Draw. Tap "Save" (a new dive: "Done").
- **Ends:** "Save" stores the drawing of this dive only, and "Saved" stands in the bar. Other changes in the form stay unsaved in the form. A new dive says "Goes with the dive when you save it" and keeps the drawing with the form.
- **Errors and empty states:** as in 07-7.1.
- **Phone:** the same.
- **Mac:** the same.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/routes/pages/DiveDetailPage.svelte`, `packages/kit/src/lib/routes/admin/AdminDiveMapPage.svelte`, `packages/kit/src/lib/core/admin/overlay-save.ts`, `packages/kit/src/lib/components/admin/DiveForm.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/75-overlay-water-marks.spec.ts`.

**Shortest path:** H1 1 action: "Draw on the map". H3 1 action: "Draw on the map" beside the site. H4 1 action: "Save".

### 07-5.4 A site without a map, and a map without lines

- **Starts:** the public page of the dive, signed in.
- **Steps:** tap "Draw on the map".
- **Ends:** with no drawn map the editor shows a chart of the place: "No map of this site yet. Draw on the chart." With a map without lines or stations the route is free points. Routes, marks and notes work as on any open water map.
- **Errors and empty states:** no map and no position: "This site has no map and no position on earth, so there is nothing to draw on yet." with "Give the site a position". A chart that cannot be drawn: "The chart could not be drawn. You can draw without it."
- **Phone:** the same.
- **Mac:** the same.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/overlay/OverlayEditor.svelte` (`chart`, `locator`)
- **Checked:** by the journeys in `e2e/journeys/acts/75-overlay-water-marks.spec.ts`.

**Shortest path:** H7 1 action; H8 1 action: "Draw on the map".

### 07-6.1 Draw a route

- **Starts:** the overlay editor of a dive, the tool "Route". With more than one map "Which map did you dive?" comes first.
- **Steps:**
  1. A cave: tap how far you went. The way from the entrance is drawn.
  2. Tap "Turned here", or tap on along the way, in the order swum. After "Turned here" the hint reads "94 m in, deepest 16 m, and back. Tap on if you swam on."
  3. A certain way through a loop: tap a station on that way, then the end. Several passages: tap the end of the first, then the end of the next; the way back to the junction is drawn. On a cave, a tap on a point the route has passed swims back to it: the hint reads "You swam back to there. Tap on, or did the dive end there?" and "End here instead" ends the route at that point.
  4. Going on from the end of a saved route: in "Select", with nothing selected, tap the next station.
  5. Open water: tap along the way you swam. Tap an object to pass it.
- **Ends:** the route on the map, "Not saved yet". The hint counts the metres.
- **Errors and empty states:** an empty cave says "Tap how far you went. The way there is drawn for you." A tap beside every line adds nothing: "That is beside the line. Tap on the line, or press Free line." Open water with nothing drawn says "Tap along the way you swam, or hold and draw."
- **Phone:** the same.
- **Mac:** "Click" for "Tap".
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/overlay/OverlayEditor.svelte`, `packages/kit/src/lib/components/overlay/tools/route.ts`, `packages/kit/src/lib/components/overlay/tools/spot.ts`, `packages/kit/src/lib/components/overlay/hints.ts`, `packages/kit/src/lib/core/dive/overlay-edit.ts` (`drawTo`, `wayAlong`)
- **Checked:** by the journeys in `e2e/journeys/acts/74-overlay-cave.spec.ts` and `e2e/journeys/acts/75-overlay-water-marks.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** I1 2 actions: the last station; "Turned here". I2 2. I4 n. L4 n. J1 n taps. J3 n: tap each object. R1 10 actions: swipe to "On the map"; "Draw on the map"; the sixth station; "Turned here"; "Mark"; tap; type; "Save" (15 when six stations are tapped one by one). R2 9: swipes; "Draw on the map"; five taps; "Save".

### 07-6.2 Notes and the turning point

- **Starts:** the overlay editor.
- **Steps:**
  1. A note: tap "Mark" ("Note" is chosen), tap the spot, type in "1. Text".
  2. The next note: tap the next spot, type.
  3. The turning point, later: tool "Select", tap the route at that spot, "Turned here". A selected turning point has "Not here".
  4. Change a note: tap its words and type. Move: drag its pin (phone: tap it first). Remove: tap it, "Delete".
- **Ends:** pins with numbers on the map, the words beside them. A drawing with notes only can be saved. The public page says how many notes are on the map and where you turned.
- **Errors and empty states:** a note may stay empty.
- **Phone:** put the keyboard away before "Save" or a drag. With the phone on its side and the keyboard open the field takes what little height is left. "Depth" beside the text sets the depth of the note.
- **Mac:** the same. Digits go to "Depth" of a selected mark; the arrows move it.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/overlay/tools/mark.ts`, `packages/kit/src/lib/components/overlay/tools/select.ts`, `packages/kit/src/lib/components/overlay/OverlayStrip.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/75-overlay-water-marks.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** K1 3 actions: "Mark"; the spot; type. K2 2: the spot; type. K3 2 on a saved drawing: the spot on the route; "Turned here". K4: change 2; move 1 on the Mac, 2 on the phone; remove 2. K5 3.

### 07-6.3 Shorten, clear and undo

- **Starts:** the overlay editor with a route.
- **Steps:**
  1. Shorten: tap a point of the route, or a stretch of it, then "End here" or "Start here".
  2. Begin again: tap "Clear". It is in the strip of "Route", and of "Select" while nothing is selected.
  3. One step back or forward: "Undo", "Redo". On the Mac also Cmd+Z and Shift+Cmd+Z.
- **Ends:** the route shorter or gone. After "Clear" and "Save" the status is "Saved"; without marks or a note the dive has no overlay.
- **Errors and empty states:** on a cave a station in the middle of a route that follows the line selects the stretch, not the point; "End here" then cuts that stretch there.
- **Phone:** the same.
- **Mac:** Escape lets go of what is selected. Delete removes what may be removed. Cmd+S saves.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/overlay/OverlayStrip.svelte`, `packages/kit/src/lib/components/overlay/tools/select.ts`, `packages/kit/src/lib/core/dive/overlay-edit.ts` (`shorten`)
- **Checked:** by the journeys in `e2e/journeys/acts/74-overlay-cave.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** L9 1 action; L10 1; L6 2. R3 11 actions: swipes; "Draw on the map"; a station; "End here"; tap the pin; drag it; tap the field; type; "Save".

### 07-6.4 Zoom and pan in the overlay editor

- **Starts:** the overlay editor.
- **Steps:** "Zoom out", "Zoom in" and "Whole map" in the corner of the drawing. One finger or a drag pans. Two fingers zoom. "Find" goes to a named station, object or mark.
- **Ends:** the view moved. Nothing is drawn and nothing is stored. A saved route is in view when the editor opens.
- **Errors and empty states:** none.
- **Phone:** a drag never adds a point.
- **Mac:** a pinch on the trackpad zooms and two fingers pan. A wide screen also has "Turn left" and "Turn right".
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/dive/SiteMapView.svelte`, `packages/kit/src/lib/core/map/viewport.ts`, `packages/kit/src/lib/components/map/frame/Find.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/74-overlay-cave.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

**Shortest path:** R5 10 actions: swipes; "Draw on the map"; a station; "Zoom out"; a drag; a station further on; "Save".

### 07-6.5 Turn halfway, start elsewhere, leave the line

- **Starts:** the overlay editor on a cave, the tool "Route".
- **Steps:**
  1. Turn halfway a line: tap the line at that spot, "Turned here".
  2. Start somewhere else than the entrance: tap the start, "Start here", tap on.
  3. Off the line: "Free line", tap the points, tap a station to go on along the line ("Along the line" switches back).
  4. A second part: "New part" (the hint reads "Tap where the new part starts."), tap its first station, tap on.
  5. A new line for the map: the free piece is a part of its own ("New part", its station, "Free line", the points). Then "Select", tap the piece, "Add to the map". "Save" stores the map first, then the dive.
  6. Another way through a loop: tap a stretch of the old way, drag the dot to the other passage.
- **Ends:** stored as drawn. A spot halfway a line is kept as the line and how far along. "Add to the map" gives the map new stations and lines, and the route lies on them.
- **Errors and empty states:** a new dive has no "Add to the map". After "Add to the map": "Added to the map. Save stores the map first, then the dive." When the map cannot be saved: "The map could not be saved, so the part stays free."
- **Phone:** the same.
- **Mac:** also the keys F (free line), P (new part) and T (turned here).
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/overlay/tools/route.ts`, `packages/kit/src/lib/components/overlay/tools/select.ts` (`pulled`), `packages/kit/src/lib/core/dive/overlay-edit.ts` (`partToMap`, `replaceBetween`)
- **Checked:** by the journeys in `e2e/journeys/acts/74-overlay-cave.spec.ts`.

**Shortest path:** I3 2; I5 3; I6 2 + n; I7 1 + n; I8 2 from "Select"; L7 2.

### 07-6.6 By hand, along a line, rounds, kinds and parts

- **Starts:** the overlay editor on an open water map.
- **Steps:**
  1. By hand. Mac: hold the button and draw. Phone: tap "By hand" and draw with one finger (or press and hold, then draw).
  2. Along a guide line or contour: tap the line where you joined it, then where you left it. "It follows the ..." stands below. "Straight instead" takes it back.
  3. A round: tap the start again. "Back at the start: <n> m."
  4. A leg by scooter or at the surface: tool "Select", tap the leg, choose "Scooter" or "Surface" under "How you went". The hint of a chosen stretch gives its metres, then "Drag a small dot to bend it, or say how you went."; tapped at a station it says "End here ends the route where you tapped."; once it is by scooter or at the surface, "Drag an end, or a small dot to bend it."
  5. A second part: tap "New part" ("Tap where the new part starts."), then tap on.
- **Ends:** every part shows its start and end with a dot and a ring, and arrows for the direction. The public map draws a scooter leg as a wide double line and a surface leg as dots, as the editor does, and its legend names those that are there. The text under it says the metres of each, such as "60 m swum, 52 m by scooter.", and the number of parts.
- **Errors and empty states:** none.
- **Phone:** the choices stand in a strip that scrolls sideways.
- **Mac:** Space puts a new point beside the last.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/overlay/tools/route.ts`, `packages/kit/src/lib/components/overlay/tools/select.ts`, `packages/kit/src/lib/components/overlay/RouteLayer.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/75-overlay-water-marks.spec.ts`.

**Shortest path:** J2 1 on the Mac (the stroke), 2 on the phone ("By hand"; the stroke). J4 2 taps. J5 1. J6 3: "Select"; the leg; "Scooter". J7 0. J8 1 + n: "New part"; n taps.

### 07-6.7 What was left, laid and seen

- **Starts:** the overlay editor.
- **Steps:**
  1. Tap "Mark", then the kind in the strip: "Scooter", "Cylinder", "Jump", "Cookie", "Stop", "Seen", "Photo". "All" shows every mark. The hint names the sign that is chosen: "Scooter left. Tap where it was."
  2. Tap the spot. After a scooter or a cylinder that was left, the next one reads "Picked up". A note that says "scooters left" is offered as that sign, with one tap in place of the depth. With a mark selected its text and depth come first in the strip, before the animals or pictures.
  3. "Seen": choose the animal. "Photo": choose a picture of the dive.
  4. "Details" of a selected mark: "Minute", "Tank" for a cylinder, and another kind of mark.
- **Ends:** a sign on the map, the same on the public page, on paper and in the saved picture. The legend there explains the kinds of marks that are used, the text says how many there are, and the numbered list names each one, by the small number on its flag. A plain note keeps its numbered pin.
- **Errors and empty states:** a dive without pictures shows none to choose.
- **Phone:** the strip scrolls sideways; swipe it for the last kinds and the animals.
- **Mac:** the same, with the pointer.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/overlay/OverlayStrip.svelte`, `packages/kit/src/lib/components/overlay/OverlayDetails.svelte`, `packages/kit/src/lib/components/overlay/tools/mark.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/75-overlay-water-marks.spec.ts`.

**Shortest path:** K6 and K7 3 actions: "Mark"; the kind; the spot. K8 4 on the Mac, 5 on the phone (a swipe of the strip before the animal).

### 07-6.8 Correct the shape of a route

- **Starts:** the overlay editor on a saved overlay. It opens in "Select": "Tap the route or a mark to change it. To shorten the route, tap its new end."
- **Steps:**
  1. Move a bend: phone: tap the route, drag the point. Mac: drag the point at once.
  2. Add a bend: tap the route, drag the dot between two points. Mac: drag the middle of a free leg at once.
  3. Remove a bend: tap the point, "Delete".
  4. Go on from the start: tap the start, tap on.
  5. Move a whole free part: tap it, drag it.
- **Ends:** only what was taken hold of changed. Every step can be undone.
- **Errors and empty states:** a part that follows the line cannot be moved as a whole; the hint says "This follows the line. Drag the dot to take another way." (on a short leg: "This follows the line. Zoom in, then drag the dot to take another way."). In "Select" with nothing selected, a tap away from the route goes on from its end (open water: anywhere; a cave: on a station or line the route does not use), so a tap meant to let go of nothing draws.
- **Phone:** the same. Except the move of a bend.
- **Mac:** Escape lets go, Delete removes the point, the arrows move a single chosen point.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/overlay/tools/select.ts`, `packages/kit/src/lib/core/dive/overlay-edit.ts` (`movePoint`, `addPoint`, `removeRoutePoint`, `moveParts`)
- **Checked:** by the journeys in `e2e/journeys/acts/74-overlay-cave.spec.ts`.

**Shortest path:** L1 2 (Mac 1); L2 2; L3 2; L5 1 + n; L8 2.

### 07-7.1 Save the overlay

- **Starts:** the overlay editor.
- **Steps:** tap "Save" (Mac: also Cmd+S). On a new dive the button reads "Done" and leads back to the form.
- **Ends:** the status "Saved" with a link "View"; the editor stays open. Only the overlay is stored. The dive page shows the map with the route and a sentence such as "516 m swum in, and back. Turned 516 m from the start, at 15 m. The deepest point on the route is 31 m at p.100 m."
- **Errors and empty states:** "Save" is off when nothing changed; before anything is drawn the status is "Nothing drawn yet". No connection: the status "No connection, kept on this phone" (or "Mac"). Signed out: "You are signed out. Your drawing is kept on this phone." (or "Mac") with "Log in" (a new tab), and the status "Log in again to save". Changed elsewhere: 07-4.3. Else the message of the server. A browser that cannot keep the drawing: "This browser cannot keep your drawing: save before you leave."
- **Phone:** the same.
- **Mac:** the same.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/overlay/OverlayEditor.svelte` (`save`), `packages/kit/src/lib/core/admin/overlay-save.ts`, `packages/server/divelog_server/services/overlays.py`
- **Checked:** by the journeys in `e2e/journeys/acts/74-overlay-cave.spec.ts` and `e2e/journeys/acts/70-editors.spec.ts`.

### 07-7.2 Close the overlay editor unsaved, and come back

- **Starts:** the overlay editor with a change that is not saved.
- **Steps:**
  1. Tap "Close". The drawing is kept in this browser.
  2. Opened from the dive page: a message there says "Not saved yet. The drawing is kept in this browser."
  3. In the dive form: "The drawing is not saved yet." with "Save the drawing" and "Go on drawing".
  4. Open the editor again, also after a reload or a new sign-in: the work is there, and a message says "Not saved yet, from HH:MM" with one quiet button, "Back to the saved one" ("Back to an empty one" when nothing was saved). Going back is one step: "Undo" brings the work back, and after a reload the work is there again. "Close" on the saved drawing settles it: the copy goes, and nothing is said about it any more. The button is not there while a save is running. "Other map" is one step too: "Undo" leads back to the map and the work, and "Close" on the other map keeps the copy.
- **Ends:** the drawing is back, saved, or knowingly given up.
- **Errors and empty states:** a browser that cannot keep the drawing asks "Close without saving?" ("This browser cannot keep the drawing; it is lost when you close it.") with "Stay" and "Close". "Save the drawing" can answer "No connection. The drawing is kept in this browser." or "Log in again to save."
- **Phone:** the same.
- **Mac:** the same.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/overlay/OverlayEditor.svelte` (`close`), `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte`, `packages/kit/src/lib/routes/admin/AdminDiveMapPage.svelte`, `packages/kit/src/lib/core/admin/overlay-draft.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts` and `e2e/journeys/acts/76-maps-keep.spec.ts`.

### 07-8.1 A map is corrected after dives were drawn on it

- **Starts:** the map editor, on a map with dives drawn on it.
- **Steps:**
  1. Move a station, put a station in a line, or remove one. "Save".
  2. The editor says "Saved. 3 dives follow." When a dive needs a look it says "Saved. 3 dives follow, 1 needs a look." (when none follows: "Saved. 1 dive needs a look.") with "Show it". The message stands in the open editor.
  3. "Show it" opens "1 dive needs a look": the dive before and after, a line that says what happened, "Open the dive" and "Looks right". "Open the dive" goes to the "On the map" section of the dive. "Looks right" stores the dive as "After" shows it. On a map that was drawn anew the buttons are "Place it on the new map" (the drawing of the dive opens with its route put on the new map: 07-8.2) and "Keep it as drawn".
  4. Later: the row of the map has the button "1 dive needs a look", and the list of dives has "Needs a look" on the dive.
  5. To go back: "More", a picture under "Earlier versions", "Bring back", "Save".
- **Ends:** the routes follow the stations by themselves. A dive that lost a piece keeps the shape it drew. In the overlay editor of that dive: "The map has changed here. This part keeps the shape you drew." with "Looks right".
- **Errors and empty states:** "Could not load this dive." with "Try again". "No dive on this map needs a look now".
- **Phone:** "Before" and "After" switch one picture.
- **Mac:** both pictures stand side by side.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/map/after/OverlayLook.svelte`, `packages/kit/src/lib/components/map/after/look-sentence.ts`, `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/server/divelog_server/services/overlays.py`, `packages/server/divelog_server/services/overlay_place.py`
- **Checked:** by the journeys in `e2e/journeys/acts/77-overlay-follows.spec.ts`.

**Shortest path:** T1 and T3 0 actions; T2 1: "Show it"; T8 4: "More"; the version; "Bring back"; "Save".

### 07-8.2 Use a route again

- **Starts:** the overlay editor.
- **Steps:**
  1. Copy: tap "Copy from a dive" (in the strip of "Select", or under "More"), then a dive. Its route is on this dive as a change; marks and "What happened" of this dive stay. "Save".
  2. Another map: 07-5.2. What has no station becomes a free line or is left out, and the editor says how many points are placed.
  3. All dives of a site: on the site page "All dived lines", then one button per dive to light its line.
  4. The map was drawn anew: the dive page says "The map was drawn anew since." and shows the old map. In the overlay editor: "This map was drawn anew. The route shows as you drew it." with "Place it on the new map" (then drag the points, "Save") or "Keep it as drawn".
- **Ends:** the route on the map that was chosen.
- **Errors and empty states:** "Looking for dives on this map..." and "No other dive is drawn on this map."
- **Phone:** the same.
- **Mac:** the same.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/overlay/OverlayEditor.svelte`, `packages/kit/src/lib/components/overlay/OverlayMore.svelte`, `packages/kit/src/lib/core/dive/overlay-edit.ts` (`copyRoute`, `placeOnMap`), `packages/kit/src/lib/components/dive/MapPanel.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/77-overlay-follows.spec.ts`.

**Shortest path:** T4 3 actions: "Copy from a dive"; the dive; "Save". T5 2 or 3: "Other map"; "Save". T6 2: "All dived lines"; the dive. T7 4.

### 07-8.3 Look at the result

- **Starts:** an editor after a save, the dive page, the site page or a sign link.
- **Steps:**
  1. After a save tap "View" (under the status, or under "More"). The map editor opens the site page on the map that was drawn, the overlay editor the dive page.
  2. On the dive page a text above the map says the distance, where you turned, the deepest point and the number of notes.
  3. A buddy opens the sign link without a sign-in: "See the map of the dive" leads to the map with the route.
  4. On the site and dive page "The map as a list" under the map (keyboard: Tab to it, Enter). With a dive chosen it has "The dive" first, then "Stations" in order from the entrance, "Objects" and "Lines and areas".
- **Ends:** the result as a visitor or a buddy sees it.
- **Errors and empty states:** "View" under the status shows only when the work is saved.
- **Phone:** the same.
- **Mac:** the same.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/dive/MapList.svelte`, `packages/kit/src/lib/core/map/read.ts`, `packages/kit/src/lib/components/dive/SignBox.svelte`, `packages/kit/src/lib/routes/pages/DiveDetailPage.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/76-maps-keep.spec.ts` and `e2e/journeys/acts/77-overlay-follows.spec.ts`.

**Shortest path:** O1 1: "View". O2 0. O3 1: "See the map of the dive".

### 07-8.4 Print a map, or save it as a picture

- **Starts:** the editor, or the site or dive page.
- **Steps:** in the map editor "More", then "Save as picture" or "Print". On the site and dive page the same two buttons are under the map (not while a buddy can sign the dive). "More" closes after a choice.
- **Ends:** a picture on light paper (a download on the Mac, the share sheet on the phone), or the print dialog with the sheet alone: title, drawing, north, a scale bar and a legend.
- **Errors and empty states:** "Could not make the picture." or "Could not make the sheet."
- **Phone:** the same.
- **Mac:** the same.
- **Safari:** nothing extra.
- **Code:** `packages/kit/src/lib/components/dive/MapSheet.svelte`, `packages/kit/src/lib/components/dive/map-sheet.ts`, `packages/kit/src/lib/core/map/sheet.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/76-maps-keep.spec.ts`.

**Shortest path:** O4 2 actions: "More"; "Save as picture".

## Open questions

1. **The summary of a site map** in the list counts only objects: a map with five points reads "0 objects".
2. **"Shown first" and the order.** The default map is always listed first, so the arrows cannot move another map above it.
