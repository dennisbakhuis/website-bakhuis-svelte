# 05 Admin on a laptop

Dennis is the only admin. After a trip he sits at home with a laptop and brings the log up to date: he imports the dives from his dive computer, completes the drafts, adds photos, fixes sites and publishes. Success is that every dive of the trip is public with the right site, buddies and profile, and that nothing he typed got lost.

Notes for the reader:

- The admin lives under `/admin`. The kit (`@divelog/kit`, repo `divelog`) holds all pages; this site only mounts them. Paths below starting with `packages/` are in the `divelog` repo, paths starting with `src/` are in this repo.
- Labels and messages are quoted as shown, but typographic characters are written in ASCII here: "..." for the ellipsis, straight quotes, "x" for the multiplication sign, "(dot)" for the round bullet in front of "Unsaved changes".
- The journey stack runs with git on and local bare remotes, so commits, push, pull and commons pulls are checked by the journeys. "Checked" lines that say "code only" or "git off" date from reading the flows.
- The map editor (site, Maps tab) and the overlay editor (dive form, "On the map") are described in `07-editors.md`. Here only where they open and what the form around them does.

## Journeys

| ID    | Journey                                                                                                                          | Flows covered                                                          | Lanes          | Data                                                                                                                                                                                    |
| ----- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| J05-1 | Sign in by mailed link, look around the lists, filter and sort the dives, sign out again                                         | 05-1.1, 05-1.3, 05-2.1, 05-2.2, 05-1.2                                 | chrome, safari | Search "ressel" (30 dives); status "Drafts" gives the empty state; trip filter "quercy" (9 trips)                                                                                       |
| J05-2 | Import the trip from the dive computer, complete one draft with site, buddy, gas and a photo, publish, and ask the buddy to sign | 05-4.1, 05-4.2, 05-4.3, 05-4.4, 05-3.2, 05-3.4, 05-3.5, 05-3.6, 05-3.7 | chrome, safari | Made in the test: generated Shearwater Cloud database, Perdix XML and Subsurface XML with dives in 1999 and a serial no real computer has; a test person with an `@example.org` address |
| J05-3 | Log a dive by hand at a new site, with the errors on the way, leave and come back, then delete it                                | 05-3.1, 05-5.1, 05-3.3, 05-3.8                                         | chrome         | Made in the test; "Same as previous dive" takes dive 674                                                                                                                                |
| J05-4 | Fix a mistake in an old dive and in its site                                                                                     | 05-3.2, 05-3.3, 05-3.9, 05-5.3, 05-5.4, 05-5.5                         | chrome, safari | Dive 520 (public, a cave dive in France); site `fra-ressel` (commons, 25 dives, one drawn map) for the read-only checks; a site made in the test for the edits                          |
| J05-5 | Keep the reference data in order: a person, a gear item and setup, a region, a trip                                              | 05-6.1, 05-6.2, 05-6.3, 05-6.4                                         | chrome         | Made in the test; region `riviera-maya-cenotes` (19 sites) for the refused delete; trip `quercy-causses-2021-09` to read a derived trip                                                 |
| J05-6 | Check the repository, push what is waiting, pull the log and the commons, review a stale site                                    | 05-7.1, 05-7.2, 05-7.3, 05-5.6                                         | chrome         | Needs the stack of stage 3 with git on and local bare remotes; a commons change made in the test                                                                                        |
| J05-7 | Write the diary of a dive with the helpers, and read it on the dive page                                                         | 05-3.10                                                                | chrome, ios    | Dive 640                                                                                                                                                                                |

Not in a journey:

- 05-5.2 (adopt a commons site): every commons site in the current data is already in the log, so the search never offers one. It needs a commons site without dives in the test data (see open question 6).
- 05-8.1 (propose to the commons) and 05-8.2 (backup): no screen; described only.

## Flows

### 05-1.1 Sign in by mailed link

- **Starts:** any `/admin` page without a session. The server redirects to `/admin/login?next=<path>`.
- **Steps:**
  1. The page shows "Sign in", the field "E-mail" and the button "Send me a link".
  2. Submit. The button reads "Sending..." and then the page says "If that address is the owner's, a sign-in link is on its way. It is valid for 2 minutes." The answer is the same for every address.
  3. The mail has the subject and greeting from the server settings and the line "Click to sign in (valid 2 minutes):" with a link to `/api/v1/auth/verify?token=...`.
  4. Opening the link in a browser signs in at once and redirects to `/admin`. Anything else that fetches the link (a mail scanner, a preview) gets a small page "Sign in to <site>?" with a "Sign in" button, so the token is not spent.
- **Ends:** the dives list. The session cookie is HttpOnly, SameSite=Lax, valid 90 days; a session in use is moved on to 90 days from then, at most once a day, up to a year after signing in.
- **Errors and empty states:**
  - A used, unknown or expired link: back on the login page with "That link has expired or was already used. Request a new one."
  - More than 5 requests in 10 minutes from one address: "Too many requests, try again later".
  - At most ten sign-in mails go out at once, then one every two minutes; the page reads the same (code only).
  - No answer from the server: "Could not send the link".
  - An address that is not the owner's: same success text, no mail.
- **Phone:** see 06-1.1.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/LoginPage.svelte`, `packages/kit/src/lib/server/handle.ts`, `packages/server/divelog_server/api/v1/auth.py`, `packages/server/divelog_server/services/auth.py`
- **Checked:** the redirect and the login page in the running site; the mail and the link code only (the lead tests them).

### 05-1.2 Sign out

- **Starts:** the admin bar, button "Sign out" (at the right on a wide screen, under "Menu" below 1200 px).
- **Steps:** click "Sign out". The login page opens first (`/admin/login?out`); once it is there, the session is revoked on the server and the cookie is deleted. "Sign out everywhere" (behind the arrow "More ways to sign out" beside it, or in the "Menu") asks "Sign out everywhere?" first and then ends the sessions of all devices and the sign-in links that were not used.
- **Ends:** the login page.
- **Errors and empty states:** a dive form with unsaved changes first asks "Leave without saving?", a site form "Leave with unsaved changes to the site?"; "Stay" keeps you signed in. If the request fails: the toast "Could not sign out; you are still signed in.", or "Could not sign out everywhere: ..." with the reason. A session also ends after 90 days without use, and a year after signing in at the latest.
- **Phone:** under "Menu".
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminShell.svelte`, `packages/kit/src/lib/server/handle.ts`, `packages/server/divelog_server/api/v1/auth.py`
- **Checked:** code only (signing out would end the shared test session).

### 05-1.3 The admin bar, and what an expired session does

- **Starts:** every admin page.
- **Steps:**
  1. The bar shows "dive log admin", the sections "Dives", "Sites", "People", "Trips", "Gear", "Import", the button "+ New dive", the repository state (05-7.1), "view site" and "Sign out". "Regions" is reached from the Sites page.
  2. Public dive log pages show an owner bar while signed in: on a dive "Edit", "Draw on the map" (only with a site), "Write diary" or "Edit diary", and "+ New dive"; on a site "Edit site", "Maps" and "+ Log a dive here"; on the log "Edit dives" and "+ New dive".
  3. When the session has ended: a page load redirects to the login page with `?next=`; a save of a dive shows "You are signed out. Your changes are kept in this browser. Sign in from another tab, then come back here and save." next to the Save button, a save in the map editor "You are signed out. Your drawing is kept in this browser. Sign in from another tab, then come back here and save.", the overlay editor "You are signed out. Your drawing is kept on this Mac." with "Log in", other forms "Not signed in"; the form stays as it is.
- **Ends:** after signing in again the browser always lands on `/admin`; `next` is not used (open question 1).
- **Errors and empty states:** an unknown admin address, dive, site, person, trip or region shows the site's own 404 page "Nothing at this depth". A backend error shows "Backend error: <message>" or "Backend unreachable".
- **Phone:** see 06-1.2.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminShell.svelte`, `packages/kit/src/lib/components/shell/OwnerBar.svelte`, `packages/kit/src/lib/server/api.ts`, `packages/kit/src/lib/server/load.ts`, `src/routes/admin/`
- **Checked:** in the running site (the expired session by removing the cookie from the test browser only).

### 05-2.1 The dives list: search, filter, sort, open

- **Starts:** `/admin` or `/admin/dives`.
- **Steps:**
  1. The heading shows "Dives" with the total and, when there are drafts, a link "<n> drafts".
  2. "Search dives" (placeholder "Number, title, site or buddy") filters after 300 ms or on Enter.
  3. The chips "All", "Public", "Drafts", "Private" filter by status.
  4. The column heads "#", "Date", "Depth" and "Time" sort; a second click flips the direction.
  5. Search, status and sort are in the address (`?q=&status=&sort=&asc=1`), so a filtered list can be bookmarked.
  6. The list loads 100 rows; "Show 100 more" adds the next page. The line above says "Showing 100 of 674 dives".
  7. A click anywhere on a row opens the dive; "View" opens the public page in a new tab. The site and trip under a title are links of their own.
  8. A dive whose drawing needs a look has the button "Needs a look". It opens "1 dive needs a look": the drawing before and after, what happened, "Open the dive" (its "On the map" section) and, while it still needs a look, "Looks right". When the map was drawn anew: "Place it on the new map" and "Keep it as drawn".
- **Ends:** the dive form (05-3.2).
- **Errors and empty states:** "No dives match these filters." with "Clear the filters"; with an empty log "No dives logged yet." with "Log your first dive". A failed "Show more" gives the toast "Could not load more dives".
- **Phone:** see 06-2.1.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminDivesPage.svelte`, `packages/kit/src/lib/core/admin/dive-list.ts`, `packages/kit/src/lib/routes/admin.ts`
- **Checked:** in the running site.

### 05-2.2 The other lists

- **Starts:** "Sites", "People", "Trips", "Gear" in the bar; "Regions" on the Sites page.
- **Steps:**
  1. Sites: "Search" (placeholder "Name, area, alias or id"), "Country" and "Origin" ("All origins", "Personal (own sites and forks)", "From the commons", "Stale against the commons"). The count reads "<n> shown". Columns: name, country, type, region, origin, dives, drawn maps, and "view". A stale site carries a tag "stale (dot) r1 -> r2".
  2. People: a "Filter..." box over first name, last name, alias, other names and e-mail. Columns: avatar, name with id, the public name (or "-- hidden --"), dives, "view".
  3. Trips: a "Filter..." box over the name. Columns: name, dates, "custom" for an override, "view".
  4. Regions: a plain table: name, id, country, waters, sites, dives, "view".
  5. Gear: no list page of its own; see 05-6.2.
  6. All these filters work in the browser and are not kept in the address.
- **Ends:** the name opens the record.
- **Errors and empty states:** Sites "No sites match."; Regions "No regions yet."; People and Trips show an empty table without a message.
- **Phone:** see 06-2.1.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSitesPage.svelte`, `AdminPeoplePage.svelte`, `AdminTripsPage.svelte`, `AdminRegionsPage.svelte` in the same folder
- **Checked:** in the running site.

### 05-3.1 Log a dive by hand

- **Starts:** "+ New dive" in the bar, "New dive" on the dives list, "Log a dive here" on a site's Dives tab, or `/admin/dives/new?site=&trip=&person=&date=`.
- **Steps:**
  1. The form opens with the next free number and today's date. A box "Same as previous dive" names the latest dive and offers "Same as previous dive", "Site & buddies", "Tanks & kit" and "Trip"; each fills only the fields that are still empty.
  2. "Essentials" (open): "Number", "Date", "Time in", "Time out", "Duration (min)", "Max depth (m)", "Avg depth (m)", "Site", "Section / line", "Buddies", "Trip". With both times the duration is filled in with the hint "from time in and out". The trip is filled in from the date when the day falls in a known trip, with the hint "from the date".
  3. "Site" is a search box with the groups "Recent" and "All sites". Below the options: "+ New site" (opens 05-5.1 in a dialog with "Create & use") and "From the commons" (05-5.2). Choosing another site clears the section and the route when they belong to the old site.
  4. "Buddies" takes several people, with the groups "Frequent" and "Everyone". Typing an unknown name offers "Add person "<name>"", which creates the person at once.
  5. "Trip" offers "+ New trip": a dialog with "Name", "Start", "End" and "Create trip".
  6. "Gas & kit" (open): "Gear setup" with "Use gear setup", the tanks ("+ Tank", "+ Deco gas", per tank "Role", "Cylinder", "Volume (L)", "Standard gas", "Gas", "O2 %", "He %", "Measured O2 %", "In (bar)", "Out (bar)", "Remove tank"), "Mode", "Suit", "Weights (kg)", "Surface interval" (derived from the previous dive's time out), "Safety stop (min)", "Computer records".
  7. Closed sections: "Conditions" (temperatures, "Visibility (m)", "Difficulty", "Rating (1-5)", "Conditions", the tags cave, cavern, mine, wreck, night, drift, deco, dpv, boat, training, stage), "On the map" (05-3.9), "Story" ("Title", "Guide", which visitors see in the dive facts, "Course / purpose", "Diary" with its helpers (05-3.10) and "Preview", and inside it "Transcription"), "Private" ("Operator / centre", "Buddy as written", "Buddy role", "Sketch on the page"), "Publishing" ("Published as": public, private or draft, and "Save as draft").
  8. "Photos & files" queues files: "Upload as" (photo, scan, map, video, export), "public" (on for a photo only; a scan stays private), "Choose files" and, for the kind "photo", "Take a photo". "Files chosen now are uploaded right after the first save."
  9. The bar at the bottom has "Save" (also Ctrl+S or Cmd+S), "Save & new" and the state: "(dot) Unsaved changes" or "Saved 10:05". Enter in a field never saves.
- **Ends:** "Save" stores the dive and opens `/admin/dives/<n>`. "Save & new" opens a fresh form for the same date. Stored: `dives/<number, five digits>.md` in the log; commit "Add dive #<n>". Each queued file is one more commit "Attach <kind> to dive #<n>". An added person is "Add person <id>", a new trip "Add trip <slug>".
- **Errors and empty states:**
  - Before sending: "Give the dive a number of 1 or more", "Pick the date of the dive", "Enter how long the dive took", "A dive takes at least a minute", "Enter the maximum depth", "Depth cannot be negative", "Time out is before time in", "Cylinder required". The first field with an error gets the focus and its section opens.
  - From the server: "Dive #<n> already exists" next to Save; for field errors "The server did not accept some fields." with the message under each field, for example "Input should be less than or equal to 400".
  - No connection, or no answer within 30 seconds: "No connection. Your changes are kept in this browser; try again later." A second save of a new dive that had arrived after all: "Dive #<n> already exists. Your earlier save probably did arrive: look in the log before you change the number." Session ended: "You are signed out. Your changes are kept in this browser. Sign in from another tab, then come back here and save."
  - A file that fails: a toast "<file name>: Empty file", "<file name>: Could not read image", "<file name>: This file is over 20 MB, the most the log takes.", "<file name>: This photo is too large for the server: save it as JPEG, or make it smaller." or "<file name>: upload failed". The dive itself is saved.
  - New trip: "Trip slug already in use" or "Could not create the trip". New person: "Could not add the person".
  - Site box without a match: "No matches".
- **Phone:** see 06-3.1.
- **Safari:** from the code: "Take a photo" uses `capture="environment"`, which only a phone honours; date and time fields are the browser's own.
- **Code:** `packages/kit/src/lib/routes/admin/AdminDiveNewPage.svelte`, `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/core/admin/dive-input.ts`, `packages/server/divelog_server/api/v1/admin.py`
- **Checked:** in the running site; the commits code only.

### 05-3.2 Edit a dive, and work through the drafts

- **Starts:** a row in the dives list, "Edit" on a public dive page, a link in an import report, or `/admin/dives/<n>`.
- **Steps:**
  1. The form is the same as 05-3.1, filled in. The heading reads "Dive #<n>" with the title or site.
  2. On a draft the trail reads "Dives > Drafts > #<n>", the box "Same as previous dive" is shown, and the bar adds "Save & next draft" and "<- Previous draft" (drafts in date order).
  3. On a published dive nothing is derived: times, interval and water temperature are shown as stored. A draft gets its derived values on opening, and that does not count as a change.
  4. The bar also has "View" (public page, new tab) and "Delete" (05-3.8).
  5. Changing "Number" renumbers the dive; after the save the address follows.
- **Ends:** "Saved hh:mm" in the bar. Stored: the dive file rewritten; commit "Update dive #<n>".
- **Errors and empty states:** as 05-3.1. A number that is taken: "Dive #<n> already exists".
- **Phone:** see 06-3.2.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminDiveEditPage.svelte`, `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/core/admin/dive-list.ts`
- **Checked:** in the running site.

### 05-3.3 Unsaved changes: the guard and the restore

- **Starts:** a dive form with a change that is not saved.
- **Steps:**
  1. The bar shows "(dot) Unsaved changes".
  2. A link or the back button inside the site opens the dialog "Leave without saving?" with "This dive has unsaved changes; they are lost when you leave." and the buttons "Stay" and "Leave". "Leave" also throws away the backup.
  3. Closing the tab or reloading shows the browser's own leave warning.
  4. While there are changes, the form is copied to this browser's local storage 0.4 s after each change, and at once when the tab is hidden. The key is per dive, or "new" for the new-dive form.
  5. When the form is opened again in this browser, also in another tab, and the backup differs from what is stored, a notice says "Unsaved changes from <time> were restored." with "Discard them" and "Keep". When the dive was saved elsewhere after those changes were begun, it adds "The dive was saved elsewhere since then; saving these replaces that."
- **Ends:** the restored form, still unsaved. A successful save or "Discard them" removes the backup.
- **Errors and empty states:** queued files are not part of the backup: after a reload the queue is empty.
- **Phone:** see 06-7.1.
- **Safari:** from the code: local storage is shared by the tabs of the browser; it survives a closed tab and a new sign-in.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/core/admin/dive-input.ts`
- **Checked:** in the running site.

### 05-3.4 Drafts and publishing

- **Starts:** the "Publishing" section of a dive, or the dives list.
- **Steps:**
  1. "Published as" has three values with a hint: public "Shown on the public log and counted in the statistics.", private "Counted in your own statistics only, and not shown to visitors.", draft "Not shown and not counted: for dives still to be completed." Visitors' numbers count public dives only; the numbers Dennis sees signed in include private ones.
  2. "Save as draft" saves the dive as a draft in one click.
  3. Every imported dive starts as a draft.
  4. In the dives list each draft has a checkbox ("Select draft #<n>"); the head has "Select every draft shown". "Publish selected drafts (<n>)" makes them public.
- **Ends:** the toast "<n> dives published" and the list reloads. Stored: one commit "Publish <n> dives: #a, #b".
- **Errors and empty states:** "Publishing failed" as a toast. A dive that is no longer a draft is skipped without a message.
- **Phone:** see 06-3.2.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/routes/admin/AdminDivesPage.svelte`, `packages/server/divelog_server/api/v1/admin.py`
- **Checked:** in the running site.

### 05-3.5 Photos and files of a saved dive, and the cover

- **Starts:** "Photos & files" under the form of a saved dive.
- **Steps:**
  1. Choose "Upload as" (photo, scan, map, video, export) and "public", then "Choose files" or drop files on the box. Only a photo starts public. A scan is always private; a map, video or export stays private until "public" is ticked. The photo kind takes JPEG, PNG or WebP. Each file uploads at once; the button reads "Uploading <n>...".
  2. Each file has a row: thumbnail, "Caption", the kind, "public", the size, "open", and the buttons "Set cover" (photos only), up and down arrows and "Delete".
  3. A change in a row is saved at once, a typed text when the field loses focus; there is no Save button for it.
  4. "Delete" asks "Delete <file name>?".
  5. The first photo becomes the cover by itself; "Set cover" moves it, and the button then reads "Cover".
- **Ends:** the list reloads. Stored: the file under the media folder; photos lose their EXIF data and get smaller versions; the dive file gets the entry. Commits: "Attach <kind> to dive #<n>", "Update attachment on dive <n>", "Reorder attachments of dive #<n>", "Set cover of dive #<n>", "Remove attachment from dive <n>".
- **Errors and empty states:** toasts "<file name>: Empty file", "<file name>: Could not read image", "<file name>: This file is over 20 MB, the most the log takes.", "<file name>: This photo is too large for the server: save it as JPEG, or make it smaller.", "Could not update <name>: ...", "Could not delete <name>: ...", "Could not set the cover: ...", "Could not reorder: ...".
- **Phone:** see 06-4.1.
- **Safari:** with the kind "photo" there are two buttons: on the phone "Choose files" offers the library and "Take a photo" the camera.
- **Code:** `packages/kit/src/lib/components/admin/Attachments.svelte`, `packages/server/divelog_server/api/v1/admin.py`, `packages/server/divelog_server/services/images.py`
- **Checked:** in the running site; the commits code only.

### 05-3.6 Ask buddies to sign

- **Starts:** a dive that has buddies and is not a draft.
- **Steps:**
  1. Next to Save a checkbox "E-mail buddies to sign" appears. The choice is remembered in the browser for new dives only; on an existing dive the box always starts off, so correcting an old dive mails nobody.
  2. With the box ticked, a save mails every buddy who was not asked before. For a buddy without an address the bar says so and offers "Add address for <name>": a typed address is saved with the dive, and that buddy is mailed too. A malformed one stops the save ("Dive not saved: check the e-mail address for <name>.").
  3. The toast says who got a mail: "Sent to <name>", or "Nobody new to ask; <name> was already asked", "<name> signed already", "<name> has no e-mail address".
  4. The section "Buddy notes" lists each buddy with the state: "not asked", "asked on <date>, expires on <date>", "asked on <date>, expired on <date>", "asked on <date>; the link no longer signs", "signed on <date>" or "no e-mail address" (with a field "E-mail address for <name>" and "Save address", which mails nobody). The heading says "1 of 2 signed" or "nobody asked yet", and the panel opens by itself while a request is out.
  5. Per buddy: "Ask"; "Copy link", a new personal link to send yourself, for a buddy without an address too (the earlier link stops working, so it asks first); "Resend" (toast "Sent to <name> again") and "Withdraw", which asks "Withdraw the request to <name>?" with "Their link stops working. Asking again sends a new one." (toast "Request to <name> withdrawn"). "Send <n> buddies a new link" mails everyone who was asked and has not signed.
  6. A signed note shows the signature and comment, a checkbox "Public" (saved with the form) and "Delete", which asks "Delete <name>'s note?".
  7. When a buddy signs, the owner gets a mail "<name> signed dive #<n>" with the remark and a link to the dive. The dives list shows "1 of 2 signed" beside the title.
- **Ends:** the buddy gets the mail "<owner> logged a dive with you" with a link that works for 30 days and signs once (the buddy's side is in `04`). A mailed link also ends when the buddy's address changes or is removed. Stored: the requests in the server's state file, not in git; a deleted note is the commit "Delete <name>'s note on dive #<n>".
- **Errors and empty states:** "Asking failed: ...", "Making a link failed: ...", "Resending failed: ...", "Withdrawing failed: ...", "Deleting the note failed: ...". When the mail server refuses: "The mail to <names> could not be sent", or from the save "Asking buddies to sign failed: Mail to <names> could not be sent". On a draft the checkbox is not shown and "Resend" is off.
- **Phone:** not tried at phone size.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/components/admin/BuddyNotesPanel.svelte`, `packages/kit/src/lib/core/dive/buddy-notes.ts`, `packages/server/divelog_server/services/signing.py`
- **Checked:** in the running site (ask, repeat, resend, withdraw; the mails arrived in the test mail catcher). Signed notes code only.

### 05-3.7 Use a gear setup and "Same as previous dive"

- **Starts:** a new dive or a draft.
- **Steps:**
  1. Choosing a "Gear setup" fills tanks, suit and weights when the form has no tanks and no suit yet (a typed weight is replaced); "Use gear setup" fills them again on request.
  2. "Same as previous dive" and its three chips copy from the dive before this one. A chip is off when there is nothing left to fill.
  3. Derived fields carry a hint ("from time in and out", "from #<n>'s time out", "from #<n>, the last dive here", "from the date"). Typing in one takes it over; emptying it hands it back, except for "Trip", which then stays empty. For the duration and the surface interval a button "Use <value> from times" or "Use <value>" brings the derived value back.
- **Ends:** the fields are filled; nothing is stored until Save.
- **Errors and empty states:** a setup without tanks, suit or weights leaves "Use gear setup" off.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/core/admin/dive-input.ts`
- **Checked:** in the running site.

### 05-3.8 Delete a dive

- **Starts:** "Delete" in the bar of a saved dive.
- **Steps:** the dialog "Delete dive #<n>?" says "The dive and its photos, scans and files are deleted. This cannot be undone here." Confirm with "Delete".
- **Ends:** the dives list with the toast "Dive #<n> deleted". Stored: the dive file and its media are removed; commit "Delete dive #<n>". The numbers of other dives do not change.
- **Errors and empty states:** "Delete failed" or the server's message next to Save.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/server/divelog_server/api/v1/admin.py`
- **Checked:** in the running site.

### 05-3.9 "On the map": where the overlay editor opens

- **Starts:** the section "On the map" of a dive form, the button "Draw on the map" beside the site in the form, or "Draw on the map" on a public dive page (`/admin/dives/<n>/map`).
- **Steps:**
  1. Without a site: "Draw on the map" is disabled, with "Pick a site first to draw the route on one of its maps." Opened by its address, the map page says "This dive has no site. Choose one first."
  2. A site without a drawn map: "No drawn map for <site> yet." with "Draw a map" (the site's Maps tab in a new tab) and "Refresh maps" with the hint "after drawing one in another tab". "Draw on the map" then opens the overlay editor on a chart of the place (07-5.4).
  3. "Draw on the map": the overlay editor (see `07-editors.md`). On a saved dive its "Save" stores the drawing alone; a new dive keeps the drawing with the form until the dive is saved.
  4. When the map changed and the dive needs a look, a notice says "The map has changed since this dive was drawn: have a look.", with the reason when there is one.
  5. A drawing shows as a picture with the map's name. "Remove route" takes it off, and "What happened" is a note with it; both are saved with the dive.
  6. A drawing of a saved dive that was not stored is kept in this browser: the section opens with "The drawing is not saved yet.", "Save the drawing" and "Go on drawing".
- **Ends:** the section head shows a tick when the dive has a drawing. A drawing stored on its own is the commit "Draw the overlay of dive #<n>" or "Remove the overlay of dive #<n>".
- **Errors and empty states:** "Could not refresh the maps". Choosing another site drops the route, announced as "Cleared the route on the map of the previous site".
- **Phone:** see `07-editors.md`.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/components/admin/AnnotationStale.svelte`, `packages/kit/src/lib/components/admin/DiveRouteEditor.svelte`
- **Checked:** in the running site for a site without a map; the rest code only.

### 05-3.10 Write the diary of a dive

- **Starts:** the public page of a dive, signed in as the owner, with "Write diary" (or "Edit diary" when there is one); or the dive form, section "Story".
- **Steps:**
  1. "Write diary" opens the dive form with "Story" open and in view (`#story`).
  2. The field "Diary" has two rows of helpers. "Parts of the diary": "Before the dive", "The dive", "What I saw", "Gear and gas", "Afterwards" and "Next time". A tap puts the heading in the text, in the order of a dive, and the cursor under it; a part that is there already gets the cursor at its end.
  3. "Writing helpers": "Bold", "List item", "Dive facts" as one line (site, buddies, time, depth, water temperature, visibility), and "Moment". "Moment" asks "Minute of the dive"; "Add" writes a line with the minute and the depth the computer logged then.
  4. Everything is plain text (Markdown); nothing is ever replaced. "Preview" shows it as on the public page.
  5. Save as any other change of the dive.
- **Ends:** the diary on the public dive page. Lines that say where an imported dive came from stand apart from it and are kept.
- **Errors and empty states:** no text: the placeholder "Write freely, or pick a part above to start with." No profile: "Moment" adds the minute without a depth.
- **Phone:** each row of helpers is one line that scrolls sideways, 44 px high. Unsaved text stays in the browser (05-3.3).
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/admin/DiaryEditor.svelte`, `packages/kit/src/lib/core/admin/diary.ts`, `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/routes/pages/DiveDetailPage.svelte`
- **Checked:** by the journey "write the diary of a dive".

### 05-4.1 Import: choose a file and read the preview

- **Starts:** "Import" in the bar, or "Import from Shearwater" on the dives list and the new-dive page (these jump to the Shearwater Cloud box).
- **Steps:**
  1. The page "Import from a dive computer" has three boxes: "Shearwater Cloud export" ("Choose the exported .db file"), "Shearwater Perdix" ("Choose one or more Perdix .xml files") and "Subsurface" ("Choose a Subsurface .xml / .ssrf file"). There are no other formats.
  2. Choosing a file sends it as a dry run: "Reading the file..." and then a box "Preview: <format>, <n> files". Nothing is written yet.
  3. The rule, as the page says it: a dive that starts within ten minutes of a logged dive, or that the log knows by its computer number, gets its profile attached to that dive. For a Subsurface file the dive number must agree too; when only one of them does, you choose (05-4.4). Anything else becomes a draft.
  4. The preview lists "<n> dives in the file from <date> to <date>", "<n> new drafts would be created", "<n> logged dives would get a profile", "<n> already imported, skipped", "<n> left out" (05-4.4), and the numbers the drafts would get.
  5. "Import" writes; "Cancel" drops the preview.
- **Ends:** a box "Imported" with the same lines in the past tense, links to each new draft and to each dive that got a profile, and the buttons "Review drafts" and "Open draft #<n>". The table "Previous imports" at the bottom gets a row with a "download" link to the stored file.
- **Errors and empty states:**
  - A file with nothing new: the preview shows zeros (or "<n> already imported, skipped") and "Import" is off. Importing the same file twice ends here.
  - A file over 20 MB: "This file is over 20 MB, the most the log takes."; Perdix files that are together over 20 MB: "These files are together over 20 MB, the most the log takes." Very large or unusual files are refused too (code only).
  - No answer: "Could not read the file" or "Import failed".
- **Phone:** see 06-5.1.
- **Safari:** from the code: the Perdix and Subsurface fields accept `.xml` (and `.ssrf`); the Cloud field accepts any file.
- **Code:** `packages/kit/src/lib/routes/admin/AdminImportPage.svelte`, `packages/kit/src/lib/core/admin/dive-list.ts`, `packages/server/divelog_server/api/v1/admin.py`
- **Checked:** in the running site.

### 05-4.2 Import a Shearwater Cloud export

- **Starts:** the first box of the import page. The help text explains how to export the `.db` file from the Shearwater Cloud app; the desktop `dive_data.db` and an account ZIP work too.
- **Steps:**
  1. The preview says "<n> dives in the export on <date>" and "<n> dives already in the log".
  2. "Clock offset" (hint "e.g. +7 h if the computer was on trip time") shifts all times and runs the preview again; each dive then shows both times.
  3. "Dives to import" lists each dive with a checkbox, the computer's number, start, depth and duration, and the outcome ("new draft #<n>" or the dive it attaches to). "<n> of <n> dives selected".
  4. "Belongs to" lets a dive be a "New draft", attach to a logged dive, or be the "Same dive as #<n>" before it (joined into one).
  5. "Split this dive at" appears when a dive has surface breaks; ticking one runs the preview again and lists the parts, each with its own "Belongs to".
  6. "Older dives not in your log" holds dives older than the newest one the log has from this computer; they are not ticked.
  7. "Import" is off while a recheck runs, while the offset is not applied, or when nothing is ticked.
- **Ends:** as 05-4.1. Stored per dive: the raw log under the media folder, a profile file, and the draft; commits "Import <computer> #<n> as draft dive #<m>" or "Attach <computer> #<n> to dive #<m>", then "Record Shearwater Cloud import <id>".
- **Errors and empty states:**
  - "Could not read export: not a ZIP or SQLite file" (an empty file, a text file, an XML file).
  - "Could not read export: the database has no log_data and dive_details tables".
  - A database without dives, or with only known dives: "Nothing new to import."
  - A wrong offset: "Use a form like +7 h, -30 min or +1:30, at most a day".
  - "Could not be read, not imported:" lists broken dives in a good export.
  - A refused link or split: "Cannot link #<n>" or "Cannot split #<n>".
- **Phone:** see 06-5.1.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminImportPage.svelte`, `packages/kit/src/lib/core/admin/cloud-import.ts`, `packages/server/divelog_server/services/cloud_import.py`, `packages/server/divelog_server/importers/shearwater_cloud.py`
- **Checked:** in the running site with a generated export (preview, offset, import, import again, ZIP, the three errors). Linking, joining and splitting code only; the kit has stub tests for them in `apps/reference/e2e/cloud-import.spec.ts`.

### 05-4.3 Import Shearwater Perdix XML

- **Starts:** the second box; several files at once are allowed.
- **Steps:** as 05-4.1. Each file is one dive.
- **Ends:** as 05-4.1. Commits per dive as in 05-4.2, then "Record Perdix import <id>".
- **Errors and empty states:** "<file name>: could not parse export: not a Shearwater dive export" (a text file, a Subsurface file), "<file name>: could not parse export: Document is empty" (an empty file), "<file name> is over 20 MB, the most the log takes." One bad file refuses the whole batch: every file is read before anything is written.
- **Phone:** see 06-5.1.
- **Safari:** nothing in the code.
- **Code:** `packages/server/divelog_server/importers/shearwater.py`, `packages/server/divelog_server/services/computer_import.py`, `packages/server/tests/fixtures/perdix_sample.xml`
- **Checked:** in the running site.

### 05-4.4 Import a Subsurface file

- **Starts:** the third box; one file.
- **Steps:**
  1. As 05-4.1. A dive matches a logged dive when number and moment agree: at most 10 minutes apart, or a whole number of hours, up to 14 (a computer in another time zone), with about the same depth and duration. Without a time on either side the date decides. Such a dive gets the profile, or is skipped when there is nothing to attach.
  2. Where only one of the two agrees, nothing is changed without a word: the preview lists the dive under "Is this the same dive?" with both dives side by side and a choice per dive: "Import as a new draft", "Same dive: attach the profile to #<n>" (only when there is a profile to attach and the logged dive has none) or "Leave out". The same number at another moment starts as a new draft; the same moment under another number starts as left out, and is left out without a question when nothing can be attached. A dive in the file without a time counts as the same moment when exactly one logged dive of that date has about the same depth and duration.
  3. The preview adds "<n> sites matched, <n> new sites to create" and a table "Imported as / Site / How / Origin", for example "matched by name (dot) 1127 m" or "created as a personal site".
  4. Buddies in the file become people when the log does not know the name. A new site keeps the file's notes on it as private notes.
- **Ends:** as 05-4.1. Commits: "Import site <id>", "Link Subsurface site to <id>", "Import person <id>", "Import dive #<n> as draft", "Attach imported profile to dive #<n>", "Record import <id>".
- **Errors and empty states:** "Could not parse export: Document is empty" (an empty file), "Could not parse export: Start tag expected, ..." (not XML), "This file is over 20 MB, the most the log takes." A file without dives, or another kind of XML, gives a preview of zeros with "Import" off and no error (open question 3).
- **Phone:** see 06-5.1.
- **Safari:** nothing in the code.
- **Code:** `packages/server/divelog_server/importers/subsurface.py`, `packages/server/divelog_server/importers/site_match.py`, `packages/server/divelog_server/api/v1/admin.py`, `packages/server/tests/fixtures/subsurface.xml`
- **Checked:** in the running site.

### 05-5.1 A new site

- **Starts:** "+ New site" on the Sites page (`/admin/sites/new`), or "+ New site" under the site box of a dive form (a dialog).
- **Steps:**
  1. "Name". Under it the id is shown as it forms: "Id <country>-<name>" with "checking...", "available" or "already in use"; before a country is known "the country prefix comes from the pin".
  2. "Where is it?": the location picker. Click the map to place the pin and drag it to adjust; or type or paste a position in "Coordinates" and press "Set" ("lat, lon", degrees-minutes-seconds or a map link); or "Use my location". "Zoom to country" and "Show the pin" move the view. With the map focused the arrow keys move the pin, + and - zoom, Enter places the pin at the centre.
  3. The pin fills in "Country" (chip "from the pin") and "Region" (chip "nearest"), and a line says "In <country>, region <region>." or "Off the coast of <country>".
  4. "Already known?" lists sites with a matching name or within 300 m of the pin, from the log ("Use this site") and from the commons ("Adopt"), with the reason, for example "name matches, 39.7 km away (dot) 21 dives".
  5. "Type", "Water", "Country", "Region" and "+ New region" (05-6.3 in a dialog). "More details" holds "Full name", "Short name", "Also known as", "Area / town", "System (cave / reef)", "Show location", "Summary" and "Halocline".
  6. Buttons on the page: "Create", "Create & log a dive here", "Create & draw a map". In the dialog: "Create & use" and "Cancel".
- **Ends:** the toast "<name> created", then the site's page, a new dive at the site, or the site's Maps tab with a new draft map (a stick map for a cave or cenote, a site map otherwise). In the dialog the dive form gets the site. Stored: `sites/<id>.md` in the log; commit "Add site <id>".
- **Errors and empty states:**
  - "Give the site a name.", "Pick the country, or place the pin and it is filled in.", "Give both latitude and longitude, or neither.", "Latitude runs from -90 to 90.", "Longitude runs from -180 to 180.", "A depth is positive.", "The name makes an id longer than <n> characters; shorten it."
  - "The id <id> is already in use; change the name."
  - "Not a position I can read. Try "52.09, 5.12", "52d05'24"N 5d07'12"E" or a map link."
  - "Location access was refused; tap the map or paste the position instead." or "Could not get the device location." A rough fix adds "The device puts you within about <distance>; drag the pin to the exact spot."
  - Without WebGL: "The map is not available in this browser; paste or type the position below."
  - "<name> was created, but what comes next failed; press the button again to retry."
  - No similar site: "Sites whose name or alias matches (typos allowed) or within 300 m of the pin, in your log and the commons, show up here."
- **Phone:** see 06-6.1.
- **Safari:** from the code: "Use my location" needs the geolocation API and the visitor's permission. The site's own header allows it (`geolocation=(self)`).
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteNewPage.svelte`, `packages/kit/src/lib/components/admin/SiteCreate.svelte`, `packages/kit/src/lib/components/admin/LocationPicker.svelte`, `packages/kit/src/lib/core/admin/site-create.ts`, `packages/kit/src/lib/core/admin/geolocation.ts`, `src/hooks.server.ts`
- **Checked:** in the running site; the commit code only.

### 05-5.2 Search the commons, "Near me", adopt a site

- **Starts:** "Search the commons by name instead" on the new-site page, or "From the commons" under the site box of a dive form.
- **Steps:**
  1. A search box "Search the commons by name, alias or area...". Results come after a short pause.
  2. With a known point (the dive's site, or the last site dived) a checkbox "within 25 km of <lat>, <lon>" limits the search. Without one a button "Near me" asks for the device position and then reads "within 25 km of your location".
  3. Each result shows name, area, country, type, distance and a button "Use this site". Sites the log already has are named in a line "Already in your log: ...".
  4. Adopting writes nothing: the commons record simply opens (on the new-site page) or is chosen in the dive form with the toast "<name> from the commons". The site becomes part of the log when a dive points at it or when an overlay is saved.
- **Ends:** the site's page, or the dive form with the site chosen.
- **Errors and empty states:** "No commons site matches that is not in your log yet."; "Search failed"; "Could not load the site"; "Location access was refused; search by name instead."; "This browser cannot share the device location."; "Could not get the device location."
- **Phone:** see 06-6.1.
- **Safari:** as 05-5.1 for "Near me".
- **Code:** `packages/kit/src/lib/components/admin/CommonsSearch.svelte`, `packages/server/divelog_server/api/v1/admin_commons.py`, `packages/server/divelog_server/store/commons_sync.py`
- **Checked:** in the running site: the search, the "Already in your log" line, the empty state and the refused "Near me". A real adoption code only (no commons site without dives in the data).

### 05-5.3 Edit a site: details

- **Starts:** a name in the Sites list, "Edit site" on a public site page, or `/admin/sites/<id>`.
- **Steps:**
  1. The head shows the name, the origin (personal, commons or fork), for a commons site the pinned revision, "View", and a line "Revision <n>" that opens the change log.
  2. Tabs: "Details", "Location", "Maps (<n>)", "Photos (<n>)", "Dives (<n>)". Details and Location share one form and one Save, so switching between them keeps what was typed. "Location", "Photos" and "Dives" put a `#` in the address; "Maps" has its own address `/admin/sites/<id>/maps`.
  3. Details has "Basics" ("Name", "Site id" (fixed), "Type", "Water", "Country", "Region"), "Names" ("Full name", "Short name", "Also known as", "Area / town", "System (cave / reef)", "Lines & sections", "Halocline"), "Description" ("Summary", "Story", "Sources"), "Entry prices" ("+ Price") and "Provenance" ("Map shown first", "Verified", "Geo source", "Provenance notes (private)").
  4. The bar at the bottom has "What changed" (hint "Becomes the revision note"), the state "Unsaved changes" or "All saved", and "Save".
  5. Leaving with changes asks "Leave with unsaved changes to the site?" with "Stay" and "Leave". There is no backup of this form: a reload loses the changes after the browser's own warning.
  6. The "Dives" tab lists the dives at the site and has "Log a dive here". "No dives logged here yet." when empty.
- **Ends:** the toast "<name> saved". Stored: the site file; commit "Update site <id>" or "Update site <id>: <note>". The revision goes up, with the note in the change log, only when a field of the shared record changed.
- **Errors and empty states:** "A site needs a name.", "Give both latitude and longitude, or neither.", "Latitude -90...90, longitude -180...180.", "Give both coordinates of the entry point, or neither.", "Three letters, ISO 3166 alpha-3."; from the server "Not saved: check the marked fields." or its message; "Save failed". The Dives tab: "Could not load the dives".
- **Phone:** see 06-6.2.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteEditPage.svelte`, `SiteForm.svelte`, `SiteHeader.svelte`, `SiteDives.svelte` in the same folder, `packages/kit/src/lib/core/admin/site-form.ts`
- **Checked:** in the running site on a site made in the test.

### 05-5.4 Edit a site: location, entry point, photos, where the map editor opens

- **Starts:** the tabs "Location", "Photos" and "Maps" of a site.
- **Steps:**
  1. Location, "Position": the location picker of 05-5.1, "Show location" ("exact pin" or "region only (hide coordinates)") and "Check on OpenStreetMap".
  2. Location, "Entry point": a second, lower picker ("Entry point coordinates"), "Getting in" and "Remove entry point". The site's own pin is drawn for reference.
  3. Both save with the form's Save (05-5.3). Placing the pin fills "Geo source".
  4. Photos ("Photos & uploaded maps"): as 05-3.5 with the kinds photo and map (a map starts private), and per file "Licence", "Author" and "Source URL". No cover.
  5. Maps: the list of drawn maps and the map editor (`07-editors.md`). An unsaved drawing is kept in this browser, also when another tab is chosen; it asks "Leave without saving?" only when the drawing cannot be kept: the browser refuses, or another tab has unsaved work on a map of this site. A commons map is not changed: "Edit" asks "This map belongs to the commons" and offers "Make my own copy" (`07-editors.md`). A map with dives that need a look has the button "1 dive needs a look" (or "<n> dives need a look"). "Edit map" on the public site page opens that map here (`?edit=<map id>`). `?draft=sitemap` or `?draft=stickmap` in the address starts a new map.
- **Ends:** as 05-5.3 for the location. Photos: commits "Attach <kind> to site <id>", "Update attachment on site <id>", "Reorder attachments of site <id>", "Remove attachment from site <id>".
- **Errors and empty states:** as 05-5.1 for the picker and 05-3.5 for the files.
- **Phone:** see 06-6.2.
- **Safari:** as 05-5.1 and 05-3.5.
- **Code:** `packages/kit/src/lib/routes/admin/SiteForm.svelte`, `packages/kit/src/lib/components/admin/LocationPicker.svelte`, `packages/kit/src/lib/components/admin/Attachments.svelte`, `packages/kit/src/lib/routes/admin/AdminSiteMapsPage.svelte`
- **Checked:** in the running site (the Maps tab only as far as it opens).

### 05-5.5 A commons site: overlay, fork, drop the fork, delete

- **Starts:** the page of a site with the origin "commons", for example `fra-ressel`.
- **Steps:**
  1. A notice says "This site comes from the shared commons. The fields marked commons belong to the shared record; what you change here (notes, prices, aliases, summary, maps and photos) is kept as your own overlay. To change the record itself, fork it: you get a full personal copy that shadows the commons record."
  2. Shared fields are read-only with a chip "commons"; fields of the overlay carry "yours". The position reads "<lat>, <lon> -- the commons record's position; fork the site to move it." Photos cannot be reordered.
  3. "Fork to edit" unlocks every field: "Forking: every field is editable now. Fork & save makes your own copy with these values; it keeps the commons history and tells you when the commons moves on." The buttons become "Cancel fork" and "Fork & save".
  4. A fork shows, under "Revision", "Your fork shadows the commons record. Dropping it deletes your copy and the commons record takes its place again." with "Drop fork, back to the commons record"; the dialog asks "Drop your fork of <name>?".
  5. "Delete site" at the bottom of Details asks "Delete <name>?" with "This cannot be undone.", before that "Its drawn map goes too." (or "Its <n> drawn maps go too.") when it has any. A site with dives shows instead "<n> dives point at this site, so it cannot be deleted."
- **Ends:** toasts "<name> saved", "<name> forked from the commons", "<name> is back on the commons record" or "<name> deleted". Stored: an overlay or a fork is a file in the log's `sites` folder; commits "Update site <id>", "Fork site <id>", "Delete fork of site <id>", "Delete overlay of site <id>", "Delete site <id>".
- **Errors and empty states:** "Could not drop the fork", "Could not delete", "Site still has dives", "Dive <n> still has a route on the maps of this site"; a change to a shared field without a fork is refused by the server with a field error.
- **Phone:** nothing beyond 06-6.2.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/SiteForm.svelte`, `SiteHeader.svelte`, `AdminSiteEditPage.svelte`, `packages/kit/src/lib/core/admin/site-form.ts`, `packages/server/divelog_server/store/store.py`, `packages/server/divelog_server/store/overlay.py`
- **Checked:** in the running site: the notice, the chips, the fork mode switched on and off without saving, and the delete of a personal site. Saving an overlay or a fork, and dropping a fork, code only.

### 05-5.6 A stale site: mark as reviewed

- **Starts:** after a commons pull (05-7.3) a site whose overlay or fork was made against an older commons revision. The Sites list shows "stale (dot) r1 -> r2" and the filter "Stale against the commons" finds them; the site head shows "commons moved: r1 -> r2" and "Revision <n> (dot) review needed".
- **Steps:** open "Revision", read the change log, press "Mark as reviewed against revision <n>".
- **Ends:** the toast "<name> reviewed against commons revision <n>". Stored: the pin in the site file; commit "Pin site <id> to commons revision <n>"; a fork also gets the change log line "Reviewed against commons revision <n>".
- **Errors and empty states:** "Could not mark as reviewed"; "Nothing to pin" for a site without an overlay.
- **Phone:** not tried at phone size.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/SiteHeader.svelte`, `packages/kit/src/lib/core/dive/revision.ts`, `packages/server/divelog_server/store/store.py`
- **Checked:** code only (no stale site in the data; all 205 commons sites are pinned at their current revision).

### 05-6.1 People

- **Starts:** "People", then "+ New person" or a name.
- **Steps:**
  1. Fields: "First name", "Last name (private)", "Alias (shown instead of first name)", "Shown as" ("alias, else first name", "hidden everywhere"), "Other / former names (comma separated)", "E-mail (private)", "Notes (private)".
  2. "Add" creates the person and opens the edit page; there "Save", and "Upload avatar" ("Square-cropped to 256 px, EXIF stripped.").
  3. "Delete person": "Not named on any dive -- safe to delete." with "Delete", or the button is off and reads "Named on <n> dives".
- **Ends:** toasts "<first name> added", "<first name> saved", "Avatar updated". Stored: `people/<first>_<last>.md`; commits "Add person <id>", "Update person <id>", "Set avatar for <id>", "Delete person <id>".
- **Errors and empty states:** "Person <id> already exists"; "Still named on <n> dives"; a wrong e-mail address is stopped by the browser's own check; "Upload failed"; "Could not delete".
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminPeoplePage.svelte`, `AdminPersonNewPage.svelte`, `AdminPersonEditPage.svelte`
- **Checked:** in the running site.

### 05-6.2 Gear: items and setups

- **Starts:** "Gear". One page with two columns, each a form above a list.
- **Steps:**
  1. Items: "Name", "Category", "Brand", "Model", "Acquired", "Retired", "Notes (markdown)", then "Create item". In the list: "Photo", "Edit" (fills the form; the button becomes "Save item" with "Cancel") and "Delete".
  2. Setups: "Name", "Slug", "Sort", "Description", the box "Dived with" (tanks with "+ Tank" and "+ Deco gas", "Suit", "Weights (kg)"; this is what "Use gear setup" copies into a dive), and a chip per item to include. "Create setup"; in the list "Edit" and "Delete".
  3. "Edit" while the form holds something typed asks "Discard the item you were typing?" or "Discard the setup you were typing?".
  4. "Delete" asks "Delete <name>?" or "Delete setup <name>?".
- **Ends:** the toast "<name> saved" and the form empties. Stored: the gear file of the log; commits "Add gear item <id>", "Update gear item <id>", "Delete gear item <id>", "Set photo for gear item <id>", "Add gear setup <id>", "Update gear setup <id>", "Delete gear setup <id>".
- **Errors and empty states:** "Setup slug already in use"; "Save failed"; toasts "Could not delete <name>: ..." and "Could not add the photo of <name>: ...". Leaving the page with a half-typed form gives no warning (open question 9).
- **Phone:** nothing; the two columns stack.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminGearPage.svelte`
- **Checked:** in the running site (create, duplicate, edit, delete; not the photo).

### 05-6.3 Regions

- **Starts:** "Regions" on the Sites page, then "+ New region" or a name; or "+ New region" in the new-site form (a dialog).
- **Steps:** "Name", "Id" (left empty it is made from the name on saving; fixed once created), "Country (ISO3)", "Waters (comma separated)", "Description (markdown)"; "Create" or "Save". The edit page lists "Sites in this region" and has "Delete region", which asks "Delete the region <name>?".
- **Ends:** toasts "<name> created", "<name> saved", "<name> deleted". Stored: a region file; commits "Add region <id>", "Update region <id>", "Delete region <id>".
- **Errors and empty states:** "Region id already in use"; "A region keeps its id"; next to the delete button "Refused while <n> sites use it." and from the server "Still used by <n> sites". A region that exists only in the commons cannot be deleted: "commons region; it cannot be deleted here" (code only). "Country (ISO3)" takes three letters; the browser refuses anything else with its own message.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/RegionForm.svelte`, `AdminRegionNewPage.svelte`, `AdminRegionEditPage.svelte`
- **Checked:** in the running site (a region without a country created and deleted); a country code code only.

### 05-6.4 Trips

- **Starts:** "Trips". The page explains: "Derived trips are built automatically from runs of dives abroad. An override (marked "custom") gives one a name, dates or a description; removing the override lets the derived trip show again."
- **Steps:**
  1. A derived trip (for example `quercy-causses-2021-09`) opens with its name and dates; "Save" stores an override for it.
  2. "+ New trip": "Name", "Slug" (made from the name, "Part of the trip's address; made from the name."), "Start date", "End date", "Description (markdown)", "Create". Also from the dive form (05-3.1).
  3. A custom trip shows the badge "custom" and a box "Remove override", which asks "Remove the override for <name>?" with "The derived trip (built from the logged dives) will show again."
  4. In a new or draft dive "Trip" is filled in from the date until you choose one yourself. A published dive shows only the trip stored with it, so one that belongs to a derived trip only by its date shows an empty "Trip" field.
- **Ends:** toasts "<name> created" or "<name> saved"; after removing, the trips list. Stored: `trips/<slug>.md`; commits "Add trip <slug>", "Update trip <slug>", "Delete trip <slug>".
- **Errors and empty states:** "Trip slug already in use"; "Could not remove override"; "Save failed". A trip of your own without dives disappears completely when its override is removed.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminTripsPage.svelte`, `AdminTripNewPage.svelte`, `AdminTripEditPage.svelte`, `packages/server/divelog_server/store/trips.py`
- **Checked:** in the running site (25 derived trips; a trip made in the test created, saved, refused as a duplicate and removed). Saving an override on a derived trip code only.

### 05-7.1 What a save commits, and the repository state

- **Starts:** every save in the admin; the state is in the admin bar.
- **Steps:**
  1. Each save rewrites one file in the log repository and makes one commit with the messages named in the flows above. A drawing of a dive that added something to the map makes two: the map, then the dive. A save that changes nothing makes no commit.
  2. After a commit the server pushes by itself in the background: fetch, rebase, push, with a few retries.
  3. The bar shows the state: "clean", "unpushed", "pushing", "conflict", "error" or "disabled", with the number of commits ahead and behind and the number of files that did not load.
  4. A click opens "Repository status": the state in words ("Everything is committed and pushed.", "Commits are waiting to be pushed.", "Pushing to the remote...", "The remote has changes that conflict with the log; pull and resolve.", "The last git operation failed.", "Git is off for this log; changes are saved to disk only."), the log and commons commits, "Ahead (dot) behind", "Last push", the last error and "Files that did not load:".
  5. A button "<n> notices" lists remarks from the last load, each with an "edit" link when it names a site.
- **Ends:** "clean" after a push.
- **Errors and empty states:** with git off the state is "disabled" and neither "push" nor "pull" is shown. A failed commit sets "error"; a push that keeps failing leaves "unpushed" with the reason as last error; a save never goes over a file that could not be read or holds something else, it is refused and names the file (code only); a rebase conflict is aborted and sets "conflict" until a push gets through.
- **Phone:** under "Menu"; a dot on the Menu button marks a state that needs attention.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminShell.svelte`, `packages/kit/src/lib/components/shell/CommonsStatus.svelte`, `packages/server/divelog_server/store/git.py`, `packages/server/divelog_server/store/log_repo.py`
- **Checked:** in the running site only the "disabled" state and its text; the rest code only.

### 05-7.2 Push and pull the log

- **Starts:** the buttons "push" (shown when the state is unpushed, conflict or error) and "pull" (shown unless git is off) in the admin bar.
- **Steps:** "push" runs the same fetch, rebase and push as the automatic one. "pull" fast-forwards the log to the remote, then the commons when it has git on, reloads all data and refreshes the page.
- **Ends:** the new state in the bar.
- **Errors and empty states:** a failed pull shows the toast "Pull failed: <reason>" and refreshes the state; the reason is the git output, "no remote configured" or "git disabled". A failed push shows no toast: the bar shows the state and "Repository status" the last error.
- **Phone:** under "Menu".
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminShell.svelte`, `packages/server/divelog_server/api/v1/admin.py`, `packages/server/divelog_server/store/git.py`
- **Checked:** code only.

### 05-7.3 Pull the commons

- **Starts:** "pull commons" in the admin bar, shown when a commons is configured.
- **Steps:**
  1. The button reads "pulling..." and a panel opens: "Pulling the commons...".
  2. The server fast-forwards the commons checkout, pins the log's `divelog.yaml` to the new commit, and reloads.
  3. The panel then says "Commons already at <commit>" or "Commons <old> -> <new>", "(dot) log pinned", and either "No overlay or fork is stale." or "Stale against the commons now:" with a link per site, its revisions and "new".
- **Ends:** stale sites to review (05-5.6). Stored: commit "Pin the commons at <commit>" in the log.
- **Errors and empty states:** with commons git off the button is disabled with the title "Git is disabled for the commons on the server (COMMONS_GIT_ENABLED)". Otherwise in the panel: "no commons configured", "commons git is disabled", "commons: <git output>" or "The commons pull failed".
- **Phone:** under "Menu".
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/shell/CommonsStatus.svelte`, `packages/server/divelog_server/api/v1/admin_commons.py`, `packages/server/divelog_server/store/commons_sync.py`
- **Checked:** in the running site only the disabled button; the rest code only.

### 05-8.1 Propose a site to the commons (no screen)

- **Starts:** a terminal on the machine that has the log and a checkout of the commons.
- **Steps:** `divelog sites propose <site-id> --commons <checkout>` copies a personal site into a branch `propose/<site-id>` of the commons checkout, validates it and commits; `--dry-run` prints the plan only. Dennis then pushes the branch and opens a pull request himself. After the merge, `divelog sites adopt` turns the personal site into a commons site with an overlay.
- **Ends:** a branch in the commons checkout. The admin has no button for any of this.
- **Errors and empty states:** printed in the terminal.
- **Phone:** cannot be done on a phone.
- **Safari:** not applicable.
- **Code:** `packages/server/divelog_server/cli/sites_propose.py`, `packages/server/divelog_server/store/proposals.py`
- **Checked:** code only; gets no browser test.

### 05-8.2 Backup (no screen)

- **Starts:** nowhere in the admin.
- **Steps:** there is no backup or restore screen. The backup is the git remote of the log: every save is a commit that is pushed (05-7.1). Uploaded photos, raw imports and profiles of imports live in the media storage, outside git; the sign requests and sessions live in the server's state file.
- **Ends:** not applicable.
- **Errors and empty states:** an unpushed or conflicting log is the only sign that the backup is behind.
- **Phone:** not applicable.
- **Safari:** not applicable.
- **Code:** `packages/server/divelog_server/store/git.py`, `packages/server/divelog_server/services/storage.py`
- **Checked:** code only; gets no browser test.

## Open questions

1. After a session ends the address keeps `?next=<page>`, but signing in always lands on `/admin`. Expected: back to the page, where the restored form is waiting.
2. The "What changed" note of a site is dropped without a word when only overlay or personal fields changed. Saw: a summary saved with a note; the revision stayed 1 and the change log stayed "No changes recorded yet." With git on the note would still be in the commit message. Expected: say that the note is only kept for changes to the record, or keep it.
3. A Subsurface import of another kind of XML (a Perdix file, any XML without dives) gives a preview of zeros and no error. Expected: "not a Subsurface export".
4. The times under "Previous imports" are UTC, not local time, and are not labelled.
5. Settled: a buddy who is "not asked" (for example after "Withdraw") has an "Ask" button in the row (05-3.6).
6. The test data has no commons site without dives, so adopting (05-5.2) and the "Adopt" button of 05-5.1 cannot be shown. It also has no stale site (05-5.6), no fork and no signed buddy note. Stage 3 needs to add these to the copy.
7. A published dive in a derived trip shows an empty "Trip" field, and the dives list shows the trip. Is that clear enough, or should the form show the derived trip as a hint?
8. Settled for "pull": the toast shows the server's reason. Open: a failed "push" shows no toast, only the state in the bar (05-7.2).
9. Leaving the Gear page with a half-typed item or setup gives no warning.
10. The site form has no backup like the dive form: a reload or a thrown-away tab loses the changes.
