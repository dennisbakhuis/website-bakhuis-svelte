---
name: dennisbakhuis.nl
description: A nautical chart of a personal site, white chart paper at the surface and bathymetric blues where the dive log lives.
colors:
  chart-paper: '#f8fbfc'
  chart-paper-white: '#ffffff'
  shoal-tint: '#ebf3f8'
  shoal-tint-2: '#d8e9f2'
  shoal-tint-3: '#c2deee'
  chart-ink: '#0d2233'
  chart-ink-muted: '#3b5466'
  chart-ink-faint: '#536b7c'
  paper-rule: '#d2e1ea'
  paper-rule-strong: '#a9c0ce'
  paper-control-edge: '#71889a'
  chart-blue: '#0a5e8c'
  chart-blue-deep: '#074a6f'
  chart-blue-wash: '#dbeef8'
  chart-magenta: '#b8156f'
  chart-magenta-ink: '#8a0f53'
  chart-magenta-wash: '#fbe3ef'
  paper-success: '#1b7343'
  paper-error: '#b3261e'
  paper-error-wash: '#fbe5e3'
  paper-selection: '#bfe0f2'
  deep-band: '#13415e'
  deep-band-elevated: '#185074'
  mid-band: '#1c6089'
  shallow-band: '#2170a0'
  depth-ink: '#f5fafd'
  depth-ink-muted: '#e2eff6'
  depth-ink-faint: '#c9dfec'
  depth-rule: '#28698f'
  depth-rule-strong: '#5590b6'
  depth-control-edge: '#9cc0d8'
  sounding-blue: '#d4f2fd'
  sounding-blue-bright: '#e0f5fd'
  sounding-blue-wash: '#1a5880'
  buoy-pink: '#ff8ccb'
  buoy-pink-ink: '#ffeaf5'
  buoy-pink-wash: '#4f2d57'
  buoy-pink-ring: '#ffc6e5'
  depth-success: '#a6efc4'
  depth-error: '#ffcdc8'
  depth-error-wash: '#5c2f45'
  depth-button-ink: '#0b2c42'
typography:
  display:
    fontFamily: 'Archivo Variable, Archivo, -apple-system, sans-serif'
    fontSize: 'clamp(50px, 8.6vw, 124px)'
    fontWeight: 700
    lineHeight: 0.92
    letterSpacing: '-0.03em'
    fontVariation: "'wdth' 118"
  headline:
    fontFamily: 'Archivo Variable, Archivo, -apple-system, sans-serif'
    fontSize: 'clamp(36px, 4.6vw, 56px)'
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: '-0.025em'
    fontVariation: "'wdth' 115"
  section:
    fontFamily: 'Archivo Variable, Archivo, -apple-system, sans-serif'
    fontSize: 'clamp(28px, 2.4vw + 16px, 40px)'
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: '-0.02em'
    fontVariation: "'wdth' 115"
  title:
    fontFamily: 'Archivo Variable, Archivo, -apple-system, sans-serif'
    fontSize: 'clamp(22px, 1.6vw + 16px, 28px)'
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: '-0.01em'
    fontVariation: "'wdth' 105"
  lede:
    fontFamily: 'Inter Variable, -apple-system, sans-serif'
    fontSize: 'clamp(19px, 2.1vw, 24px)'
    fontWeight: 400
    lineHeight: 1.4
  body:
    fontFamily: 'Inter Variable, -apple-system, sans-serif'
    fontSize: '17px'
    fontWeight: 400
    lineHeight: 1.65
  small:
    fontFamily: 'Inter Variable, -apple-system, sans-serif'
    fontSize: '15px'
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: 'Inter Variable, -apple-system, sans-serif'
    fontSize: '13px'
    fontWeight: 500
    lineHeight: 1.4
  micro:
    fontFamily: 'Inter Variable, -apple-system, sans-serif'
    fontSize: '12px'
    fontWeight: 400
    lineHeight: 1.3
  sounding:
    fontFamily: 'Archivo Variable, Archivo, -apple-system, sans-serif'
    fontWeight: 500
    fontFeature: "'tnum' 1, 'lnum' 1"
    fontVariation: "'wdth' 92"
  code:
    fontFamily: 'JetBrains Mono Variable, ui-monospace, monospace'
    fontSize: '0.9em'
    fontWeight: 400
    lineHeight: 1.6
rounded:
  sm: '2px'
  md: '2px'
  lg: '2px'
spacing:
  page-x: 'clamp(16px, 4vw, 32px)'
  section: 'clamp(64px, 9vw, 120px)'
  header: '68px'
  container: '1160px'
  container-narrow: '720px'
  graticule: '160px'
components:
  button-primary:
    backgroundColor: '{colors.chart-blue}'
    textColor: '{colors.chart-paper-white}'
    rounded: '{rounded.md}'
    padding: '0 20px'
    height: '44px'
  button-primary-hover:
    backgroundColor: '{colors.chart-blue-deep}'
  button-primary-depth:
    backgroundColor: '{colors.sounding-blue}'
    textColor: '{colors.depth-button-ink}'
    rounded: '{rounded.md}'
    padding: '0 20px'
    height: '44px'
  button-primary-depth-hover:
    backgroundColor: '{colors.chart-paper-white}'
  button-secondary:
    backgroundColor: 'transparent'
    textColor: '{colors.chart-ink}'
    rounded: '{rounded.md}'
    padding: '0 20px'
    height: '44px'
  card:
    backgroundColor: '{colors.shoal-tint}'
    rounded: '{rounded.md}'
    padding: '22px 24px'
  input:
    backgroundColor: '{colors.chart-paper-white}'
    textColor: '{colors.chart-ink}'
    rounded: '{rounded.sm}'
    height: '44px'
  nav-link-current:
    textColor: '{colors.chart-ink}'
---

# Design System: dennisbakhuis.nl

## Overview

**Creative North Star: "The Sea Chart"**

The site is printed like a nautical chart. At the surface it is white chart paper with dark ink: the front page, the blog, the TIL notes, contact and privacy. Where the dive log lives the paper turns into bathymetric tints, bands of ever deeper blue with the depths printed in them. The front page is the chart's cross-section: it starts on paper, descends through the bands to Dennis's own maximum depth and comes back up to the surface for contact. Depth means something: reading and contact live at the surface, the log lives at depth.

Two inks do all the talking. Chart blue is everything you can press and the line on a drawn map. Chart magenta is "you are here" and nothing else: the current nav item, the gauge needle, the current year, the entry point on a map, the focus ring. Amber is retired. Water names, depths and numbers are set in Archivo italic at a narrow width, the way an Admiralty chart sets water features in italic and land in roman. The data is the decoration; graticules, contours and soundings stay on the home page and the log, never on reading pages.

This replaces the dark developer portfolio (navy with one cyan accent, mono caps kickers, two-tone headlines, pills everywhere). None of those come back.

**Key Characteristics:**

- Two zones, SURFACE (light) and DEPTH (blue), switched with `data-zone`; never a third.
- Chart blue for action, chart magenta for "you are here", one job each.
- Archivo variable for display at wide widths (wdth 105–118), Archivo italic narrow (wdth 92) for every number and water name, Inter for reading, JetBrains Mono only inside code.
- Chart paper materials: 2 px radii, 1.5 px ink rules, hairlines, no shadows.
- Static depth bands with hard contour edges; ink switches in one step, never interpolated.

## Colors

A white chart and its bathymetric tints: cool paper, four equal-L* blue bands, one blue ink for action and one magenta for position.

The zone is set as `data-zone="surface|depth"` on `<html>` (by `hooks.server.ts` for the first paint, by the root layout on client navigation; see `src/lib/zone.ts`). `:root` equals SURFACE, so any page or embed without a zone still works. Any element may carry `data-zone` to switch a block to the other zone, because each zone defines the complete `--color-*` set. SURFACE: `/`, `/blog/**`, `/til/**`, `/cv`, `/contact`, `/privacy`, every error page. DEPTH: `/dive/**`, `/admin/**`.

### Primary

- **Chart Blue** (#0a5e8c surface, `--color-accent`, `--color-link`, `--color-button-bg`): every link, button and pressable control at the surface; the line of a drawn map. Hover deepens to **Chart Blue Deep** (#074a6f).
- **Sounding Blue** (#d4f2fd depth, same tokens in the depth zone): the depth zone's form of the same job. Buttons fill with it and carry **Depth Button Ink** (#0b2c42); hover goes to white.

### Secondary

- **Chart Magenta** (#b8156f surface) / **Buoy Pink** (#ff8ccb depth), `--color-accent2`: the graphic form of "you are here": the current nav underline, gauge needle, current-year bar, map entry point, records. ≥4.5:1 on `bg`, ≥3:1 on `bg-elevated` and `surface`; never on `surface-2`.
- **Magenta Ink** (#8a0f53 surface) / **Buoy Pink Ink** (#ffeaf5 depth), `--color-accent2-ink`: text in the second accent. ≥4.5:1 on every ground including `surface-2`.
- **Magenta Wash** (#fbe3ef / #4f2d57), `--color-accent2-soft`: the fill behind a marked item.
- Focus ring: Chart Magenta at the surface, **Buoy Pink Ring** (#ffc6e5) at depth (`--color-focus-ring`).

### Neutral

SURFACE: **Chart Paper** (#f8fbfc, bg) · **Paper White** (#ffffff, bg-elevated: inputs, the raised sheet) · **Shoal Tint** (#ebf3f8, surface: cards, footer) · **Shoal Tint 2** (#d8e9f2, surface-2: hover, selected) · **Chart Ink** (#0d2233, text) · **Ink Muted** (#3b5466) · **Ink Faint** (#536b7c) · rules #d2e1ea / #a9c0ce · control edge #71889a.

DEPTH: **Deep Band** (#13415e, bg) · **Deep Band Elevated** (#185074) · **Mid Band** (#1c6089, surface) · **Shallow Band** (#2170a0, surface-2) · **Depth Ink** (#f5fafd, text) · muted #e2eff6 · faint #c9dfec · rules #28698f / #5590b6 · control edge #9cc0d8. The four depth grounds step 6.3–6.4 L* each (25.9 / 32.2 / 38.6 / 44.9).

Status: success #1b7343 / #a6efc4, error and danger #b3261e / #ffcdc8 (with `-fg` and `-soft` partners), info = the action blue. Code blocks sit on a dark ink panel (`--color-code-bg` #0d2233 / #0b2c42) while the highlighter is Shiki's `css-variables` theme, coloured by the `--blog-code-*` tokens (`blog.css` in the blog kit).

### Named Rules

**The One Job Rule.** Blue is for what you can press, magenta is for where you are. A magenta link, a blue "current" marker or a magenta keyword in code is a bug.

**The Ink Form Rule.** Text in the second accent always uses `accent2-ink`; `accent2` itself is for strokes, fills and marks.

**The Surface-2 Rule.** `surface-2` is the raised, selected or hover step. It carries `text`, `text-muted`, `link` and `accent2-ink` only; `text-faint`, `accent2`, `error` and tag colours stay off it.

### Contrast (WCAG 2.x, computed)

Every pair below was computed from the token values with WCAG 2.x relative luminance; all pass. Re-check any new pair before it ships.

| Foreground       | Background     | Need  | Surface | Depth |
| ---------------- | -------------- | ----- | ------- | ----- |
| `text`           | `bg`           | 4.5:1 | 15.61   | 10.27 |
| `text`           | `bg-elevated`  | 4.5:1 | 16.23   | 8.19  |
| `text`           | `surface`      | 4.5:1 | 14.46   | 6.48  |
| `text`           | `surface-2`    | 4.5:1 | 13.03   | 5.14  |
| `text-muted`     | `bg`           | 4.5:1 | 7.63    | 9.21  |
| `text-muted`     | `bg-elevated`  | 4.5:1 | 7.94    | 7.35  |
| `text-muted`     | `surface`      | 4.5:1 | 7.07    | 5.81  |
| `text-muted`     | `surface-2`    | 4.5:1 | 6.37    | 4.60  |
| `text-faint`     | `bg`           | 4.5:1 | 5.37    | 7.84  |
| `text-faint`     | `bg-elevated`  | 4.5:1 | 5.58    | 6.25  |
| `text-faint`     | `surface`      | 4.5:1 | 4.97    | 4.95  |
| `link`           | `bg`           | 4.5:1 | 6.75    | 9.21  |
| `link`           | `bg-elevated`  | 4.5:1 | 7.02    | 7.35  |
| `link`           | `surface`      | 4.5:1 | 6.25    | 5.81  |
| `link`           | `surface-2`    | 4.5:1 | 5.63    | 4.61  |
| `link-hover`     | `bg`           | 4.5:1 | 9.11    | 10.79 |
| `link-hover`     | `bg-elevated`  | 4.5:1 | 9.47    | 8.61  |
| `link-hover`     | `surface`      | 4.5:1 | 8.43    | 6.81  |
| `link-hover`     | `surface-2`    | 4.5:1 | 7.60    | 5.40  |
| `accent`         | `bg`           | 4.5:1 | 6.75    | 9.21  |
| `accent`         | `bg-elevated`  | 4.5:1 | 7.02    | 7.35  |
| `accent`         | `surface`      | 4.5:1 | 6.25    | 5.81  |
| `accent-strong`  | `bg`           | 4.5:1 | 9.11    | 9.59  |
| `accent-strong`  | `bg-elevated`  | 4.5:1 | 9.47    | 7.65  |
| `accent-strong`  | `surface`      | 4.5:1 | 8.43    | 6.05  |
| `accent2-ink`    | `bg`           | 4.5:1 | 8.88    | 9.43  |
| `accent2-ink`    | `bg-elevated`  | 4.5:1 | 9.24    | 7.52  |
| `accent2-ink`    | `surface`      | 4.5:1 | 8.23    | 5.95  |
| `accent2-ink`    | `surface-2`    | 4.5:1 | 7.41    | 4.71  |
| `accent2`        | `bg`           | 4.5:1 | 5.98    | 5.07  |
| `accent2`        | `bg-elevated`  | 3.0:1 | 6.22    | 4.05  |
| `accent2`        | `surface`      | 3.0:1 | 5.54    | 3.20  |
| `success`        | `bg`           | 4.5:1 | 5.64    | 8.10  |
| `success`        | `bg-elevated`  | 4.5:1 | 5.87    | 6.47  |
| `success`        | `surface`      | 4.5:1 | 5.23    | 5.11  |
| `error`          | `bg`           | 4.5:1 | 6.29    | 7.62  |
| `error`          | `bg-elevated`  | 4.5:1 | 6.54    | 6.08  |
| `error`          | `surface`      | 4.5:1 | 5.82    | 4.81  |
| `text`           | `accent-soft`  | 4.5:1 | 13.60   | 7.26  |
| `text`           | `accent2-soft` | 4.5:1 | 13.40   | 10.82 |
| `text`           | `danger-soft`  | 4.5:1 | 13.46   | 10.26 |
| `accent2-ink`    | `accent2-soft` | 4.5:1 | 7.62    | 9.94  |
| `danger`         | `danger-soft`  | 4.5:1 | 5.42    | 7.61  |
| `link`           | `accent-soft`  | 4.5:1 | 5.88    | 6.51  |
| `button-text`    | `button-bg`    | 4.5:1 | 7.02    | 12.33 |
| `button-text`    | `button-hover` | 4.5:1 | 9.47    | 14.45 |
| `danger-fg`      | `danger`       | 4.5:1 | 6.54    | 10.20 |
| `success-fg`     | `success`      | 4.5:1 | 5.87    | 10.85 |
| `info-fg`        | `info`         | 4.5:1 | 7.02    | 12.33 |
| `selection-text` | `selection-bg` | 4.5:1 | 11.72   | 12.33 |
| `code-text`      | `code-bg`      | 4.5:1 | 15.44   | 13.75 |
| `border-control` | `bg`           | 3.0:1 | 3.55    | 5.63  |
| `border-control` | `bg-elevated`  | 3.0:1 | 3.69    | 4.49  |
| `border-control` | `surface`      | 3.0:1 | 3.29    | 3.55  |
| `focus-ring`     | `bg`           | 3.0:1 | 5.98    | 7.43  |
| `focus-ring`     | `bg-elevated`  | 3.0:1 | 6.22    | 5.93  |
| `focus-ring`     | `surface`      | 3.0:1 | 5.54    | 4.69  |
| `focus-ring`     | `surface-2`    | 3.0:1 | 5.00    | 3.72  |

Dive tag colours (`--tag-*`, read by the kit as `--dl-tag-*`) are categorical marks: dots, bars, globe fills. Each zone has its own set; the depth set is the one that matters (tags live in the log). Minimum pairwise OKLab distance is 0.066 at depth (mine/training) and 0.051 at the surface (mine/training).

| Tag      | Surface   | on bg / elevated / surface / surface-2 | Depth     | on bg / elevated / surface |
| -------- | --------- | -------------------------------------- | --------- | -------------------------- |
| cave     | `#965802` | 5.47 / 5.69 / 5.07 / 4.56              | `#edb161` | 5.69 / 4.54 / 3.59         |
| cavern   | `#7b3b1b` | 8.13 / 8.46 / 7.53 / 6.79              | `#fed4b9` | 7.88 / 6.29 / 4.97         |
| mine     | `#615032` | 7.47 / 7.77 / 6.92 / 6.24              | `#c8c29d` | 5.99 / 4.78 / 3.78         |
| dpv      | `#7847a6` | 6.21 / 6.46 / 5.76 / 5.19              | `#d4afff` | 5.85 / 4.66 / 3.69         |
| wreck    | `#b33736` | 5.74 / 5.97 / 5.32 / 4.79              | `#ffa99d` | 5.87 / 4.68 / 3.70         |
| night    | `#363d8c` | 9.17 / 9.53 / 8.49 / 7.65              | `#bfd0ff` | 7.03 / 5.61 / 4.44         |
| deco     | `#766f01` | 4.99 / 5.19 / 4.63 / 4.17              | `#f4e151` | 8.09 / 6.45 / 5.10         |
| deep     | `#116bb5` | 5.32 / 5.53 / 4.93 / 4.44              | `#75c4fa` | 5.67 / 4.52 / 3.58         |
| drift    | `#195c2e` | 7.73 / 8.04 / 7.16 / 6.45              | `#72d577` | 5.91 / 4.72 / 3.73         |
| boat     | `#065d6d` | 7.23 / 7.52 / 6.70 / 6.03              | `#a3f5fe` | 8.76 / 6.99 / 5.53         |
| training | `#555555` | 7.17 / 7.46 / 6.64 / 5.98              | `#b1c0c8` | 5.78 / 4.61 / 3.65         |
| stage    | `#197959` | 5.15 / 5.36 / 4.77 / 4.30              | `#61d5c0` | 6.06 / 4.83 / 3.82         |

Depth tags as text: fine on `bg` and `bg-elevated`; on `surface` they are marks only (≥3:1), so label text next to a dot stays `text`.

## Typography

**Display Font:** Archivo (Omnibus-Type, OFL), self-hosted as `@fontsource-variable/archivo` (`wdth.css` + `wdth-italic.css`, family `'Archivo Variable'`, width axis 62–125 %, weight 100–900). Wide and heavy for heads; italic and narrow for soundings.
**Body Font:** Inter (`@fontsource-variable/inter`), the reading voice.
**Code Font:** JetBrains Mono (`@fontsource-variable/jetbrains-mono`), inside `code`, `kbd` and `pre` only.

Widths are applied with `font-stretch` and the width tokens: `--display-wdth` 118 %, `--head-wdth` 115 %, `--h3-wdth` 105 %, `--ui-wdth` 108 % (buttons, nav, brand at 112 %), `--sounding-wdth` 92 %.

### Hierarchy

- **Display** (Archivo 700, wdth 118, `--text-display` clamp(50px, 8.6vw, 124px), line-height 0.92, -0.03em, max 9ch): the hero name only.
- **Page head** (Archivo 700, wdth 115, `--text-h1` clamp(36px, 4.6vw, 56px), 1.02, -0.025em): one per page, sentence case.
- **Section head** (Archivo 700, wdth 115, `--text-h2` up to 40px; home section heads use `--text-h1` clamp(36px, 4.6vw, 56px) for the dense content sections (About, Likes, Work) and `--text-section` clamp(40px, 5.4vw, 68px) for the closing Surface interval; the error status uses `--text-status` clamp(64px, 14vw, 112px)): stands alone, no label above it.
- **Title** (Archivo 600, wdth 105, `--text-h3` 22–28px): card and post titles.
- **Lede** (Inter 400, `--text-lede` 19–24px, 1.4): one per page under the head.
- **Body** (Inter 400, `--text-base` 17px, `--leading` 1.65, measure 62–70ch).
- **Small** (Inter, `--text-sm` 15px): secondary text, nav, footer.
- **Label** (Inter 500, `--text-label` 13px): form labels, meta lines, stat captions.
- **Micro** (`--text-micro` 12px): gauge ticks, thumbnail notes. The floor: nothing functional below it.
- **Sounding** (Archivo italic, wdth 92, tabular lining figures, class `.num`): every depth, number, date in data, and every water name (sites, cenotes, lakes).

### Named Rules

**The Italic Water Rule.** Water features and soundings are italic Archivo; land, people and prose are roman. Numbers never wear monospace.

**The One Head Rule.** A heading is one colour, one weight, sentence case. No kicker above it, no second colour inside it.

## Layout

Container 1160px (`--container-max`), reading column 720px (`--container-narrow`), page gutter clamp(16px, 4vw, 32px), section rhythm clamp(64px, 9vw, 120px), fixed header 68px. Surface pages that are charts (home, log index) may carry a faint 160px graticule (`--graticule`) in `border` colour; reading pages never do. Every page works at 390px, the admin included.

## Elevation & Depth

Flat. There are no shadows; depth is told by the band colour, not by lift. Layers separate with tint steps (bg → bg-elevated → surface → surface-2, ≥6 L* apart at depth) and rules.

**Shadow Vocabulary:** `--shadow-sm: none`. `--shadow-md: 0 0 0 1px var(--color-border-strong)`, a hairline ring for floating layers (popovers, toasts, dialogs) only.

### The descent (home)

Static bands painted along the page height, not a scroll-driven colour. Hard contour edges; at each contour the ink switches in one step, where both inks pass 4.5:1 on their own side.

| At                  | Band                              | Token               | Ink                                |
| ------------------- | --------------------------------- | ------------------- | ---------------------------------- |
| 0                   | #f8fbfc                           | `--c-surface-light` | `--c-ink-surface` #0d2233 (15.6:1) |
| .10                 | #ebf3f8                           | `--c-shoal`         | #0d2233 (14.5:1)                   |
| .18                 | #d8e9f2                           | `--c-shoal-2`       | #0d2233 (13.0:1)                   |
| hero third shoal    | #c2deee                           | `--c-shoal-3`       | #0d2233 (11.6:1), muted 5.7:1      |
| contour .20         | #2170a0                           | `--c-shallow`       | `--c-ink-depth` #f5fafd (5.1:1)    |
| .40                 | #1c6089                           | `--c-mid`           | #f5fafd (6.5:1)                    |
| .58                 | #185074                           | `--c-deep`          | #f5fafd (8.2:1)                    |
| .72 (Work, deepest) | #13415e                           | `--c-abyss`         | #f5fafd (10.3:1)                   |
| .80 / .84           | #185074 / #2170a0                 | ascent              | #f5fafd                            |
| contour .86         | #d8e9f2 → .93 #ebf3f8 → 1 #f8fbfc | shoal tints         | back to #0d2233                    |

The bands are a real sequential scale: equal L* steps (6.2–6.8), so "deeper" is measurable. Blocks inside a depth band carry `data-zone="depth"` so their components get depth tokens; blocks on paper use the surface zone.

## Shapes

Chart paper: 2px radii everywhere (`--radius-sm`, `--radius`, `--radius-lg` all 2px), circles only for dots and the gauge needle's pivot. Rules: `--rule-hair` 1px (dividers, card edges), `--rule-ink` 1.5px (chart boxes, the gauge rail, cartouches, buttons' borders), `--rule-mark` 2px (the current-item underline). No pills.

## Components

### Buttons

Plain chart blocks. `.btn` 44px high, 0 20px padding, 2px radius, Archivo 600 at wdth 108, 16px. **Primary** (`.btn-solid`): `button-bg` with `button-text`, hover `button-hover`; one primary style site-wide. **Secondary** (`.btn-ghost`): transparent, `text`, 1.5px `border-control`; hover turns border and label `link`. Focus: 2px `focus-ring` outline, offset 2px. No lift on hover.

### Navigation

Text links, 15px, `text-muted`; hover underlines; the current item is `text` with a 2px `accent2` underline (inset box-shadow). The brand is Archivo 700 at wdth 112, 17px, no mark. On the home page the header follows the descent band: its ink, and over a depth band its whole token set (focus ring, borders, links), switch to the band's zone through `data-header-zone` on `<html>`.

### Cards

Ruled boxes on a tint band, one level only: `surface` fill, 1px `border-strong`, 2px radius, no shadow. Never a card inside a card.

### Tags

Plain italic Archivo text at label size in `text-muted`, separated by middots; a dive tag keeps its colour as a 7px dot. Never pills, never caps, never mono.

### Numbers (cartouche)

Stats sit in a ruled cartouche: one 1.5px `text` border around the group, 1px `border-strong` dividers between cells, values in sounding italic (34–52px), captions at label size. Not tiles, not a hero-metric template.

### Version switch (`/cv`)

Three links in one box with a 1.5px `text` border on `bg-elevated`, 48px high: Business, Both, Academia. The version shown is `text` with a 4px `accent2` bar at the foot, the others are `link`. The PDF button stands next to it at the same height, 12px away. The group sits directly under the name, so it stays in its place when the version changes, and it sticks under the header. Nothing moves on a switch: the other version is simply there, and the entry that was being read stays where it was on the screen.

### One left edge (`/cv`)

The page has a column of 136px for the years and one column for everything that is read. The name, the switch, the line under the name, the section heads, the titles of the entries, the languages and the buttons at the foot all start on the same left edge; only the years (sounding italic) hang left of it, on the line of their title. The ink rule above a section runs over both columns. From 860px down the year column is gone and the years stand under their title.

### Both versions side by side (`/cv?view=both`)

One line of years with the facts of an entry once (title, employer, years) and the two tellings in two equal columns under it, a hairline between them. "For business" and "For academia" stand once, in the sticky bar above the columns; a row does not repeat them for the eye, only for a screen reader. Where a version adds nothing to the title its column stays empty, and a screen reader is told so. From 860px down the two tellings stand under each other, each with its label and a dashed hairline between them. The side projects have their own section in every version. No handle to drag and no gauge: the switch is the only control.

The three questions in the TenneT entry are set in the display face at 20px between hairlines, one step above the body and no more.

### Inputs

`bg-elevated` field, 1px `border-control` (≥3:1), 2px radius, 44px tall; label above at label size; focus ring as everywhere; errors in `error` with the message naming the fix.

### Signature: the depth gauge

A chart border: the alternating black-and-white neatline (1.5px `text` rail on `bg-elevated`, alternating `text` segments) graduated in metres down the right edge, ticks at 10/20/30/40 with 12px sounding labels, a magenta (`accent2`) triangular needle, the readout in sounding italic (20px, unit 13px) with a 12px italic state. It follows a dive profile, not a straight line: descend to the deepest logged depth over the list of work, then ascend through four short rungs (20 m, 10 m, a safety stop at 5 m, 2 m; 32px each, the stop 56px), then "surfaced, 0.0 m" over the line with the surface interval. The rungs only carry the profile, so they stay short. On phones it is a slim rail with the readout above it, no tick labels, and it hides over the contact block.

### Signature: fish, divers and the cave

They stay (Dennis confirmed). They are recoloured to the palette: silhouettes take the ink of the band they swim in (chart ink on paper, depth ink below the contour) at reduced opacity, never a third hue; the cave is a deliberate subject drawn as a chart line in `accent`, not a grey blob. The school keeps off the hero text block. `prefers-reduced-motion` stills every one of them: the school hangs in one frame clear of the text, and the divers do not move. The drifting bubbles are retired (December 2026); nothing else on the front page moves by itself.

### Code

`code-bg` panel with `code-text`, 1px `border`, 2px radius. Highlighting is the Shiki `css-variables` theme reading `--blog-code-*` (set on `.blog`, with a `:root` fallback): foreground `code-text`, keywords and links #8fd3f4, functions #ffffff, parameters #d3e2ec, constants #7fc3ec, strings #a6efc4, comments #9fb7c8, punctuation #c3d4df; every one is at least 4.5:1 on `code-bg`; never `accent2`.

## Do's and Don'ts

### Do:

- **Do** pick the zone by meaning: reading and contact at the surface, the log and the admin at depth.
- **Do** use `accent2` for exactly one thing on a screen: where you are (current nav item, needle, current year, map entry point, record).
- **Do** set every depth, number and water name in Archivo italic at wdth 92 with tabular figures (`.num`).
- **Do** keep headings alone: big sentence-case Archivo, separated from the previous section by space or a depth contour.
- **Do** use 2px radii, 1px hairlines and 1.5px ink rules.
- **Do** keep functional text at 12px or larger, body at 17px.
- **Do** use `border-control` for anything you can type in, tick or press that is not filled.
- **Do** switch ink in one step at a hard band edge.

### Don't:

- **Don't** put a kicker or eyebrow above a heading (mono caps or otherwise).
- **Don't** write two-tone headlines (a second colour or an `<em>` accent inside a head).
- **Don't** render tags, filters or nav items as pills (`border-radius: 999px`).
- **Don't** use monospace for numbers, labels or "technical" flavour; JetBrains Mono is for code.
- **Don't** set anything functional under 12px.
- **Don't** nest cards, and don't build pages from same-size icon-and-text card grids. A list of work is one bigger item and a ruled list.
- **Don't** write a slogan as a heading or a button. Headings on the front page are plain labels at `--text-h2`.
- **Don't** put skill or technology tags on the front page; tags are for dives.
- **Don't** add decoration that moves by itself on the front page. The fish are the only one.
- **Don't** add shadows, glows or halos; no `box-shadow` except the hairline ring.
- **Don't** bring amber back. The website has no warm token, and the divelog kit keeps `--dl-color-warm` only as a deprecated alias of `accent2` for older hosts.
- **Don't** put `text-faint`, `accent2`, `error` or tag colours on `surface-2`.
- **Don't** put graticules, contours or soundings on reading pages.

## Token map

What to reach for. Website tokens live in `src/lib/styles/theme.css`; the kits read the same roles under their own prefix (`--dl-*` in `@divelog/kit`, `--blog-*` in `@blog/kit`), each falling back to the host token and then to a default (divelog: the depth zone; blog: the surface zone).

| Need                                                                 | Website                                                                                                                                        | Divelog kit                                                                                                      | Blog kit                                                                    |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Page ground / raised sheet                                           | `--color-bg` / `--color-bg-elevated`                                                                                                           | `--dl-color-bg` / `--dl-color-bg-elevated`                                                                       | `--blog-color-bg` / `--blog-color-bg-elevated`                              |
| Card, band / hover, selected                                         | `--color-surface` / `--color-surface-2`                                                                                                        | `--dl-color-surface` / `-surface-2`                                                                              | `--blog-color-surface` / `-surface-2`                                       |
| Text / secondary / meta                                              | `--color-text` / `-text-muted` / `-text-faint`                                                                                                 | `--dl-color-text*`                                                                                               | `--blog-color-text*`                                                        |
| Divider / strong rule                                                | `--color-border` / `--color-border-strong`                                                                                                     | `--dl-color-border` / `-border-strong`                                                                           | `--blog-color-border` / `-border-strong`                                    |
| Input, checkbox, secondary button edge                               | `--color-border-control`                                                                                                                       | `--dl-color-border-control`                                                                                      | `--blog-color-border-control`                                               |
| Link, pressable, map line                                            | `--color-link` / `--color-accent` (hover `--color-link-hover`)                                                                                 | `--dl-color-link` / `--dl-color-accent`                                                                          | `--blog-color-link` / `--blog-color-accent`                                 |
| Primary button                                                       | `--color-button-bg` / `-button-text` / `-button-hover`                                                                                         | `--dl-color-button-*`                                                                                            | (use `.btn-solid` from the host)                                            |
| Tinted fill behind an action                                         | `--color-accent-soft`                                                                                                                          | `--dl-color-accent-soft`                                                                                         | `--blog-color-accent-soft`                                                  |
| "You are here" mark (stroke, fill, needle, current bar, entry point) | `--color-accent2`                                                                                                                              | `--dl-color-accent2`                                                                                             | `--blog-color-accent2`                                                      |
| "You are here" text (current year label, record value)               | `--color-accent2-ink`                                                                                                                          | `--dl-color-accent2-ink`                                                                                         | `--blog-color-accent2-ink`                                                  |
| Fill behind a marked item                                            | `--color-accent2-soft`                                                                                                                         | `--dl-color-accent2-soft`                                                                                        | `--blog-color-accent2-soft`                                                 |
| Focus ring                                                           | `--color-focus-ring`                                                                                                                           | `--dl-color-focus-ring`, `--dl-focus-ring`                                                                       | `--blog-color-focus-ring`                                                   |
| Success / error / destructive                                        | `--color-success(-fg)`, `--color-error`, `--color-danger(-fg/-soft)`                                                                           | `--dl-color-success(-fg)`, `-error`, `-danger(-fg/-soft)`                                                        | —                                                                           |
| Info                                                                 | `--color-info` / `-info-fg`                                                                                                                    | `--dl-color-info` / `-info-fg`                                                                                   | —                                                                           |
| Text selection                                                       | `--color-selection-bg` / `-selection-text`                                                                                                     | (inherits host `::selection`)                                                                                    | —                                                                           |
| Code panel                                                           | `--color-code-bg` / `--color-code-text`                                                                                                        | `--dl-color-code-bg` / `-code-text`                                                                              | `--blog-color-code-bg` / `-code-text`                                       |
| Dive tag colour                                                      | `--tag-<tag>`                                                                                                                                  | `--dl-tag-<tag>`                                                                                                 | —                                                                           |
| Descent band stops / inks                                            | `--c-surface-light`, `--c-shoal(-2/-3)`, `--c-shallow`, `--c-mid`, `--c-deep`, `--c-abyss`, `--c-ink-surface`, `--c-ink-depth`                 | `--dl-c-abyss`                                                                                                   | —                                                                           |
| Display / body / code family                                         | `--font-display` / `--font-body` / `--font-mono`                                                                                               | `--dl-font-display` / `-body` / `-mono`                                                                          | `--blog-font-display` / `-body` / `-mono`                                   |
| Archivo width                                                        | `--display-wdth`, `--head-wdth`, `--h3-wdth`, `--ui-wdth`, `--sounding-wdth`                                                                   | `--dl-*-wdth`                                                                                                    | `--blog-*-wdth`                                                             |
| Type size                                                            | `--text-micro` 12, `--text-label` 13, `--text-sm` 15, `--text-base` 17, `--text-lede`, `--text-h3`, `--text-h2`, `--text-h1`, `--text-display` | `--dl-text-micro`, `-label`, `-small` (=host sm), `-body` (=host base), `-lede`, `-h3`, `-h2`, `-h1`, `-display` | `--blog-text-micro`, `-label`, `-sm`, `-base`, `-lede`, `-h3`, `-h2`, `-h1` |
| Line height                                                          | `--leading` 1.65, `--leading-heading` 1.05                                                                                                     | —                                                                                                                | —                                                                           |
| Radius                                                               | `--radius-sm` / `--radius` / `--radius-lg` (all 2px)                                                                                           | `--dl-radius-*`                                                                                                  | `--blog-radius-sm` / `--blog-radius`                                        |
| Rule widths                                                          | `--rule-hair` 1px, `--rule-ink` 1.5px, `--rule-mark` 2px                                                                                       | `--dl-rule-*`                                                                                                    | `--blog-rule-*`                                                             |
| Shadow                                                               | `--shadow-sm` none, `--shadow-md` hairline ring                                                                                                | `--dl-shadow-*`                                                                                                  | —                                                                           |
| Numbers, depths, water names                                         | class `.num`                                                                                                                                   | —                                                                                                                | —                                                                           |

Divelog kit note: `--dl-text-sm` (12px) and `--dl-text-base` (14px) are the kit's legacy step scale and do not mean the host's `--text-sm`/`--text-base`; the legacy `--dl-text-xs…3xl` steps are deprecated aliases onto the named scale. Use the named scale (`--dl-text-micro`, `-label`, `-small`, `-body`, …) in new and refactored components.
