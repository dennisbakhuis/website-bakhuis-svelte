# 01 Professional visitor

A recruiter, client or fellow engineer who has no account and sees the site for the first time, often from LinkedIn or an article. They use a laptop at work or a phone on the way. Success is that within a minute they know who Dennis is and what he built, and that they can send him a message or find him on LinkedIn or GitHub.

Labels and messages are quoted in ASCII: `...` stands for the ellipsis character and `-` for a long dash.

## Journeys

| ID    | Journey                                                                                                                                                              | Flows covered                          | Lanes                      | Data                                                                                                        |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| J01-1 | Land on the front page, scroll the whole descent and watch the gauge, jump to the work, read the privacy page, then write a message with mistakes first and send it. | 01-1.1, 01-1.3, 01-3.1, 01-2.2, 01-2.1 | chrome, ios, safari        | Deepest depth 44.4 m, last dive 674 at Slijk-Ewijk; message made in the test, mail to `contact@example.org` |
| J01-2 | Open the front page with reduced motion, check that the gauge still reads and nothing moves, then leave through the outbound links.                                  | 01-1.2, 01-3.2                         | chrome, safari: links only | `/go/linkedin?from=footer`, `/go/github?from=contact`, `/go/medium?from=footer`, `/go/nope`                 |
| J01-3 | Follow a dead link, read the error page and get back to the surface.                                                                                                 | 01-4.1, 01-1.3                         | chrome, ios                | `/nope`, `/blog/nope`, `/dive/99999`                                                                        |
| J01-4 | A crawler reads robots.txt, follows the sitemap, checks the health probe and reads the share tags of the main pages.                                                 | 01-5.1, 01-5.2                         | chrome (requests)          | `/robots.txt`, `/sitemap.xml`, `/health`, `/`, `/contact`, `/privacy`                                       |
| J01-5 | Hit the message limit: six sends in ten minutes, the sixth is refused.                                                                                               | 01-2.3                                 | chrome                     | made in the test; run it last, it blocks the form for ten minutes                                           |

Not in a journey:

- The human check (Cap) and the "Sending failed" message in 01-2.3: the captcha is off in the test stack and the mail catcher never fails. They need their own stack settings (`CAP_ENABLED=true`, a dead SMTP host).

## Flows

### 01-1.1 Front page: the descent and the depth gauge

- **Starts:** `/`, from a link or a typed address.
- **Steps:**
  1. The page opens on a light "surface" band. The name "Dennis Bakhuis" is set letter by letter, with the line "Data scientist & engineer. Turning turbulent data into things that work.", the buttons "See my work" and "Dive log", and a line with the town, the coordinates, the local time in Enschede and "Open to interesting projects". On the first visit in a browser tab the letters and the lines fade in; later visits in the same tab skip that.
  2. Small depth numbers on the hero are real depths from the log. A school of fish swims over the page and bubbles rise.
  3. A gauge is fixed on the right edge. At the top it reads "0.0 m" and "surface".
  4. The visitor scrolls. The bands get darker: "20 m" with "From physics PhD to making data useful" and the skill tags, "30 m" with "The bit that isn't on LinkedIn" (a "Diving" tile with the log's numbers and "Open the log", a "Writing" tile with the three newest posts and "All writing", a "Tinkering" tile), "40 m", then the darkest band with "Selected things I've built" and "Deepest sounding 44.4 m".
  5. While scrolling, the gauge reading follows the middle of the screen: "descending" down to the deepest logged depth, "bottom" over the work cards, then "ascending", "safety stop" at 5 m and "surfaced". The header takes the colour of the band under it, and so does the browser's `theme-color`.
  6. "See my work" jumps to the five work cards (`/#work`): "divelog", "pigeonXT", "ovenbird", "Python 10 Minutes a Day" and "PhD in turbulence". Each card has its links: "Source on GitHub", "The live log", "Read the series", "Thesis at the University of Twente". Under the cards are "My CV" (`/cv`) and "LinkedIn". Links that leave the site open in a new tab and say so to screen readers: "(opens in a new tab)".
  7. The last band is light again: "0 m - surfaced" and a line like "142 days surface interval since the last dive, 8 Aug 2026 - Slijk-Ewijk." The date links to that dive.
- **Ends:** the visitor has read who Dennis is and what he built, and is one click from the log, the writing, the contact page or LinkedIn. Nothing is stored except `intro-played` in the tab's session storage.
- **Errors and empty states:**
  - If the log's server does not answer, the page still renders. The gauge scale falls back to 40 m, "Deepest sounding" shows "40.0 m", the "Diving" tile says "The dive log is taking a surface interval - try again in a moment." and the surface-interval line is left out. Code only.
  - If the newest dive in the list is not the one the summary names, the last-dive text is shown without a link. Code only.
- **Phone:** the header keeps all four links in one row, there is no menu button. The gauge is a thin rail on the right with the reading turned sideways; the phase word is hidden. Some of the hero's depth numbers are hidden. The tiles and cards are one column. No sideways scroll.
- **Safari:** the page changes `theme-color` while scrolling so Safari's bars follow the band; from the code.
- **Code:** `src/routes/+page.svelte`, `src/routes/+page.server.ts`, `src/lib/components/home/Hero.svelte`, `src/lib/components/home/DepthGauge.svelte`, `src/lib/components/home/Fish.svelte`, `src/lib/components/home/Bubbles.svelte`, `src/lib/anim/descent.ts`, `src/lib/site.ts`
- **Checked:** in the running site (laptop and phone size); the two fallbacks are code only.

### 01-1.2 Front page with reduced motion

- **Starts:** `/` in a browser that asks for reduced motion.
- **Steps:**
  1. The name and the lines under it are there at once, with no fade.
  2. The fish hang still in one place, clear of the text. The bubbles do not rise.
  3. The gauge still follows the scroll and goes through every phase: "surface", "descending", "bottom", "ascending", "safety stop", "surfaced". It counts as content, not as decoration.
  4. Scroll reveals and counters do not animate; the numbers are there at once.
- **Ends:** the same content as 01-1.1, with nothing moving by itself.
- **Errors and empty states:** none of its own.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `src/lib/components/home/Hero.svelte`, `src/lib/components/home/Fish.svelte`, `src/lib/components/home/Bubbles.svelte`, `src/lib/anim/descent.ts`, `src/lib/styles/theme.css`, `src/routes/+layout.svelte`
- **Checked:** in the running site.

### 01-1.3 Getting around: header, footer and skip link

- **Starts:** any public page.
- **Steps:**
  1. The first Tab stop is "Skip to content". It moves focus to the page content (on dive log pages past the log's own navigation).
  2. The header has the name (home) and "Dive log", "Writing", "CV", "Contact". The link of the current section is marked as current.
  3. The footer has the name, the tagline and the version, a "Site" list ("Dive log", "Dive gear", "Writing", "TIL", "RSS", "CV") and an "Elsewhere" list ("GitHub", "LinkedIn", "Medium"), then the year and "Privacy".
  4. A visitor never sees the "owner" pill in the header or the "admin" link in the footer; both show only with an owner session.
- **Ends:** every public section is at most two clicks away.
- **Errors and empty states:** none.
- **Phone:** the same links in the same order; the footer lists stack.
- **Safari:** nothing in the code.
- **Code:** `src/routes/+layout.svelte`, `src/routes/+layout.server.ts`, `src/lib/zone.ts`
- **Checked:** in the running site.

### 01-2.1 Send a message

- **Starts:** "Contact" in the header, `/contact`.
- **Steps:**
  1. The page says "Say hello", with "Replies: Usually within a day or two", "Based in: Enschede, the Netherlands" and "Elsewhere: LinkedIn, GitHub". There is no e-mail address anywhere on the site; that is on purpose.
  2. The visitor fills "Your name", "E-mail (so I can reply)" and "Message". A counter under the message shows "0 / 4000" and counts up; it changes colour above 3600.
  3. When the human check is on, the visitor ticks "I'm human" and waits for "Verified". In the test stack it is off and not shown.
  4. The visitor presses "Send message". The button reads "Sending..." and is disabled while the request runs.
- **Ends:** the form is replaced by "Message sent" and "Thanks, <first word of the name>. It is in my inbox now; I usually answer within a day or two." Focus moves to that text. One mail goes to the site's contact address: subject "dennisbakhuis.nl: message from <name>", reply-to the visitor's address, body with "Received", "Name", "E-mail" and "Message". Nothing is kept on the server. "Write another" brings the form back, empty, with focus in "Your name".
- **Errors and empty states:** see 01-2.2 and 01-2.3.
- **Phone:** name and e-mail are stacked instead of side by side. The e-mail field asks for the e-mail keyboard.
- **Safari:** nothing in the code. The form is a plain POST and also works without JavaScript when the human check is off (code only).
- **Code:** `src/routes/contact/+page.svelte`, `src/routes/contact/+page.server.ts`, `src/lib/components/ContactForm.svelte`, `src/lib/server/contact-action.ts`, `src/lib/server/email.ts`
- **Checked:** in the running site (phone size), mail seen in the mail catcher.

### 01-2.2 Contact form: mistakes in the fields

- **Starts:** the contact form, pressing "Send message" with something wrong.
- **Steps:**
  1. The fields with a mistake are marked and get a message under them. Under the form stands "Check the highlighted fields and try again." On a laptop, focus moves to the first wrong field; on a phone it stays where it was, so the keyboard does not cover the messages.
  2. The visitor corrects the fields and sends again (01-2.1).
- **Ends:** the form stays, with what was typed. Nothing is sent.
- **Errors and empty states:**
  - Name shorter than 2 characters: "Please enter your name (at least 2 characters)."
  - Name longer than 100: "Your name can be at most 100 characters."
  - E-mail empty or not an address: "Please enter a valid e-mail address."
  - Message shorter than 10 characters: "Tell me a bit more (at least 10 characters)."
  - Message longer than 4000: the field stops at 4000, so "Your message can be at most 4000 characters." shows only for a request made without the form.
  - Human check on and not done: "Please confirm you are human first." Code only.
  - The hidden "Website" field filled (a bot): only "Check the highlighted fields and try again.", with no field marked. The request is still made and answered 400.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `src/lib/forms/contact-schema.ts`, `src/lib/components/ContactForm.svelte`, `src/lib/server/contact-action.ts`
- **Checked:** in the running site, except the human check.

### 01-2.3 Contact form: refused or failed sends

- **Starts:** the contact form, after "Send message".
- **Steps:** the visitor reads the message under the form and tries again later or goes to LinkedIn.
- **Ends:** the form stays, with what was typed. Nothing is sent.
- **Errors and empty states:**
  - More than five sends from one address in ten minutes: "Too many messages in a row - please try again later, or message me on LinkedIn." The same line answers the eleventh try within an hour from one address, and the twenty-first mail within an hour from anyone. Sends with a mistake in them count too, because each reaches the server; five empty sends were answered 400 and the sixth 429, with this line under "Check the highlighted fields and try again." "LinkedIn" in it links through `/go/linkedin?from=contact-error`.
  - The human check token is unknown or was used before: "The human check expired. Tick it again and resend." Code only.
  - The mail could not be sent, or the request itself failed: "Sending failed. Try again in a minute, or message me on LinkedIn." with a link through `/go/linkedin?from=contact-error`. Code only.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `src/lib/server/contact-action.ts`, `src/lib/server/rate-limiter.ts`, `src/lib/server/cap.ts`, `src/routes/api/cap/challenge/+server.ts`, `src/routes/api/cap/redeem/+server.ts`, `src/lib/components/ContactForm.svelte`
- **Checked:** the limit in the running site; the other two code only.

### 01-3.1 Privacy page

- **Starts:** "Privacy" in the footer, `/privacy`.
- **Steps:** the visitor reads "What this site knows about you": "Analytics" (page views counted on the server, no cookies), "Contact form" (the message is mailed and kept in the mailbox; sends are limited per address for ten minutes), "Dive log" (buddies by first name, sensitive positions withheld), "Hosting".
- **Ends:** a page of text with two outside links (Umami, Cap). The page is not in the sitemap.
- **Errors and empty states:** none.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `src/routes/privacy/+page.svelte`, `src/lib/seo.ts`
- **Checked:** in the running site.

### 01-3.2 Outbound links through `/go/`

- **Starts:** "GitHub", "LinkedIn" or "Medium" in the footer, "LinkedIn" or "GitHub" on the contact page, "Projects on GitHub" or "LinkedIn" on the front page, "LinkedIn" on the CV, or "LinkedIn" in the "Too many messages" or "Sending failed" message.
- **Steps:**
  1. The link is `/go/<target>?from=<place>`, with target `linkedin`, `github` or `medium`.
  2. The server counts the click (only when analytics is configured) and answers 302 to the outside address.
- **Ends:** the visitor is on LinkedIn, GitHub or Medium. From the front page it opens in a new tab; from the footer and the contact page in the same tab.
- **Errors and empty states:** an unknown target, for example `/go/nope`, answers 302 to `/contact`.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `src/routes/go/[target]/+server.ts`, `src/lib/go-targets.ts`, `src/lib/site.ts`
- **Checked:** the redirects in the running site (the request only; the outside sites were not opened). Counting is code only: analytics is off in the test stack.

### 01-4.1 Error page

- **Starts:** an address that does not exist: `/nope`, `/blog/nope`, `/dive/99999`.
- **Steps:**
  1. The answer has status 404. The page shows "404", "Nothing at this depth" and "The page you were looking for has moved, or never existed."
  2. Two buttons: "Back to the surface" (`/`) and "Dive log" (`/dive`). Header and footer are there as usual.
- **Ends:** the visitor is back on a page that exists. The error page is always in the light "surface" colours, also under `/dive`, and has no canonical link or share tags.
- **Errors and empty states:** a sign link that no longer works, on a dive a visitor cannot see, gives status 410 and "This link no longer works" (04-3.1). Any other failure shows its status, "Something went wrong" and the error's own message (code only).
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** `src/routes/+error.svelte`, `src/routes/+layout.svelte`, `src/lib/zone.ts`
- **Checked:** the 404 in the running site; other statuses code only.

### 01-5.1 What a crawler gets: robots, sitemap, health

- **Starts:** a machine asks for `/robots.txt`.
- **Steps:**
  1. `/robots.txt` allows everything except `/admin` and `/api/`, and names `https://dennisbakhuis.nl/sitemap.xml`.
  2. `/sitemap.xml` lists the front page (priority 1.0), `/blog`, `/cv`, `/contact`, `/dive` and every post that lives on the site (0.7), and from the log `/dive/sites`, `/dive/trips`, `/dive/gear`, every trip and every public dive (0.5). It may be cached for an hour. All addresses use the production host, whatever host answered.
  3. `/health` answers `{"status":"ok"}` for the container check.
- **Ends:** the crawler has 712 addresses in the test copy: 4 fixed pages (`/`, `/blog`, `/cv`, `/contact`), 5 posts, 4 log pages (`/dive`, sites, trips, gear), 25 trips and 674 dives.
- **Errors and empty states:** if the log's server does not answer, the sitemap leaves the trips and dives out and still answers 200. Code only.
- **Phone:** nothing.
- **Safari:** nothing.
- **Code:** `src/routes/robots.txt/+server.ts`, `src/routes/sitemap.xml/+server.ts`, `src/routes/health/+server.ts`, `src/lib/seo.ts`, the kit's `server/sitemap.ts` (both kits)
- **Checked:** in the running site.

### 01-5.2 What a share preview gets

- **Starts:** a chat app or a search engine fetches `/`, `/contact` or `/privacy`.
- **Steps:**
  1. Every page with status 200 has a title, a description, a canonical address on the production host, Open Graph tags (`og:type` "website", title, description, address, image 1200 by 630) and `twitter:card` "summary_large_image". The image is `/og-image.png`.
  2. The front page also carries a schema.org `Person` (name, job title, town, the three profiles).
  3. Every page links the RSS feed as an alternate.
  4. HTML answers carry `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, a referrer policy and a content security policy that allows only the site's own scripts.
- **Ends:** the preview shows the name, the role and the site image.
- **Errors and empty states:** error pages have a title ("404 - Dennis Bakhuis") and none of the other tags.
- **Phone:** nothing.
- **Safari:** nothing.
- **Code:** `src/routes/+layout.svelte`, `src/lib/seo.ts`, `src/hooks.server.ts`, `static/og-image.png`
- **Checked:** in the running site.

## Open questions

1. A send with a mistake in a field still goes to the server (it answers 400) and counts toward the limit of five in ten minutes: the form has `novalidate`, so superforms skips its check in the browser. A visitor who fumbles the form a few times is locked out with "Too many messages in a row". Should the browser stop such a send?
2. The limit is per address. Visitors behind one office or mobile network address share it. Is five in ten minutes meant per person?
3. With the hidden "Website" field filled, the form says "Check the highlighted fields and try again." and marks nothing. Fine for a bot; a browser extension that fills every field would leave a person stuck with no hint.
4. The sitemap has no dive site pages (210 in the copy), no region or people pages, and no `/privacy`. The site pages with their drawn maps are the strongest content. Left out on purpose?
5. `/go/` links from the footer and the contact page open in the same tab; the same targets from the front page open in a new tab. Intended?
6. The human check and "Sending failed" cannot be reached in the test stack. Should the journeys start a second stack with the check on, or is a unit test enough?
7. Without JavaScript and with the human check on, the form cannot be sent and says only "Please confirm you are human first." (code only). Acceptable?
8. The error page for a failure other than 404 shows the raw error message. I could not provoke one in the running site.
