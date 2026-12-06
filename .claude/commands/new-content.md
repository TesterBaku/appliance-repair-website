# Create New Content

Scaffold a new article, hub page, or city/service landing page based on user input.

## Step 0 — Read the rule skills first
Before writing anything, read:
- `.claude/skills/seo-content/SKILL.md` (brand canonicalization, AI answer block, schema templates, FAQ counts)
- `.claude/skills/mobile-design/SKILL.md` (breakpoints, hamburger, sticky bar, tap-target sizes)

## Ask the user for (if not already provided):
- **Type**: `article`, `service-hub`, `city-page`, or `page`
- **Title**: the page/article title
- **Slug**: filename without `.html`
  - Article: `article-[appliance]-[city]-[type]` → goes in `articles/`
  - Service hub: `[appliance]-repair-orange-county` → goes in `pages/`
  - City page: `appliance-repair-[city-slug]-ca` → goes in `pages/`
- **Summary**: 1–2 sentence description of the content
- **Topic keywords**: to guide the body content
- **Target city** (for articles and city pages)

## Steps

### 1. Pick the right template
- **Article**: copy structure from `articles/article-fridge-maintenance.html`
- **Service hub** (e.g., refrigerator-repair-orange-county): copy from a redesigned hub of the same type (one carrying `class="expect-strip"`), never from `pages/services.html`; the `hub-redesign` check in `npm test` fails a hub without the strip
- **City page**: copy from a redesigned city hub (one carrying `class="expect-strip"`, e.g. `pages/appliance-repair-long-beach-ca.html`); the AI answer block goes in a `.service-area` section before the FAQ
- **Page**: copy from the most similar existing `pages/*.html`

### 2. Required content blocks
Every new file needs the head tags, the JSON-LD schemas, the AI answer block (homepage and hubs), the FAQ minimum for its page type, real testimonials only, brand mentions, a CTA box and 3 related-article links, exactly as specified in `.claude/skills/seo-content/SKILL.md` and `references/schema-templates.md`, plus the mobile rules in `.claude/skills/mobile-design/SKILL.md`.
### 3. Update related files
- **Article**: add a card to `pages/blog.html`
- **Article**: also copy the card into the matching `pages/blog/<category>.html` (`../../` paths), then run `npm run build:blog-counts`
- **Hub or city page**: nav and footer are injected partials; edit `partials/nav-main.html` / `partials/footer.html` (never a page's own `<nav>` or `<footer>`), then run `npm run build:partials`
- **Any new page**: run `npm run build:sitemap` and commit the result (never hand-edit `sitemap.xml`)

### 4. Branch and commit
- Create branch: `content/<slug>` (or `feat/<slug>` for a hub page)
- Never use `placehold.co`; prefer real photos from `images/real/` or an attributed Unsplash photo

### 5. Pre-merge verification
- Confirm file is at the correct path
- List all files created/modified
- Run Schema Markup Validator on the new page (paste URL or HTML)
- Confirm canonical and OG URLs use `fixappliancesfast.com`
