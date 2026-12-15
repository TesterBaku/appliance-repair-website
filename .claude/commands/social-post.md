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

## 6. YouTube Shorts and Instagram Reels (owner, 2026-12-15): batch by problem

Channel: `https://www.youtube.com/@universalappliancesrepair` (Brand Account owned by the account that
manages the verified listing; Rufat is a Manager). Rules: the YouTube and Instagram sections of
`.claude/skills/gbp-platform-policy/SKILL.md`. Tool: `node scripts/social/make-short.js` (see its header).

**Every Short is published as a set (owner, 2026-12-15):** YouTube and an Instagram Reel, in parallel, from the
same batch and the same approval table (the Reel the day after the YouTube date). TikTok joins the set once its
upload steps are written into this section (plan: `tasks/tiktok-plan-2026-12-15.md`, local and gitignored); until
then a set is YouTube plus Instagram. A Short is never planned for one platform only.

New jobs are **not** turned into one Short each. The platform rules require at least 3 distinct jobs per
Short (YouTube's spam policy bans flooding the platform with near-identical videos), so:

Run the commands below from the repo root (the relative `../social-video/...` folders must resolve outside the
repo, or `make-short.js` refuses them). `tasks/` files named here are local and gitignored.

1. **Queue.** For each job in the batch, note in `tasks/youtube-queue.md` (create it if missing): job id, photo
   basenames, and the problem its published caption on `pages/recent-repairs.html` attests (for example
   "dryer not heating", "washer drain pump"). Claim only what that caption says.
2. **Group.** When 3 or more queued jobs share a problem, add a new group to `social/shorts/manifest.json`
   (new id; title and hook claim only what every job documents; no photo in more than two groups) and run
   `node scripts/social/make-short.js --check`. The manifest change goes through the normal PR; CI runs the
   same check.
3. **Render.** `make-short.js <id> --music "<owner-chosen Audio Library track>" --out ../social-video/final` for
   YouTube, and `make-short.js <id> --music "<Meta Sound Collection track>" --out ../social-video/instagram` for
   Instagram (a separate folder, since both renders share the file name). Inspect a few frames.
   Re-encode a file over 10 MB (`ffmpeg -crf 21 -c:a copy`) so the browser upload accepts it.
4. **Approve.** Add a row per Short to the batch's approval table: date and 10:00 AM PT, title, description
   (problem and cities, then `Universal Appliances Repair · fixappliancesfast.com · (949) 629-5365`, at most 3
   hashtags), and the Instagram caption. At most 2 Shorts a week, 2 to 3 days apart. Shorts and Reels go out at
   10:00 AM PT, so a Reel can share a day with an 8:00 AM photo post; that is fine.
5. **YouTube upload (first done 2026-12-15).** Chrome profile signed in as the listing's account. Studio >
   Create > Upload; `file_upload` on the hidden file input; title; description (click a heading to close the
   hashtag popup, never Escape); **No, it's not made for kids**; Show advanced settings: **No paid promotion**,
   altered content **No, AI wasn't used**; Next three times (wait for the copyright check); Visibility >
   Schedule: pick the date, choose the time from the list (typing does not stick), time zone stays "Local
   Time (GMT-0800)". Verify in Content > **Shorts**: the list must say "Scheduled" and the date. The dialog can
   say "Video published" for a scheduled video, so never trust it alone.
6. **Instagram Reel, the day after the YouTube date.** Business accounts cannot use Instagram's licensed
   music, and the instagram.com web composer has **no music picker** (checked 2026-12-15: the Edit step offers
   only cover, trim and a "Sound on" switch). So the music goes into the file before upload: a track downloaded
   from Meta's Sound Collection (`facebook.com/sound/collection`, needs a Facebook login and a one-time terms
   acceptance by the account owner) mixed in with `--music`. The licence basis is in the skill's Instagram section. Never upload the YouTube render: its Audio Library music is
   not confirmed for use off YouTube. Upload: Create > Post, `file_upload` the MP4 (Instagram says video posts
   are shared as Reels; press OK), Crop > **Original**, Next, Next, caption per section 2's Instagram rules (3 to
   5 hashtags), **Add AI label** off, **Schedule content** on with the date and 10:00 AM, Share.
7. **Record** in `tasks/youtube-shorts-<date>.md` (format: `tasks/youtube-shorts-2026-12-15.md`).

Videos are **not** posted to GBP or Yelp (owner, 2026-12-15): GBP caps video at 30 seconds and discourages text
overlays and phone numbers in media; Yelp bars promotional material outside its paid ads.

## Later platforms

TikTok upload steps are not written yet (see the set rule in section 6), and X is not part of this workflow. Before adding any
platform, verify its current content policies and add its rules to the gbp-platform-policy skill.
