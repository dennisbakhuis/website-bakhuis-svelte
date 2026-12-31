# 02 Reader

Someone who lands on one blog post or TIL note from a search result, a shared link or a feed reader. They have no account, read on a phone or a laptop, and may read a second post if the first was good. Success is that the post reads well (text, code, links into the dive log) and that the next thing to read is one tap away.

Labels and messages are quoted in ASCII: `-` stands for a long dash.

## Journeys

| ID    | Journey                                                                                                                                          | Flows covered                  | Lanes               | Data                                                                                                            |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ | ------------------- | --------------------------------------------------------------------------------------------------------------- |
| J02-1 | Land on an article from a shared link, read it with its code block, follow a link into the dive log and come back, then go on to the older post. | 02-3.1, 02-1.1, 02-1.2, 02-1.3 | chrome, ios, safari | `/blog/why-i-log-every-dive` (links to dive 1 and site `nld-bussloo`), older post `/blog/turbulence-to-tensors` |
| J02-2 | Land on a TIL note, go back to "All TIL", open the filters, switch kind, pick a tag from a post, clear the filter and open a second post.        | 02-1.1, 02-2.1, 02-2.2, 02-1.3 | chrome, ios         | `/blog/uv-run-scripts-with-inline-deps`, `/blog?kind=til`, `/blog?tag=diving`, `/blog?kind=til&tag=diving`      |
| J02-3 | Follow old links: the old TIL addresses and a post that is gone.                                                                                 | 02-2.3, 02-1.4                 | chrome              | `/til`, `/til?tag=python`, `/til/postgres-jsonb-containment`, `/blog/nope`                                      |
| J02-4 | A feed reader fetches the feed and a chat app fetches a post's share tags.                                                                       | 02-3.2, 02-3.1                 | chrome (requests)   | `/feed.xml`, `/blog/why-i-log-every-dive`, `/blog/uv-run-scripts-with-inline-deps`                              |

Not in a journey:

- A post with a formula, an image, an "updated" date or an outside address (`external`): the test content has none. The flows say what the code does; they need a post made for the test before they can run.
- The "Tags" group in the filters: no tag in the test content is on two posts, so the group never shows. Same remedy.

## Flows

### 02-1.1 Read a post

- **Starts:** `/blog/<slug>`, from a search result, a share, the feed, the list or the "Writing" tile on the front page.
- **Steps:**
  1. At the top is a back link: "All writing" for an article, "All TIL" for a TIL note.
  2. Then the date in full, the reading time ("4 min read"), the title, the summary and the tags. A post that was changed later also shows "updated" and that date.
  3. The text follows. Outside links get `rel="nofollow"`. Quotes and dashes are typeset.
  4. Under the text: the "Older" and "Newer" post of the same kind, then "Written by Dennis Bakhuis" with a one-line bio and the links "LinkedIn", "GitHub" and "RSS feed", then the back link again.
- **Ends:** the reader has read the post and can go on to a neighbour, the list or the feed. Nothing is stored.
- **Errors and empty states:**
  - The oldest post has no "Older" link and the newest no "Newer"; a kind with one post has neither.
  - A post without tags or summary leaves those lines out. Code only.
- **Phone:** one column; long code lines scroll inside their block and the page itself does not scroll sideways.
- **Safari:** nothing in the code.
- **Code:** `src/routes/blog/[slug]/+page.svelte`, `src/routes/blog/[slug]/+page.ts`, `src/routes/blog/[slug]/+page.server.ts`, `src/lib/blog.ts`, `src/lib/blog-config.ts`; in the blog kit `components/BlogPostPage.svelte`, `components/PostPage.svelte`, `core/load.ts`
- **Checked:** in the running site (phone size), three posts.

### 02-1.2 Special content in a post: code, links into the dive log, formulas

- **Starts:** a post that has them, for example `/blog/why-i-log-every-dive`.
- **Steps:**
  1. A code block is coloured by language at build time. The colours come from the site's theme, with no script in the browser.
  2. A reference written as `[[dive:1]]` in the post reads "dive #1" and links to `/dive/1`. A reference such as `[[site:nld-bussloo|Bussloo]]` reads "Bussloo" and links to `/dive/sites/nld-bussloo`. The reader taps one, lands in the dive log and comes back with the browser's back button.
  3. Inline code in a summary (written with backticks) shows as code on the post and in the list.
- **Ends:** the reader is on the dive or site page, or back in the post.
- **Errors and empty states:**
  - A reference that is not a number (`[[dive:abc]]`) or of an unknown kind stays in the text as typed. Code only.
  - A reference to a dive or site that does not exist, or is not public, still becomes a link; it leads to the error page (01-4.1). Nothing checks this at build time. Code only.
  - Formulas: the markdown setup has no math plugin. A formula written with dollar signs would show as plain text. Code only.
- **Phone:** nothing beyond 02-1.1.
- **Safari:** nothing in the code.
- **Code:** `src/lib/crosslinks.ts`, `vite.config.ts`; in the blog kit `config/markdown.ts`, `config/crosslinks.ts`, `config/highlight.ts`
- **Checked:** code block and both links in the running site; the rest code only.

### 02-1.3 Go on to a second post

- **Starts:** the end of a post, or its top.
- **Steps:** one of:
  1. "Older" or "Newer" under the text: the neighbour of the same kind (an article never leads to a TIL note).
  2. A tag at the top: the list filtered by that tag. From a TIL note the list is also filtered to TIL (`/blog?kind=til&tag=python`).
  3. The back link: the whole list, or the TIL list.
  4. "Writing" in the header.
- **Ends:** a second post, or the list (02-2.1).
- **Errors and empty states:** a tag that only this post has gives a list with one post.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** the blog kit's `components/PostPage.svelte`, `components/BlogPostPage.svelte`, `server/list.ts`, `core/posts.ts`
- **Checked:** in the running site.

### 02-1.4 A post that does not exist

- **Starts:** `/blog/<slug>` for a slug with no post, or with a post that is a draft (drafts are stripped from the build).
- **Steps:** the answer has status 404 and shows the site's error page: "404", "Nothing at this depth", "Back to the surface", "Dive log".
- **Ends:** see 01-4.1. There is no link back to the list on the error page; "Writing" in the header is the way.
- **Errors and empty states:** this is one.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** the blog kit's `core/load.ts`, `config/markdown.ts`; `src/routes/+error.svelte`
- **Checked:** the missing slug in the running site; the draft code only.

### 02-2.1 The list of posts

- **Starts:** `/blog`, from "Writing" in the header or footer, a back link, or "All writing" on the front page.
- **Steps:**
  1. The heading is "Writing", with a line about what is there. A count line says "5 posts".
  2. Posts are grouped by year, newest first. Each row has the date, the title (a TIL note has a "TIL" badge), the summary, the tags and the reading time ("4 min"). The whole row is one link.
  3. A post that lives elsewhere links straight to the outside address and is marked with an arrow. Code only.
- **Ends:** the reader opens a post (02-1.1).
- **Errors and empty states:** a filter with no posts shows only the count line, "0 posts - TIL - diving", and the "Clear" link. There is no sentence that says nothing was found.
- **Phone:** one column; the filters are closed (02-2.2).
- **Safari:** nothing in the code.
- **Code:** `src/routes/blog/+page.svelte`, `src/routes/blog/+page.server.ts`; in the blog kit `components/BlogListPage.svelte`, `components/PostList.svelte`, `server/list.ts`
- **Checked:** in the running site (laptop and phone size); the outside post code only.

### 02-2.2 Filter the list by kind or tag

- **Starts:** `/blog`.
- **Steps:**
  1. On a laptop the "Filters" panel is open at the top of the page and slides away after scrolling down; the "Filters" button brings it back and pins it, "Hide" hides it. The choice is kept in the browser (`blog-filters` in local storage).
  2. Under "Kind": "Everything", "Articles", "TIL". Choosing "TIL" gives `/blog?kind=til`: the heading becomes "TIL", the count line "3 posts - TIL", and the rows turn compact (no summary, no reading time).
  3. Under "Tags": "all" and every tag that at least two posts carry, with its count. A tag from a post's own tag link filters the list even when it is not in the panel (`/blog?tag=diving`: "1 post - diving"); the active tag then shows in the panel.
  4. Kind and tag combine (`/blog?kind=til&tag=python`). The button counts them: "Filters (1)", "Filters (2)".
  5. "Clear" next to the button drops every filter.
  6. "RSS feed" at the bottom of the panel opens the feed.
- **Ends:** a shorter list; the address holds the filter and can be shared.
- **Errors and empty states:**
  - An unknown kind in the address is ignored (all kinds). An unknown tag gives "0 posts - zzz".
  - In the test content no tag is on two posts, so the "Tags" group is absent.
- **Phone:** the panel starts closed. "Filters" opens it and moves focus to "Everything"; "Hide" closes it. The open or closed state is not remembered on a phone. After choosing a kind the panel stays open; after a fresh load it is closed again.
- **Safari:** if local storage is blocked (private mode), the panel still works and forgets its state; from the code.
- **Code:** the blog kit's `components/BlogListPage.svelte`, `server/list.ts`, `core/config.ts`
- **Checked:** in the running site (laptop and phone size), except the "Tags" group and blocked storage.

### 02-2.3 Old TIL addresses

- **Starts:** an old link or bookmark: `/til`, `/til?tag=python` or `/til/<slug>`.
- **Steps:** the server answers 301: `/til` to `/blog?kind=til`, `/til?tag=python` to `/blog?kind=til&tag=python`, `/til/<slug>` to `/blog/<slug>`.
- **Ends:** the TIL list, or the post.
- **Errors and empty states:** `/til/<slug>` redirects for any slug; a slug with no post then gives the 404 of 02-1.4.
- **Phone:** nothing.
- **Safari:** nothing.
- **Code:** `src/routes/til/+page.server.ts`, `src/routes/til/[slug]/+page.server.ts`; the blog kit's `server/redirect.ts`
- **Checked:** in the running site.

### 02-3.1 Share preview of a post

- **Starts:** a chat app, a social network or a search engine fetches `/blog/<slug>`.
- **Steps:**
  1. The title is the post title and the site name: "Why I log every dive (and built a website to do it) - Dennis Bakhuis". A TIL note gets "TIL: " in front.
  2. The description is the summary. The canonical address is on the production host.
  3. Open Graph tags: `og:type` "website", title, description, address, and the site-wide image `/og-image.png` (1200 by 630); `twitter:card` "summary_large_image".
  4. A schema.org `Article` with headline, description, address, the publication date, the changed date and the author.
  5. The list page `/blog` has the title "Writing - Dennis Bakhuis" and one description for every filter.
- **Ends:** the preview shows the post's title and summary with the site image.
- **Errors and empty states:** a missing post has only the error title.
- **Phone:** nothing.
- **Safari:** nothing.
- **Code:** `src/routes/+layout.svelte`, `src/lib/seo.ts`; in the blog kit `core/seo.ts`, `components/BlogPostPage.svelte`
- **Checked:** in the running site.

### 02-3.2 The RSS feed

- **Starts:** "RSS" in the footer, "RSS feed" in the filters or under a post, the feed link in every page's head, or a feed reader that has `/feed.xml`.
- **Steps:**
  1. `/feed.xml` is RSS 2.0, titled "Dennis Bakhuis - writing", with the newest 30 posts of both kinds.
  2. Each item has the title (TIL notes with "TIL: "), the link and a permanent id on the production host, the date at 08:00 UTC, the summary, the whole post as HTML and one category per tag.
  3. The feed may be cached for an hour.
- **Ends:** the reader's feed app shows the posts in full.
- **Errors and empty states:** with no posts the feed is a channel without items. Code only.
- **Phone:** tapping the link shows the raw XML in the browser, or hands it to a feed app if one is installed.
- **Safari:** nothing in the code.
- **Code:** `src/routes/feed.xml/+server.ts`; the blog kit's `server/feed.ts`
- **Checked:** in the running site.

## Open questions

1. Links into the dive log inside the feed's post HTML are relative (`/dive/1`, `/dive/sites/nld-bussloo`, `/til`). A feed reader has no base address for them, so they may break there. I expected absolute addresses, as the item links have.
2. A summary written with backticks shows the backticks in the description, the Open Graph description, the `Article` data and the feed's description (seen on `/blog/uv-run-scripts-with-inline-deps`). On the page they render as code.
3. Posts say `og:type` "website" and have no `article:published_time`; every post shares the site image. Is a per-post type or image wanted?
4. An empty filter shows "0 posts - TIL - diving" and nothing else. A line such as "No posts with this filter" would help; the only way out is "Clear".
5. On the test content the "Tags" group never shows, so a reader on the list cannot filter by tag at all; tags are reachable only from a post. With the real content, does any tag reach two posts?
6. The brief asks for posts with formulas. The markdown setup has no math support and no post uses one. Is that planned, or can the flow go?
7. A reference to a dive that is missing or not public becomes a dead link without a warning at build time. Should the build check references against the log?
8. One article links to `/til` ("TIL section"), which works only through the 301 of 02-2.3.
9. The error page for a missing post has no link to the list.
