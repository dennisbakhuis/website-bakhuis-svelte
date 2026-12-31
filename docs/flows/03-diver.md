# 03 Fellow diver

Labels are quoted as on the page, except that this file is plain ASCII: the middle dot between parts of a label is written " - " and an arrow "->" or "<-".

A diver, often a cave or wreck diver, planning a trip. They arrive from a search or a shared link, on a phone or a laptop, and want to know what a site is like: where it is, how deep, how you get in, what the drawn map shows and what was logged there. Success is that they find the site, trip or dive and can read its map and numbers without an account.

Everything is under `/dive` and is public. Checked in the running copy at phone size (393 x 852, touch, Chrome pretending to be a phone), not signed in, unless a line says "code only".

## Journeys

| ID    | Journey                                                                                                         | Flows covered                          | Lanes               | Data                                                                                       |
| ----- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------ |
| J03-1 | Look up a cave from the site list, read it, open its map full screen and go on to a dive there with its profile | 03-2.1, 03-3.1, 03-3.2, 03-3.3, 03-4.1 | chrome, ios, safari | search "ressel" (2 sites); site `mex-mayan-blue`; dive 670                                 |
| J03-2 | Narrow the whole log to cave dives of one year, find a dive, step to the next and back                          | 03-1.1, 03-1.2, 03-1.3, 03-4.1, 03-4.2 | chrome, ios         | `/dive?tag=cave&year=2025`; dives 640 and 641; dive 1 (no profile)                         |
| J03-3 | Plan a trip from an old one: the trip list, a trip day by day, a site of that trip, the region                  | 03-5.1, 03-5.2, 03-3.1, 03-2.2         | chrome, ios         | trip `quercy-causses-2022-09` (days 1, 2 and 4); region `lot-karst`; site `fra-ressel`     |
| J03-4 | See who and what: the buddies, one buddy's page, the gear, and from a setup back to its dives                   | 03-6.1, 03-6.2, 03-6.3                 | chrome, ios         | the first person in the list; setup "Backmount, drysuit"                                   |
| J03-5 | Odd corners: a site whose position is hidden, a site without a map, wrong addresses and old addresses           | 03-3.4, 03-7.1, 03-7.2                 | chrome              | `nld-clipper-anna`; `nld-vinkeveen`; `/dive/9999`; `/dive/640/og.png`; `/dive/sites/x/map` |

Not in a journey: nothing. No dive in the data has a photo, so a test of its own adds one to dive 300 and takes it away again (03-4.1, 03-1.2). Two more tests cover a second drawn map on `deu-hemmoor` (03-3.2) and the log page without map tiles (03-1.1, chrome).

## Flows

### 03-1.1 Read the log page

- **Starts:** `/dive`, or "Dive log" in the site header, then "Log" in the bar "Log, Sites, Trips, People, Gear".
- **Steps:**
  1. The heading "Every dive, on the record", a lede and the link "Dive words" (to the word list at the end of the page).
  2. A band of numbers that count up: "Dives", "Time underwater", "Countries", "Sites", "Deepest", "Longest", "Coldest", "Diving since". The deepest, longest and coldest link to that dive. A visitor's numbers count public dives only.
  3. "By year, by depth, by type": bar charts ("Dives per year", "Max depth", "Bottom time", "Water by country", "Dive types", most-dived sites, buddies), a line of cumulative hours and a block "Rhythm". Each bar is a button that sets the matching filter (a year bar sets the period, `?from=` and `?to=`).
  4. "Where, when and what": a globe with a dot per site, country buttons ("Whole world", then a button per country), the options "Size by" (dives, bottom time, same size), "Colour by" (site type, last visit, max depth), "Labels" and the list "Sites in view". Under it a time band: "Each tick is a dive. Drag the handles, or the band between them, to pick a period; the globe and the log follow."
  5. The filters (03-1.2) and the list "All 674 dives" (03-1.3).
  6. "Dive words": the word list.
- **Ends:** the reader has the size of the log and a way in.
- **Errors and empty states:** when the tile index (`/media/tiles/index.json`) cannot be loaded, or the browser has no WebGL, a flat world map with dots is shown instead. A tile archive that fails after that leaves a globe without land.
- **Phone:** the globe says "Use two fingers to move the map" and "two fingers to turn and zoom - tap a dot for its dives", so one finger scrolls the page. Tapping a dot opens a card of that site with its dives, "Pin the log to this site" (`?site=<slug>`; "All <n> in the log" for a long list, "Unpin the log" when pinned) and "Site page ->".
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/pages/LogPage.svelte`, `packages/kit/src/lib/components/dive/StatsBand.svelte`, `Charts.svelte`, `DiveGlobe.svelte`, `WorldMap.svelte`, `DiveTimeline.svelte`, `Glossary.svelte`, `packages/kit/src/lib/routes/public.ts` (`logRoute`).
- **Checked:** in the running site (the text and the controls; the globe itself was not operated).

### 03-1.2 Filter and search the log

- **Starts:** the filters on `/dive`.
- **Steps:**
  1. Type in "Search dives" (placeholder "Search anything: site, buddy, notes, cave line, gas...").
  2. Choose from "Country", "Region", "Site type", "Water", "Year", "Buddy", "Gas", "Setup", "Depth" and "Bottom time".
  3. Tap the tag buttons: "cave", "boat", "training", "wreck", "scooter", "deco", "night", "stage", "drift", "mine", "cavern", "with photos", "with profile".
  4. Each choice goes into the address (`q`, `country`, `region`, `site`, `type`, `water`, `year`, `with`, `gas`, `setup`, `min`, `max`, `tmin`, `tmax`, `tag`, `photos`, `profile`, `from`, `to`, `section`), so a filtered log can be shared. `/dive?tag=cave&year=2025` opens filtered.
  5. A pinned site, line or period shows as an extra button ("site: <name>", "line: <name>") that removes it. A search also shows the sites and buddies it matched, with counts, as links above the list.
  6. "Clear all" removes every filter.
- **Ends:** the heading of the list changes from "All 674 dives" to "3 of 674 dives"; the charts and the globe follow.
- **Errors and empty states:** "No dives match - loosen a filter or two."
- **Phone:** the filters are one column of selects; nothing else.
- **Safari:** the selects are native (from the code).
- **Code:** `packages/kit/src/lib/components/dive/DiveFilters.svelte`, `packages/kit/src/lib/core/dive/filter.ts`.
- **Checked:** in the running site (a tag, the search, the empty state, a filtered address).

### 03-1.3 Read the list of dives

- **Starts:** the list on `/dive`.
- **Steps:**
  1. The dives are grouped by month ("August 2026 - 1 dive"). Each row has the number, the site, the place and "with <names>", the tags, and "date", "depth", "time" and "water".
  2. "Sort" by "Date", "Depth", "Duration" or "Number"; the button next to it turns the order ("Sort descending").
  3. "Jump to year" (when sorted by date) scrolls to that year, loading as many rows as that needs; the filter and the address stay as they are.
  4. The first 60 dives are shown. "Show more (614 left)" adds a batch; "Show all" shows the rest.
  5. Tap a row to open the dive (03-4.1).
- **Ends:** a dive page.
- **Errors and empty states:** as 03-1.2.
- **Phone:** each dive is a card with the four numbers under it; there is no table.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/components/dive/DiveTable.svelte`, `DiveSort.svelte`, `packages/kit/src/lib/core/dive/list-view.ts`.
- **Checked:** in the running site (the list, the controls; sorting and "Show more" were not tapped).

### 03-2.1 Find a site

- **Starts:** `/dive/sites` ("Sites" in the bar).
- **Steps:**
  1. The heading "210 places in 11 countries" and a lede that ends "Or go by trip." with a link on "trip".
  2. Type in "Find a site..." (a search field). The address gets `?q=`. "ressel" leaves 2 sites.
  3. Or choose "Country" ("All countries", then each country) or "Site type" ("All types", "cave", "cavern", "lake", "mine", "pool", "quarry lake", "sea", "wreck" and more). The address gets `?country=FR`.
  4. A row of country buttons with their number of sites jumps to that country.
  5. The sites are grouped by country ("Netherlands 262 dives") and region ("Dutch inland lakes"). Each card has the name, the type, the area, the depth, the number of dives, "last 2025", the mark "drawn map" and a small outline of the map. When the list holds sites that were never dived, those are marked and a tick box "Only my dives" appears (code only).
  6. Tap a card.
- **Ends:** the site page (03-3.1).
- **Errors and empty states:** a search without a match shows no sites and no message (see the open questions).
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/pages/SitesPage.svelte`, `packages/kit/src/lib/routes/public.ts` (`sitesRoute`, `groupSites`, `siteThumb`), `packages/kit/src/lib/components/dive/SiteMapThumb.svelte`.
- **Checked:** in the running site.

### 03-2.2 Read a region

- **Starts:** `/dive/regions/<id>`, from the region name on a site, dive or trip page. Example: `lot-karst`.
- **Steps:**
  1. "<- Dive sites", the name, a line "FRA - 10 sites - 74 dives - Ouysse, Cele, Lot, Dordogne".
  2. Numbers: "Dives", "Sites dived", "Time underwater", "Deepest", "First - last", "Most dived" with a link to that site.
  3. A map of the region with a dot per site and a legend by site type.
  4. The story of the region.
  5. "Sites": the sites of the region as links, and "All dives here ->", which opens the log filtered on the region.
- **Ends:** a site page.
- **Errors and empty states:** an unknown region gives the not-found page (03-7.1). A region whose map cannot be made shows no map (code only).
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/pages/RegionPage.svelte`, `packages/kit/src/lib/routes/public.ts` (`regionRoute`, `regionMap`).
- **Checked:** in the running site.

### 03-3.1 Read a site

- **Starts:** `/dive/sites/<slug>`. Example: `mex-mayan-blue`.
- **Steps:**
  1. "<- Dive sites", the flag and name, "Dive site - cave - <region>" (the region is a link), the place and "part of <system>", and a summary.
  2. Facts: "Dives here", "Deepest", "Water" ("fresh - halocline at 18 m"; the word "halocline" is a button that explains it), "First - last", "Position" (latitude and longitude), "Getting in" (the way in, with its own position), "Entry" (a price, on `mex-xulo`), "Also known as", and "Lines & sections" (each opens the log filtered on that site and line). The position links to OpenStreetMap.
  3. A locator map of the place ("Use two fingers to move the map").
  4. The drawn maps (03-3.2).
  5. The story, in sections with their own headings.
  6. "Photos" when the site has public pictures (`deu-hemmoor`, `bes-hilma-hooker`).
  7. "Dived here with": first names, each a link to that person.
  8. "Nearby sites": other sites with their distance, dives and type.
  9. "21 dives at <site>": "Dives per year" (a button per year: "2025: 7 dives, show only these"), "Water temperature by month", and the dives as in 03-1.3.
  10. "Uploaded maps" and a table "What it cost" (when, price, note) when the site has them.
  11. "Sources and history": the sources (links where they have a web address), "Revision 2 - changed 18 Oct 2026", "History" (opens the list of revisions with date, note and author) and, on a site taken from the commons, the licence line "Site data (c) divelog-sites contributors (ODbL), descriptions and maps CC BY-SA 4.0 - <version>".
- **Ends:** the reader knows the site; a tap on a dive opens it.
- **Errors and empty states:** an unknown slug gives the not-found page. Parts without data are left out.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/pages/SitePage.svelte`, `packages/kit/src/lib/components/dive/SiteLocatorMap.svelte`, `SiteAttribution.svelte`, `Gallery.svelte`, `packages/kit/src/lib/routes/public.ts` (`siteRoute`).
- **Checked:** in the running site, except the year buttons (tapped once without a visible change; see the open questions) and "Photos" (code only).

### 03-3.2 Read the drawn map

- **Starts:** the part "1 map" (or "3 maps") on a site page. An address that ends in `#map-<id>` opens that map and scrolls to it.
- **Steps:**
  1. With several maps there is a button per map ("Drawn Stick map - shown first", "Drawn Site map"); the one marked first is open.
  2. The map shows stations, lines, depths ("18.3 m" behind a down arrow), names, a north arrow and a scale bar ("50 m"), or "not to scale" (`mex-xulo`). Where a dive route runs beside a line, the lengths are drawn over it. Lines with room for them have an arrow beside them for each way that was swum. A dive that ended somewhere else than it began has a ring there.
  3. A legend names what is on this map: "Entrance", "T", "Jump", "Restriction", "End of line", "Shoreline", "Depth", "Along the line" and so on. With one dive chosen it also names the kinds of legs and marks of that dive.
  4. Under it a summary ("Stick map - 238 stations - 4676 m of line - max 27.4 m"), "Print", "Save as picture", "The map as a list" (opens the stations, objects, lines and areas as lists, with the chosen dive) and the notes of the map.
  5. When logged dives have a route on the map, buttons above it: "All dived lines" (the start), one per dive ("<date> - #654", which also gives "Open dive #654") and "Map only". For a dive drawn on an older map that no longer fits: "This dive was drawn on an older map. Open the dive to see its route on that one."
  6. Buttons on the map: "Zoom in", "Zoom out", "Line lengths" (maps to scale), "Full screen" (03-3.3) and, once the view was moved, "Reset view". On a laptop also "Rotate left" and "Rotate right".
- **Ends:** the reader has read the map.
- **Errors and empty states:** a site without a drawn map has no such part (`nld-vinkeveen`).
- **Phone:** one finger scrolls the page until the map has been tapped once; after that one finger pans the map and two fingers zoom. Depths under the names appear only after zooming in. The rotate buttons are hidden on a touch screen.
- **Safari:** two-finger turning and zooming on a trackpad comes in as gesture events, which the map handles apart (from the code).
- **Code:** `packages/kit/src/lib/components/dive/SiteMapView.svelte`, `MapPanel.svelte`, `MapLegend.svelte`, `MapOptions.svelte`, `MapSheet.svelte`, `MapList.svelte`, `packages/kit/src/lib/core/dive/sitemap.ts`, `packages/kit/src/lib/core/map/viewport.ts`.
- **Checked:** in the running site (the picker with three maps on `nld-zwembad` after the editor journeys, the buttons, the legend). Panning and zooming by touch code only.

### 03-3.3 Open the map full screen

- **Starts:** a drawn map on a site or dive page.
- **Steps:**
  1. Tap "Full screen". The map fills the screen.
  2. Pan and zoom.
  3. Tap "Exit full screen".
- **Ends:** back on the page at the same place.
- **Errors and empty states:** a browser that refuses full screen: nothing happens and nothing is said.
- **Phone:** in Chrome at phone size it works.
- **Safari:** the button is only shown when the browser can make an element full screen (`requestFullscreen`). On an iPhone it cannot, so the button is missing there and the map stays in the page (from the code).
- **Code:** `packages/kit/src/lib/components/dive/SiteMapView.svelte` (`canFullscreen`, `toggleFullscreen`).
- **Checked:** in the running site (Chrome); the iPhone part is from the code.

### 03-3.4 A site whose position is hidden, or that has no map

- **Starts:** `/dive/sites/nld-clipper-anna` and `/dive/sites/nld-vinkeveen`.
- **Steps:**
  1. On `nld-clipper-anna` the fact "Position" reads "region only". There is no locator map (a plain world map without a dot stands in its place), no "Getting in", no "Nearby sites" and no drawn map. The story says why.
  2. On `nld-vinkeveen` the position is shown and there is no drawn map.
- **Ends:** the page without those parts. The public data of the hidden site carries no latitude or longitude.
- **Errors and empty states:** these are the empty states.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/pages/SitePage.svelte`, `packages/server/divelog_server/services/dives.py`.
- **Checked:** in the running site.

### 03-4.1 Read a dive

- **Starts:** `/dive/<number>`. Example: 640.
- **Steps:**
  1. "<- Dive log", and the previous and next dive with their number and site.
  2. The site (or the dive's own title) as the title, "Dive #640 - Monday, 22 September 2025 - 13:30-14:15", the place, the region (a link) and the tags (each opens the log filtered on it). Under the tags a short line per tag that needs one, and "More dive words". On older dives "As ticked in the paper log" stands next to the tags.
  3. Lines that place the dive: "Day 6 of 14 - Mexico Feb-Mar 2025 ->" (a link to the trip, dive 616), "2nd dive of the day (also #615 ...)" (or "First of 2 dives that day"), "deeper than 72 % of all dives", "first dive in the log" (dive 1).
  4. Numbers, as far as the dive has them: a small "Profile" curve, "Max depth", "Avg depth", "Bottom time", "Water", "SAC", "Surface", "Air", "Thermocline", "Visibility".
  5. "Kit and gas": a fact per tank ("Back gas", "Stage", "Deco gas", with cylinder, gas and pressures), or "Gas", "Cylinder" and "Pressure" when no tanks are stored; then "Mode", "Weights", "Suit", "Surface interval", "Safety stop", "Setup" (a link to the gear) and others. Words such as "Nitrox", "Open circuit" and "GF" are buttons that explain themselves ("GF: gradient factors, how conservative the deco is").
  6. A card of the site: type, system, "site max 31.3 m", the summary, "Dive 7 of 7 here - first 2018 - last Sept 2025" and the region.
  7. "Dived with": a card per buddy with the first name, "380 dives together" (the log filtered on that buddy) and "since ... - last ...". Under the cards "Buddy notes" when the dive has public ones (the buddy persona).
  8. "On the map": the drawn map of the site with the route in "way in", "way out" and "both ways", sentences such as "1320 m swum. The deepest point on the route is 27 m at Deep Salt Passage.", a numbered pin per note, a flag with its sign and number per mark. Under the map come the key, "Print" and "Save as picture", then the texts of the pins, and "The map as a list". Without a route: "No route marked". A route drawn on an earlier map that no longer fits the new one is shown on the earlier map: "The map was drawn anew since. This is the one that the dive was drawn on." At a site without a drawn map, a route drawn where the site is stands under the title "Drawn where the site is". The only dive with a stored route is 654 (`mex-tortuga`). The map has the buttons of 03-3.2.
  9. "Profile": the algorithm and computer ("ZHL-16C - GF 50/85 - Perdix #639"), the depth curve with the water temperature, "Avg depth", "Deepest at", "Descent", "Ascent", "Samples" ("274, every 10 s"), a legend and "hover or touch the chart for the computer's readout". Under it the source line, "From dive computer (record #639); never logged on paper"; on a dive without a profile that line stands higher up, above the map.
  10. A dive without a profile (dive 1) has no "Profile" part.
  11. Tabs "Story", "As written (NL)" and "Logbook page" (the scans), each when the dive has it; then "Photos" and "Maps" when the dive has public ones.
  12. "All dives at <site> ->", and "<- Dive log" with the previous and next dive once more.
- **Ends:** the reader has the dive; links lead to the site, the trip, the region, a buddy and the neighbouring dives.
- **Errors and empty states:** an unknown number, 0 or a word gives the not-found page. A draft is not found for a visitor (code only).
- **Phone:** the profile lets one finger scroll the page up and down; touching it shows the readout.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/pages/DiveDetailPage.svelte`, `packages/kit/src/lib/components/dive/DiveProfile.svelte`, `DiveFacts.svelte`, `Gallery.svelte`, `SiteMapView.svelte`, `packages/kit/src/lib/routes/public.ts` (`diveRoute`).
- **Checked:** in the running site (dives 640, 616 and 1). The readout on touch, photos and drafts code only.

### 03-4.2 Step through the dives

- **Starts:** a dive page.
- **Steps:**
  1. Tap "<-" or "->" with "Previous dive: #639 <site>" and "Next dive: <site> #641", at the top or the bottom.
  2. On a keyboard: "[" and "]" go to the previous and next dive. The line that says so ("Press [ for the previous dive and ] for the next dive.") is there for screen readers only.
- **Ends:** the neighbouring dive. The first dive has no previous one and the last no next.
- **Errors and empty states:** none.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/pages/DiveDetailPage.svelte`.
- **Checked:** in the running site (the links); the keys code only.

### 03-5.1 Find a trip

- **Starts:** `/dive/trips` ("Trips" in the bar).
- **Steps:**
  1. The heading "25 trips in 8 countries" and "Every run of dives abroad, a few days apart at most: 334 dives in all. ..."
  2. The trips by year. Each card: the dates ("12-15 Sep 2022"), "4 days", the name, the country, "6 dives", "3 sites", "max 30.3 m".
  3. Tap a card.
- **Ends:** the trip page.
- **Errors and empty states:** no trips: "No trips yet." (code only). The server makes trips only from dives outside the home countries of its configuration.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/pages/TripsPage.svelte`, `packages/kit/src/lib/routes/public.ts` (`tripsRoute`).
- **Checked:** in the running site.

### 03-5.2 Read a trip day by day

- **Starts:** `/dive/trips/<slug>`. Example: `quercy-causses-2022-09`.
- **Steps:**
  1. "<- Dive trips", the name, "France - 12-15 Sep 2022 - 4 days - <region>" (the region is a link).
  2. Numbers: "Dives", "Diving days", "Sites", "Time underwater", "Deepest".
  3. A map of the sites of the trip with "Whole trip", a button per country, "Labels" and "Sites in view".
  4. The story of the trip, when it has one, and "With": the buddies with their number of dives, each a link.
  5. "Day by day": a heading per diving day ("Day 1 - Mon 12 Sept 2022 - 2 dives") and its dives as in 03-1.3. Days without a dive are left out: this trip shows days 1, 2 and 4.
  6. Tap a dive or a site.
- **Ends:** a dive or site page.
- **Errors and empty states:** an unknown slug gives the not-found page.
- **Phone:** the map takes two fingers, as on the log page.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/pages/TripPage.svelte`, `packages/kit/src/lib/routes/public.ts` (`tripRoute`).
- **Checked:** in the running site.

### 03-6.1 The buddies

- **Starts:** `/dive/people` ("People" in the bar).
- **Steps:**
  1. The heading "99 people, one log" and "... first names only, unless someone prefers a nickname."
  2. Sort with "Most dives", "Most recent" or "A-Z" (the address gets `?sort=recent` or `?sort=name`), and filter with the country select ("All countries", "Netherlands (56)", ...).
  3. Each card: an initial, the first name, "380 dives - 346.4 h", "since 2005", "10 countries".
  4. Tap a card.
- **Ends:** the person page.
- **Errors and empty states:** none seen.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/pages/PeoplePage.svelte`, `packages/kit/src/lib/routes/public.ts` (`peopleRoute`).
- **Checked:** in the running site.

### 03-6.2 One buddy

- **Starts:** `/dive/people/<slug>`.
- **Steps:**
  1. The first name (or alias), never a last name.
  2. "380 dives with <first name>": the dives as in 03-1.3. Nothing else: the numbers, the map, the sites, countries, trips and years together are only for Dennis, signed in.
- **Ends:** a dive page.
- **Errors and empty states:** an unknown slug gives the not-found page. A visitor never gets the part "Only you see this" (family name, e-mail, notes): the public data carries no private part.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/pages/PersonPage.svelte`, `packages/kit/src/lib/routes/public.ts` (`personRoute`).
- **Checked:** in the running site (that the dives are the only heading, and that the public data has no private part, trips, years, countries or map).

### 03-6.3 The gear

- **Starts:** `/dive/gear` ("Gear" in the bar, "Dive gear" in the footer).
- **Steps:**
  1. "<- Dive log", the heading "What I dive with" and "Setups are the combinations I actually dive; items are the pieces. Each shows how many logged dives it has been on."
  2. A card per setup ("Backmount, drysuit", "118 dives ->", a line of text and its pieces). "118 dives ->" opens the log filtered on that setup; a setup without dives says "not in the log yet".
  3. "Items": every piece by kind, with its number of dives and a note. Retired pieces are listed under "Past gear".
- **Ends:** the log with `?setup=`.
- **Errors and empty states:** no gear: "No gear catalogued yet." (code only).
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/pages/GearPage.svelte`, `packages/kit/src/lib/routes/public.ts` (`gearRoute`).
- **Checked:** in the running site (the text; the link was not followed).

### 03-7.1 A page that does not exist

- **Starts:** a wrong address under `/dive`: `/dive/9999`, `/dive/0`, `/dive/abc`, `/dive/sites/nope`, `/dive/trips/nope`, `/dive/regions/nope`, `/dive/people/nope`. Slugs are exact: `/dive/sites/FRA-RESSEL` is not found.
- **Steps:**
  1. The answer has status 404 and the site's error page: "404", "Nothing at this depth", "The page you were looking for has moved, or never existed.", and the links "Back to the surface" and "Dive log".
- **Ends:** the reader goes to the front page or the log.
- **Errors and empty states:** when the log server cannot be reached the same page shows the error of the server (code only).
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `src/routes/+error.svelte`, `src/routes/dive/[...path]/+page.server.ts`, `packages/kit/src/lib/routes/table.ts`, `packages/kit/src/lib/server/divelog.ts`.
- **Checked:** in the running site.

### 03-7.2 Old and special addresses

- **Starts:** an address from an old link or a preview.
- **Steps and ends:**
  1. `/dive/` and any address with a slash at the end go to the same address without it (308).
  2. `/dive/<number>/og.png` goes to `/dive/og/dive/<number>.png` and `/dive/sites/<slug>/og.png` to `/dive/og/site/<slug>.png` (301). These are the pictures for link previews.
  3. `/dive/sites/<slug>/map` goes to the map editor of that site in the admin (302). A visitor then lands on the sign-in page.
  4. `/dive/<number>?sign=<anything>` with a token that is not known shows a public dive with the line "This sign link has expired; ask Dennis for a new one." For a private dive, or a number without a dive, it answers 410 with "This link no longer works" (the buddy persona covers signing).
- **Errors and empty states:** `/dive/og/site/nope.png` is not found. `/dive/sites/nope/map` gives the not-found page.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `packages/kit/src/lib/routes/public.ts` (`diveOgRedirect`, `siteOgRedirect`, `siteMapRedirect`), `packages/kit/src/lib/server/handle.ts`, `src/routes/dive/og`.
- **Checked:** in the running site.

## Open questions

1. **The map link for visitors.** `/dive/sites/<slug>/map` sends a visitor to the admin sign-in page. I expected the site page (perhaps at its map), since the address reads like a public one. Is the link used anywhere a visitor can tap it?
2. **Full screen on an iPhone.** From the code the "Full screen" button is missing where the browser cannot do it, which is the case on an iPhone. So the full-screen map of J03-1 cannot be tested in the ios and safari lanes, and a diver on an iPhone reads a 4.7 km cave map in a frame as wide as the phone. Is a full-screen view inside the page wanted there?
3. **The profile readout on touch.** After a tap on the depth curve of dive 640 no readout stayed on the page. From the code the readout is cleared when the pointer leaves the chart, which for a finger is when it lifts. So on a phone the readout shows only while the finger rests on the chart, under the finger. Expected: it stays after a tap.
4. **The year buttons on a site page.** A tap on "2025: 7 dives, show only these" on `mex-mayan-blue` narrows the list below, but from the code the heading keeps the total ("21 dives at ..."), and nothing says a year is chosen except the pressed bar. Expected: the heading follows, or a line says which year is shown.
5. **The empty state of the site search.** A search without a match on `/dive/sites` only changes the count to "0 sites": there is no line that says nothing was found (seen in the running site; the code has no such text). Expected: a line like the log's "No dives match".
6. **The search field and the address.** Answered: the typed search shows in the address as `?q=` after a short delay.
7. **Key hint on a phone.** Answered: the line is for screen readers only and is not shown.
8. **No dive has photos.** The filter "with photos" and the "Photos" part of a dive have no record to test with. A test must add a public photo to a dive first.
9. **Counting numbers.** The band of numbers counts up when it comes into view ("658" on the way to "674"). A test must wait for the end value; with reduced motion it should stand still at once (not checked).
