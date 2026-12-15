# Social Post: publish job posts to GBP, Instagram and Yelp

Publishes owner job photos that are already live on the site as one post per job, one job per morning.
Owner decisions behind every default here were made in chat on 2026-12-10 and are recorded in
`.claude/skills/gbp-platform-policy/SKILL.md`. Read that skill first (Skill tool, or open the file); it
outranks this file on any platform rule.

**Run it only when the owner asks in chat** ("post these jobs", "schedule the posts"). This file is the
procedure, not a standing permission: each batch is published only after the owner approves its table
(step 3). Never run it from a scheduled routine.

## Defaults (owner, 2026-12-10)

| Setting | Value |
|---|---|
| Cadence | One job per day, **8:00 AM Pacific**, starting the day after the session. 5 jobs = 5 mornings. |
| Order | The order the jobs went live on the site, oldest first. If posts are already queued, continue after the last queued day. |
| GBP | **Update** post, scheduled. Button **Learn more** to the job's page with the tracking tag below. Also upload the same photo to the profile's **Photos** at scheduling time (owner, 2026-12-15); it carries no text. |
| Instagram | Single-image post, scheduled for the same morning. |
| Yelp | No free scheduling (Yelp Connect and Portfolio are paid upgrades: never buy them). Upload each job photo **at scheduling time** with the GBP text as its caption. |
| Approval | One table for the whole batch; the owner's single yes covers it. |

Tracking tag, appended to the Learn more link:
`?utm_source=google&utm_medium=gbp&utm_campaign=job_post&utm_content=<job-id>`
where `<job-id>` is the job's card id on `pages/recent-repairs.html` (for example
`job-washer-lg-door-gasket-san-juan-capistrano`).

Link target: the job's city page (`pages/appliance-repair-<city>-ca.html`). A city with no page links to
the job's appliance hub instead (precedent: the Ladera Ranch job, PR #899).

## 1. Preflight (stop on any failure and tell the owner)

1. Each job's photo PR is merged and the deploy run on `master` succeeded (`gh run list --branch master`).
2. Each job is live: `curl -s <page URL> | grep -c <tile or card id>` is not 0 on the link target, and the
   image URL returns 200.
3. The image to post is the processed file in `images/real/business/<base>.jpg` (EXIF stripped by
   `photos:import`), never the owner's original download.
4. The browser: Claude in Chrome connected to the Chrome profile signed in to the Google account that
   manages the **verified** listing "Universal Appliances Repair Group INC". That account also manages two
   unverified duplicates; never post to them. If any site shows a sign-in page, stop: Claude never types a
   password or code.
5. Read what is already queued (GBP posts list; Instagram scheduled content) so the new days do not
   collide with existing ones.

## 2. Write the text (facts from the owner's filename and the published caption only)

- **GBP body:** `Universal Appliances Repair <Brand> <appliance> <job>, <City>, CA.`
  Example: `Universal Appliances Repair LG washer door gasket replacement, San Juan Capistrano, CA.`
  No phone number, no promotional words, no claims the filename does not attest.
- **Instagram caption:** `<Brand> <appliance> in <City>, CA. <Outcome in the owner's words>.` then a blank
  line and 3 to 5 hashtags: city, brand, appliance repair, `#ApplianceRepair`, and the county tag used on
  earlier posts for that county (Orange County: `#OrangeCounty`). Five is Instagram's cap.
- **Yelp caption:** the GBP body, unchanged. The caption field is limited to 140 characters (its counter
  read 140 in the Yelp for Business upload dialog on 2026-12-10). If a GBP body is longer, put a
  shorter caption for that job in the approval table for the owner to approve; never shorten Yelp text
  after approval.
- Never ask for a review on any platform, and never mention a customer.

## 3. Approval table (one message, then wait for the owner's yes)

| Date, 8:00 AM PT | Job | GBP text | Learn more link | Instagram caption | Photo file |
|---|---|---|---|---|---|

Say once per session that Yelp's guidelines prohibit AI-drafted text and that the owner has accepted that
risk for the Yelp caption. A change requested to any row means a new table and a new yes.

## 4. Publish

**GBP, per job.** Open `https://www.google.com/local/business/<listing-id>/promote/updates/add` as a
top-level tab (the dialog inside google.com search is a cross-origin frame the extension cannot reach;
`<listing-id>` is the number in the Business Profile Manager's "See your profile" link). Confirm the
header reads "Posting publicly as Universal Appliances Repair Group INC". Then: post type **Update**; type
the body; attach the photo with `file_upload` on the hidden file input (never click "Select images", it
opens a native picker the extension cannot see); **Button** > **Learn more** > the tagged link; switch on
**Schedule this post** and set the date and 8:00 AM; post. The posts list should show the new post as
scheduled or pending.

**GBP Photos, all jobs now (owner, 2026-12-15).** Open
`https://www.google.com/local/business/<listing-id>/promote/photos/add` as a top-level tab (Business Profile
Manager's "Add photo" link on the verified row opens the same path as a dialog inside google.com search,
which the extension cannot reach). Confirm "Posting publicly as Universal Appliances Repair Group INC", then
`file_upload` the same processed `.jpg` on the hidden file input. There is no caption field and no
"uploaded" message: the page goes blank, then becomes the photo library, and the new photo may not show
until the library is reloaded. Reload `.../promote/photos/mediatool` and look for the photo with a
**PENDING** badge and "today" before doing anything else; re-uploading before that check makes a duplicate
(on 2026-12-15 the first upload had worked and only appeared after the reload). Google reviews it before it
goes public.

**Instagram, per job.** instagram.com > **Create** > **Post**; `file_upload` on the hidden file input;
check the crop keeps the subject in frame (the default is square); Next past filters (Original); type the
caption (use Shift+Enter for the blank line); **Add location** > the city ("San Juan Capistrano,
California"), never a customer's home; **Add AI label** stays off for real photos; switch on **Schedule
content** and set the date and 8:00 AM; share. Never press Escape in this dialog: it opens "Discard post?"
(click Cancel if it appears). The account's "Share to Facebook" toggle is left as the owner set it.

**Yelp, all jobs now.** biz.yelp.com > **Photos and Videos**; `file_upload` on the hidden file input; type
the caption; **Upload**. Yelp shows "Your photo has been uploaded."

**Scheduler time zones (first used 2026-12-12).** Both pickers use the browser's local time zone; on this
machine that is America/Los_Angeles, so 8:00 AM in the picker is 8:00 AM Pacific. Check it with
`Intl.DateTimeFormat().resolvedOptions().timeZone` in the page if the machine changes.
- GBP: the Date field takes typed `MM/DD/YYYY`; Time is a 30-minute list (pick "8:00 AM"). No zone label
  is shown. After posting, the posts list reads "Scheduled <Mon DD>".
- Instagram: Date opens a calendar; Time is three spinbuttons (Hours, Minutes, AM PM) that default to the
  current local time. Type `08`, `00`, `A` and read the spinbuttons back before pressing **Schedule**.
  Instagram confirms "Your post has been scheduled."

The owner may set his own dates for a batch (for example one job today and one on Monday); his dates
win over the one-job-per-morning default.

## 5. Verify and record

1. Re-open the GBP posts list and Instagram's scheduled content: every job appears once, on its day. The
   GBP photo library shows each job's photo once (PENDING until Google approves it).
2. Write `tasks/social-posts-<first-date>-<jobs>.md` (format: `tasks/archive/social-posts-2026-12-10-*`):
   the approved table, what was published or scheduled where, confirmations seen, anything skipped and why.
3. Report to the owner in two sentences, with any failure quoted, and close the browser tabs you opened.

## Later platforms

YouTube, TikTok and X are not part of this workflow (owner discussion, 2026-12-10: reserve the names,
collect short job clips, post them to GBP and Instagram Reels first). Before adding any platform, verify
its current content policies and add its rules to the gbp-platform-policy skill.
