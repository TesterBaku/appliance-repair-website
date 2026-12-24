---
name: seo-content
description: Use when writing, editing, or reviewing an article, a service/brand/city hub page, the Service Areas hub, or the homepage, on this site. Also use when writing or editing any <title>, meta tag, JSON-LD schema block, brand name mention, or any price, cost, service-fee, or company-fee text anywhere on the site, even if the request only says something like "update the price on this page", "add a new city hub", or "fix this meta description" and never mentions SEO, content rules, or schema by name.
---

**When NOT to use this skill:** this skill governs on-site written content and schema only. For
review/testimonial cards use `testimonial-selection`; for layout, breakpoints, or CSS use
`mobile-design`; for copy leaving the site to an external platform use `gbp-platform-policy`.

---
# SEO Content Rules
---

## Brand canonicalization (read first)

The business has two names plus a domain. They must never be mixed up.

- **Public business name (use everywhere user-facing):** `Universal Appliances Repair`
- **Legal name (use only in schema `legalName` and the footer copyright line):** `Universal Appliances Repair Group Inc.`
- **Production domain:** `https://fixappliancesfast.com/`

Hard rules:
- Every `<title>`, `og:site_name`, schema `name`, footer brand line, GBP listing, directory citation, llms.txt, and email signature must use **Universal Appliances Repair**.
- Never write "Fix Appliances Fast" as a brand name in HTML or schema; it is only a URL (the `brand-name` check in `test/policy-guards.js` fails it).
- All canonical URLs and schema URLs must use `https://fixappliancesfast.com/...`. The old placeholder domain `universalappliancesrepair.com` is **not** in production — do not emit it in schema, canonical, or OG tags.
- No leftover template strings in HTML (`My Blog`, `Lorem`, `Placeholder`, `Sample`, `TODO`, `FIXME`); the functional suite checks visible text on sampled pages only.

---

## Target Geography — Orange County Cities

Always include at least one of these cities in every SEO article. Rotate across them to build broad local coverage:

**Primary (highest population/search volume):**
- Anaheim, Santa Ana, Irvine, Huntington Beach, Garden Grove, Fullerton, Orange, Costa Mesa

**Secondary:**
- Newport Beach, Laguna Beach, Mission Viejo, Lake Forest, Yorba Linda, Brea, Laguna Niguel, Tustin, Westminster, Fountain Valley, Buena Park, Cypress, Placentia, La Habra, Seal Beach, San Clemente, Dana Point, Aliso Viejo, Rancho Santa Margarita, San Juan Capistrano, Los Alamitos

**Rule:** Never repeat the same city in consecutive articles. Check existing articles before picking a city.

---

## Out-of-Scope Topics

**Never create articles about AC / HVAC / air conditioning.** This includes window units, central air, heat pumps, and any cooling/heating system. AC repair is outside the business scope.

---

## Target Appliances

Cover these appliance types across articles:

| Appliance | Common search terms |
|---|---|
| Refrigerator | fridge repair, refrigerator not cooling, ice maker broken |
| Washer | washing machine repair, washer not spinning, washer leaking |
| Dryer | dryer not heating, dryer repair, dryer takes too long |
| Dishwasher | dishwasher not draining, dishwasher repair, dishwasher leaking |
| Oven / Range | oven not heating, stove burner not working, oven repair |
| Microwave | microwave not heating, microwave repair |
| Garbage Disposal | disposal not working, garbage disposal repair, disposal humming |
| Freezer | freezer not freezing, freezer repair |
| Wine Cooler | wine cooler repair, wine fridge not cooling |

---

## Brands Serviced (use in body copy and schema)

List one or more of these brands by name on every service or city page. Plain text, not images — LLMs read text, not pixels.

Whirlpool, GE, Samsung, LG, Sub-Zero, Wolf, Bosch, Viking, KitchenAid, Maytag, Frigidaire, Kenmore, Electrolux, Speed Queen, Thermador, Miele, Dacor, DCS, U-Line.

Speed Queen is a **standard-tier** brand (owner decision, 2026-12-08): never label it "premium" or claim a higher parts cost for it, and its cost-table service-call row uses the standard `$75 – $100` range. Its hub is `pages/speed-queen-appliance-repair-orange-county.html`.

U-Line is a **premium-tier** brand (owner decision, 2026-12-08): its hub (`pages/u-line-appliance-repair-orange-county.html`) uses the premium `$95 – $150` cost-table service-call row. Scope is undercounter refrigerators, refrigerator drawers, wine refrigerators, beverage centers and outdoor-rated versions of those; the business does not claim clear ice machines or standalone ice makers, so never add them. Do not state U-Line's ownership or headquarters.

Rule: never claim "factory authorized", "factory-trained" (removed by the owner, 2026-12-24) or "certified" for a brand without proof. If unverifiable, write "we service" not "we are authorized for". DCS (Dynamic Cooking Systems, Fisher & Paykel's professional cooking line) is a serviced premium cooking brand, same tier as Wolf/Viking/Thermador/Dacor, not authorized.

---

## SEO Article Types (use as angle for each piece)

| Type | Title Pattern | Intent |
|---|---|---|
| Local service | "[Appliance] Repair in [City], CA: What to Expect" | Transactional |
| How-to / DIY | "How to Fix [Problem] on Your [Appliance]" | Informational |
| Cost guide | "[Appliance] Repair Cost in Orange County (<current year> Guide)" | Commercial |
| Symptom guide | "Why Is My [Appliance] [Symptom]? [N] Common Causes" | Informational |
| Maintenance | "[N] [Appliance] Maintenance Tips to Avoid Costly Repairs" | Informational |
| Repair vs Replace | "Repair or Replace Your [Appliance]? A Practical Guide" | Informational |
| Brand-specific | "[Brand] [Appliance] Repair in [City]: Common Issues & Fixes" | Transactional |

---

## Site Architecture — Required Hub Pages

Articles alone cannot rank for high-intent commercial searches. The site must also have **hub pages** at fixed URLs. These are not blog posts — they are evergreen landing pages.

### Per-service hub pages (one per appliance)
Pattern: `pages/[appliance]-repair-orange-county.html`

Each: 1,000–1,500 words. Required sections: hero, AI answer block, common symptoms list, brands serviced, repair process, pricing range guidance, 8+ FAQs, real testimonials, CTA.

### Per-city landing pages (one per Primary OC city)
Pattern: `pages/appliance-repair-[city-slug]-ca.html`

Each: 800–1,200 words. Must include: neighborhoods/ZIP codes, recognizable landmarks, services offered in that city, brands serviced, 5+ city-specific FAQs, real local testimonials, CTA.

---

## "AI Answer Block" — required on homepage and every hub page

Place it in a `.service-area` section just before the FAQ, with cities linked inline to their hubs; never the legacy `.ai-block` under the hero (owner decision, 2026-10-29 pilot). The `hub-redesign` check fails a hub without `expect-strip`; `test/hub-redesign-baseline.json` lists the legacy pages. The $99 fee is omitted from the block because the `expect-strip` is its canonical statement.

Rules:
- Plain prose, no marketing fluff, no bullets
- Names the legal entity, services, service area, phone, and booking URL
- Visible HTML, not hidden in JS
- 60–110 words

Template: the `service-area` section of a v2 page (the homepage carries it in `index.html`, headed "Service Areas", with every named city linked to its hub); adapt it for service pages (lead with the appliance) and city pages (lead with the city and neighborhoods).

---

## Keyword Strategy

### Primary keyword
Use in: `<title>`, `<h1>`, first paragraph, meta description, URL slug.

Pattern: `[appliance] repair [city] CA` or `[symptom] [appliance] [city]`

### Secondary keywords (3–5 per article)
Use naturally in body text, subheadings, and alt text. Never stuff.

### Long-tail keywords
Include at least 2 question-format phrases that map to FAQ schema sections.

### Recommended SEO positioning phrase (use everywhere)
> Same-day appliance repair in Orange County, CA, plus parts of Los Angeles and Riverside Counties: refrigerators, washers, dryers, dishwashers, ovens, and stoves.

### Service-area statements
A statement about where the company works (footer blurb, llms.txt, meta descriptions, About, Service Areas) names Orange County plus parts of Los Angeles and Riverside Counties, and Palm Springs or Chino Hills where room allows. Never write Orange County alone.
Topic pages may still target Orange County in the title and H1, but every `pages/*-orange-county.html` also says "We also serve parts of Los Angeles and Riverside Counties, plus Chino and Chino Hills." (linked to Service Areas) after its city list (owner, 2026-12-19). On pages about places outside Orange County, never call a linked page "our Orange County guide": write "our full guide" or "More on Viking repair".
Adding a city hub means adding that city to `llms.txt` and `pages/service-areas.html` in the same PR.
`coverage-claims` in `test/policy-guards.js` enforces the region wording, the city lists, the topic-page sentence and two retired phrases (owner, 2026-12-15).

---

The shared LocalBusiness `areaServed` list comes from `pages/service-areas.html`: after adding a city there, run `npm run build:area-served` (`npm test` fails on drift).

## Required SEO Elements in Every Article

Read `.claude/skills/seo-content/references/schema-templates.md` before writing or checking any page's `<head>` tags or JSON-LD. It holds the `<head>` block, the five JSON-LD templates and the LocalBusiness consistency policy (one `LocalBusiness` node per page); do not quote the templates from memory.

---

## Article Content Requirements

### Word count
- Minimum: 800 words of body copy
- Target: 1,200–1,800 words
- Longer is better for informational articles; keep transactional articles tighter

### Structure (required sections in order)
1. **Hero** — full-width image, H1 with primary keyword, publish date, read time
2. **Breadcrumb** — Home > Blog > Article Title
3. **Intro paragraph** — 2–3 sentences, includes primary keyword, hooks the reader
4. **Body** — 3–6 sections with H2 subheadings, each targeting a secondary keyword
5. **FAQ section** — 3–5 Q&A pairs matching common search questions (triggers FAQPage schema)
6. **CTA box** — "Need help in [City]? Call us or book online"
7. **Related articles** — 3 links to other blog posts

### FAQ requirements by page type
- **Articles:** 3–5 FAQs
- **Per-service hub pages:** 8+ FAQs covering brands serviced, cost ranges, warranty, same-day availability, repair vs replace, common symptoms
- **City landing pages:** 5+ FAQs specific to that city (response time, neighborhoods, ZIP codes covered)
- **Homepage:** 10–15 FAQs covering same-day, brand-specific (Samsung/LG/Whirlpool), pricing, warranty, online booking, built-in vs freestanding

### Mobile layout
Every page must follow `.claude/skills/mobile-design/SKILL.md` (responsive at 375px, nav collapse, `.nav-cta` hidden at `≤768px`, sticky Call/Request bar on articles too).
### Writing rules
- Lead with the reader's problem, not company info
- Include the target city naturally 3–5 times (not forced)
- Use real, specific details (repair timelines, part names, symptoms)
- Every section should answer a question the reader has
- No filler phrases ("In conclusion", "It goes without saying")
- **Estimated price ranges are allowed by default on hub pages** (service hubs, brand hubs, city hubs, cost hubs) **and on cost-focused articles** (repair-cost articles, repair-vs-replace guides). Use *ranges* (e.g. "$150–$650"), never flat rates (e.g. "$280"). Prices are estimates, not quotes.
- Every page or section that displays prices **must include this disclaimer verbatim** somewhere on the page (above the table is preferred):

  > *Estimates vary by brand, part availability, and diagnosis. Final quote is provided before repair.*

- Non-cost articles (DIY guides, symptom guides, maintenance guides) should still avoid prices unless cost is integral to the topic.
- `/review` flags as **FAIL**: any flat rate; any cost section missing the disclaimer; any non-cost article with prices but no clear cost-content angle.
- **Service-fee references — tiered rule (2026-05-14):** Two distinct contexts, never mixed:
  1. **Cost-estimate table row** (OC market framing) → always a **range**, tiered by brand:

     | Tier | Cost-table range | Applies to |
     |---|---|---|
     | Standard brands | `$75 – $100` | Service hubs + articles for refrigerator, washer, dryer, dishwasher, oven, freezer, microwave, disposal |
     | Premium brands | `$95 – $150` | Hubs + articles for Sub-Zero, Wolf, Viking, Thermador, Miele, U-Line |

     Row label: `Service call / diagnostic (generally credited toward repair if you proceed)`

  2. **"Our company fee" statement** (policy framing, anywhere in body copy, FAQ answers, schema, step descriptions) → **geography-tiered by county, flat within each tier** (owner, 2026-07-07; LA County confirmed uniform 2026-07-30):

     | Tier | Company fee | Cities |
     |---|---|---|
     | Orange County | **`$99`** | all OC cities |
     | **Los Angeles County** | **`$99`** | **all LA County cities, all brands** — the Gateway Cities (Pico Rivera, Whittier, Downey, Long Beach, Montebello, Santa Fe Springs, Norwalk) **and** the premium cities (Beverly Hills, Santa Monica, Pasadena, Manhattan Beach) |
     | **Riverside County** | **`$99`** | **all Riverside County cities we serve**: Riverside, Corona, Norco and Eastvale (all four un-parked 2026-12-08) and the Coachella Valley (Palm Springs, Cathedral City, Rancho Mirage, Palm Desert). |
     | **San Bernardino County** | **`$99`** | **Chino and Chino Hills only** (owner, 2026-10-11). No other San Bernardino County city is a stated service area; ask the owner before extending this row. |

**There is ONE company fee: `$99`, for every city and every brand, and it never varies by county, city or brand** (LA County is a single tier, owner decision 2026-07-30). Never write a per-brand or per-LA-city split: a Sub-Zero in Beverly Hills and a Whirlpool washer in Long Beach are both `$99`.
     Note this is separate from **service scope**: the four premium cities are marketed for premium brands only (`pages/luxury-appliance-repair-los-angeles-ca.html`). **Scheduling does NOT differ** — a technician is based in LA, so same-day service may be stated there as plainly as anywhere else. Brand scope is the only thing that makes those four cities different: not the fee, not the scheduling. **Scheduling is set by COVERAGE, never by drive length.** Technicians are based in Orange County, Los Angeles County and Palm Springs (the Coachella Valley). **Same-day service may be stated plainly, with no "when the schedule is open" hedge required (owner decision 2026-10-29: "let's keep same day claim as is. don't make conditional. If we are not available and customer doesn't want to wait they can always refuse our services anyways."). Do not "fix" existing same-day wording by adding hedges.** Never promise a same-day REPAIR (parts may need ordering); same-day refers to the visit or service. Orange County and Los Angeles County are same-day on that basis; never write that either county cannot do same-day. **Riverside County, as of 2026-12-08:** the Coachella Valley technician LIVES IN PALM SPRINGS and covers the nearby desert cities, so Palm Springs, Cathedral City, Rancho Mirage and Palm Desert are same-day, stated plainly; for complex jobs the Orange County technician travels out. Owner decision 2026-12-13: copy may name that technician as "AG" (how customer reviews refer to him), never by full name, for complex Coachella Valley jobs (sealed-system repairs such as brazing refrigerant lines, premium refrigerators); never imply AG does every job. The Palm Springs technician does the diagnostic visit and most repairs himself (owner, 2026-12-13). **Riverside, Corona, Norco and Eastvale were all UN-PARKED by owner decision 2026-12-08** (Corona was parked 2026-10-12, Riverside 2026-11-10, Norco and Eastvale 2026-10-12): all four hubs are live and indexed, linked from the nav, the Service Areas page, the contact form and `llms.txt`, and our Orange County technician team covers them. No city is parked. Same-day service may be stated plainly (the visit, never a same-day repair). Never describe any technician as Riverside-based, Corona-based, Norco-based, Eastvale-based or local to any of them, and never justify scheduling by distance. Do not "restore" the earlier next-available default wording. The limit is coverage, not distance: never justify a scheduling limit by the length of the drive, and never reintroduce a distance-based fee (history: `.claude/history/skills-history.md`, seo-content section).

     **Chino and Chino Hills (San Bernardino County), owner decision 2026-10-11:** same-day, stated plainly, exactly like Orange County. They are separate from the western-Riverside County cities (Riverside, Corona, Norco, Eastvale), even though the `areaServed` arrays list them beside Corona, Norco and Eastvale; do not carry any next-available default over to them. One combined hub, `pages/appliance-repair-chino-hills-ca.html`, covers both cities (added 2026-10-12); there is no separate Chino page by owner decision.

**A `$120` in a company-fee statement is a defect** (the Riverside `$120` tier was retired 2026-08-22). It stays valid inside a repair cost estimate ("$120 to $300 for a drain pump"); the check keys on the word "fee".

**Do not reintroduce a `$150` LA-premium tier** (specified and reversed by the owner on 2026-07-30).

Never state that Riverside County has no local technician (the owner corrected this on 2026-08-15), and never cite distance as a scheduling limit.

  Never state our fee as a *range* (it is a single flat value everywhere). Never put a company-fee value into a cost-table row (that row stays the brand-tiered *range* above). These contexts must stay separate.

### Human-like writing rules (required)
- **Never open with a keyword phrase as the subject.** Sentences like "A washing machine not spinning in Huntington Beach is..." or "Refrigerator repair in Santa Ana, CA is..." are unnatural and robotic. Start with the reader's experience instead: "You open the lid and the clothes are still soaking wet." or "Your oven stopped heating right before dinner."
- **Write like you're talking to a neighbor, not optimizing a page.** Use contractions (don't, you'll, it's) where they'd sound natural in speech.
- **Mix sentence lengths.** Short punchy sentences after longer ones create rhythm. Three long sentences in a row reads like a legal document.
- **Be specific, not vague.** "The igniter weakens and can't open the gas valve" is better than "there may be issues with certain components."
- **Don't announce what you're about to do.** Never write "In this article, we will explore..." — just start explaining.
- **Avoid passive voice stacking.** "The belt can be replaced by a technician" → "A technician replaces the belt."
- **City names belong in context, not at the top of every sentence.** "Huntington Beach homeowners" once is fine; using the city in every paragraph signals keyword stuffing to both readers and Google.

---

## Trust signals (required on homepage and all hub pages)

- **Testimonials:** every selection, display, location-label, reuse (a review on at most 2 hubs) and schema rule is in `.claude/skills/testimonial-selection/SKILL.md`; bodies come only from `data/testimonials.json`, verbatim.
- **Real photos.** Replace Unsplash hero/service images with photos of the actual technicians, vans, tools, or completed repairs as soon as available. Review photos (appliances customers showed in their reviews) live at `images/real/reviews/`, named `[appliance]-[brand-if-confirmed]-[reviewer-slug].webp`. The `images/real/reviewer-profiles/` path is reserved for genuine reviewer headshots — currently none exist, so the folder is absent from the repo. Never store appliance/repair photos under `reviewer-profiles/`.
- **Owner-uploaded business photos** (technicians, vans, tools, completed-repair shots — not tied to a specific customer review) live at `images/real/business/`, named `[category]-[description].jpg`. Use these as drop-in replacements for Unsplash hero/section imagery.
- **Verifiable badges.** Display contractor license number, EPA Section 608 cert (for refrigerant work), BBB rating + URL, Google Guaranteed if eligible. Never display badges without proof.
- **`AggregateRating`** is required on the homepage and every hub page and never on articles (see `references/schema-templates.md`); its value rules are in `testimonial-selection` ("Schema requirements"). Yelp is never folded into it; show Yelp as a separate visual link.

---

---

## Slug & File Naming

### Articles
Pattern: `articles/article-[appliance]-[city]-[type].html`

### Hub pages
- Service hub: `pages/[appliance]-repair-orange-county.html`
- City hub: `pages/appliance-repair-[city-slug]-ca.html`
- Service Areas hub: `pages/service-areas.html`

Rules:
- All lowercase, hyphens only
- City name: use the city slug (huntington-beach, santa-ana, garden-grove)
- Keep article slugs under 60 characters total; hub-page slugs may run slightly longer but should stay under 80
