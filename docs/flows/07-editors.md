# 07 Editors

Labels are quoted as on the page, except that this file is plain ASCII: the middle dot between parts of a label is written " - ", an arrow "->", the degree sign "deg" and the minus button "-".

Dennis, after a dive, on his iPhone in Safari. One thumb, tired, and he wants the map or the route done before dinner. He draws the map of a site in the map editor (the Maps tab of a site in the admin) and marks what he dived in the route editor (the "On the map" part of the dive form). Success is a saved map or route that looks right on the public page, without fighting the screen.

The editors were redesigned on 2026-12-28. The flows describe them as they are now; the table keeps the counts of the version before (the baseline of `EDITORS.md` point 2).

## How actions are counted

- One action is one tap, one drag (a swipe to scroll, a pan, a move) or one text entry (a field typed in one go, whatever its length). A long press counts as one tap. Choosing a value in a select counts as two taps (open, pick). Choosing a file counts as two (the button, the choice in the phone's own picker).
- The count starts on the page named under "Starts" and ends with the tap on the save button.
- The baseline was counted at 393 x 852 in Chrome without a keyboard, so it is a lower bound: on a real iPhone the page is shorter and M1 could not be done in 12.

## Tasks

| Task | Record                                          | Before             | Shortest path now  | What made the difference                                                                  |
| ---- | ----------------------------------------------- | ------------------ | ------------------ | ----------------------------------------------------------------------------------------- |
| M1   | site `nld-vinkeveen` (no map yet)               | 12                 | 8                  | no scrolling; the keyboard stays for the next depth                                       |
| M2   | site `nld-zwembad`, new stick map               | 30                 | 21                 | tap, type, tap, type                                                                      |
| M3   | site `nld-zwembad`, new site map over a picture | 34                 | 16                 | the picture is added in the editor, fits the view and leads on to its scale               |
| M4   | a cave line of eight stations                   | 13                 | 10                 | undo in the top bar                                                                       |
| M5   | site `nld-zwembad`, new site map                | 22                 | 16                 | "Finish" is a button; the name is beside the drawing                                      |
| M6   | site `mex-fenomeno`, map "Fenomeno cave lines"  | 12                 | 7                  | "Find a station"                                                                          |
| R1   | dive 640 (site `fra-cabouy`, 82 stations)       | 19 (24 one by one) | 10 (15 one by one) | opens at the entrance, stations a finger apart; the note field has the keyboard; one save |
| R2   | dive 641 (site `nld-grasbroek`, a site map)     | 11                 | 10                 | one save                                                                                  |
| R3   | dive 640 with a route of six stations           | 22 (workaround)    | 11                 | "Shorten"; notes can be dragged                                                           |
| R4   | dive 645 (site `nld-diveworld`, two maps)       | 11                 | 10 to 12           | routes of both maps are remembered                                                        |
| R5   | dive 602 (site `mex-fenomeno`, 466 stations)    | 19                 | 9                  | as R1                                                                                     |

The largest map in the data is "Fenomeno cave lines" on `mex-fenomeno`: 466 stations, 473 lines between them. The site map with the most points is the one on `egy-shaab-samadai` (62 areas, 731 points); it belongs to the commons, so editing it starts with a copy (07-1.6). No site in the data has more than one map: R4 makes a second one.

## Journeys

| ID  | Journey                                                                                                                    | Flows covered                  | Lanes       | Data                                                              |
| --- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ----------- | ----------------------------------------------------------------- |
| M1  | New map from OpenStreetMap; add the entry and two points with a depth; save                                                | 07-1.1, 07-1.2, 07-2.1, 07-4.1 | ios, chrome | `nld-vinkeveen`; Overpass stubbed                                 |
| M2  | Cave line map of eight stations with depths and one side passage; save                                                     | 07-1.1, 07-1.3, 07-2.1, 07-4.1 | ios, chrome | `nld-zwembad` or any site; map made in the test                   |
| M3  | Trace over an uploaded picture: place it, scale it, draw five points; save                                                 | 07-1.3, 07-3.1, 07-2.1, 07-4.1 | ios, chrome | `nld-zwembad`; picture uploaded in the test                       |
| M4  | Correct a map: move a point, change its depth, delete a line, undo two steps; save                                         | 07-1.4, 07-2.2, 07-2.5, 07-4.1 | ios, chrome | the map made in M2; in landscape too                              |
| M5  | Add an area, a line and an object with a name; save                                                                        | 07-1.3, 07-2.3, 07-2.4, 07-4.1 | ios, chrome | `nld-zwembad`; map made in the test                               |
| M6  | Open the largest map in the test data, find a point, change it; save                                                       | 07-1.4, 07-2.2, 07-2.6, 07-4.1 | ios, chrome | `mex-fenomeno`, "Fenomeno cave lines"                             |
| M7  | Keep house on the maps page: several maps, pick the one shown first, reorder, delete, try a commons map, lose unsaved work | 07-1.5, 07-1.6, 07-4.2         | ios, chrome | `nld-zwembad` with the maps of M2, M3 and M5; `egy-shaab-samadai` |
| R1  | Route along six existing stations with a turning point and one pin with a note; save                                       | 07-5.1, 07-6.1, 07-6.2, 07-7.1 | ios, chrome | dive 640; in landscape too                                        |
| R2  | Free-drawn route on an open-water map; save                                                                                | 07-5.1, 07-6.1, 07-7.1         | ios, chrome | dive 641                                                          |
| R3  | Correct a saved route: remove the last part, move a pin, change its note; save                                             | 07-5.1, 07-6.3, 07-6.2, 07-7.1 | ios, chrome | dive 640 after R1                                                 |
| R4  | Site with several maps: pick the right one, change your mind, choose none; save                                            | 07-5.2, 07-7.1                 | ios, chrome | dive 645; second map on `nld-diveworld` made in the test          |
| R5  | Route on the largest map, with zooming and panning on the way; save                                                        | 07-5.1, 07-6.1, 07-6.4, 07-7.1 | ios, chrome | dive 602                                                          |
| R6  | Lose and get back unsaved route work: reload, leave the page, come back                                                    | 07-7.2                         | ios, chrome | dive 640                                                          |

M7 and R6 are not in `EDITORS.md`. They cover what M1 to M6 and R1 to R5 leave out. Pinch is tested in the chrome lane only (`EDITORS.md`, "Real touch").

Not in a journey:

- The JSON box and the keyboard shortcuts of 07-2.7: laptop tools, covered by the laptop admin persona.
- Tracing over the locator map (07-3.2) on a phone: it is the same panel as 07-3.1. The laptop admin persona does it.

## The frame both editors share

On a phone (700 px wide or less, or a touch screen 500 px high or less) both editors fill the screen, over the page, which does not move. From top to bottom:

1. A bar with "Close the drawing" (a cross), whether the work is saved ("Not saved yet", "Saving...", "Saved", and on a new map "New, not saved"; in the route editor "Nothing drawn yet", "Not saved yet", "Saving...", "Dive saved"), "Undo", "Redo" and "Save" ("Saving..." while it saves). When the keyboard makes the drawing lower, what is selected is moved into view; with the keyboard gone the map is back where it was. The buttons stay in view with the keyboard open, except on a phone on its side with next to no height left.
2. The drawing, with "+", "-" and the ruler for the lengths of the lines (on a map drawn to scale) in its corner. Once the view is moved a fourth button brings the whole map back. One finger pans; two fingers zoom around the fingers.
3. One line that says what to do next.
4. The fields and buttons of what is selected. This strip keeps its height, so the drawing never jumps.
5. The tools, the active one marked. With the phone on its side they stand at the right, and the hint of 3 is in the top bar.

With the keyboard open the zoom buttons, the hint and the tools are hidden. On a phone on its side the drawing and the tools go too: the bar and the fields stay, or with even less height only the field being typed in.

What holds in both:

- The view stands still: what is tapped stays where it was tapped.
- A tap picks the nearest station within 22 px, also zoomed out.
- When Safari moves the click of a tap to something clickable close by, the tap still counts where the finger was.
- One finger moves only what was selected before, and only with the tool "Select" (in the route editor: a selected note, with any tool). The one exception is a picture being placed (07-3.1), which a drag moves. Any other drag pans, so panning never changes the drawing. What is dragged keeps its place under the finger.
- What is selected has a ring around it.
- Every change is one step for "Undo" and "Redo", up to 100: a point, a move, a typed value, a deleted thing. Typing in one field is one step. In the map editor what was selected comes back with it.
- Deleting asks nothing; "Undo" brings it back.
- In the map editor errors appear over the drawing, and nothing is lost by them. The route editor does the same, except for a wrong field of the dive: then it closes and the form shows which (07-7.1).

On a laptop the editors stay in the page, with the panel beside the drawing (07-2.7).

## Flows

### 07-1.1 Open the Maps tab of a site

- **Starts:** the admin, any page.
- **Steps:**
  1. Tap "Sites" in the admin bar.
  2. Find the site and tap it. The site opens on the "Details" tab.
  3. Tap the tab "Maps" (it reads "Maps (1)" when the site has one drawn map). The address becomes `/admin/sites/<id>/maps`.
- **Ends:** the heading "Drawn maps", the buttons "Start from OpenStreetMap", "Blank site map" and "Blank stick map", and one row per drawn map with its kind, title, a summary ("9 stations - 78 m of line - max 11 m - revision 1") and "Edit" ("Close" while it is open) and "Delete" (a map from the commons: 07-1.6).
- **Errors and empty states:** with no map: "No drawn maps yet. A site map is a lake, quarry or reef with a shoreline, depth contours, dive paths and objects - start it from OpenStreetMap to get the shore for free. A stick map is a cave line survey: stations, distances, bearings. Both can be traced over the locator map or a reference map." With no coordinates on the site: "This site has no coordinates yet: set them under Details to start from OpenStreetMap and place new maps on the globe." and "Start from OpenStreetMap" is disabled.
- **Phone:** the admin bar is sticky and 163 px high (three rows, see 06-1.2). The tab row scrolls sideways; "Dives" is off screen. A visitor who opens `/dive/sites/<slug>/map` is sent here, through the sign-in page.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteEditPage.svelte`, `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/kit/src/lib/routes/public.ts` (the `/map` redirect), `packages/kit/src/lib/server/handle.ts`.
- **Checked:** in the running site.

### 07-1.2 Start a map from OpenStreetMap

- **Starts:** the Maps tab of a site that has coordinates.
- **Steps:**
  1. Tap "Start from OpenStreetMap". The button reads "Fetching from OpenStreetMap..." while the server asks Overpass, up to 15 seconds. The search radius depends on the site type (120 m for a pool, 250 m for a cave, 700 m for a lake, 900 m for the sea).
  2. The answer opens in the editor as a new site map, north up, not saved: shorelines, areas and objects. On a phone it fills the screen, with "Tap where the entry is." A toast says "<n> OpenStreetMap features within <radius> m. Check the draft, then save it."
- **Ends:** a draft in the editor. Nothing is stored on the server until "Save" (07-4.1).
- **Errors and empty states:** Overpass does not answer: toast "OpenStreetMap starter map: Overpass did not answer within 15 s (...)". A site without coordinates: the button is disabled (07-1.1). No answer from the server: "Could not reach the server for a starter map". Unsaved work on another map: the question of 07-4.2.
- **Phone:** the first point placed is the entry, also when the starter map brought objects. Points can be placed inside areas and on shorelines.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/kit/src/lib/core/dive/sitemap.ts` (`seedDraft`, `addNode`), `packages/server/divelog_server/api/v1/admin.py` (`admin_seed_map`), `packages/server/divelog_server/services/overpass.py`, `packages/server/divelog_server/tools/sitemap_osm.py`
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

**M1 shortest path (8 actions):** "Start from OpenStreetMap"; tap the entry; tap the first point; tap "Depth (m)" and type; tap the second point; type its depth; "Save".

### 07-1.3 Start a blank map

- **Starts:** the Maps tab.
- **Steps:** tap "Blank site map" or "Blank stick map". The editor opens with an empty grid, about 20 m across, and the tool that places points active ("Point" on a site map, "Station" on a stick map).
- **Ends:** an empty map with the line "Tap where the entrance is." (a site map: "the entry").
- **Errors and empty states:** a blank map nobody drew on can be left without a question.
- **Phone:** nothing else. The link "Create & draw a map" of the new-site form lands here with `?draft=sitemap` or `?draft=stickmap`.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/kit/src/lib/core/dive/sitemap.ts` (`emptySiteMap`), `packages/kit/src/lib/components/map/EditorFrame.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

### 07-1.4 Open a saved map

- **Starts:** the Maps tab.
- **Steps:** tap "Edit" in the row of the map.
- **Ends:** the map in the editor with the tool "Select", nothing selected, the status "Saved" and "Save" disabled: opening a map changes nothing in it. A saved map with nothing on it opens with the tool that places points. On a laptop the save row shows "Revision <n>" and the list of changes.
- **Errors and empty states:** another map open with unsaved work: the question of 07-4.2.
- **Phone:** after "Close the drawing" the page shows a preview, "Draw on the map", the note for the change, and "Save map".
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/kit/src/lib/components/dive/SiteMapView.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

### 07-1.5 Several maps: shown first, order, delete

- **Starts:** the Maps tab of a site with two or more maps.
- **Steps:**
  1. Each row now also has the radio button "Shown first" and two arrow buttons, up and down (labels "Move <title> up" and "Move <title> down").
  2. Tap "Shown first" on a row. Toast: "<title> is shown first on the site page". The site's default map is stored. The row moves to the top: the default map is always listed first, and arrows that would pass it are disabled.
  3. Tap the up or down arrow to change the order. A screen reader hears "Moved up" or "Moved down".
  4. Tap "Delete" on a row. A dialog asks "Delete "<title>"?" with "Dives annotated on it lose their route." and the buttons "Cancel" and "Delete". Tap "Delete".
- **Ends:** the list in its new state. Each of these is stored at once, without "Save map".
- **Errors and empty states:** "Could not change the first map", "Could not reorder", "Could not delete the map", or the message of the server.
- **Phone:** the buttons and the label of the radio button are at least 44 px. The delete dialog is the only safeguard: a deleted map cannot be brought back from the page.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`.
- **Checked:** in the running site.

### 07-1.6 A map that belongs to the commons

- **Starts:** the Maps tab of a site whose map comes from the commons, which is most of them. Example: `egy-shaab-samadai`.
- **Steps:**
  1. The row says "from the commons" and has "Edit" but no "Delete".
  2. Tap "Edit". Before anything opens, a dialog says "This map belongs to the commons" and what a copy means, with "Cancel" and "Make my own copy".
  3. Tap "Make my own copy". The copy opens in the editor and can be changed and saved like any map. Toast: "This is your own copy now".
- **Ends:** a personal map with its own id, shown first on the site. The commons map and the routes drawn on it stay as they are.
- **Errors and empty states:** "Could not copy the map", or the message of the server. The server also refuses a save on a commons map, and a copy of a map that is personal already.
- **Phone:** nothing.
- **Safari:** nothing.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/server/divelog_server/api/v1/admin.py` (`/maps/{id}/copy`), `packages/server/divelog_server/store/store.py`
- **Checked:** by journey M7.

### 07-2.1 Lay stations and give them a depth

- **Starts:** a map open in the editor, the tool "Station" or "Point".
- **Steps:**
  1. Tap the drawing. The first point is the "Entrance" (stick map) or "Entry / exit" (site map). It is selected, and its "Depth (m)" and "Name" are in the strip.
  2. Tap "Depth (m)" and type. A comma or a point both work. The value counts as it is typed.
  3. With the keyboard open, tap the drawing again: the next station is joined to the last one and its depth has the keyboard at once.
  4. On a site map points stand alone: open water has no line to follow. "Connect points" under "More" joins two.
  5. A tap on the depth or name written beside a station places a station too, as beside it there is only open map.
  6. For a side passage tap the station where it leaves, then tap the drawing. The hint says so: "Tap the next point after the ringed one. To branch, tap another station first." (with a named station its name instead of "the ringed one"). After "Undo" or "Delete" the line goes on from the station before.
- **Ends:** stations where they were tapped, on a stick map with lines between them.
- **Errors and empty states:** text that is no number is not taken over.
- **Phone:** an object is never joined to a station.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/map/SiteMapEditor.svelte`, `packages/kit/src/lib/components/map/NumberField.svelte`, `packages/kit/src/lib/components/dive/SiteMapView.svelte`, `packages/kit/src/lib/core/dive/sitemap.ts` (`addNode`)
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

**M2 shortest path (21 actions):** "Blank stick map"; tap the first station, tap "Depth (m)", type; seven times: tap, type; tap station 4; tap the side passage; "Save".

### 07-2.2 Correct a map: move, change, delete

- **Starts:** a saved map open in the editor.
- **Steps:**
  1. Tap a station with the tool "Select": it is marked and its fields appear. Drag it to move it.
  2. Type another depth or name.
  3. Tap a line between two stations: "Length (m)", "Style" and "Delete". An area or a drawn line: "Depth (m)", "Name", "Delete", and its points as handles to drag. An object: "Name" and "Kind".
  4. "Delete" removes what is selected, at once.
- **Ends:** the map changed, the status "Not saved yet". When every change is undone it reads "Saved" again.
- **Errors and empty states:** none.
- **Phone:** a tap on the middle of a line picks the line, also when its stations are close together. Position, passage width, compass bearing and other rarely used fields are under "More".
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/map/SiteMapEditor.svelte`, `packages/kit/src/lib/components/dive/SiteMapView.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

**M4 shortest path (10 actions):** "Edit"; tap the station; drag it; tap "Depth (m)" and type; tap the line; "Delete"; "Undo" twice; "Save".

### 07-2.3 Draw a line or an area

- **Starts:** a map open in the editor.
- **Steps:**
  1. Tap the tool "Line" or "Area". On a cave map on a phone the loose line is under "More", "Draw a shore or contour": the third tool there is "Connect", which joins stations. The strip shows its kind and "Finish".
  2. Tap the points. The hint counts them: "3 points. Tap the next, or Finish." Taps on areas, lines and stations place a point too.
  3. "Undo" takes back the last point.
  4. Tap "Finish". The shape is selected and the tool is "Select" again.
- **Ends:** the shape on the map, with "Depth (m)" and "Name" in the strip.
- **Errors and empty states:** "Finish" is disabled under two points (a line) or three (an area). Choosing another tool or "Save" finishes the shape too. With fewer points another tool drops it, and "Undo" gives it back; on a phone "Save" stays disabled until there are enough.
- **Phone:** tapping the first point again closes the shape as well.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/map/SiteMapEditor.svelte` (`finishDraft`), `packages/kit/src/lib/components/dive/SiteMapView.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

### 07-2.4 Place an object and name it

- **Starts:** a map open in the editor.
- **Steps:** tap the tool "Object"; choose the "Kind of object" in the strip if it is not a bus; tap the drawing; type the "Name". The kind can still be changed there, under "Kind".
- **Ends:** the object with its name on the map.
- **Errors and empty states:** none.
- **Phone:** the first tap on the drawing after typing a name only puts the keyboard away; the next one places another object. The colour of an object is under "More".
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/map/SiteMapEditor.svelte`, `packages/kit/src/lib/components/map/ObjectPicker.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

**M5 shortest path (16 actions):** "Blank site map"; "Area", three corners, "Finish"; "Line", three points, "Finish"; "Object", tap the drawing, tap "Name" and type; "Save".

### 07-2.5 Undo and redo

- **Starts:** a map open in the editor with at least one change.
- **Steps:** tap "Undo" or "Redo" in the top bar. On a laptop also Ctrl/Cmd Z and Ctrl/Cmd Shift Z.
- **Ends:** the map one step back or forward, up to 100 steps, points of an unfinished shape included.
- **Errors and empty states:** the buttons are disabled when there is nothing to undo or redo. Opening a map starts a new list of steps.
- **Phone:** both stay in view with the keyboard open, except on a phone on its side with next to no height left (see the frame).
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/map/SiteMapEditor.svelte`, `packages/kit/src/lib/core/ui/steps.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

### 07-2.6 Find and change a point on a large map

- **Starts:** a map with more than 20 stations open in the editor, nothing selected.
- **Steps:** type part of a name in "Find a station"; tap the station in the list, with its depth, or press Enter for the first one. The drawing goes there, zoomed in, and the station is selected. Change it as in 07-2.2.
- **Ends:** the station changed. The name and depth of the selected station are always shown, also where others are left out for want of room.
- **Errors and empty states:** a name that is not there gives an empty list. Stations without a name are found by their id.
- **Phone:** or zoom and pan to it by hand. On its side with the keyboard open there is no room for the list: the best match stands beside the field.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/map/FindStation.svelte`, `packages/kit/src/lib/components/map/SiteMapEditor.svelte` (`goTo`), `packages/kit/src/lib/components/dive/SiteMapView.svelte`, `packages/kit/src/lib/core/map/viewport.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

**M6 shortest path (7 actions):** "Edit"; tap "Find a station" and type; tap the result; tap "Depth (m)" and type; "Save".

### 07-2.7 Other tools of the editor

- **Starts:** a map open in the editor.
- **Steps on a laptop:**
  1. "Kind" (stick map or site map) and "Title" sit above the drawing.
  2. "Connect": tap two stations to add the line between them, or to remove it. The hint reads "Click the first station." and then "Now click the other end for n3."
  3. "Select": a tap selects, a tap on bare canvas clears the selection, nothing is added.
  4. "Survey" (stick map): from the selected station type distance, bearing and depth, "Add station".
  5. "Snap": the grid step for new and moved points. "Delete" removes the selection, "Clear" everything.
  6. The panel part "Map": "North (deg)", "Origin lat", "Origin lon" and "Notes".
  7. "JSON" opens a text box with the whole map, "Apply JSON" and "Close".
  8. "?" lists the keyboard shortcuts and holds the switch "Enable single-key shortcuts".
- **Steps on a phone:** "Connect" is one of the tools on a cave map. "More" holds "Survey by numbers" and "Draw a shore or contour" (stick map) or "Connect points" (site map), "Snap to", "Kind", "Title", the panel parts without the origin, and last "Remove everything". There is no JSON box and no shortcut list.
- **Ends:** as chosen.
- **Errors and empty states:** "Apply JSON" with broken text shows the parser's message under the box.
- **Phone:** with "Connect" the hint reads "Tap the first of two stations." and then "Tap the other station. A line that is there goes."
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/map/SiteMapEditor.svelte`, `packages/kit/src/lib/components/ui/Toolbar.svelte`.
- **Checked:** the tools in the running site; the JSON box and the shortcut list code only.

### 07-3.1 Trace over a picture

- **Starts:** a map open in the editor.
- **Steps on a phone:**
  1. Tap "More", "Trace over a picture" and choose one. It is uploaded to the site, seen by the owner only, and appears under the drawing, as large as fits.
  2. Drag it into place; the round handle turns it. "Undo" works here too.
  3. Tap "Set the scale", tap two spots you know the distance between, type the "Distance (m)" (the keyboard is there already) and tap "Set scale". The picture stays where it is on the screen, now to scale. Before that, a tap beside one of the two spots moves the nearer one there.
  4. Draw (07-2.1).
- **Steps on a laptop:** upload the picture in the tab "Photos", or use a reference map; choose it under "Trace over", "Underlay"; "Drag to align" and "Scale by two points".
- **Ends:** stations over the picture. Its place, scale, turn and opacity are saved with the map. The picture itself is never part of the published drawing.
- **Errors and empty states:** a refused upload shows the message of the server over the drawing, or "Could not upload the picture".
- **Phone:** "Move the picture" under "More" starts step 2 again. The opacity is under "More", "Trace over".
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/map/SiteMapEditor.svelte` (`addPicture`, `placePicture`, `applyMeasure`), `packages/kit/src/lib/core/map/trace.ts`, `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte` (`addPicture`), `packages/kit/src/lib/components/admin/Attachments.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

**M3 shortest path (16 actions):** "Blank site map"; "More"; choose a picture (2); drag it; "Set the scale"; two spots; type the distance; "Set scale"; five points; "Save".

### 07-3.2 Trace over the locator map

- **Starts:** a map with an origin open in the editor, the panel part "Trace over" open (on a phone under "More").
- **Steps:**
  1. Tap "Trace over the locator map". The button reads "Drawing the locator map..." and then "Re-render the locator map".
  2. The basemap appears under the drawing, north up and to scale. "show" hides it, "Opacity" fades it, "Detail (zoom)" takes 10 to 19.
- **Ends:** a basemap to trace. "The basemap is drawn at the map's origin, north-up and to scale, so it needs no aligning. It stays in this browser and is never saved."
- **Errors and empty states:** "The locator map could not be drawn", or the message of the tile reader.
- **Phone:** under "More", far down the panel, in "Trace over".
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/map/SiteMapEditor.svelte` (`traceLocator`), `packages/kit/src/lib/components/map/locator-image.ts`, `packages/kit/src/lib/core/map/trace.ts`.
- **Checked:** code only.

### 07-4.1 Save a map

- **Starts:** a map open in the editor with a change, or a new map.
- **Steps:** tap "Save" in the top bar (on a laptop "Save map" in the save row, with an optional note on the change).
- **Ends:** the status "Saved"; the map stays open (on a laptop also the toast "Map saved", or "Nothing changed"). Stored: a new map (revision 1 with an empty change log; the note is only in the commit message) or a new revision (with the note that was typed, else "Updated the drawing"). The server commits each save to git. What is drawn while the save is running stays "Not saved yet". A map closed before the answer came gets the toast "The map you closed was saved".
- **Errors and empty states:** no connection, or no answer within 30 seconds: "No connection. Your drawing is kept in this browser. Try again later." When a new map was stored although its answer was lost, the next "Save" finds it and stores no second one. A browser that cannot keep the drawing: "This browser cannot keep your drawing: do not close this page." Signed out: "You are signed out. Your drawing is kept in this browser. Sign in from another tab, then come back here and save." with a link "Sign in" that opens in a new tab. The cross puts the message away. On a laptop these messages are toasts, without the link. Else the message of the server. A map closed before the failure: "The map you closed was not saved: <reason>". "Save" is disabled while there is nothing to save.
- **Phone:** a note is typed on the page behind the drawing.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte` (`save`), `packages/server/divelog_server/api/v1/admin.py` (`admin_update_map`), `packages/kit/src/lib/core/admin/client.ts` (`SAVE_TIMEOUT_MS`), `packages/kit/src/lib/core/admin/map-draft.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

### 07-4.2 Unsaved map work

- **Starts:** a map open in the editor with unsaved work.
- **What happens:**
  1. The work is kept in this browser (local storage, per site) a moment after every change, a line or area still being drawn included, and at once when the page goes away: reload, another app, another page, a closed tab.
  2. On return the Maps tab shows "Your unsaved drawing from <date and time> is back." with "Discard it"; on a phone the drawing is not full screen until "Draw on the map". When the map was saved elsewhere since, the notice adds "The map was saved elsewhere since then; saving this one replaces it."
  3. Leaving asks nothing, since nothing is lost. What would replace or drop the work asks "Discard the new map?" or "Discard unsaved changes to the open map?" with "Cancel" and "Discard": another map, a blank one or one from OpenStreetMap, "Close" or "Discard" in the map's row, "Discard it". "Close the drawing" asks nothing and keeps the work.
- **Ends:** the work is back, or knowingly given up. Saving or undoing every change clears the copy.
- **Errors and empty states:** a browser that blocks storage keeps nothing; leaving then asks "Leave without saving?" with "Stay" and "Leave".
- **Phone:** a sign-in link opens in another tab; the work is there too.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/kit/src/lib/core/admin/map-draft.ts`, `packages/kit/src/lib/routes/admin/AdminSiteEditPage.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

### 07-5.1 Open the route editor on a dive

- **Starts:** the dive in the admin (`/admin/dives/<number>`), for a dive whose site has a drawn map.
- **Steps:**
  1. Swipe down to "On the map". Tap it if it is closed; the form remembers this in the browser.
  2. With one map on the site that map is already chosen. Tap "Draw on the map" ("Edit on the map" when something of the dive is on it).
- **Ends:** the route editor, full screen, the tool "Route" active. A crowded map opens at the end of the route, or else at the entrance, so close that stations are a finger apart.
- **Errors and empty states:** no map on the site: "No drawn map for <site> yet." with a link to the site's Maps tab. A saved route whose map changed since: a notice with the button "Re-pin route to the current map".
- **Phone:** the form shows a preview of the map.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte` (`opening`), `packages/kit/src/lib/components/map/EditorFrame.svelte`, `packages/kit/src/lib/components/admin/AnnotationStale.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

### 07-5.2 Pick a map, change it, choose none

- **Starts:** "On the map" open on a dive whose site has two or more maps.
- **Steps:** choose a map under "Map"; on a phone the editor opens by itself. Choose another one, or "- none -", or tap "Remove route".
- **Ends:** the route of the chosen map, or no route.
- **Errors and empty states:** none.
- **Phone:** what was drawn on a map is remembered until the form is left: choosing that map again brings it back.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte` (`choose`)
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

**R4 shortest path:** one to three swipes; pick the first map (2), close; pick the second (2), close; pick none (2); "Save".

### 07-6.1 Draw the route

- **Starts:** the route editor, the tool "Route".
- **Steps on a stick map (a cave):**
  1. Tap a station. The route follows the line from the entrance to it; one tap on the sixth station draws the five before it too.
  2. Tap on along the way, in the order swum. To swim back, tap where you got out. A tap on a line adds just that leg.
  3. "Turned here" marks the end of the route as the turning point; the hint then begins with "You turned here." The tool "Turn" marks another station; a second tap, or "No turn", takes it away.
- **Steps on a site map (open water):** tap along the way; the hint counts the points and metres. "Turned here" marks the last point.
- **Ends:** the route on the map, "Not saved yet".
- **Errors and empty states:** a station that cannot be reached along the line adds nothing.
- **Phone:** with the tool "Route" the strip has "Turned here", "Shorten" and "Clear"; on a map with more than 20 stations "Find a station" stands there until the route begins. "Clear" empties the route and the turning point; "Undo" brings them back.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte`, `packages/kit/src/lib/core/dive/sitemap.ts` (`extendRoute`, `extendRouteAlong`, `pathBetween`)
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

**R1 shortest path (10 actions with three swipes; 15 when the six stations are tapped one by one):** swipe to "On the map"; "Draw on the map"; the sixth station; "Turned here"; "Note"; tap the map; type the note; "Save".

**R2 shortest path (10 actions):** swipes; "Draw on the map"; five taps; "Save".

### 07-6.2 Write a note on the map

- **Starts:** the route editor.
- **Steps:**
  1. Tap the tool "Note", then the map. A numbered pin appears and its field has the keyboard.
  2. Type. Enter puts the keyboard away. Tap the map when done: that tap only closes the note, whatever the tool.
  3. To change a note, tap its pin, with any tool. With "Route" or "Turn", a tap closer to a station under the pin takes the station.
- **Ends:** the pin with its note. On the public dive page the notes are listed under the map.
- **Errors and empty states:** a note may stay empty. "Delete" removes it at once.
- **Phone:** drag a selected pin to move it. With the phone on its side and the keyboard open Safari leaves 41 px, or 37 px when the keyboard was last used upright, and the note field fills it. Dennis accepted 41 px for this field on 28 December 2026; the 37 px are still open. Every other text field of the two editors, and the best match beside "Find a station", gets the same height in that position; that is open too.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte`, `packages/kit/src/lib/core/dive/sitemap.ts` (`addPin`, `updatePin`, `removePin`)
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

### 07-6.3 Correct a saved route

- **Starts:** a dive with a saved route, the route editor open.
- **Steps:**
  1. Tap "Shorten", then the station (on open water: the point) where the route should end. What came after goes, and the turning point with it when it lay there.
  2. Tap a pin, drag it to its new place, and type another note.
- **Ends:** the route corrected; every step can be undone.
- **Errors and empty states:** a station that is not on the route changes nothing.
- **Phone:** nothing else.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte`, `packages/kit/src/lib/core/dive/sitemap.ts` (`shortenRoute`, `movePin`)
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

**R3 shortest path (11 actions):** swipes; "Draw on the map"; "Shorten"; the new last station; tap the pin; drag it; tap the field and type; "Save".

### 07-6.4 Zoom and pan in the route editor

- **Starts:** the route editor.
- **Steps:** as in the frame above: one finger pans, two fingers or "+" and "-" zoom, the fourth button shows the whole map.
- **Ends:** the view moved. It is not stored, and it is no step for "Undo".
- **Errors and empty states:** none.
- **Phone:** a drag never adds a point.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte`, `packages/kit/src/lib/components/dive/SiteMapView.svelte`, `packages/kit/src/lib/core/map/viewport.ts`
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

**R5 shortest path (9 actions):** swipes; "Draw on the map"; a station; "Zoom out"; a drag; a station further on; "Save".

### 07-7.1 Save the route

- **Starts:** the route editor of a dive that exists.
- **Steps:** tap "Save" in the top bar. It saves the dive, with everything else changed in the form. On a new dive the button reads "Done" and leads back to the form. It reads "Saving..." while it saves, and is disabled when a saved dive has no changes.
- **Ends:** the status "Dive saved"; the editor stays open. Before anything is drawn the status is "Nothing drawn yet". Stored: the route, the turning point, the notes and "What happened" in the dive's file. The public dive page shows the map with the route, a line such as "132 m swum - turned at T2 - deepest 31 m at T2", the legend "way in", "way out", "both ways" and the notes.
- **Errors and empty states:** when a field of the dive is wrong the editor closes and the form shows which. Any other error is shown over the drawing, which stays open. No connection, or no answer within 30 seconds: "No connection. Your changes are kept in this browser; try again later." The session has ended: "You are signed out. Your changes are kept in this browser. Sign in from another tab, then come back here and save." with a link "Sign in" that opens in a new tab. The cross puts the message away.
- **Phone:** "What happened" is under the preview in the form.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte` (`finish`), `packages/kit/src/lib/routes/pages/DiveDetailPage.svelte`
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

### 07-7.2 Unsaved route work

- **Starts:** the dive form with a changed route, not saved.
- **What happens:**
  1. The form keeps a copy of itself in this browser (local storage) 0.4 s after each change, and at once when the page goes to the background.
  2. After a reload, a closed tab or a new sign-in the form opens with the changes back and a notice "Unsaved changes from <date and time> were restored." with "Discard them" and "Keep". When the dive was saved elsewhere since, the notice adds "The dive was saved elsewhere since then; saving these replaces that."
  3. A link to another page asks "Leave without saving?" with "Stay" and "Leave". "Leave" throws the copy away.
- **Ends:** the route is back, or knowingly given up.
- **Errors and empty states:** none.
- **Phone:** the same.
- **Safari:** the keyboard opens only when a field gets the focus while the tap is being handled; the editor does so where it matters.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/core/admin/dive-input.ts` (`backupKey`, `readBackup`, `writeBackup`)
- **Checked:** by the journeys in `e2e/journeys/acts/70-editors.spec.ts`.

## Open questions

1. **The summary of a site map** in the list counts only objects: a map with five points reads "0 objects".
2. **"Shown first" and the order.** The default map is always listed first, so the arrows cannot move another map above it.
