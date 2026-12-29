# Every job in the map editor and the overlay editor

What Dennis does with the two editors, from the smallest edit to a whole map, on every device he uses. `EDITORS.md` says how good each job must be; `07-editors.md` describes the screens as they are now.

- **Map:** the drawing of a site. Made in the map editor.
- **Overlay:** what one dive did, drawn over that map: route, turning point, marks and notes. Made in the overlay editor (called "route editor" in `07-editors.md`).

## How to read the tables

- **Steps** is how the job should go, not always how it goes today. "Tap" is a click on the Mac. A better way with no more actions is fine: change the steps here and log why.
- **Max** is the most actions the job may take, counted as in `07-editors.md`, starting in the open editor with "Save" left out, unless the steps start elsewhere. Every number is a [DEFAULT]. "-" means no count.
- **Today**, on 29 December 2026: `yes`; `phone` (missing or clearly worse on the Mac); `hard` (possible with a detour); `no`; `?` (not checked yet). It comes from a study that ran the Mac in Chrome and WebKit, and read the phone from the journeys and the code. Check it before building on it.
- Each job becomes a flow with a journey in every lane it applies to. A job may share a flow or a journey with others, as long as a step of its own proves it. Short is good.

## A. Start and keep maps

| ID  | Job                                        | Steps                                                                                         | Max | Today |
| --- | ------------------------------------------ | --------------------------------------------------------------------------------------------- | --- | ----- |
| A1  | Open the maps of a site                    | From the site's public page, signed in: "Edit map". Or admin, Sites, the site, Maps           | 2   | ?     |
| A2  | New map of a lake from OpenStreetMap       | "Start from OpenStreetMap"; the shore is there; go on with C or D                             | 2   | yes   |
| A3  | New empty cave map                         | "Blank stick map"; tap the entrance                                                           | 2   | yes   |
| A4  | New empty open-water map                   | "Blank site map"; tap the first point                                                         | 2   | yes   |
| A5  | Open a saved map                           | "Edit"; the whole map is in view, or on a large map the entrance with stations a finger apart | 1   | yes   |
| A6  | Name a map, or change its kind             | Tap the title, type                                                                           | 2   | yes   |
| A7  | A second map of the same site              | As A2 to A4 beside the first; both stay                                                       | 2   | yes   |
| A8  | Choose the map visitors see first; reorder | "Show first"; arrows                                                                          | 1   | yes   |
| A9  | Delete a map                               | "Delete", with a question that names the dives with an overlay on it                          | 2   | hard  |
| A10 | Change a map of the commons                | "Edit", "Make my own copy"; overlays on the old one keep working                              | 2   | yes   |

## B. Add to a cave map

| ID  | Job                                                  | Steps                                                                          | Max    | Today |
| --- | ---------------------------------------------------- | ------------------------------------------------------------------------------ | ------ | ----- |
| B1  | Go on from the last station                          | Tap, type the depth; tap, type the depth                                       | 2 each | phone |
| B2  | A newly found line, from a station                   | Tap the station, tap the new points                                            | 1 + n  | yes   |
| B3  | A newly found line, from the middle of an old one    | Tap the line where it leaves: a station is put in the line; tap the new points | 1 + n  | no    |
| B4  | Close a loop                                         | While drawing, tap an old station: the line joins it                           | 1      | hard  |
| B5  | Join two old stations                                | "Connect", tap one, tap the other                                              | 3      | yes   |
| B6  | Put an extra station in a line                       | As B3, without going on; depth is guessed from both sides and shown as a guess | 1      | no    |
| B7  | A jump or gap between two lines                      | Join them, choose the style "jump"                                             | 5      | ?     |
| B8  | Set the length, the style or the direction of a line | Tap the line, change the field                                                 | 2      | yes   |
| B9  | Add stations from survey numbers                     | Station selected: distance, bearing, depth, "Add"                              | 4 each | yes   |
| B10 | The outline of the cave: walls, a shore, a room      | "Line" or "Area", tap the points, "Finish"                                     | 2 + n  | yes   |
| B11 | Passage width, a named place, a sign on the line     | Station selected: type it                                                      | 2      | yes   |

## C. Add to an open-water map

| ID  | Job                                           | Steps                                                                   | Max   | Today |
| --- | --------------------------------------------- | ----------------------------------------------------------------------- | ----- | ----- |
| C1  | A point with a depth                          | Tap, type                                                               | 2     | phone |
| C2  | The entry or exit; a second one               | "Point", tap, choose the kind                                           | 4     | ?     |
| C3  | A depth contour, a wall, a path, a guide line | "Line", tap the points, "Finish", type the depth                        | 3 + n | yes   |
| C4  | An area: a plateau, reeds, a no-go zone       | "Area", tap the points, "Finish", type the name                         | 3 + n | yes   |
| C5  | Draw a shore or contour by hand               | "Line", draw with a finger or the pointer; it becomes a clean line      | 2     | no    |
| C6  | Go on with a line that was finished           | Tap the line, "Go on", tap the points                                   | 2 + n | no    |
| C7  | A guide line that runs from object to object  | "Line", tap object after object: the line joins them and follows a move | 2 + n | no    |

## D. Objects, names and signs

| ID  | Job                                          | Steps                                                                               | Max | Today |
| --- | -------------------------------------------- | ----------------------------------------------------------------------------------- | --- | ----- |
| D1  | Put an object beside a line and name it      | "Object", tap beside the line, type. It stands loose: the line does not change      | 3   | yes   |
| D2  | Another one of the same kind                 | Tap again, type                                                                     | 2   | yes   |
| D3  | Choose or change what it is                  | Object selected: "Kind", pick                                                       | 3   | yes   |
| D4  | Give it a depth, a note or a colour          | Object selected: type or pick                                                       | 2   | yes   |
| D5  | Turn it or make it larger (a wreck, a plane) | Object selected: drag its handle, or type degrees and metres                        | 2   | no    |
| D6  | Move a name that covers something            | Tap the name, drag it                                                               | 2   | no    |
| D7  | A name or note without an object             | "Object", kind "Text", tap, type                                                    | 5   | ?     |
| D8  | Choose an object from pictures               | "Object"; the last used come first, or "Find" and type "fiets"; tap it, tap the map | 4   | no    |
| D9  | Turn an "Other" into a real kind             | Its name says what it is: "Make it a bicycle?", yes                                 | 2   | no    |

## E. Move, change and remove

| ID  | Job                                          | Steps                                                                           | Max | Today |
| --- | -------------------------------------------- | ------------------------------------------------------------------------------- | --- | ----- |
| E1  | Move a station or an object                  | Tap it, drag it; on the Mac drag it at once; the lines follow                   | 2   | yes   |
| E2  | Move it a little                             | Selected: arrow keys on the Mac, a drag with a loupe or an offset on the phone  | 2   | ?     |
| E3  | Move one point of a line or an area          | Tap the shape, drag the point                                                   | 2   | yes   |
| E4  | Add a bend to a line or an area              | Tap the shape, drag the mark between two points                                 | 2   | no    |
| E5  | Remove one point of a line or an area        | Tap the shape, tap the point, "Delete"                                          | 3   | ?     |
| E6  | Move a whole line or area                    | Tap it, drag it                                                                 | 2   | no    |
| E7  | Move, turn or remove several things at once  | "Select several", tap them or draw a box (Shift on the Mac), drag               | 4   | no    |
| E8  | Move or turn the whole map                   | "Select all", drag; or change "North"                                           | 3   | hard  |
| E9  | Change a depth or a name                     | Tap the thing, type                                                             | 2   | phone |
| E10 | Remove a station, a line, an area, an object | Tap it, "Delete"; a station in the middle asks nothing and joins its neighbours | 2   | hard  |
| E11 | Undo and redo                                | The buttons; Cmd+Z and Shift+Cmd+Z everywhere on the Mac                        | 1   | phone |
| E12 | Copy something: a row of the same objects    | Selected: "Duplicate"; it stands beside it, selected                            | 1   | no    |
| E13 | Give the map its true size                   | Tap a line, type its real length, "Use for the whole map"                       | 4   | ?     |

## F. Trace a picture

| ID  | Job                                    | Steps                                               | Max | Today |
| --- | -------------------------------------- | --------------------------------------------------- | --- | ----- |
| F1  | Draw over a scan or a photo of a map   | "Trace over a picture", choose it; it fits the view | 3   | hard  |
| F2  | Give the picture its size and place    | Drag it, turn it; tap two spots, type the metres    | 6   | yes   |
| F3  | Draw over the locator map              | "Trace over the locator map"                        | 2   | yes   |
| F4  | Fade, hide, lock or remove the picture | A slider and one button, beside the drawing         | 1   | ?     |

## G. See and find

| ID  | Job                                  | Steps                                                                                  | Max | Today |
| --- | ------------------------------------ | -------------------------------------------------------------------------------------- | --- | ----- |
| G1  | Zoom and pan                         | Pinch and drag; on the Mac pinch, two-finger scroll in both directions, wheel, + and - | 1   | phone |
| G2  | See the whole map again              | One button, one key                                                                    | 1   | yes   |
| G3  | Find a station or an object by name  | "Find", type, tap the result                                                           | 3   | phone |
| G4  | See how far or how long something is | "Ruler", or tap the line                                                               | 1   | yes   |
| G5  | Know what is under the pointer       | On the Mac: point at it, its name and depth show                                       | 0   | no    |

## H. Overlay: begin

An overlay stands on its own: see `EDITORS.md`, "Overlays stand on their own".

| ID  | Job                                            | Steps                                                                                     | Max | Today |
| --- | ---------------------------------------------- | ----------------------------------------------------------------------------------------- | --- | ----- |
| H1  | Draw what I dived, from the dive's public page | Signed in: "Draw on the map"; the editor opens with the right map                         | 1   | hard  |
| H2  | The same from the dive form                    | "On the map", "Draw on the map"                                                           | 2   | yes   |
| H3  | While logging a new dive                       | The site is chosen, "Draw on the map"; nothing else of the dive has to be filled in first | 1   | ?     |
| H4  | Save only the overlay                          | "Save" stores the overlay; other fields of the form stay as they were                     | 1   | hard  |
| H5  | Choose which map of the site                   | Pictures of the maps, tap one                                                             | 1   | yes   |
| H6  | Change to another map and back                 | Choose the other; what was drawn on the first is still there                              | 2   | yes   |
| H7  | A site without a drawn map                     | "Draw on the map" opens on the locator map: free lines, marks and notes work there too    | 1   | no    |
| H8  | A map without lines or stations                | Free lines, as J                                                                          | 1   | yes   |

## I. Overlay on a cave map

| ID  | Job                                             | Steps                                                                                 | Max   | Today |
| --- | ----------------------------------------------- | ------------------------------------------------------------------------------------- | ----- | ----- |
| I1  | In along the line and back                      | Tap the last station: the way there is drawn; "Turned here"                           | 2     | yes   |
| I2  | A certain way through a loop                    | Tap a station on that way first, then the end                                         | 2     | yes   |
| I3  | Turn halfway a line, between two stations       | Tap the line at that spot, "Turned here"                                              | 2     | no    |
| I4  | Several passages in one dive                    | Tap on: the way back to the junction is drawn, then the next passage                  | n     | yes   |
| I5  | Start somewhere else than the entrance          | Tap the start, "Start here", tap on                                                   | 3     | ?     |
| I6  | Off the line: a room, a jump, an unmapped piece | "Free line", tap the points; tap a station to go on along the line                    | 2 + n | no    |
| I7  | Two loose parts: another entrance, a second bit | "New part", tap on                                                                    | 1 + n | no    |
| I8  | Found a new line on this dive                   | "Add to the map": the free part becomes a line of the map, and the overlay follows it | 2     | no    |

## J. Overlay on a lake or in the sea

| ID  | Job                                      | Steps                                                                        | Max   | Today |
| --- | ---------------------------------------- | ---------------------------------------------------------------------------- | ----- | ----- |
| J1  | A free route with straight legs          | Tap along the way                                                            | n     | yes   |
| J2  | Draw the route by hand                   | Draw in one stroke with a finger or the pointer; it becomes a clean line     | 2     | no    |
| J3  | From object to object                    | Tap the bus, the plane, the wreck: the route passes them                     | n     | yes   |
| J4  | Along a guide line or contour of the map | Tap the line where you joined it and where you left it; the route follows it | 2     | no    |
| J5  | A round trip                             | Tap the start again: the route closes                                        | 1     | ?     |
| J6  | A part by scooter, or a surface swim     | Tap that leg, choose the kind; it is drawn differently                       | 3     | no    |
| J7  | Start and end                            | Both are marked, with the direction, without doing anything                  | 0     | hard  |
| J8  | Two loose parts                          | As I7                                                                        | 1 + n | no    |

## K. Marks and notes on an overlay

| ID  | Job                                                     | Steps                                                          | Max | Today |
| --- | ------------------------------------------------------- | -------------------------------------------------------------- | --- | ----- |
| K1  | A note at a spot                                        | "Note", tap, type                                              | 3   | yes   |
| K2  | Several notes in a row                                  | Tap, type; tap, type                                           | 2   | ?     |
| K3  | The turning point, also later, also somewhere else      | "Turn", tap the spot                                           | 2   | yes   |
| K4  | Change, move or remove a note                           | Tap it; type, drag or "Delete"                                 | 2   | yes   |
| K5  | An overlay of notes only, without a route               | As K1; save                                                    | 3   | ?     |
| K6  | Mark where I left the scooter, and where I picked it up | "Mark", "Scooter left", tap the spot; the same for the pick-up | 3   | no    |
| K7  | Mark a cylinder left behind, a jump, a cookie, a stop   | As K6                                                          | 3   | no    |
| K8  | Mark what I saw, or where a photo was taken             | "Mark", "Seen" or "Photo", tap the spot, choose                | 4   | no    |

## L. Correct an overlay

| ID  | Job                                            | Steps                                                     | Max   | Today |
| --- | ---------------------------------------------- | --------------------------------------------------------- | ----- | ----- |
| L1  | Move a bend                                    | Tap the route, drag the point                             | 2     | no    |
| L2  | Add a bend                                     | Tap the route, drag the mark between two points           | 2     | no    |
| L3  | Remove a bend                                  | Tap the point, "Delete"                                   | 2     | no    |
| L4  | Go on from the end                             | Tap on                                                    | n     | yes   |
| L5  | Go on from the start                           | Tap the start, tap on                                     | 1 + n | no    |
| L6  | Shorten, at the end or at the start            | "Shorten", tap where it should end                        | 2     | hard  |
| L7  | Take another way in the middle of a cave route | Drag that part to the other passage, or remove it and tap | 3     | no    |
| L8  | Move the whole route                           | Tap it, drag it                                           | 2     | no    |
| L9  | Begin again, or remove the overlay             | "Clear"; "Undo" brings it back                            | 1     | yes   |
| L10 | Undo and redo                                  | As E11                                                    | 1     | phone |

## T. Overlays over time

| ID  | Job                                               | Steps                                                                                                          | Max | Today |
| --- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | --- | ----- |
| T1  | The map is corrected after dives were drawn on it | Nothing to do: the overlays follow (a moved station, a new T or jump in the line, a removed station)           | 0   | no    |
| T2  | Hear what a change of the map does to the dives   | On saving: "4 dives follow, 1 needs a look"; tap it for a before and after                                     | 1   | no    |
| T3  | See which overlays need a look                    | A mark in the dive list and in the map's row                                                                   | 0   | no    |
| T4  | The same route as an earlier dive                 | "Copy from a dive", pick the dive (small pictures), change it                                                  | 3   | no    |
| T5  | Put the overlay on another map of the site        | Choose the map: what can be placed is placed, the rest is said                                                 | 2   | no    |
| T6  | All dives of a site on one map                    | On the site's page: "All dived lines"; tap one for its dive                                                    | 1   | yes   |
| T7  | The map is drawn anew                             | The overlay shows as it was drawn; "Place it on the new map" proposes, Dennis corrects a bend or two and saves | 4   | no    |
| T8  | Go back on a change of the map                    | Undo or an earlier version (N6): the overlays are as before                                                    | 0   | no    |

## N. Save, leave, come back

| ID  | Job                                            | Steps                                                                             | Max | Today |
| --- | ---------------------------------------------- | --------------------------------------------------------------------------------- | --- | ----- |
| N1  | Save and go on drawing                         | "Save", always in view; Cmd+S on the Mac                                          | 1   | phone |
| N2  | Close with unsaved work                        | "Close": it asks once, or keeps the work and says so                              | 2   | yes   |
| N3  | Reload, no connection, session over, other app | Come back: the work is there                                                      | 1   | yes   |
| N4  | Begin at the desk, go on with the phone        | Save, open it on the other device: the same view and words, only the size differs | -   | ?     |
| N5  | Changed on both devices                        | On saving: says so and loses neither                                              | 2   | ?     |
| N6  | Go back to an earlier version of a map         | The list of versions with pictures, "Bring back"                                  | 3   | no    |

## O. Look at the result

| ID  | Job                                                | Steps                                                                                 | Max | Today |
| --- | -------------------------------------------------- | ------------------------------------------------------------------------------------- | --- | ----- |
| O1  | See it as a visitor does                           | "View" after saving                                                                   | 1   | ?     |
| O2  | Read the overlay under the map                     | Full sentences, also when a station has no name: distance, deepest point, turn, notes | 0   | hard  |
| O3  | A buddy opens the sign link and sees where we were | The map with the overlay is in view or one tap away                                   | 1   | yes   |
| O4  | Print a map, or save it as a picture               | "Print" or "Save as picture": light paper, with title, scale, north and legend        | 2   | no    |
| O5  | Read a map with a screen reader or keyboard only   | The stations, objects and the route as a list, in order                               | -   | ?     |
