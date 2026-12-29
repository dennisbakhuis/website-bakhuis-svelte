# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **People judging Dennis professionally**: recruiters, clients and collaborators looking at a data scientist and engineer (physics PhD, now ML and data engineering at TenneT). They arrive at the front page, often from LinkedIn or an article, and want to know in under a minute who he is, what he has built and how to reach him.
- **Readers** arriving at a blog post or TIL note from search or a share. They read one thing, maybe a second.
- **Fellow divers** looking up a dive site, a trip or a cave: where it is, how deep, how you get in, what the site map looks like, what Dennis logged there.
- **Dennis himself**, as the only admin: logging dives, editing sites and drawing maps, often from a phone on a dive trip.

## Product Purpose

A personal site with three parts: a front page that works as a memorable business card, a public dive log of every dive since 2005 (674 dives, 210 sites, 25 trips), and a blog with longer articles and short TIL notes. Success is that a professional visitor leaves with a clear picture of Dennis's work and a reason to get in touch, and that a diver finds the site or dive they came for.

## Positioning

Nobody else has this data: a complete personal dive log with real dive-computer profiles, 203 hand-traced site maps, trips day by day, and a front page whose depth gauge is scaled to Dennis's own maximum depth. The dive log is also his strongest piece of engineering (SvelteKit kit, Python server, self-hosted vector maps, open source).

## Operating Context

- Front page: a "descent" from a bright surface down into depth as the visitor scrolls, with fish, bubbles, a cave and a depth gauge.
- The dive log and the blog are reusable open-source kits (`@divelog/kit`, `@blog/kit`) consumed by this site through theme tokens; this site is their reference deployment.
- Admin is used on a phone in the field as much as on a laptop.

## Capabilities and Constraints

- SvelteKit 3 + Svelte 5, plain CSS custom properties in `src/lib/styles/theme.css`; the kits read `--dl-*` and `--blog-*` tokens that fall back to the site's tokens.
- Strict CSP; self-hosted fonts via `@fontsource`; no third-party scripts.
- `prefers-reduced-motion` must keep working for all animation.
- The contact e-mail address is deliberately not published in the HTML; contact goes through the form.
- English UI and content.

## Brand Commitments

- The descent concept: surface to depth, the depth gauge, fish and the cave.
- Real data over decoration: numbers, profiles and maps are genuine.
- Hand-drawn site maps are a signature asset.
- Voice: dry, precise, a little wry ("Surface interval", "Nothing at this depth", "Every dive, on the record").
- Anti-reference: the generic dark developer portfolio (navy plus one cyan accent, monospaced caps eyebrows above every heading, two-tone headlines, pills everywhere).

## Evidence on Hand

- Dive data, profiles, site maps and photos in the private `website-bakhuis-content` repo and the public `divelog-sites` commons.
- Work items in `src/lib/site.ts`: pigeonXT, Python 10 Minutes a Day, the PhD in turbulence.
- The CV is the page `/cv`, in a business and an academic version that can also stand side by side, from one source (`src/lib/cv.ts`). It prints to a clean A4 PDF; there is no PDF in the repo. No address, phone number, e-mail address, birth date or photo on it.
- No testimonials, client logos or metrics beyond the dive log; do not fabricate any.

## Product Principles

1. Depth means something: reading and contact live at the surface, the log lives at depth.
2. Show the work, not adjectives: link to real things.
3. The data is the decoration.
4. Every page works on a phone, including the admin.

## Accessibility & Inclusion

WCAG 2.2 AA: text contrast at every scroll position, functional text at 11 px or larger, visible focus, full keyboard use, reduced motion honoured.
