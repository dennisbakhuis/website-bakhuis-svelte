# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **People judging Dennis professionally**: recruiters and collaborators looking at an AI & Emerging Technology Expert at TenneT (since 2022, mostly agentic AI) with a PhD in fluid dynamics. They arrive at the front page, often from LinkedIn or an article, and want to know in under a minute who he is, what he has built and how to reach him. Someone with project work is sent on to Dinkellabs, Dennis's IT consultancy, with one plain sentence and a link on the front page and the contact page.
- **Readers** arriving at a blog post or TIL note from search or a share. They read one thing, maybe a second.
- **Fellow divers** looking up a dive site, a trip or a cave: where it is, how deep, how you get in, what the site map looks like, what Dennis logged there.
- **Dennis himself**, as the only admin: logging dives, editing sites and drawing maps, often from a phone on a dive trip.

## Product Purpose

A personal site with three parts: a front page that says who Dennis is and what he built, a public dive log of every dive since 2005 (674 dives, 210 sites, 25 trips), and a blog with longer articles and short TIL notes. Success is that a professional visitor leaves with a clear picture of Dennis's work and a reason to get in touch, and that a diver finds the site or dive they came for.

## Positioning

Nobody else has this data: a complete personal dive log with real dive-computer profiles, 203 drawn site maps, trips day by day, and a front page whose depth gauge is scaled to Dennis's own maximum depth. The dive log is also his strongest piece of engineering (SvelteKit kit, Python server, self-hosted vector maps, open source).

## Operating Context

- Front page: a "descent" from a bright surface down into depth as the visitor scrolls, with fish, a cave and a depth gauge.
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
- Drawn site maps are a signature asset.
- Voice: Dennis's own. English, first person, short and plain. Headings and buttons are plain labels ("About", "Things I built", "Page not found"). No slogans and no diving wordplay in interface text; a dive term stays only where it is data (the surface interval since the last dive, the phases on the gauge). Nothing is stated that is not a known fact.
- Line under the name: "I do corporate AI and I dive." Title: "AI & Emerging Technology Expert". TenneT may be named in the About text and on the CV, never as a tagline.
- Anti-reference: the generic dark developer portfolio (navy plus one cyan accent, monospaced caps eyebrows above every heading, two-tone headlines, pills everywhere).

## Evidence on Hand

- Dive data, profiles, site maps and photos in the private `website-bakhuis-content` repo and the public `divelog-sites` commons.
- Work items in `src/lib/site.ts`: divelog, ovenbird, pigeonXT, Python 10 Minutes a Day (25 parts), the PhD in fluid dynamics (University of Twente, 2015 – 2019).
- Known dates: Python since 2009, first dive 2005, GUE and technical diving since 2012, sidemount is new.
- The CV is the page `/cv`, in a business and an academic version that can also stand side by side, from one source (`src/lib/cv.ts`). It prints to a clean A4 PDF; there is no PDF in the repo. No address, phone number, e-mail address, birth date or photo on it.
- No testimonials, client logos or metrics beyond the dive log; do not fabricate any.

## Product Principles

1. Depth means something: reading and contact live at the surface, the log lives at depth.
2. Show the work, not adjectives: link to real things.
3. The data is the decoration.
4. Every page works on a phone, including the admin.

## Accessibility & Inclusion

WCAG 2.2 AA: text contrast at every scroll position, functional text at 11 px or larger, visible focus, full keyboard use, reduced motion honoured.
