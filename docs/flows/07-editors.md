# 07 Editors

Labels are quoted as on the page, except that this file is plain ASCII: the middle dot between parts of a label is written " - ", an arrow "->", the degree sign "deg" and the minus button "-".

Dennis, after a dive, on his iPhone in Safari. One thumb, tired, and he wants the map or the route done before dinner. He draws the map of a site in the map editor (the Maps tab of a site in the admin) and marks what he dived in the route editor (the "On the map" part of the dive form). Success is a saved map or route that looks right on the public page, without fighting the screen.

Everything below was measured in the running copy at phone size (393 x 852, touch, Chrome pretending to be a phone), signed in as the admin, unless a line says "code only". Taps and drags were real touch events, not scripted clicks. Safari, the on-screen keyboard and the real address bar were not there: see the open questions.

## How actions are counted

- One action is one tap, one drag (a swipe to scroll the page or the toolbar, a pan, a move) or one text entry (a field typed in one go, whatever its length). A long press counts as one tap. Choosing a value in a select counts as two taps (open, pick).
- The count starts on the page named under "Starts" and ends with the tap on the save button.
- Scrolling is counted as it was needed at 393 x 852. On a real iPhone the visible page is shorter, so the swipe counts are a lower bound.
- These numbers are the baseline of `EDITORS.md` point 2.

## Baseline

| Task | Record                                            | Actions today                                   | Can it be completed?                                                      |
| ---- | ------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------- |
| M1   | site `nld-vinkeveen` (no map yet)                 | 12 (7 taps, 3 drags, 2 text) - code only        | Not in the test copy: no internet. Blocked parts: see 07-1.2              |
| M2   | site `nld-zwembad`, new stick map                 | 30 (20 taps, 2 drags, 8 text)                   | Yes                                                                       |
| M3   | site `nld-zwembad`, new site map over an upload   | 34 (18 taps, 14 drags, 1 text, 1 system picker) | Yes, with much scrolling                                                  |
| M4   | the M2 map                                        | 13 (6 taps, 3 long presses, 3 drags, 1 text)    | Yes, but "undo two steps" has no redo to check it against                 |
| M5   | site `nld-zwembad`, new site map                  | 22 (15 taps, 1 long press, 5 drags, 1 text)     | Yes, only if the shapes do not overlap                                    |
| M6   | site `mex-fenomeno`, map "Fenomeno cave lines"    | 12 (7 taps, 4 drags, 1 text)                    | Yes; finding the point is by eye only                                     |
| R1   | dive 640 (site `fra-cabouy`, 82 stations)         | 19 (24 with six separate station taps)          | Yes                                                                       |
| R2   | dive 641 (site `nld-grasbroek`, a site map)       | 11                                              | Yes                                                                       |
| R3   | dive 640 with the R1 route saved                  | 22, by a workaround                             | No: the last part cannot be removed and a pin cannot be moved. See 07-6.3 |
| R4   | dive 645 (site `nld-diveworld` plus a second map) | 11                                              | Yes; changing the map throws the drawn route away without a word          |
| R5   | dive 602 (site `mex-fenomeno`, 466 stations)      | 19                                              | Yes                                                                       |

The largest map in the data is "Fenomeno cave lines" on `mex-fenomeno`: 466 stations, 473 lines between them, 5074 m of line. It is the record for M6 and R5. The site map with the most points is the one on `egy-shaab-samadai` (62 areas, 731 points); use it as the second large record, for viewing only: it belongs to the commons and cannot be saved (07-1.6). No site in the data has more than one map: R4 needs a second map made in the test.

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
- Tracing over the locator map (07-3.2): it needs the map tiles, and it is the same panel as 07-3.1.

## Flows

### 07-1.1 Open the Maps tab of a site

- **Starts:** the admin, any page.
- **Steps:**
  1. Tap "Sites" in the admin bar.
  2. Find the site and tap it. The site opens on the "Details" tab.
  3. Tap the tab "Maps" (it reads "Maps (1)" when the site has one drawn map). The address becomes `/admin/sites/<id>/maps`.
- **Ends:** the heading "Drawn maps", the buttons "Start from OpenStreetMap", "Blank site map" and "Blank stick map", and one row per drawn map with its kind, title, a summary ("9 stations - 78 m of line - max 11 m - revision 1") and "Edit" and "Delete".
- **Errors and empty states:** with no map: "No drawn maps yet. A site map is a lake, quarry or reef with a shoreline, depth contours, dive paths and objects - start it from OpenStreetMap to get the shore for free. A stick map is a cave line survey: stations, distances, bearings. Both can be traced over the locator map or a reference map." With no coordinates on the site: "This site has no coordinates yet: set them under Details to start from OpenStreetMap and place new maps on the globe." and "Start from OpenStreetMap" is disabled.
- **Phone:** the admin bar is sticky and 163 px high (three rows, see 06-1.2). The tab row scrolls sideways; "Dives" is off screen. A visitor who opens `/dive/sites/<slug>/map` is sent here, through the sign-in page.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteEditPage.svelte`, `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/kit/src/lib/routes/public.ts` (the `/map` redirect), `packages/kit/src/lib/server/handle.ts`.
- **Checked:** in the running site.

### 07-1.2 Start a map from OpenStreetMap

- **Starts:** the Maps tab of a site that has coordinates.
- **Steps:**
  1. Tap "Start from OpenStreetMap". The button reads "Fetching from OpenStreetMap..." and is disabled while the server asks Overpass. The server tries three public Overpass servers within 15 seconds in all. The search radius depends on the site type (120 m for a pool, 250 m for a cave, 700 m for a lake, 900 m for the sea).
  2. The answer opens in the editor as a new site map, north up, not saved. It holds shorelines as lines, some areas and some objects. A toast says "<n> OpenStreetMap features within <radius> m. Check the draft, then Save map." The row "new - not saved yet" with "Discard" appears in the list.
  3. The page does not scroll: swipe up to bring the drawing into view.
- **Ends:** a draft in the editor. Nothing is stored until "Save map" (07-4.1).
- **Errors and empty states:** Overpass does not answer: toast "OpenStreetMap starter map: Overpass did not answer within 15 s (...)", with the technical reason in brackets. No answer from the own server: "Could not reach the server for a starter map". A site without coordinates: the button is disabled (07-1.1). An unsaved map open: first the dialog of 07-4.2.
- **Phone:** nothing else.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/kit/src/lib/core/dive/sitemap.ts` (`seedDraft`), `packages/server/divelog_server/api/v1/admin.py` (`admin_seed_map`), `packages/server/divelog_server/services/overpass.py`, `packages/server/divelog_server/tools/sitemap_osm.py`.
- **Checked:** the button and the error toast in the running site (no internet there: the error came after 0.4 s). The rest is code only.

**M1 shortest path today (code only, 12 actions):**

1. Tap "Start from OpenStreetMap" and wait.
2. Swipe up to the drawing.
3. Tap the place of the entry. The tool "Station" is active from the start.
4. Tap the first point.
5. Tap "Depth (m)".
6. Type the depth.
7. Tap the second point.
8. Tap "Depth (m)".
9. Type the depth.
10. Swipe up twice to the save row (2 actions).
11. Tap "Save map".

What is likely to get in the way, from the code and from 07-2.1 and 07-2.3:

- A tap inside an area selects the area and places nothing. A tap on a shoreline selects the line. Points can only be placed on bare canvas.
- The first point becomes "Entry / exit" only when the map has no points yet. If the starter map holds objects, the first tap makes a plain "Station", linked by a line to the last object. Then the type must be set by hand (two more taps) and the line deleted.
- Every new point is joined by a line to the selected one. On a site map of a lake that draws a line from the entry to each point, wanted or not.

### 07-1.3 Start a blank map

- **Starts:** the Maps tab.
- **Steps:**
  1. Tap "Blank site map" or "Blank stick map".
  2. The editor opens below the list with an empty grid. The list shows the row "new - not saved yet" with "Discard". The status under the drawing reads "New map, not saved yet - every save is one git commit".
  3. The page does not scroll: at 852 px the drawing starts at the very bottom of the screen, behind the toolbar. Swipe up.
- **Ends:** an empty map in the editor. The hint reads "Click or tap anywhere to place the entrance, then keep clicking to lay the line. Drag to move, shift-click two stations to connect them; on a touch screen, pinch to zoom and press and hold for actions." (for a site map: "the entry point").
- **Errors and empty states:** an unsaved map open: the dialog of 07-4.2. A blank map nobody drew on can be left without a question.
- **Phone:** see step 3. The link "Create & draw a map" of the new-site form lands here with `?draft=sitemap` or `?draft=stickmap` and opens the blank map straight away (code only).
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/kit/src/lib/core/dive/sitemap.ts` (`emptySiteMap`).
- **Checked:** in the running site.

### 07-1.4 Open a saved map

- **Starts:** the Maps tab.
- **Steps:**
  1. Tap "Edit" in the row of the map. The button turns into "Close".
  2. The editor opens below the list. The page does not scroll to it: swipe up.
- **Ends:** the map in the editor, the last station selected, the status "Saved - every save is one git commit", and under the save row "Revision <n>" with the list of changes ("No changes recorded yet." for a first revision).
- **Errors and empty states:** another map open with unsaved work: the dialog of 07-4.2.
- **Phone:** the height of the drawing follows the shape of the map: 312 px for an empty or square map, 171 px for the wide map of M2. Everything below it moves when the shape changes.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/kit/src/lib/components/dive/SiteMapView.svelte`.
- **Checked:** in the running site.

### 07-1.5 Several maps: shown first, order, delete

- **Starts:** the Maps tab of a site with two or more maps.
- **Steps:**
  1. Each row now also has the radio button "Shown first" and two arrow buttons, up and down (labels "Move <title> up" and "Move <title> down").
  2. Tap "Shown first" on a row. Toast: "<title> is shown first on the site page". The site's default map is stored. The row moves to the top: the default map is always listed first, and the arrows cannot move another map above it.
  3. Tap the up or down arrow to change the order. A screen reader hears "Moved up" or "Moved down".
  4. Tap "Delete" on a row. A dialog asks "Delete "<title>"?" with "Dives annotated on it lose their route." and the buttons "Cancel" and "Delete". Tap "Delete".
- **Ends:** the list in its new state. Each of these is stored at once, without "Save map".
- **Errors and empty states:** "Could not change the first map", "Could not reorder", "Could not delete the map", or the message of the server.
- **Phone:** the radio button is 13 px wide and the arrows 38 px: under the 44 px of `EDITORS.md`. The delete dialog is the only safeguard: a deleted map cannot be brought back from the page.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`.
- **Checked:** in the running site.

### 07-1.6 A map that belongs to the commons

- **Starts:** the Maps tab of a site whose map comes from the commons, which is most of them. Example: `egy-shaab-samadai`.
- **Steps:**
  1. The row shows the same "Edit" and "Delete" buttons as a personal map.
  2. Tap "Edit", change something and tap "Save map".
- **Ends:** nothing is stored.
- **Errors and empty states:** the server refuses the save with "commons map; copy it to a personal map to edit". No screen offers that copy (open question 14).
- **Phone:** nothing.
- **Safari:** nothing.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`, `packages/server/divelog_server/store/store.py`
- **Checked:** the buttons in the running site; the refusal code only.

### 07-2.1 Lay stations and give them a depth

- **Starts:** a map open in the editor, the tool "Station" active (it is from the start).
- **Steps:**
  1. Tap the canvas. A station appears and is selected. On an empty map it is the "Entrance" (stick map) or "Entry / exit" (site map).
  2. The panel "Map details" under the drawing shows "Station n1" with "Type", "Label", "Depth (m)", "East (m)", "South (m)", and for a stick map "Left (m)" and "Right (m)".
  3. Tap "Depth (m)" and type the depth. It is stored when the field loses focus: the next tap on the canvas does that and places the next station in the same tap.
  4. Tap again: the new station is joined by a line to the selected one. The hint reads "Adding after n1. Click a station first to branch from it."
  5. For a side passage: tap the station where it leaves, then tap the canvas.
- **Ends:** stations with lines between them. The status reads "New map, not saved yet" or "Unsaved changes".
- **Errors and empty states:** none shown. A tap inside an area or on a line selects that and places nothing (07-2.3).
- **Phone:**
  - After every new station the view fits itself to the whole map again. The first station jumps to the middle of the canvas wherever it was tapped, and all stations shift and shrink with each tap. A shape cannot be drawn by tapping where it should be on screen.
  - The canvas (312 px) and the field "Depth (m)" do not fit together between the admin bar (163 px, sticky at the top) and the toolbar (61 px, sticky at the bottom). With the canvas fully in view the field is behind the toolbar. With the field in view the top 78 px of the canvas are behind the admin bar. One scroll position works for both if the taps stay in the lower three quarters of the canvas.
  - The toolbar is one row that scrolls sideways. "Station", "Survey" and "Connect" are in view; "Move" is cut off; "Line", "Area", "Object", "Snap", "Undo", "Delete", "JSON", "Clear" and "?" are off screen.
  - A tap up to 18 px from the centre of a station picks it. A tap on its label picks it too.
- **Safari:** the depth and position fields are `type="number"`: the keypad and the decimal sign follow the phone (from the code).
- **Code:** `packages/kit/src/lib/components/map/SiteMapEditor.svelte`, `packages/kit/src/lib/components/dive/SiteMapView.svelte`, `packages/kit/src/lib/core/dive/sitemap.ts` (`addNode`, `mapBounds`), `packages/kit/src/lib/core/map/viewport.ts`.
- **Checked:** in the running site.

**M2 shortest path today (30 actions):**

1. Tap "Blank stick map".
2. Swipe up until the canvas and "Depth (m)" are both in view.
3. For each of the eight stations: tap the canvas, tap "Depth (m)", type the depth (24 actions).
4. Tap station 4.
5. Tap the canvas: the side passage.
6. Swipe up to the save row.
7. Tap "Save map".

Stored: a new map file for the site, revision 1, with the note "Created". Toast "Map saved". The row reads "9 stations - 78 m of line - max 11 m - revision 1".

The tool "Survey" is the other way to lay a stick map: select a station, type "Distance (m)", "Bearing (deg)" and "Depth at new station (m)", tap "Add station". That is three text entries and one tap for each station, against one tap and one text entry here.

### 07-2.2 Correct a map: move, change, delete

- **Starts:** a saved map open in the editor (07-1.4).
- **Steps:**
  1. Drag a station to move it. This works in every tool. The station snaps to the grid ("Snap": 0.5 m, 1 m or 5 m; 1 m at the start) and is selected after the drag.
  2. Tap "Depth (m)" in the panel and type the new depth.
  3. Tap a line between two stations. The panel shows "Line n7 -> n8" (an arrow on the page) with "Distance (m)", "Azimuth (deg)", "Style" and "Note".
  4. Delete it: swipe the toolbar to the left twice and tap "Delete". Or press and hold the line for half a second and tap "Delete" in the menu ("Edit details", "Delete", "Cancel").
  5. A station, a shoreline, a contour and an area are deleted the same way. There is no dialog.
- **Ends:** the map changed, the status "Unsaved changes".
- **Errors and empty states:** none.
- **Phone:**
  - A line between stations is picked up to 10 px from it. A tap 12 px beside it misses. In the tool "Station" a miss adds a station joined to the selected one. Shorelines and contours are picked up to 7 px from the line.
  - A drag that starts on bare canvas pans the view and adds nothing. A drag that starts on a station moves the station.
  - The buttons "+" and "-" in the corner of the canvas zoom. The rotate buttons are hidden on a touch screen.
  - Pressing and holding the bare canvas gives "Undo" and "Cancel". In the corner under the zoom buttons a long press does nothing.
- **Safari:** the drag is followed on the whole drawing because "Safari does not honour pointer capture on SVG children" (from the code).
- **Code:** `packages/kit/src/lib/components/map/SiteMapEditor.svelte`, `packages/kit/src/lib/components/dive/SiteMapView.svelte`.
- **Checked:** in the running site.

**M4 shortest path today (13 actions):**

1. Tap "Edit" on the map.
2. Swipe up to the canvas.
3. Drag the station.
4. Tap "Depth (m)".
5. Type the new depth.
6. Press and hold the line.
7. Tap "Delete".
8. Press and hold the bare canvas.
9. Tap "Undo".
10. Press and hold the bare canvas.
11. Tap "Undo".
12. Swipe up to the save row.
13. Tap "Save map".

Stored: the map with the moved station only; the two undone steps (the deleted line and the depth) are back as they were. Toast "Map saved", revision 2, note "Updated the drawing" unless a note was typed.

### 07-2.3 Draw a line or an area

- **Starts:** a map open in the editor.
- **Steps:**
  1. Swipe the toolbar to the left and tap "Line" or "Area".
  2. Next to the tool a select "as" appears: for a line "Shoreline", a depth contour, a dive path and more, plus the checkbox "closed"; for an area "Shore / outline" and more.
  3. Tap the points. The hint counts: "3 points. Press Enter to finish; Backspace removes the last point."
  4. Finish a line: press and hold the bare canvas and tap "Finish shape". Tapping the first point again also finishes it, as a closed loop.
  5. Finish an area: tap the first point again (within two grid steps), or use "Finish shape".
  6. The tool jumps to "Move" and the new shape is selected. The panel shows "Kind", "Label", "Depth (m)" and for a line "closed loop".
- **Ends:** the shape on the map.
- **Errors and empty states:** an area needs three points and a line two: with fewer, "Finish shape" does nothing and says nothing.
- **Phone:**
  - There is no button to finish a shape. The hint names Enter and Backspace, which a phone does not have. "Finish shape" is only in the long-press menu.
  - A tap that lands inside an existing area, or on a line or a station, is lost while "Line" or "Area" is active: no point is added. A line cannot be drawn across an area, and an area cannot be drawn over another.
  - The last point of a shape in progress cannot be taken back by touch: "Undo" does not touch it.
  - After the first shape on a map without stations the hint goes back to "Click or tap anywhere to place the entry point...", although the tool is now "Move" and a tap places nothing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/map/SiteMapEditor.svelte` (`finishDraft`, `onAreaClick`), `packages/kit/src/lib/components/dive/SiteMapView.svelte` (the click handlers of areas, lines and stations stop the tap).
- **Checked:** in the running site.

### 07-2.4 Place an object and name it

- **Starts:** a map open in the editor.
- **Steps:**
  1. Swipe the toolbar and tap "Object".
  2. A grid of 30 kinds appears between the canvas and the hint ("Bus", "Car", "Aeroplane", "Boat", "Wreck", "Platform" and so on). "Bus" is chosen at the start. Tap another kind if needed.
  3. Tap the canvas. The hint reads "Click to place a bus." The object is selected.
  4. The panel shows "Object n1" with "Type", the kinds again, "Colour", "Label", "Depth (m)" and the position. Tap "Label" and type the name.
- **Ends:** the object with its name on the map.
- **Errors and empty states:** none. A tap inside an area selects the area and places nothing.
- **Phone:** the grid of kinds is about 480 px high and stays open while the tool is active. With the second grid in the panel, "Label" sits about 1300 px below the canvas: two swipes down, and two back.
- **Safari:** "Colour" is a native colour field (from the code).
- **Code:** `packages/kit/src/lib/components/map/SiteMapEditor.svelte`, `packages/kit/src/lib/components/map/ObjectPicker.svelte`.
- **Checked:** in the running site.

**M5 shortest path today (22 actions), on a blank site map:**

1. Tap "Blank site map".
2. Swipe up to the canvas.
3. Tap "Line".
4. Tap three points (3 actions).
5. Press and hold the bare canvas.
6. Tap "Finish shape".
7. Swipe the toolbar to the left.
8. Tap "Area".
9. Tap three corners, away from the line (3 actions).
10. Tap the first corner again.
11. Tap "Object".
12. Tap the canvas, outside the area.
13. Swipe down twice to "Label" (2 actions).
14. Tap "Label".
15. Type the name.
16. Swipe down to the save row.
17. Tap "Save map".

Stored: a new map with one line, one area and one object. The row in the list reads "1 object - revision 1": the line and the area are not counted there.

### 07-2.5 Undo, and what is missing

- **Starts:** a map open in the editor with at least one change.
- **Steps:**
  1. Swipe the toolbar to the left twice and tap "Undo". Or press and hold the bare canvas and tap "Undo".
  2. Each tap takes back one step: a new station, a move, a typed value, a deleted thing, a changed kind or title. Up to 50 steps are kept.
  3. "Clear" asks "Remove everything on this map?" with "Stations, lines and areas go; Undo brings them back." and the button "Remove everything".
- **Ends:** the map one step back. The status stays "Unsaved changes", also when every change has been undone.
- **Errors and empty states:** "Undo" is disabled when there is nothing to undo.
- **Phone:** "Undo" is 460 px to the right in the toolbar: two swipes before the first use. The long-press menu is the shorter way and is not shown anywhere but in the hint of an empty map.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/map/SiteMapEditor.svelte` (`commit`, `undo`, `dragTo`).
- **Checked:** in the running site.

What the editor does not have:

- **No redo.** There is no button, no menu item and no shortcut. A step undone too far must be made again.
- The points of a line or area in progress are not undo steps.
- Opening another map, or the same map again, empties the undo list.
- Changing the opacity of an underlay makes one undo step for every move of the slider (code only).

### 07-2.6 Find and change a point on a large map

- **Starts:** the largest map open in the editor (`mex-fenomeno`, 466 stations).
- **Steps:**
  1. At the opening zoom the stations are about 3 px apart: every station is closer than 18 px to another, so a tap picks one of a heap. Named stations show their label.
  2. Tap "+" in the corner of the canvas three times or more; the view zooms to its middle. Drag the bare canvas to pan to the place.
  3. Tap the station. The panel shows it.
  4. Change "Label" or "Depth (m)".
- **Ends:** the station changed.
- **Errors and empty states:** none.
- **Phone:** there is no search and no list of stations: a point is found by eye. Measured in headless Chrome on a laptop, not on a phone: the panel followed a tap within 15 ms, a zoom tap took about 100 ms, and a drag of a station drew a frame every 41 ms on average, 154 ms at worst.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/dive/SiteMapView.svelte`, `packages/kit/src/lib/core/map/viewport.ts`.
- **Checked:** in the running site.

**M6 shortest path today (12 actions, when the point is near the middle):**

1. Tap "Edit".
2. Swipe up to the canvas.
3. Tap "+" three times (3 actions).
4. Drag the canvas to the place.
5. Tap the station.
6. Swipe up until "Depth (m)" is in view.
7. Tap "Depth (m)".
8. Type the depth.
9. Swipe up to the save row.
10. Tap "Save map".

Stored: the map, revision 2. Saving took 0.1 s.

### 07-2.7 Other tools of the editor

- **Starts:** a map open in the editor.
- **Steps:**
  1. "Kind" (stick map or site map) and "Title" sit above the drawing.
  2. "Connect": tap two stations to add the line between them, or to remove it. The hint reads "Click the first station." and then "Now click the other end for n3."
  3. "Move": a tap selects, a tap on bare canvas clears the selection, nothing is added.
  4. "Snap": the grid step for new and moved points.
  5. "Hide details" folds the panel away; "Show details" brings it back (not on a laptop, where the panel always shows).
  6. The panel part "Map": "North (deg)", "Origin lat", "Origin lon" and "Notes".
  7. "JSON" opens a text box with the whole map, "Apply JSON" and "Close".
  8. "?" lists the keyboard shortcuts and holds the switch "Enable single-key shortcuts".
- **Ends:** as chosen.
- **Errors and empty states:** "Apply JSON" with broken text shows the parser's message under the box.
- **Phone:** the key caps "A", "S", "C" and so on are shown on the tool buttons although a phone has no keys; they make the toolbar longer. After a tap on the canvas the line "Shortcuts active - ? lists them" appears under it and pushes the panel down.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/map/SiteMapEditor.svelte`, `packages/kit/src/lib/components/ui/Toolbar.svelte`.
- **Checked:** "Hide details" and the tools in the running site; the JSON box and the shortcut list code only.

### 07-3.1 Trace over an uploaded picture

- **Starts:** the site in the admin.
- **Steps:**
  1. Tap the tab "Photos". Under "Photos & uploaded maps" choose "Upload as" "photo" or "map", leave or clear "public", and tap "Choose files". Pick the picture in the phone's own picker. It uploads at once.
  2. Tap the tab "Maps" and open a map (07-1.3 or 07-1.4).
  3. Swipe down to the end of the panel and tap "Trace over" to open it.
  4. Choose the picture under "Underlay" ("- none -" and one entry per uploaded picture, sketch and reference map). It appears on the canvas, half see-through, at 0.1 m per pixel, with its top-left corner on the origin. An 800 px wide picture is then 80 m wide and far larger than the canvas.
  5. Tap "Drag to align" and scroll back up. Drag the picture to move it; drag the round handle to turn it. The hint reads "Drag to move the underlay; drag the round handle to turn it. Escape ends aligning."
  6. Scroll down and tap "Scale by two points" (this also ends aligning). Scroll up and tap two spots a known distance apart. The hint reads "Click point 1 of 2 on the underlay, two spots a known distance apart."
  7. The page jumps to the field "Distance between the points (m)". Type the distance and tap "Apply scale". The first point stays put and the picture grows or shrinks around it.
  8. Scroll back up and draw (07-2.1).
- **Ends:** stations over the picture. The picture's place, scale, turn and opacity are saved with the map. The picture itself is never part of the published drawing.
- **Errors and empty states:** "Trace over" is missing when the site has no coordinates and nothing to trace. "Apply scale" stays disabled until two points and a distance above 0 are given.
- **Phone:**
  - "Drag to align" and "Scale by two points" are about 1100 px below the canvas: two swipes each way, three times over.
  - Aligning can only be ended with the same button or by starting to scale: the hint names Escape.
  - "Scale (m/px)", "Rotation (deg)", "Shift east (m)", "Shift south (m)" and "Opacity" can also be typed.
  - The checkbox "underlay" that hides the picture is in the toolbar, off screen.
- **Safari:** "Choose files" is a file field that accepts `image/*` and several files. While the kind is "photo" it also has `capture="environment"`, so an iPhone may open the camera and offer no library (from the code; open question 2 of `05-admin-desktop.md`). That would block M3.
- **Code:** `packages/kit/src/lib/components/admin/Attachments.svelte`, `packages/kit/src/lib/components/map/SiteMapEditor.svelte` (`chooseUnderlay`, `startMeasure`, `applyMeasure`), `packages/kit/src/lib/core/map/trace.ts`, `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte` (`underlays`).
- **Checked:** in the running site.

**M3 shortest path today (34 actions):**

1. Tap the tab "Photos".
2. Tap "Choose files".
3. Pick the picture in the system picker (counted as one).
4. Tap the tab "Maps".
5. Tap "Blank site map".
6. Swipe up three times to "Trace over" (3 actions).
7. Tap "Trace over".
8. Tap "Underlay" and pick the picture (2 actions).
9. Tap "Drag to align".
10. Swipe down twice to the canvas (2 actions).
11. Drag the picture into place.
12. Swipe up twice (2 actions).
13. Tap "Scale by two points".
14. Swipe down twice to the canvas (2 actions).
15. Tap the two points (2 actions). The page jumps to the distance field.
16. Type the distance.
17. Tap "Apply scale".
18. Swipe down to the canvas.
19. Tap five points (5 actions).
20. Swipe up three times to the save row (3 actions).
21. Tap "Save map".

### 07-3.2 Trace over the locator map

- **Starts:** a map with an origin open in the editor, the panel part "Trace over" open.
- **Steps:**
  1. Tap "Trace over the locator map". The button reads "Drawing the locator map..." and then "Re-render the locator map".
  2. The basemap appears under the drawing, north up and to scale. "show" hides it, "Opacity" fades it, "Detail (zoom)" takes 10 to 19.
- **Ends:** a basemap to trace. "The basemap is drawn at the map's origin, north-up and to scale, so it needs no aligning. It stays in this browser and is never saved."
- **Errors and empty states:** "The locator map could not be drawn", or the message of the tile reader.
- **Phone:** the same long way down the panel as 07-3.1.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/map/SiteMapEditor.svelte` (`traceLocator`), `packages/kit/src/lib/components/map/locator-image.ts`, `packages/kit/src/lib/core/map/trace.ts`.
- **Checked:** code only.

### 07-4.1 Save a map

- **Starts:** a map open in the editor with a change, or a new map.
- **Steps:**
  1. Swipe to the save row under the panel. It shows the status ("New map, not saved yet", "Unsaved changes" or "Saved", each followed by "- every save is one git commit"), a field for a note and the button "Save map".
  2. Type a note if wanted. The placeholder reads "What this map is, e.g. Shore and contours from OSM" for a new map and "What changed, e.g. Added the second sump" otherwise. Enter in the field saves.
  3. Tap "Save map". It reads "Saving..." for a moment.
- **Ends:** toast "Map saved", the status "Saved", and the map stays open. Stored: a new map (revision 1 with an empty change log; a typed note is only in the commit message) or a new revision of the map with the note (or "Updated the drawing"). When the drawing is the same as the stored one the toast reads "Nothing changed" and nothing is stored. The server commits each save to git.
- **Errors and empty states:** the message of the server, or "Could not save the map". "Save map" is disabled while there is nothing to save.
- **Phone:** the save row is at the very end of the page, under the whole panel: 600 to 1500 px below the canvas, one to three swipes. It is not sticky. The status "Unsaved changes" is there too, so it cannot be seen while drawing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte` (`save`), `packages/server/divelog_server/api/v1/admin.py` (`admin_update_map`).
- **Checked:** in the running site (new map, changed map). "Nothing changed" code only.

### 07-4.2 Unsaved map work

- **Starts:** a map open in the editor with unsaved work.
- **Steps and what happens:**
  1. "Edit" on another map, "Close", "Discard", "Blank site map", "Blank stick map" or "Start from OpenStreetMap": a dialog "Discard the new map?" with "It has not been saved yet." or "Discard unsaved changes to the open map?", buttons "Cancel" and "Discard".
  2. Another tab of the site: "Leave the map with unsaved changes?" with "Stay" and "Leave".
  3. A link to another page of the admin: "Leave the map editor with unsaved changes?" with "Stay" and "Leave".
  4. Reload, or closing the tab: the browser's own question. After "Reload" the Maps tab opens with no map in the editor.
- **Ends:** after "Discard", "Leave" or a reload the work is gone. Nothing is kept in the browser: no storage key is written, and nothing is offered on return.
- **Errors and empty states:** none.
- **Phone:** the same.
- **Safari:** not known from the code whether the browser's own question appears; see the open questions.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte` (`mayDiscard`, `beforeNavigate`, `beforeUnload`), `packages/kit/src/lib/routes/admin/AdminSiteEditPage.svelte`.
- **Checked:** in the running site (the tab dialog, the reload question, the empty storage). The other dialogs code only.

### 07-5.1 Open the route editor on a dive

- **Starts:** the dive in the admin (`/admin/dives/<number>`), for a dive whose site has a drawn map.
- **Steps:**
  1. Swipe down to "On the map". On dive 640 it is 2040 px down: three swipes. The form parts are "Essentials", "Gas & kit", "Conditions", "On the map", "Story", "Private", "Publishing" and "Buddy notes".
  2. Tap "On the map" to open it if it is closed. The form remembers this in the browser.
  3. With one map on the site that map is already chosen. The part shows "Map" (a select), "Draw on the map", "Remove", a preview of the map, the line "No route drawn yet. Open the map full screen to draw the way you swam." and the field "What happened".
  4. Tap "Draw on the map". The map opens full screen, with the tools "Route", "Turn point" and "Note pin" and the buttons "Back", "Turned here", "Clear route", "-", "+" and "Done" in three rows at the bottom.
- **Ends:** the full-screen editor, the tool "Route" active.
- **Errors and empty states:** no map on the site: "No drawn map for <site> yet." with a link that opens the site's Maps tab in a new tab. No site on the dive: the part has no editor. A saved route whose map changed since: a notice with a button to re-pin it (code only).
- **Phone:** at 700 px wide or less the route can only be drawn full screen; the form shows a preview. The map area is 375 x 610 px. A tick on "On the map" shows that the dive has a route.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte`, `packages/kit/src/lib/components/admin/AnnotationStale.svelte`, `packages/kit/src/lib/components/ui/Dialog.svelte`.
- **Checked:** in the running site.

### 07-5.2 Pick a map, change it, choose none

- **Starts:** "On the map" open on a dive whose site has two or more maps.
- **Steps:**
  1. "Map" reads "- none -". Choose a map. The full-screen editor opens by itself.
  2. Draw, tap "Done".
  3. Choose another map under "Map". The full-screen editor opens again, empty.
  4. Tap "Done". Choose "- none -" under "Map", or tap "Remove".
- **Ends:** no route on the dive; the part shows only "Map".
- **Errors and empty states:** none.
- **Phone:** choosing another map throws away the route, the turning point, the pins and "What happened" drawn on the first one. There is no question and "Back" does not bring them back: going back to the first map shows it empty. "Remove" does the same.
- **Safari:** "Map" is a native select (from the code).
- **Code:** `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte` (`choose`), `packages/kit/src/lib/core/dive/sitemap.ts` (`emptyAnnotation`).
- **Checked:** in the running site.

**R4 shortest path today (11 actions):**

1. Swipe down three times to "On the map" (3 actions).
2. Tap "Map" and pick the first map (2 actions). The editor opens.
3. Tap "Done".
4. Tap "Map" and pick the second map (2 actions). The editor opens.
5. Tap "Done".
6. Tap "Remove".
7. Tap "Save".

Stored: the dive without a route. With no route before, nothing changed, and the form does not show "Unsaved changes"; "Save" can still be tapped.

### 07-6.1 Draw the route

- **Starts:** the full-screen route editor, the tool "Route".
- **Steps on a stick map (a cave):**
  1. The hint reads "Tap the first station you reached from the entrance; the line in between fills in. Keep tapping in the order you swam, and tap a line to add just that leg."
  2. Tap a station. The route runs from the entrance along the line to it. One tap on the sixth station draws the route past the five before it.
  3. The hint reads "Route ends at s6. Tap the next station you reached; to come back the same way, tap where you got out. 132 m swum".
  4. Tap "Turned here" to mark the end of the route as the turning point. The summary gains "- turned at s6". Or choose the tool "Turn point" and tap a station; a second tap on it takes the mark away.
  5. "Back" takes back the last route step, up to 100. "Clear route" empties the route and the turning point; "Back" brings them back.
- **Steps on a site map (open water):**
  1. The hint reads "Tap along the way you swam, from the entry; every tap adds a point. Objects can be tapped too."
  2. Tap along the way. The hint counts: "Track of 5 points, 127 m. Tap where you swam next, or an object to swim to it; tap your exit to close the loop."
  3. "Turned here" marks the last point. The tool "Turn point" marks the point of the track nearest to the tap.
- **Ends:** tap "Done". The form shows the preview with the route and a line such as "132 m swum - turned at s6 - 1 note."
- **Errors and empty states:** a tap on a station that cannot be reached along the line does nothing and says nothing.
- **Phone:**
  - "+" and "-" zoom to the middle of the view, so the entrance at the edge leaves the screen; each zoom step needs a pan after it. A drag pans; two fingers zoom (not checked, see the open questions).
  - On dive 640 the stations are 4 px apart when the editor opens. Five zoom steps are needed before one station can be told from the next.
  - Tapping a station already on the route does not shorten the route: it adds the way back to it.
  - In the tool "Route" the hint does not show the turning point on a site map.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte`, `packages/kit/src/lib/core/dive/sitemap.ts` (`extendRoute`, `extendRouteAlong`, `pathBetween`, `annotationSummary`).
- **Checked:** in the running site.

### 07-6.2 Drop a pin and write its note

- **Starts:** the full-screen route editor.
- **Steps:**
  1. Tap the tool "Note pin". The hint reads "Tap the map to drop a note, then write it above."
  2. Tap the map. A numbered pin appears and a row opens at the top of the screen with the field "Note 1" (placeholder "e.g. silt-out drill here, found the jump") and the button "Delete note".
  3. Tap the field and type. The keyboard is not opened by itself.
  4. To change a note later: tap the pin (in any tool) and type in the row. A second tap on the pin closes the row.
- **Ends:** the pin with its note. On the public dive page the notes are listed under the map.
- **Errors and empty states:** none. A note may stay empty.
- **Phone:** the note row is at the top of the screen, away from the keyboard. In the tool "Note pin" every tap on the map drops another pin, also a tap meant to pick an existing pin that misses it.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte`, `packages/kit/src/lib/core/dive/sitemap.ts` (`addPin`, `updatePin`, `removePin`).
- **Checked:** in the running site.

**R1 shortest path today (19 actions; 24 when the six stations are tapped one by one):**

1. Swipe down three times to "On the map" (3 actions).
2. Tap "Draw on the map".
3. Tap "+" five times and drag twice, until the stations stand apart (7 actions).
4. Tap the sixth station.
5. Tap "Turned here".
6. Tap "Note pin".
7. Tap the map.
8. Tap the note field.
9. Type the note.
10. Tap "Done".
11. Tap "Save".

One more tap when "On the map" is still closed; this holds for every route task.

**R2 shortest path today (11 actions):** three swipes, "Draw on the map", five taps along the way, "Done", "Save".

**R5 shortest path today (19 actions):** three swipes, "Draw on the map", five times "+" each followed by a drag to keep the entrance in view, three taps on stations, "Done", "Save". The hint followed each tap within 35 ms (headless Chrome on a laptop).

### 07-6.3 Correct a saved route

- **Starts:** a dive with a saved route, the full-screen route editor open.
- **Steps today:**
  1. "Back" is disabled: the steps of an earlier visit are not kept. The end of a saved route cannot be taken off.
  2. To shorten the route: tap "Clear route" and draw it again (07-6.1). The pins stay.
  3. A pin cannot be dragged: a drag on a pin pans the map. To move it: tap the pin, tap "Delete note", tap "Note pin", tap the new place, tap the field and type the note again.
  4. To change a note: tap the pin and type.
- **Ends:** tap "Done" and save the dive.
- **Errors and empty states:** none.
- **Phone:** "Back" never takes back a pin, a deleted pin or a typed note. With a pin as the last action, "Back" takes back the route step before it.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte` (`step`, `back`, `canBack`), `packages/kit/src/lib/core/dive/sitemap.ts` (`trimRoute` exists and is not used by the editor).
- **Checked:** in the running site.

**R3 today (22 actions, by the workaround; the task as written cannot be done):**

1. Swipe down three times to "On the map" (3 actions).
2. Tap "Draw on the map".
3. Tap "Clear route".
4. Zoom and pan as in R1 (7 actions).
5. Tap the new last station.
6. Tap "Turned here".
7. Tap the pin.
8. Tap "Delete note".
9. Tap "Note pin".
10. Tap the new place.
11. Tap the note field.
12. Type the new note.
13. Tap "Done".
14. Tap "Save".

### 07-6.4 Zoom and pan in the route editor

- **Starts:** the full-screen route editor.
- **Steps:**
  1. Tap "+" or "-" in the bottom rows. They zoom by a factor 1.5 around the middle of the map area.
  2. Drag with one finger to pan. A drag never adds a point.
  3. The button with the ruler in the corner of the map shows or hides the lengths of the lines.
- **Ends:** the view moved. It is not stored.
- **Errors and empty states:** none.
- **Phone:** "+" and "-" are 44 px. "+" has wrapped to a third row next to "Done", away from "-". The view is not reset by "Done": it is when the editor is opened again.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte`, `packages/kit/src/lib/components/dive/SiteMapView.svelte`, `packages/kit/src/lib/core/map/viewport.ts`.
- **Checked:** in the running site.

### 07-7.1 Save the route

- **Starts:** the dive form after "Done".
- **Steps:**
  1. Type in "What happened" under the preview if wanted (placeholder "e.g. turned on thirds at the T, 42 m").
  2. Tap "Save" in the bar that stays at the bottom of the screen. Next to it are "Save & new" and the mark "Unsaved changes".
- **Ends:** toast "Dive #640 saved" and the status "Saved <time>"; the form stays open. Stored: the route, the turning point, the pins and the note in the dive's file. The public dive page shows the map under "On the map" with the route, a line such as "132 m swum - deepest 31 m at p.100 m", the legend "way in", "way out", "both ways" and the pin notes.
- **Errors and empty states:** the errors of the dive form (the laptop admin persona).
- **Phone:** "Save" is always in view. "Done" in the editor does not save: two taps are needed to store a route.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/routes/pages/DiveDetailPage.svelte`.
- **Checked:** in the running site.

### 07-7.2 Unsaved route work

- **Starts:** the dive form with a changed route, not saved.
- **Steps and what happens:**
  1. The form keeps a copy of itself in the browser's session storage 0.4 s after each change, and at once when the page goes to the background.
  2. Reload: the browser asks its own question. After the reload the form opens with the changes back, and a notice reads "Unsaved changes from <time> were restored." with a button to discard them and one to close the notice.
  3. A link to another page: the dialog "Leave without saving?" with "This dive has unsaved changes; they are lost when you leave." and the buttons "Stay" and "Leave". "Leave" also throws the copy away.
- **Ends:** the route is back, or knowingly given up.
- **Errors and empty states:** none.
- **Phone:** the copy lives in the tab: a closed tab loses it, a tab that reloads should keep it (from the code: session storage; check on the device).
- **Safari:** nothing else in the code.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/core/admin/dive-input.ts` (`backupKey`, `readBackup`, `writeBackup`).
- **Checked:** the reload question and the stored copy in the running site; the restore notice and the leave dialog code only.

## What slows a person down today

Ranked by how often it cost actions in the tasks above.

1. **The parts of the map editor are far apart.** Canvas, details and save row are one long page (1900 px for an empty map, more with the object grid). Tools are in a row that scrolls sideways. Every task has swipes that add nothing: 2 of 30 in M2, 13 of 34 in M3, 5 of 22 in M5.
2. **The admin bar takes 163 px and the toolbar 61 px** of an 852 px screen, both sticky. The canvas and the field in use do not fit between them.
3. **The view re-fits after every new station.** What was tapped is not where it stays.
4. **Undo and Delete are two swipes away,** and there is no redo.
5. **Finishing a line needs a hidden long press.** The hints speak of Enter, Backspace, Escape, shift-click and "click".
6. **Taps on areas and lines are swallowed** while drawing a shape, and select instead of place in the tool "Station".
7. **Nothing scrolls into view.** "Edit", "Blank ... map" and the starter map open the editor below the fold.
8. **Unsaved map work is lost on a reload** and is not offered again. The status that says so is at the bottom of the page.
9. **The route editor cannot shorten a saved route or move a pin.** "Back" forgets everything when the editor is opened again and never covers pins.
10. **Changing the map of a route throws the route away** without asking.
11. **Zooming is to the middle of the view** in both editors: each step is followed by a pan.
12. **"Done" does not save a route.** The form's "Save" must follow.
13. **The object grid of 30 kinds** stays open under the canvas and is shown a second time in the panel.
14. **Small targets on the maps page:** the radio button "Shown first" (13 px) and the arrows (38 px).

The two editors do not feel like one tool yet: undo is "Undo" in a scrolling toolbar in one and "Back" in a fixed row in the other; zoom is in the corner of the canvas in one and in the bottom rows in the other; one saves with "Save map" and the other with "Done" and then "Save"; one works in the page and the other full screen.

## Open questions

1. **The keyboard.** Chrome at phone size shows no keyboard, so nothing could be seen of it. What is known: in the map editor the fields sit below the canvas, 250 to 1300 px from it, and the page is free to scroll, so Safari will scroll the field into view and the canvas out of it. In the route editor the note field is at the top of a full-screen dialog and the map below it; whether the dialog shrinks with the keyboard or the bottom rows end up under it is not known. Both need the ios lane.
2. **Reload on an iPhone.** In Chrome a reload with unsaved map work asks the browser's own question and then loses the work. Expected for point 5 of `EDITORS.md`: the work is kept and offered again. Whether Safari on iOS asks at all is not known; if it does not, the map is lost without a word. The dive form already keeps a copy; the maps page does not.
3. **Another app in front, a dropped connection, an expired session.** Not checked. From the code: a failed save shows a toast and keeps the map open in the page, so a second try is possible as long as the page lives. An expired session during a save was not tried (do not sign out in the shared copy).
4. **First tap after dragging the underlay.** Seen once: after a drag in "Drag to align", the first tap on "Scale by two points" did nothing and the second worked. It may come from the synthetic touch. Expected: every tap counts. Try it with real touches.
5. **Pinch.** Two synthetic touch points moving apart did not zoom the map editor in my test (the distance between two stations on screen stayed 228 px). The code handles two pointers. Expected: it zooms. The harness needs a real multi-touch test, as `EDITORS.md` says.
6. **The first station after a starter map.** From the code, a starter map with objects makes the first tapped station a plain "Station" joined to the last object, not an "Entry / exit". Expected for M1: the first station placed by hand is the entry and stands alone. Check with a stubbed Overpass answer.
7. **Lines between points on a site map.** The tool "Station" joins every new point to the selected one. On a cave map that is the guideline. On a lake map it draws lines nobody asked for (M1, M3). Is that wanted?
8. **Tapping an area.** In the tool "Station" a tap inside an area selects the area. Many real site maps are covered by depth areas, so a point can only be placed outside them and dragged in. Expected: with a drawing tool active, a tap draws.
9. **"Undo" and the status.** After undoing every change the status still reads "Unsaved changes" and "Save map" is enabled; saving then answers "Nothing changed" (code only). Expected: the status goes back to "Saved".
10. **The summary of a site map** counts only objects: a map with five stations reads "0 objects", and one with a line, an area and an object reads "1 object". Expected: something that tells the maps apart.
11. **"Shown first" and the order.** Tapping "Shown first" on the second row also moved it to the top in the test, and one tap on the up arrow right after did not change the list. Is the default map always listed first? Then the arrows and the radio button fight each other.
12. **The hint after the first shape** on a site map without stations says to tap to place the entry point while the tool is "Move". Expected: the hint of the active tool.
13. **Landscape.** M4 and R1 must also hold in landscape. Not measured. With 393 px of height, the admin bar and the toolbar alone leave about 170 px.
14. **Maps from the commons.** 173 of the 203 drawn maps belong to the commons and cannot be edited (07-1.6), yet they show the same "Edit" and "Delete" buttons, and the refusal comes only at "Save map", after the work is done. The message asks for a personal copy, but no screen makes one. Expected: say so before drawing starts, and offer the copy.
