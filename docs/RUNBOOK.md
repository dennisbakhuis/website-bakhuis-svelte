# Runbook — the dive log

The dive log is a directory of files in the private **website-bakhuis-content** repository,
which also holds the blog posts. The backend loads the log into memory, serves it, and writes
every admin edit back as one git commit. The file format is
[FORMAT.md](../../divelog/docs/FORMAT.md) in the divelog repo; this checkout holds:

```
website-bakhuis-content/
  divelog.yaml              manifest: format, kind, the commons it layers on
  dives/00457.md            one dive: YAML frontmatter + the story as Markdown
  sites/<site_id>.md        one site: frontmatter (coordinates, type, prices, maps…) + prose
  regions/<region>.md       shared context for a group of sites
  people/<first_last>.md    one buddy; surname, e-mail and notes are owner-only
  gear/{items,setups}.json  equipment and named setups
  profiles/*.json           dive-computer samples (columnar)
  computer/records.json     computer dives without a matching profile
  maps/seed/*.{json,svg}    hand-drawn schematics — ours, publishable
  maps/drawn/<id>.json      maps made in the site editor — ours, publishable
  maps/reference/           third-party maps — NEVER public, served only to the owner
  maps/traces/              work files behind the drawn maps
  media/sites/*.jpg         CC-licensed site photos (credits in media/manifest.json)
  imports/*.json            what each dive-computer import did
  archive/divelog_index.xlsx the retired workbook
  posts/{blog,til}/*.md     the blog posts and TIL notes (not part of the log; see below)
```

Binary media (photos, logbook scans, avatars) is **not** in git: it lives in the media store —
`MEDIA_DIR` on disk in dev, a directory on the server's persistent volume in prod
(`STORAGE_BACKEND=local`; S3 is supported but not used) — and each record's `media:` list points
at it by key.

## Everyday

The rule: every thing in the log has one public page and one editor
page. Signed in, every public page shows a dashed owner bar with **Edit …**; every editor has
**View ↗** back. The admin nav is Dives · Sites · People · Trips · Gear · Import.

**Add a dive.** _+ New dive_ (admin bar, or the owner bar of any public page; _Log a dive
here_ on a site page prefills the site), or drop the Perdix XML on `/admin/import` (a dry run
shows what will happen) and finish the draft. On the form: _Same as previous dive_ fills site,
buddies, tanks and trip from the previous dive; type depth, duration and time in (time out fills
the duration); Ctrl/⌘-S or _Save_ in the bar at the bottom. Missing depth or duration is marked
on the field, nothing is sent. Water temperature, surface interval and trip fill themselves and
say so. A new site is made from the site picker's _+ New site_ (name and a tap on the map), a
trip from _+ New trip_, a buddy with _Add person_. Photos picked before the first save upload
right after it. One file appears under `dives/` and one commit lands in the data repo.

**Sites, people, trips, regions.** Lists under `/admin/sites`, `/admin/people`,
`/admin/trips`, `/admin/regions`; each record has its own editor page. A person can be deleted
once no dive names them; a trip editor creates or removes the override file
(`trips/<slug>.md`) over the trip derived from the dive dates. A person's file is
`first_last.md`; the public URL uses only the first name (or alias), never the surname.

**Draw a map.** Site editor → _Maps_ tab (`/admin/sites/<id>/maps`), or _Create & draw a map_
when creating the site. _Start from OpenStreetMap_ gives a starter site map to correct;
nothing is stored until _Save map_. Stick maps take survey shots (distance / bearing / depth); site maps
take shorelines, depth contours, dive paths and objects. Trace over a reference map or an
uploaded map, or over the locator map itself — the underlay is never published. The _shown
first_ radio on this page is the only place the map shown first is set.

**Mark what a dive did on a map.** In the dive editor, _On the map_ (or _Mark route_ in the
owner bar of the dive page) picks one of the site's drawn maps. Click the stations you reached
in the order you swam them: the line in between fills in along the shortest way, so a few
clicks cover a whole dive, and clicking the entrance again brings the route back the same way
(a leg swum twice counts twice and gets an arrow each way). _Back_ takes the last click away,
_Turned here_ sets the turn point at the route's end, and note pins carry short remarks. On a
site map (lake, wreck) the route is a free track instead: click along the way you swam, objects
included. No drawn map yet? _Draw a map ↗_ opens the map editor in a new tab and _↻ Refresh
maps_ picks it up without leaving the form. The dive page draws the way in red and the way out
green, dashed green over red where both used the same line, with direction arrows; the site page
overlays every logged route on the map, with a chip per dive to show one at a time.

**Edit files by hand.** Edit in your checkout, commit, push; then _pull_ in the admin bar (or
`make data-pull`). The store reloads in under a second. A file that fails validation is reported in
the admin bar as a file error and skipped; the rest keeps serving.

**Who sees what.** Signed in, every public page shows the owner view: surnames and e-mails,
transcription notes, logbook scans, reference maps, provenance. Signed out, none of that leaves the
server, and responses carry `Cache-Control: public`. Anything with `public: false` in a `media:`
list or under `maps/reference/` is refused on the public paths.

## Backups and restore

The data repo _is_ the backup: `git log dives/00457.md` is the history of a dive, and
`git checkout <sha> -- dives/00457.md` restores it. Pushes happen after every admin write; the admin
bar shows `unpushed` when the remote is unreachable and `conflict` when a rebase failed — resolve
that in the checkout and _pull_.

Media: not in git, so not covered by the data repo; in prod it is a directory on the server's
persistent volume (the dev site mounts the same store read-only), in dev just a directory. Keep
your local `MEDIA_DIR` as the copy you sync up from, or back the server directory up separately.

## Running it

```fish
make run                              # backend + Mailpit in Docker, SvelteKit on :5373
make data-status                      # git status of the data checkout
make ci                               # lint, format, svelte-check, vitest + coverage, build
```

### Five checkouts

This repository is the personal site's wiring only. The dive log itself is two packages in the
divelog monorepo, the blog's code is the blog repository, and the content is two git
repositories: the personal one (log and posts) and the sites commons. All five are sibling
checkouts:

| Checkout                     | What                                                                            |
| ---------------------------- | ------------------------------------------------------------------------------- |
| `website-bakhuis-svelte`     | this site: home, blog, contact, the personal config of the log                  |
| `../divelog`                 | monorepo: `packages/kit` (`@divelog/kit`), `packages/server` (`divelog-server`) |
| `../website-bakhuis-content` | the log (`DATA_REPO`, mounted at `/data/repo`) and the posts (`CONTENT_DIR`)    |
| `../divelog-sites`           | the sites commons (`COMMONS_REPO`), mounted read-only at `/data/commons`        |
| `../blog`                    | `packages/kit` (`@blog/kit`): blog pages, feed, markdown pipeline; no server    |

The site installs both kits from GitHub (below), so the `../divelog` and `../blog` checkouts
are for working on the kits; `../divelog` also serves the dev backend and the `divelog` CLI.

**The kit** is a git dependency on the public monorepo, pinned by tag:
`"@divelog/kit": "github:dennisbakhuis/divelog#v<version>&path:packages/kit"` in `package.json`.
pnpm fetches that subdirectory and runs the kit's `prepare` script (`svelte-kit sync &&
svelte-package`), which builds `dist/`; `pnpm-workspace.yaml` allows that script under
`allowBuilds`, for exactly the commit of the release. The lockfile pins the tag's commit, so `--frozen-lockfile` installs
the same code everywhere. The site sets everything personal in `src/lib/divelog-config.ts`
(names, URL, title suffix, page copy, the home tile's text); the kit's defaults are neutral.

**The blog kit** works the same way:
`"@blog/kit": "github:dennisbakhuis/blog#v<version>&path:packages/kit"`. `src/lib/blog.ts` globs
the posts from `$content/{blog,til}` and hands them to `createBlog`, `src/lib/blog-config.ts` holds the personal config (names, URL, copy, kinds),
and `vite.config.ts` passes the `[[dive:…]]` / `[[site:…]]` resolvers (`src/lib/crosslinks.ts`) to `blogMarkdown`.
The `blog/`, `feed.xml` and `til/` routes are a few lines each around the kit's helpers.

**Updating the kits**: tag a release in the kit's repository, bump the tag in `package.json`
(`#v0.4.0` → `#v0.5.0`), run `pnpm install`, which stops and names the new commit, put that key
under `allowBuilds` in `pnpm-workspace.yaml`, run it again and commit the three files. pnpm
refuses a package version that is less than a day old: hacked releases are mostly found by then. Builds need network access to GitHub for the install, and git in the image
that installs (the Dockerfile's builder stage has it).

**The posts** are compiled into the frontend at build time from `CONTENT_DIR` (default
`../website-bakhuis-content/posts`, relative to this repository; a shell variable, not `.env`).
`content.config.js` resolves it, and `vite.config.ts` maps `$content` to it and
lets the dev server serve and watch that directory, nothing else of the content repo.
`pnpm dev`, `pnpm build`, `pnpm test` and `pnpm check` stop with `No blog content in …` when
`blog/` or `til/` is missing or holds no posts; only lint runs without it. A post ships with the next build of this site:
push it in the content repo, then deploy here as usual (on `dev` that needs a new commit here,
the image tag being this repo's sha). The image gets the posts as a named build context,
`docker build --build-context content=../website-bakhuis-content/posts .` (`make docker-build`),
copied to `/content`; without it the Dockerfile's empty `content` stage stands in and the build
fails with the same message.

In GitHub Actions, `ci.yml` and `docker-publish.yml` check out `posts/` of
`dennisbakhuis/website-bakhuis-content` (repo variable `CONTENT_REPO` overrides the name) into
`website-bakhuis-content/` in the workspace, ignored by git, Prettier, ESLint and Docker; `ci.yml`
points `CONTENT_DIR` there, `docker-publish.yml` passes it as the `content` context. Both need the
repository secret **`CONTENT_DEPLOY_KEY`**: the private half of a read-only deploy key on the
content repository (its Settings → Deploy keys, _Allow write access_ off). Add the private key
under this repo's Settings → Secrets and variables → Actions; it does not expire, and it opens
that one repository only. Without it both workflows fail at _Checkout content (posts)_.

**The server** is the `divelog-server` package. In dev, `docker-compose.yml` builds its `dev`
image from `${DIVELOG_SERVER_DIR:-../divelog/packages/server}` and mounts that source for
`--reload`; recreate after pulling the monorepo: `docker compose up -d --build backend`. The
package's defaults are generic, so compose sets this site's `SITE_NAME`, `OWNER_NAME`,
`OWNER_EMAIL`, `HOME_COUNTRIES`, mail templates, `SESSION_COOKIE_NAME`, sender, git author and
S3 region explicitly (each overridable from `.env`). Its tests run in the monorepo
(`cd ../divelog; uv run pytest packages/server`). Production runs the published image
`ghcr.io/<owner>/divelog-server:<version>` as its own service next to the site (_Deploy_, below).

**The `divelog` CLI** runs from this repository's uv project (`pyproject.toml`, `uv.lock`),
which installs the server package editable from the monorepo: `uv sync`, then
`uv run divelog …`. The CLI's `push` subcommands talk to `DIVELOG_API` (default
`http://localhost:8000`); for the dev stack, `set -x DIVELOG_API http://127.0.0.1:8300`.

Production mounts a clone of website-bakhuis-content at `DATA_ROOT`, a deploy key at
`GIT_SSH_KEY_PATH`, `STATE_DIR` for sessions, and sets `GIT_ENABLED=true`. Run one uvicorn
worker: the store is in-process.

### Deploy

The server runs four containers from two images, all deployed by one forced-command script
(`/opt/<stack>/deploy.sh <service> <tag>`, in the operator's infrastructure repo):

| Service        | Image                                    | Serves                                      |
| -------------- | ---------------------------------------- | ------------------------------------------- |
| `bakhuis-prod` | `ghcr.io/<owner>/website-bakhuis-svelte` | `dennisbakhuis.nl` (and `www.`, 301)        |
| `bakhuis-dev`  | same                                     | `dev.dennisbakhuis.nl`                      |
| `divelog-prod` | `ghcr.io/<owner>/divelog-server`         | `/api/v1/*` and `/media/*` of the prod site |
| `divelog-dev`  | same                                     | the same paths of the dev site              |

The reverse proxy sends `/api/v1/*` and `/media/*` straight to the matching `divelog-*`
container (same origin for the admin cookie, as the Vite proxy does in dev) and everything else
to the site, which reaches its server over the container network (`BACKEND_URL`).
`divelog-prod` commits and pushes every admin edit to the content repository; `divelog-dev`
runs on its own checkout with `GIT_ENABLED=false`, so edits on the dev site never leave the
server.

`docker-publish.yml` follows the same dev/prod model as the other sites on the server:

- **push to `dev`** builds `website-bakhuis-svelte:dev-<sha7>` (and the rolling `:dev`) and
  deploys `bakhuis-dev dev-<sha7>`;
- **push to `main`** builds `website-bakhuis-svelte:<VERSION>` (and `:latest`) and deploys
  `bakhuis-prod <VERSION>`; the build fails when that version already exists, so every release
  bumps `VERSION`;
- **workflow_dispatch** with _deploy_service_ and _deploy_tag_ deploys an existing tag without
  building: a re-run, a rollback (`bakhuis-prod 0.1.0`), or a server version
  (`divelog-dev 0.5.0`).

Only immutable tags deploy; the script refuses `latest`, `dev` and the like.

**The server version.** The `divelog-server` image is published by the divelog monorepo when a
`server-v<version>` tag is pushed there (image tag `<version>`). Set the repository variable
`DIVELOG_SERVER_TAG` to that version: every deploy above then first brings the matching
`divelog-dev` / `divelog-prod` to it (a no-op when it already runs). Promotion follows the
site's: change the variable, push to `dev` (dev runs the new server), release to `main` (prod
does). To move one environment on its own, dispatch with _deploy_service_ `divelog-dev` or
`divelog-prod` and the version as _deploy_tag_, or pass _divelog_server_tag_ with a site deploy.
Upgrade the server and the site together when the server's `api` major changes (the kit refuses
a different major), and run `divelog validate` on the log first.

The workflow needs these settings under Settings → Secrets and variables → Actions; the deploy
job stops at _Check deploy settings_ when a variable is empty.

| Name                 | Kind     | What it holds                                                                      |
| -------------------- | -------- | ---------------------------------------------------------------------------------- |
| `DEPLOY_HOST`        | variable | the server's NetBird FQDN                                                          |
| `DEPLOY_USER`        | variable | the SSH user on the server whose `authorized_keys` holds the forced-command key    |
| `DIVELOG_SERVER_TAG` | variable | optional: the `divelog-server` version to run (unset: deploys leave it alone)      |
| `CONTENT_REPO`       | variable | optional: the content repository (default `dennisbakhuis/website-bakhuis-content`) |
| `NETBIRD_SETUP_KEY`  | secret   | a reusable NetBird setup key with _Ephemeral peers_ enabled                        |
| `DEPLOY_SSH_KEY`     | secret   | the private half of the forced-command deploy key                                  |
| `CONTENT_DEPLOY_KEY` | secret   | the private half of the content repository's read-only deploy key (above)          |

The running containers read the site's own addresses from their environment, and the code has
no fallback for them; the operator sets them in the server's environment file per environment
(one file serves both containers of an environment):

| Variable          | What it holds                                                   |
| ----------------- | --------------------------------------------------------------- |
| `SMTP_FROM_EMAIL` | the sender of contact-form mail; required for the form          |
| `SMTP_TO_EMAIL`   | the mailbox the contact form delivers to; required for the form |

The backend's `OWNER_EMAIL` (the only address that can log in), `BACKEND_SMTP_FROM` (the sender
of magic links) and the git committer identity of its commits are set the same way;
`.env.example` and `docker-compose.yml` carry `example.org` placeholders only. The server side
(compose file, environment templates, data checkouts, the content repository's read-write
deploy key) is documented in the infrastructure repo.

**Behind the proxy.** `ADDRESS_HEADER=x-forwarded-for` and `XFF_DEPTH=1` (adapter-node) must
be set for both site containers, and the proxy must write that header: the limits of the contact
form and of the bot check count by visitor address (an IPv6 address by its /64). The form also
sends at most 20 mails an hour in all, at most 10 tries an hour from one address. With `SMTP_USERNAME` set, mail goes only over TLS unless
the mail server is local.

**Workflows.** Actions are pinned by commit, with the release in a comment; raise a pin with
`gh api repos/<owner>/<action>/commits/<tag> --jq .sha`. The NetBird release the deploy job
installs is pinned by version and SHA-256 in `docker-publish.yml`.

**Environment variables.** `src/env.ts` declares every variable the site reads; SvelteKit
reads them when the server starts, so one image serves both environments. A new variable needs
an entry there before the code can import it. `ORIGIN` belongs to adapter-node, not to the
site: without it the origin is `https://` plus the `Host` header, which is what a TLS-terminating
reverse proxy needs.

**Base images and trust stores.** The `Dockerfile` pins `node:<version>-slim` by digest in both
stages and installs Debian's `ca-certificates` in both, so a CA distrust (such as the eMudhra
intermediate compromise of October 2026, fixed in Node 26.12.1 and `ca-certificates`
20250419+deb13u1) reaches the site only through a new pin and a rebuild. Node's outbound TLS
(nodemailer SMTP, the Umami API, Cap) uses Node's bundled root store; curl and git use Debian's.
To upgrade, take the index digest from `docker buildx imagetools inspect node:<version>-slim`
(it must list manifests: a freshly pushed tag can be an empty index for a few hours), update
both `FROM` lines and, for a new floor, `engines.node` (`.nvmrc` holds the major only), then build
and probe the image:

```sh
make docker-build
docker run --rm bakhuis-frontend:latest node -e "fetch('https://dv-g3b-emudhra.we-have-a-problem.com').then(r=>{console.log('TRUSTED',r.status);process.exit(2)},e=>{console.log('refused:',e.cause?.code||e.message);process.exit(0)})"
docker run --rm bakhuis-frontend:latest sh -c 'node --version; dpkg -s ca-certificates | grep Version'
```

The probe must print `refused:` with a certificate error (`CERT_REVOKED`,
`UNABLE_TO_GET_ISSUER_CERT_LOCALLY`) and exit 0; repeat it with
`dv-g3b-aaa-emudhra.we-have-a-problem.com`. The probe hosts are slow at times: a timeout
(`UND_ERR_CONNECT_TIMEOUT`) proves nothing, so run it again.

### The commons

The log layers on the shared site commons (`../divelog-sites`): every site resolves to the origin
`log`, `commons` (with an optional overlay in `sites/<id>.md`) or `fork`
(`forked_from: commons@<revision>`). The format is in
[FORMAT.md](../../divelog/docs/FORMAT.md), the admin side (origin badges, stale chips, _Fork to
edit_, _Mark as reviewed_, _pull commons_) in [KIT.md](../../divelog/docs/KIT.md), and proposing
and adopting sites in [CONTRIBUTING.md](../../divelog/docs/CONTRIBUTING.md). Commons photos are
served from `/media/commons/…`, their WebP variants rendered once into `STATE_DIR/variants/`.

In dev, `docker-compose.yml` mounts `${COMMONS_REPO:-../divelog-sites}` read-only at
`/data/commons` and sets `COMMONS_ROOT=/data/commons`, next to `website-bakhuis-content` at
`/data/repo`. `COMMONS_GIT_ENABLED` stays `false` in dev, so the CLI does the pull. The log's `divelog.yaml`
names the commons (`path: ../divelog-sites`) and pins the commit it was validated against
(`ref`); outside compose the CLI finds the commons through that manifest. After changing
`COMMONS_REPO`, recreate the backend: `docker compose up -d --force-recreate backend`.

### Day to day with the commons

All commands run from this repository with the sibling checkouts `../website-bakhuis-content`
and `../divelog-sites`. For the CLI's `push` subcommands against the dev stack, set
`DIVELOG_API` first (above).

```fish
uv run divelog commons pull --log ../website-bakhuis-content --author "Dennis Bakhuis"   # pull, pin, list stale sites
uv run divelog sites status ../website-bakhuis-content   # origin, revision and pin; ends with "… 0 stale"
uv run divelog validate --kind log ../website-bakhuis-content
uv run divelog sites propose <site-id> --commons ../divelog-sites --log ../website-bakhuis-content --dry-run
uv run divelog sites adopt <site-id> --log ../website-bakhuis-content   # or --all, once the PR is merged and pulled
```

The backend picks up a new pin by itself; otherwise `make data-pull` or _pull_ reloads it. Review
a stale site in its editor (_Mark as reviewed against revision N_), or
`curl -b <cookies> -X POST http://localhost:8300/api/v1/admin/sites/<id>/pin`; in dev, commit
the rewritten `base_revision` in the data checkout yourself (`GIT_ENABLED=false`). Without
`--dry-run`, `propose` writes a branch `propose/<site-id>` in `../divelog-sites`: push it to your
fork of the commons and open a PR.

To change the commons itself (in `../divelog-sites`): edit, raise `revision` by one with a
changelog entry, then

```fish
uv run divelog validate --kind sites --base HEAD ../divelog-sites   # 0 errors; warnings are for the reviewer
uv run divelog maps changed --base HEAD --root ../divelog-sites
```

commit with `git commit -s`, and pull into the log as above.

## The CLI

The site tooling is the `divelog` CLI of the server package (`uv run divelog --help`):

- `divelog media upload` — push scans and site images into the media store and record them.
- `divelog media fetch` — free Wikimedia Commons photos per site.
- `divelog tiles` — cut the basemap tiles behind every site's locator map (below; `make tiles`).
- `divelog stickmap` — turn a scanned cave map into a drawn stick map (below).
- `divelog sitemap-osm` — starter site map from OpenStreetMap, check, render, merge, recentre, push (below).
- `divelog sites access` — add access points to sites; `divelog import shearwater-pnf` — decode
  Shearwater Cloud profiles.

## Locator maps

Every placed site shows an interactive map (MapLibre) drawn from self-hosted vector tiles, so no
visitor request leaves the site. The tiles are PMTiles archives cut from the daily Protomaps
planet build, one per cluster of sites, plus a single planet archive (`world.pmtiles`, z0–7,
~190 MB) behind the globe on `/dive`, and the fonts and sprites the style needs; they live in the
media store under `tiles/` and are served at `/media/tiles/` with byte-range requests.

```fish
brew install pmtiles
make tiles                            # rebuild changed clusters into $MEDIA_DIR/tiles
make tiles-upload                     # same, then push tiles/ to the S3 bucket (S3 setups only)
```

With the local media store in prod, `make tiles` is followed by syncing `$MEDIA_DIR/tiles/` up to
the server's media directory (the infrastructure repo's runbook has the command).

Run it after adding a site outside every existing cluster (the site page falls back to the SVG
globe until its archive exists; `/dive` shows the static SVG map until `world.pmtiles` is there).
Pass `--build YYYYMMDD` when the latest-build probe fails. Data © OpenStreetMap contributors
(ODbL), credited on every map.

## Cave stick maps from scanned maps

A cave site's drawn map is traced from a survey or line map (the cave-ha.com "cave lines"
maps, a QRSS survey, a hand sketch) with `divelog stickmap`. The trace file records
every station, T, jump and line end in _image pixels_, plus the scale bar and the entrance;
the tool converts that into the site-map JSON (metres, entrance at the origin, north up) and
draws it back over the source so a misplaced point is obvious.

```fish
set tool uv run divelog stickmap
$tool grid map.webp grid.png --zoom 2            # labelled pixel grid to read coordinates off
$tool grid map.webp detail.png --crop 560,180,660,260 --zoom 4
$tool build trace.json map.json                  # warns about loose nodes, odd Ts and ends
$tool overlay trace.json overlay.png --zoom 2    # check the fit, fix the trace, repeat
$tool push trace.json --cookies cj.txt           # save via the admin API, set default_map
```

Conventions: underlined numbers on a cave-ha map are depths, numbers at line ends are
penetration from the entrance (kept as the end node's label); a square dot is where a
permanent line ends, a gap between lines is a jump (nodes on both sides, edge style `jump`).
The map's `notes` credit the source map; the scan itself stays private in `maps/reference`.

## Open-water site maps from OpenStreetMap

A lake, shore or wreck site starts from what OpenStreetMap knows: `fetch` writes `osm.json` and a
starter `map.json` (shoreline, piers, buoys, wrecks, slipways, in metres around the site's
coordinates); the objects, entries, depths and routes are then added by hand or traced from the
site's own dive map with `divelog stickmap` and merged in.

```fish
set tool uv run divelog sitemap-osm
$tool fetch nld-bussloo --out work/nld-bussloo --radius 500   # starter map + raw OSM extract (cached)
$tool check work/nld-bussloo/map.json                          # schema + loose ends
$tool render work/nld-bussloo/map.json work/bussloo.png        # look at it
$tool merge map.json traced.json out.json                      # add traced content
$tool recentre out.json out2.json                              # origin into the drawing when the site point is off
$tool push out2.json --site nld-bussloo --cookies cj.txt       # save, set default_map (--map-id to replace)
```

The work files behind every map drawn in September 2026 (traces, scripts, source images, the
list of data problems found) are in the data repo under `maps/traces/`.
