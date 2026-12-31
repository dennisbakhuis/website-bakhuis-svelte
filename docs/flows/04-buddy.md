# 04 Buddy

Someone who dived with Dennis and gets an e-mail asking them to sign that dive. They have no account and never get one. They usually open the mail on a phone, look at the dive, leave a signature or a short remark and are done in a minute. Success is that signing works with a finger at the first try, and that a link which no longer works says so clearly.

Labels and messages are quoted in ASCII: `...` stands for the ellipsis character. `<first name>` is the buddy's first name as the log has it.

## Journeys

| ID    | Journey                                                                                                                                                                                     | Flows covered                          | Lanes               | Data                                                                                                 |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------- |
| J04-1 | Open the mail, follow the link, look at the dive, try to sign empty, then draw a signature, write a remark, sign, see the note on the page and open the link again later.                   | 04-1.1, 04-1.2, 04-2.1, 04-2.3, 04-4.1 | ios, chrome, safari | Dive 674 (public, three buddies, computer profile, drawn map); the buddy with `buddy@example.org`    |
| J04-2 | Sign with a remark only and keep it from the public page; check as a visitor that it is not there.                                                                                          | 04-1.2, 04-2.2, 04-4.1                 | ios, chrome         | Dive 507; a new invite made in the test (delete the note, then "Resend")                             |
| J04-3 | Open links that no longer work: one replaced by "Resend", one withdrawn, one mistyped, one whose note was deleted; and sign from a page that was open while the link was used or withdrawn. | 04-3.1, 04-3.2                         | chrome, ios         | Dive 506; invites made in the test through the admin; `/dive/506?sign=not-a-real-token`; `/dive/673` |

The admin's side (the tick box "E-mail buddies to sign" in the dive form, "Resend", "Withdraw" and "Delete" in the buddy list) belongs to the admin roles. The journeys here use it only to set up a link, on dives 506, 507 and 674.

Not in a journey:

- A link that is older than 30 days (04-3.1): the stack cannot move the clock. Covered by the server's own tests.
- "Too many tries" (04-3.2): it would block signing for every lane for ten minutes. Covered by the server's own tests.
- A link whose dive went back to draft (04-3.1).

Two tests outside the table make their own private dive and delete it: the link to it (04-4.1), and the same link once withdrawn (04-3.1).

## Flows

### 04-1.1 The mail

- **Starts:** Dennis saves a dive with "E-mail buddies to sign" ticked, or presses "Ask" or "Resend" for one buddy, or "Send <n> buddies a new link". Only then is a mail sent; there are no reminders. "Copy link" makes a link that Dennis passes on himself, without a mail.
- **Steps:**
  1. The buddy gets a plain-text mail with the subject "Dennis logged a dive with you".
  2. The text: "Hi <first name>," then "Dennis logged a dive with you at <site> on <day month year>. Have a look and sign it:", the link, "Draw your signature or a doodle with your finger or the mouse, write a few words about the dive, or do both.", and "The link works for 30 days and signs once." It is signed with the site's name.
  3. The link is the dive's own page with a token: `/dive/<number>?sign=<token>`.
- **Ends:** the buddy taps the link (04-1.2).
- **Errors and empty states:**
  - A buddy without an e-mail address in the log gets no mail. So does a buddy who already has a link for this dive, or who signed it.
  - A dive without a site leaves "at <site>" out. Code only.
- **Phone:** nothing; the mail is plain text.
- **Safari:** nothing.
- **Code:** in the server `services/signing.py`, `services/email.py`, `core/config.py` (`SIGN_INVITE_DAYS`, `SIGN_MAIL_SUBJECT`)
- **Checked:** in the running site (mail read in the mail catcher).

### 04-1.2 Open the link and look at the dive

- **Starts:** the link from the mail.
- **Steps:**
  1. The dive page opens as any visitor sees it: title, number, date and times, place, facts, "Dived with", "On the map", "Profile".
  2. Directly under the header is a box: "Hi <first name>, Dennis logged this dive with you. Sign it:" with a "Comment" field, a drawing pad, the tick box "Show my note on the dive page" (ticked), the line "Visitors only see “<first name or alias>”, never your last name. That name has a page with links to your dives with Dennis. Want to change or hide something later? Ask Dennis." (for a buddy who is hidden from the public pages: "Visitors do not see your name, nor your note. Want to change that? Ask Dennis.") and the button "Sign the dive". When the dive has a map, "See the map of the dive" above the field leads to it, and "Back to signing the dive" right under the drawing leads back while the dive can still be signed.
  3. The buddy can scroll down and read the dive first. Opening the link does not use it up; it can be opened as often as wanted until it expires.
- **Ends:** the buddy knows which dive this is and sees where to sign. Nothing is stored and no cookie is set. The page is marked "noindex, nofollow" and is never cached.
- **Errors and empty states:** see 04-3.1.
- **Phone:** the box is below the dive's header, so the pad and the button are below the first screen; the buddy scrolls a little. The box is as wide as the screen, the pad about 335 by 134 points, the button 44 points high.
- **Safari:** nothing in the code.
- **Code:** in the kit `routes/public.ts` (`diveRoute`), `routes/pages/DiveDetailPage.svelte`, `components/dive/SignBox.svelte`; in the server `api/v1/public.py` (`sign_page`), `services/signing.py`
- **Checked:** in the running site (phone size).

### 04-2.1 Sign with a drawing, a remark or both

- **Starts:** the box of 04-1.2.
- **Steps:**
  1. Optional: type a remark in "Comment". The hint counts down: "Optional; 200 of 200 characters left." The field stops at 200. Enter closes the keyboard instead of adding a line.
  2. Optional: draw in the pad with a finger, a pen or the mouse. The line under it reads "Draw with a finger, a pen or the mouse; optional." and then "Nothing drawn yet.", "1 stroke drawn.", "2 strokes drawn." The page does not scroll while a finger draws in the pad.
  3. "Undo" takes the last stroke away, "Clear" all of them. Both are off while the pad is empty.
  4. Leave "Show my note on the dive page" ticked.
  5. Press "Sign the dive". The button reads "Signing..." and the fields are off while it runs.
- **Ends:** the box becomes "Thank you, <first name>" and "Your note is on the dive page." A buddy who is hidden from the public pages reads "Your note is kept for Dennis; visitors of the dive page do not see it." instead. Further down, under "Buddy notes", the note shows at once: the drawing, the remark in quotes, the first name (linked to the buddy's public page) and "signed <day month>". Stored: one note on the dive with the remark, the strokes, the time and "public"; the link is marked used. The log makes one commit, "Add <first name>'s note to dive #<number>". Dennis gets a mail "<first name> signed dive #<number>" with the remark and a link to the dive in the admin.
- **Errors and empty states:**
  - Nothing typed and nothing drawn: "Write a comment or draw a signature first." Focus goes to the comment. No request is made.
  - The pad is full (60 strokes or 4000 points): "The pad is full; undo or clear to draw more." Code only.
  - Everything else: 04-3.2.
- **Phone:** drawing is by finger. After typing, the keyboard covers part of the pad until Enter or a tap outside closes it.
- **Safari:** the pad uses pointer events and falls back when `getCoalescedEvents` or pointer capture is missing; from the code.
- **Code:** in the kit `components/dive/SignBox.svelte`, `components/ui/SignaturePad.svelte`, `core/dive/signature.ts`, `components/dive/BuddyNotes.svelte`; in the server `api/v1/public.py` (`sign_dive`), `services/signing.py`, `schemas/signing.py`
- **Checked:** in the running site (phone size; strokes by mouse and by touch).

### 04-2.2 Sign, but keep the note from the public page

- **Starts:** the box of 04-1.2.
- **Steps:**
  1. Write a remark, draw, or both (04-2.1).
  2. Untick "Show my note on the dive page".
  3. Press "Sign the dive".
- **Ends:** "Thank you, <first name>" and "Your note is kept for Dennis; visitors of the dive page do not see it." On this page, opened through the link, the buddy still sees the own note under "Buddy notes". The public dive page shows no note. Stored as in 04-2.1, with "public" off. Dennis can later change whether it shows, in the admin.
- **Errors and empty states:** as 04-2.1.
- **Phone:** nothing beyond 04-2.1.
- **Safari:** nothing in the code.
- **Code:** as 04-2.1; in the server also `services/buddy_notes.py` (`public_notes`)
- **Checked:** in the running site.

### 04-2.3 Open the link again after signing

- **Starts:** the same link, later, within its 30 days.
- **Steps:** the dive opens as before. In place of the form the box says "You signed this dive on <day month>." For a note signed with "Show my note on the dive page" unticked it adds "Your note is kept for Dennis; visitors of the dive page do not see it."
- **Ends:** the buddy sees the own note under "Buddy notes". There is no way to change or take back a note; that goes through Dennis.
- **Errors and empty states:** if Dennis deleted the note in the meantime: "This sign link was already used." and "The note is no longer on the dive. Ask Dennis for a new link if you want to sign again."
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** in the kit `components/dive/SignBox.svelte`, `routes/pages/DiveDetailPage.svelte`, `core/dive/buddy-notes.ts`; in the server `services/signing.py` (`sign_page`)
- **Checked:** in the running site.

### 04-3.1 A link that no longer works

- **Starts:** a link from an older mail, a mistyped link, or a link Dennis took back.
- **Steps:**
  1. The dive page opens as a visitor sees it, with status 200. For a private dive a page without the dive opens, with status 410 and the title "This link no longer works".
  2. In place of the box, or under that title, there is one line: "This sign link has expired; ask Dennis for a new one."
  3. The buddy asks Dennis; "Resend" in the admin mails a new link.
- **Ends:** the buddy cannot sign, and can read the dive only when it is public.
- **Errors and empty states:** the same line shows for each of these, the page does not say which:
  - the link is older than 30 days (code only);
  - Dennis pressed "Resend": the new mail's link works, the old one does not;
  - Dennis pressed "Withdraw";
  - the token is wrong or cut short;
  - the buddy was taken off the dive, or the dive was deleted or went back to draft (code only);
  - the link was mailed and the buddy's e-mail address has since changed or gone (code only).
  - A dive that does not exist gives the same page as a private one, so the link does not tell which it is.
  - A right token on the wrong dive (`/dive/673?sign=<token of 674>`) leads to the token's own dive, so a link keeps working after Dennis changes the dive's number. An empty token (`?sign=`) is ignored.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** in the kit `routes/public.ts` (`signPageOf`, `diveRoute`), `routes/pages/DiveDetailPage.svelte`; in the site `src/routes/+error.svelte`; in the server `services/signing.py` (`_resolve`, `withdraw`, `follow_dive`), `api/v1/public.py`
- **Checked:** replaced, withdrawn, wrong token, wrong dive and empty token in the running site; the others code only.

### 04-3.2 Signing fails

- **Starts:** "Sign the dive" on a page that was opened earlier.
- **Steps:** a message shows in the box above the button and is read out. The form stays, with the remark and the drawing.
- **Ends:** nothing is stored.
- **Errors and empty states:**
  - The dive was signed through this link in the meantime (another tab or device): "This dive is signed already."
  - The link was replaced, withdrawn or expired while the page was open: "This sign link has expired; ask Dennis for a new one."
  - More than five signing tries from one address in ten minutes: "Too many tries; wait a few minutes and sign again." Code only.
  - The server refuses the note (remark over 200 characters, a point outside the pad): "The note was not accepted; shorten the comment or clear the pad." The form itself cannot produce this; a direct request gets status 422.
  - No connection: "Could not reach the dive log; try again." Code only.
  - Anything else: "Signing failed: <reason>". Code only.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** in the kit `components/dive/SignBox.svelte`, `core/admin/client.ts`; in the server `api/v1/public.py` (`sign_dive`), `services/auth.py` (`is_rate_limited`), `schemas/signing.py`
- **Checked:** "signed already" and "expired" in the running site; status 422 by a direct request; the others code only.

### 04-4.1 What the buddy can and cannot see

- **Starts:** any page opened through the link.
- **Steps:** the buddy looks around.
  1. Can see: the dive as a visitor sees it, the other buddies by their public name, public notes of other buddies, and the own note even when it is kept from the public page. While the dive can still be signed, "Print" and "Save as picture" under the map are left out.
  2. Can see through the link only: a dive that Dennis marked private. The link shows it as a visitor would see a public one, with "private" after the date.
  3. Cannot see: Dennis's private notes on the dive, e-mail addresses, any draft, the "Edit" and "+ New dive" controls, the "owner" pill, or anything under `/admin`.
  4. The page opened through the link has no "previous dive" and "next dive" links and no links to other dives of that day.
  5. The header, the footer and the links on the page lead into the public site. The token does not travel along: every other page is the plain public one.
- **Ends:** the link gives the right to sign one dive once and, for a private dive, to read that one dive. Nothing else.
- **Errors and empty states:** none of its own.
- **Phone:** nothing.
- **Safari:** nothing in the code.
- **Code:** in the server `services/signing.py` (`page_dive`, `sign_page`), `services/buddy_notes.py`, `api/v1/public.py`; in the kit `routes/public.ts`, `routes/pages/DiveDetailPage.svelte`, `routes/table.ts`
- **Checked:** in the running site for a public and a private dive (no owner controls, no private block, no e-mail address in the page, no pager, no cookie).

## Open questions

1. Every dead link says "expired", also a withdrawn or mistyped one, and the page answers 200. That hides the reason on purpose, I think; but a buddy with a cut-off link is told it "expired" one minute after the mail came.
2. Settled on 28 December 2026: a dead link to a private dive says that it expired, as on a public dive (04-3.1).
3. Settled: a buddy who is hidden from the public pages reads before and right after signing that visitors do not see the note. Open: with the box left ticked, the link opened again later does not say so; the note itself stays hidden.
4. On a phone the sign box starts below the first screen and the "Sign the dive" button lower still. Nothing at the top says "sign below". Would a short line or a jump link help?
5. Settled on 29 December 2026: a buddy cannot change or withdraw a note; the sign box says so before signing ("Want to change or hide something later? Ask Dennis.").
6. Settled on 28 December 2026: a right token on another dive's address leads to the right dive (04-3.1).
7. The mail is plain text only, sent from the log's sender address (the owner's address when none is set), with no reply-to. A buddy who replies reaches that mailbox, which may not be one Dennis reads.
8. The link stays readable until its 30 days are over, also after signing and for a private dive.
9. After Dennis deletes a note, asking again without "Resend" sends nothing (the old link counts as "expired"); only "Resend" mails a new link. That is the admin's flow, noted here because the buddy's message says "Ask Dennis for a new link".
