# 06 Admin on an iPhone

Dennis on a dive trip, with an iPhone in Safari, wet hands and a poor connection. Between two dives he wants to log the dive he just made, pull the profile from his dive computer, add a photo, add the site he is standing at, and fix a mistake he spots. Success is that each of these takes a minute, with one thumb, and that nothing he typed is lost when the connection or the session goes.

Notes for the reader:

- Every flow here is a flow of `05-admin-desktop.md` done on a phone. Only the differences are described; the flow of 05 is named under "Starts".
- "Checked in the running site" means Chrome at phone size (393 x 852, touch). That is not Safari and it has no on-screen keyboard. What only a real iPhone can show is listed under "Safari" as "from the code" and in the open questions.
- The site has no offline mode and no service worker. Without a connection no page loads; only a page that is already open keeps working.
- The two editors are in `07-editors.md`.

## Can it be done on the phone?

| Task                          | Done at phone size | What gets in the way                                                                                                    |
| ----------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Sign in                       | yes                | The link is valid 2 minutes and the mail app has to be opened in between (06-1.1)                                       |
| Find a dive, a site, a person | yes                | Long lists; small name links in Sites, People and Regions (06-2.1)                                                      |
| Log a dive by hand            | yes                | The bars take a third of the screen; many fields (06-3.1)                                                               |
| Edit a dive, publish a draft  | yes                | Nothing new                                                                                                             |
| Add photos                    | yes                | The photo library may not be offered on a saved dive (06-4.1)                                                           |
| Import from the dive computer | yes                | Finding the export in the Files picker (06-5.1)                                                                         |
| New site at the current spot  | partly             | "Use my location" is refused by the site's own header in Chrome, not in Safari; a tap on the map moves the pin (06-6.1) |
| Edit a site                   | yes                | No backup of the form (06-6.2)                                                                                          |
| People, gear, regions, trips  | yes                | Regions with a country cannot be saved, as on a laptop                                                                  |
| Push, pull, repository state  | yes                | Hidden under "Menu"                                                                                                     |
| Propose to the commons        | no                 | Command line only                                                                                                       |

## Journeys

| ID    | Journey                                                                                                          | Flows covered                  | Lanes | Data                                                                                                                                |
| ----- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------ | ----- | ----------------------------------------------------------------------------------------------------------------------------------- |
| J06-1 | Between two dives: sign in, log the dive just made with "Same as previous dive", take a photo, save              | 06-1.1, 06-1.2, 06-3.1, 06-4.1 | ios   | Made in the test; the previous dive is 674                                                                                          |
| J06-2 | Import today's dives from the phone, complete one draft and publish it                                           | 06-5.1, 06-3.2, 06-2.1         | ios   | Made in the test: the generated Shearwater Cloud database of J05-2, set on the file field (the picker is on the manual list)        |
| J06-3 | Standing at a new spot: make the site from the current position and log a dive there                             | 06-6.1, 06-3.1                 | ios   | Made in the test; the simulator's location set to a point in the sea, away from real sites                                          |
| J06-4 | Spot a mistake on the public page and fix it: a dive, then its site                                              | 06-2.1, 06-3.2, 06-6.2         | ios   | Start at `/dive/520` and use "Edit"; a site made in the test for the site edit; `fra-ressel` only to read the locked commons fields |
| J06-5 | Lose nothing: the connection drops during a save, the page reloads, another app comes in front, the session ends | 06-7.1, 06-7.2, 06-7.3, 06-7.4 | ios   | A draft made in the test                                                                                                            |

Not in a journey: none.

## Flows

### 06-1.1 Sign in on the phone

- **Starts:** as 05-1.1.
- **Steps:**
  1. The login page is one field and one button, both 44 px high. The field has the type e-mail, so the phone shows the e-mail keyboard and offers the saved address.
  2. After "Send me a link" Dennis has to leave Safari, open the mail app and tap the link. The link is valid for 2 minutes.
  3. The link opens in the browser the mail app uses. The session cookie is set in that browser.
- **Ends:** the dives list, in a new tab. The tab that showed the login page stays behind.
- **Errors and empty states:** as 05-1.1. A slow mail on a poor connection can use up the 2 minutes: "That link has expired or was already used. Request a new one." A browser that already has a session goes on to the dives list and shows no message.
- **Phone:** all of the above.
- **Safari:** in the simulator the link opens a new tab. The e-mail keyboard covers the lower half of "Send me a link"; the key on the keyboard sends the form. A mail app that opens links in its own in-app browser would keep the session there, not in Safari; needs a check on the device.
- **Code:** `packages/kit/src/lib/routes/admin/LoginPage.svelte`, `packages/server/divelog_server/services/auth.py`
- **Checked:** the login page at phone size in the running site; the mail and the link code only.

### 06-1.2 The admin bar on a phone

- **Starts:** as 05-1.3.
- **Steps:**
  1. The bar wraps to three rows: "dive log admin", "+ New dive" and "Menu"; then "Dives", "Sites", "People", "Trips", "Gear"; then "Import". It is 163 px high and stays at the top while scrolling.
  2. "Menu" opens a panel with the repository state, "pull commons", "push" and "pull" when they apply, "view site" and "Sign out". A dot on "Menu" marks a repository state that needs attention.
  3. The owner bar on public pages ("Edit", "Mark route", "+ New dive", "Edit site", "Maps", "+ Log a dive here") has buttons 44 px high and is the quickest way from a public page into the admin.
- **Ends:** as 05-1.3.
- **Errors and empty states:** as 05-1.3.
- **Phone:** all of the above.
- **Safari:** from the code: the bar adds the top safe area (`env(safe-area-inset-top)`) to its padding.
- **Code:** `packages/kit/src/lib/routes/admin/AdminShell.svelte`, `packages/kit/src/lib/components/shell/OwnerBar.svelte`
- **Checked:** in the running site.

### 06-2.1 The lists on a phone

- **Starts:** as 05-2.1 and 05-2.2.
- **Steps:**
  1. Every table becomes a list of cards; nothing scrolls sideways.
  2. Dives: a tap anywhere on a card opens the dive. The search box, the four status chips and the sort heads are 44 px high. 100 dives make a page about 11 500 px long; "Show 100 more" is at the very end, so the search box is the way to find an older dive.
  3. Drafts keep their checkbox, and "Publish selected drafts" sits above the list.
  4. Sites, People and Regions: only the name is a link to the record, and it is 19 px high. "view" (44 px) next to it opens the public page instead. The Sites list has all 210 sites on one page (about 27 500 px); the search box and the two filters are at the top.
- **Ends:** as 05-2.1.
- **Errors and empty states:** as 05-2.1 and 05-2.2.
- **Phone:** all of the above.
- **Safari:** nothing in the code.
- **Code:** as 05-2.1 and 05-2.2.
- **Checked:** in the running site.

### 06-3.1 Log a dive between two dives

- **Starts:** "+ New dive" in the bar (always in view), "+ New dive" or "+ Log a dive here" in the owner bar of a public page. Then as 05-3.1.
- **Steps:**
  1. The shortest way: tap "Same as previous dive" (site, buddies, tanks, kit and trip of the dive before), set "Time in" and "Time out" (the duration follows), type "Max depth (m)", tap "Save". Four fields.
  2. The fields are one column. Date and time use the phone's own pickers. "Number" and "Duration (min)" ask for the number pad, the depths and temperatures for the decimal pad. Text in fields is 16 px, so the page does not zoom on focus.
  3. The Save bar stays at the bottom. With "Save", "Save & new", the state and "View" and "Delete" it wraps to two or three rows (114 px on a draft, about 170 px on a saved dive with buddies). Between the admin bar and the Save bar 575 of the 852 px are left for the form on a draft, before the keyboard opens.
  4. "Site" and "Buddies" open their list under the field; "+ New site" opens a full-screen dialog that scrolls (06-6.1).
  5. Sections that are opened or closed stay that way on the next visit.
  6. "Take a photo" opens the camera; "Choose files" the library (06-4.1).
- **Ends:** as 05-3.1.
- **Errors and empty states:** as 05-3.1. The first field with an error is scrolled to the middle and focused, which also opens the keyboard.
- **Phone:** all of the above.
- **Safari:** from the code: the form listens to `visibilitychange` and `pagehide` to keep the backup, which is what Safari fires when another app comes in front. In the simulator the keyboard covers the Save bar, which does not ride on top of it, and the list under "Site" runs on behind the keyboard, with "+ New site" at its end; the field in use stays in view (open question 2). After a refused save the keyboard opens and the Save bar covers part of the field.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/components/ui/Combobox.svelte`
- **Checked:** in the running site at phone size, without a keyboard.

### 06-3.2 Edit a dive, publish a draft, fix a mistake

- **Starts:** "Edit" in the owner bar of the public dive page, or a card in the dives list. Then as 05-3.2 and 05-3.4.
- **Steps:**
  1. To fix one value: open the dive, open the section, change the field, "Save". The section a value lives in has to be known; closed sections show a count of filled fields.
  2. On a draft, "Save & next draft" and "<- Previous draft" walk through the drafts of the day without going back to the list.
  3. "Publish selected drafts" on the list publishes several at once.
- **Ends:** as 05-3.2.
- **Errors and empty states:** as 05-3.2.
- **Phone:** the Save bar grows with the extra buttons of a draft; nothing else.
- **Safari:** nothing in the code.
- **Code:** as 05-3.2.
- **Checked:** in the running site.

### 06-4.1 Add photos from the phone

- **Starts:** "Photos & files" in a dive form (05-3.1 step 8, 05-3.5) or the "Photos" tab of a site (05-5.4).
- **Steps:**
  1. On a new dive there are two buttons: "Choose files" (several images) and "Take a photo" (the back camera, one picture). The files wait in a list and upload after the first save.
  2. On a saved dive and on a site there is one button, "Choose files", and each file uploads at once.
  3. Caption, kind, "public", the cover and the order are changed in the row; each change saves by itself.
- **Ends:** as 05-3.5.
- **Errors and empty states:** as 05-3.5. Without a connection each file gives the toast "<file name>: upload failed" and has to be chosen again. A phone photo of a few MB on a poor connection shows only "Uploading <n>..." with no progress.
- **Phone:** the queue of a new dive is lost when the page reloads (06-7.2); a note of what was chosen is not kept.
- **Safari:** from the code: the single button of a saved dive or site has `capture="environment"` together with `multiple` while the kind is "photo". On an iPhone that can open the camera without offering the library (open question 1). Photos from an iPhone arrive as JPEG or HEIC depending on the picker; the server takes both and stores a HEIC photo as JPEG (code only).
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/components/admin/Attachments.svelte`
- **Checked:** uploads in the running site at laptop size; the field attributes at phone size; the pickers code only.

### 06-5.1 Import from the phone

- **Starts:** "Import" in the bar or "Import from Shearwater" on the dives list. Then as 05-4.1 and 05-4.2.
- **Steps:**
  1. On the trip the source is the Shearwater Cloud app on the same phone: Profile tab, "Export (*.db)", save to Files. The help text under the first box says so.
  2. Tap "Shearwater Cloud export" and pick the file in the phone's file picker.
  3. The preview is one column. Each dive is a row with a checkbox; the whole row is the tap target (61 px or more). "Belongs to" is a full-width select. "Clock offset" matters on a trip: "+7 h" when the computer was left on home time.
  4. "Import" and "Cancel" are at the end of the preview, 44 px high. After the import "Review drafts" and "Open draft #<n>" lead on.
- **Ends:** as 05-4.1.
- **Errors and empty states:** as 05-4.1 and 05-4.2. Without a connection: "Could not read the file" for the preview, "Import failed" for the import; the preview stays and "Import" can be tapped again.
- **Phone:** the preview with its ticks, offset and choices lives only in the page: a reload or a thrown-away tab loses it, and the file has to be picked again. Nothing was written before "Import", so nothing is half done.
- **Safari:** from the code: the Cloud field accepts any file, so the picker shows everything; the Perdix and Subsurface fields ask for `.xml` and `.ssrf`, which the iPhone's picker may grey out or not depending on how it knows the type.
- **Code:** `packages/kit/src/lib/routes/admin/AdminImportPage.svelte`
- **Checked:** in the running site at phone size, all three formats, with files set by the test (no real file picker).

### 06-6.1 A new site at the current spot

- **Starts:** "+ New site" under the site box of the new-dive form (a dialog with "Create & use"), or "Sites", "+ New site". Then as 05-5.1.
- **Steps:**
  1. Type the name. The id line under it shows "available" or "already in use".
  2. Tap "Use my location". The phone asks for permission; the pin lands on the position, the map moves there, and country and region are filled in (at open sea there is none, and "Country" has to be picked by hand). A rough fix adds "The device puts you within about <distance>; drag the pin to the exact spot."
  3. Or tap the map: one tap places the pin, also on the world view. Dragging the pin adjusts it. The map itself needs two fingers to move (so that one finger scrolls the page), and it has "+" and "-" buttons.
  4. "Already known?" shows sites within 300 m or with the same name: "Use this site" or "Adopt" instead of making a second one.
  5. "Create & use" (dialog) or "Create & log a dive here" (page). The buttons are the full width and 44 px high.
- **Ends:** as 05-5.1; in the dialog the dive form continues with the new site chosen.
- **Errors and empty states:** as 05-5.1. Without a connection the map tiles, the id check and the nearby search get no answer; the name and the pin stay in the page and "Create" answers "Could not create the site".
- **Phone:** the dialog fills the screen and scrolls; the map is the first thing under the name, so a thumb that scrolls the dialog can tap the map and move the pin without noticing. The tip "Tap the map to place the pin" is partly covered by the map's credit line. A new-site form has no backup: a reload loses it, and inside the dive form's dialog the dive itself is restored but the half-made site is not.
- **Safari:** the site sends `Permissions-Policy: geolocation=()`. In Chrome this switches the location off: "Location access was refused; tap the map or paste the position instead." Safari in the simulator ignores the header: it asks for permission and gives the position. The location also needs the permission for Safari in the iPhone's settings.
- **Code:** `packages/kit/src/lib/components/admin/SiteCreate.svelte`, `packages/kit/src/lib/components/admin/LocationPicker.svelte`, `packages/kit/src/lib/core/admin/geolocation.ts`, `src/hooks.server.ts`
- **Checked:** in the running site at phone size: the dialog, the tap on the map, the refused location. A granted location code only.

### 06-6.2 Edit a site on the phone

- **Starts:** "Edit site" in the owner bar of the public site page, or the Sites list. Then as 05-5.3 to 05-5.5.
- **Steps:**
  1. The five tabs are under the site's head. They are meant to stay in view while scrolling, but they stick at the very top of the screen, behind the admin bar, so after scrolling they cannot be seen or tapped (open question 11).
  2. Details and Location are one column. The bar with "What changed", the state and "Save" stays at the bottom of the screen and is 162 px high; with the admin bar that leaves 527 of the 852 px for the form.
  3. The Location tab has two maps under each other (position and entry point); both place their pin on one tap.
  4. "Maps" opens the map editor (`07-editors.md`); "Photos" is 06-4.1; "Dives" has "Log a dive here".
- **Ends:** as 05-5.3.
- **Errors and empty states:** as 05-5.3. Without a connection: "Save failed"; the form stays as it is.
- **Phone:** the site form has no backup. A reload, a thrown-away tab or an ended session with a reload loses what was typed (the browser's own leave warning is all there is, and Safari on the iPhone does not always show it).
- **Safari:** as 06-6.1 for the location; nothing else in the code.
- **Code:** `packages/kit/src/lib/routes/admin/AdminSiteEditPage.svelte`, `packages/kit/src/lib/routes/admin/SiteForm.svelte`
- **Checked:** in the running site at phone size.

### 06-7.1 The connection drops

- **Starts:** an open dive form with changes (05-3.3).
- **Steps:**
  1. Typing goes on as before; the form does not need the server until a save. The lists of sites, people and trips were loaded with the page. The hints that come from the server (previous dive, last dive at the site) stop updating without a message.
  2. "Save" answers "Save failed" next to the button. The form, the state "(dot) Unsaved changes" and the backup stay.
  3. A link inside the admin still asks "Leave without saving?"; choosing "Leave" then fails to load the next page and the backup is gone.
  4. When the connection is back, "Save" works. Nothing is sent by itself.
- **Ends:** the dive saved by a second tap on "Save".
- **Errors and empty states:** "Save failed"; for a new person "Could not add the person"; for a new trip "Could not create the trip"; for photos "<file name>: upload failed". A save whose answer got lost may have arrived: a second "Save" of a new dive then answers "Dive #<n> already exists" (open question 5).
- **Phone:** this is the common case on a trip.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/core/admin/client.ts`
- **Checked:** in the running site, with the test browser set offline.

### 06-7.2 The page reloads

- **Starts:** an open form with changes; Safari reloads the tab (pull to refresh, memory pressure, the reload button).
- **Steps:**
  1. Dive form: the backup in the tab's session storage is read back and the notice "Unsaved changes from <time> were restored." appears with "Discard them" and "Keep". The form is still unsaved.
  2. Without a connection the reload shows the browser's own error page. The backup is still there: loading the same address in the same tab later restores the form.
  3. Lost on a reload: the queue of photos of a new dive, an import preview, a site form, a new-site form, a person, trip, region or gear form, a commons search.
- **Ends:** the dive form as it was, minus the photo queue.
- **Errors and empty states:** closing the tab, or opening the dive in another tab, does not bring the backup back.
- **Phone:** iOS reloads background tabs on its own, so this happens without Dennis doing anything.
- **Safari:** from the code: the backup is written 0.4 s after each change and again on `visibilitychange` and `pagehide`; session storage survives a reload of the same tab.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`, `packages/kit/src/lib/core/admin/dive-input.ts`
- **Checked:** in the running site (reload with and without a connection).

### 06-7.3 Another app comes in front

- **Starts:** an open form with changes; Dennis switches to the camera, the Shearwater app or a call.
- **Steps:**
  1. When the tab is hidden the dive form writes its backup at once.
  2. Coming back within a short time, the page is as it was.
  3. When iOS has thrown the tab away, coming back reloads it: 06-7.2.
- **Ends:** the form as it was, or restored.
- **Errors and empty states:** as 06-7.2 for the forms without a backup.
- **Phone:** all of the above.
- **Safari:** from the code: only the events named in 06-7.2; there is no use of the page lifecycle `freeze` event.
- **Code:** `packages/kit/src/lib/components/admin/DiveForm.svelte`
- **Checked:** in the running site by faking a hidden tab; the backup was written. A real app switch needs the device.

### 06-7.4 The session ends

- **Starts:** an open form; the 30-day session has ended or was signed out elsewhere.
- **Steps:**
  1. "Save" answers "Not signed in" next to the button. The form and the backup stay. There is no link to sign in from there.
  2. A reload or a link redirects to the login page, `/admin/login?next=<page>`.
  3. Dennis asks for a link and opens it from the mail (06-1.1). That lands on `/admin`, usually in a new tab.
  4. In the old tab, opening the dive again restores the form from the backup; "Save" now works. In the new tab the dive opens without the changes, because the backup belongs to the old tab.
- **Ends:** the dive saved, if Dennis goes back to the old tab.
- **Errors and empty states:** other forms answer with the same "Not signed in" in their own error place; lists and pages redirect to the login page.
- **Phone:** switching to the mail app and back is 06-7.3 on top.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/server/handle.ts`, `packages/kit/src/lib/core/admin/client.ts`, `packages/kit/src/lib/components/admin/DiveForm.svelte`
- **Checked:** in the running site, by removing the session cookie from the test browser only and putting it back; the sign-in in between code only.

## Open questions

1. Can photos from the library be added to a saved dive or a site on an iPhone? The file field there has `capture="environment"`; see 05, open question 2. Expected: the two buttons of the new-dive form everywhere.
2. With the keyboard open about 390 of the 695 px that Safari gives the page are left. The admin bar scrolls out of view, the Save bar stays behind the keyboard, and the option list of "Site" sizes itself as if the keyboard were not there (seen in the simulator). Expected: the list ends above the keyboard, and the Save bar is one row that rides on it.
3. "Use my location" works in Safari in the simulator although the site's header forbids it (05, open question 1); Chrome obeys the header. The header is still wrong, and a later Safari may obey it. Check on the real iPhone.
4. A tap on the location map always places or moves the pin, also at world zoom and also on the Location tab of an existing site. A stray tap while scrolling moves a site's pin, and only not saving undoes it. Expected: a first tap that asks, or an undo.
5. When the answer to "Save" is lost on a bad connection the dive may be stored anyway; the form then shows "Save failed" and a second save of a new dive gives "Dive #<n> already exists". Not seen, follows from the code. Expected: the form finds out that the dive exists and carries on.
6. After the session ends there is no way back to the form: "Not signed in" has no link, the sign-in lands on `/admin` in another tab, and the backup stays in the old tab (05, open question 3). Expected: a "Sign in again" link, and a backup that the new tab can read.
7. Only the dive form has a backup. A site form, a new site, an import preview with its choices and the photo queue are lost on a reload. On a phone a reload is not a choice. Which of these need one?
8. In the Sites, People and Regions lists the only link into a record is the name, 19 px high. The dives list opens on a tap anywhere on the card. Expected: the same for the other lists.
9. The dives and sites lists are very long on a phone (27 500 px for the sites). Is the search box enough, or does the phone need shorter pages?
10. The sign-in link is valid for 2 minutes. On a poor connection, with a switch to the mail app, is that long enough?
11. On a site's page the tabs stick behind the admin bar. Saw at phone size, scrolled down: the admin bar covers 0 to 163 px and the tab row sits at 0 to 44 px. Expected: the tabs stick under the bar. The same overlap is likely on a laptop, where the bar is lower but also fixed.
