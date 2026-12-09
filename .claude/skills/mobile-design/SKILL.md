---
name: mobile-design
description: Use whenever writing, editing, or reviewing any HTML or CSS on any page of this site, including the homepage, a hub page, a static page, or an article, and no matter how small the change looks (a spacing tweak, a new section, a form field, a nav change). Applies even when the request never mentions mobile, phones, or responsive design and only describes a desktop-looking change.
---

**When NOT to use this skill:** this skill governs layout, breakpoints, and mobile chrome only.
For what the page should say, use `seo-content`; for whether a piece of content (a testimonial
card, a price) belongs on the page at all, use the matching content skill instead.

# Mobile Design Rules

The site must work on a real phone first, not just a desktop browser shrunk down. Every page Claude touches must satisfy these rules before the PR can merge.

---

## Required breakpoints

Add these `@media` queries to `shared.css` and to any inline `<style>` block in a page:

| Breakpoint | When it applies | Use it for |
|---|---|---|
| `(max-width: 768px)` | Tablets and phones | Stack grids, hide desktop nav, scale heroes |
| `(max-width: 480px)` | Phones only | Tighter padding, smaller hero, hide non-essential floats |

A page that only uses `(max-width: 1024px)` is **not** compliant; the `shared.css` rules at these two breakpoints are the reference implementation.

---

## Required overrides

The `≤ 768px` and `≤ 480px` overrides (stacked grids, hero and section sizing, nav hide, sticky bar on) live in `shared.css`; copy them from there, not from memory. Articles do not link `shared.css` and carry their own inline copy.

---

## Hamburger menu (required at `≤ 768px`)

- The nav, hamburger drawer and its JS are single-sourced (`partials/nav-main.html`, `partials/nav-article.html`, `site.js`); never hand-write them on a page. Keep the `Call` (`tel:`) link visible at every breakpoint.
- **Hide the header `Request a Repair` button (`.nav-cta`) at `≤ 768px`**, alongside `.nav-links`: the header only has room for logo + phone + hamburger, and Request lives in the sticky bottom bar and the drawer. Articles carry their own inline nav CSS (no `shared.css`), so each article needs this rule in its own `@media (max-width: 768px)` block; the `article-mobile-chrome` check in `npm test` enforces it.

---

## Sticky bottom Call / Request bar (required on homepage, hub pages, AND articles)

Below 768px, a fixed-position bar at the bottom of the viewport:

```html
<div class="sticky-mobile-bar" role="region" aria-label="Quick contact">
  <a href="tel:+19496295365" class="sticky-call"><span aria-hidden="true">📞</span> Call Now</a>
  <a href="pages/contact.html" class="sticky-book">Request Repair</a>
</div>
```

Rules:
- Keep `role="region" aria-label="Quick contact"` and the `aria-hidden` phone emoji: an `aria-label` on a bare `div` is ignored by assistive tech. The `sticky-bar-a11y` check enforces both.
- `position: fixed; bottom: 0; left: 0; right: 0; z-index: 200;`
- 50/50 split, each half is a 44×44px+ tap target
- Add `padding-bottom: 64px` to `<body>` so content isn't covered
- Hidden at `min-width: 769px` (desktop already has a header CTA)
- **Required on every article too** (standard since 2026-07-19). Articles carry their own inline CSS, so the three `.sticky-mobile-bar` / `.sticky-call` / `.sticky-book` rules, the `≤768px` activation (`body { padding-bottom: 64px }`, bar `display: flex`) and the markup must all be in the article itself, with the Request link at `../pages/contact.html`. The `article-mobile-chrome` check fails an article without them; cloning a recent article brings all of it.

---

## Tap target sizes

Every clickable element must be at least **44 × 44px** on mobile per Apple HIG and WCAG 2.1.

Enforced for `<a>` height by the tap-target sweep in `test/functional.spec.js` (baseline `test/tap-target-baseline.json`, may only shrink). `<button>` and width are not measured: check those by hand (FAQ accordion buttons, the testimonials filter pills).

---

## Hero and heading scaling

- Desktop `<h1>` may run 48–56px; mobile `<h1>` must be 28–34px.
- Subhead `<p>` under the hero: 13–14px on mobile, never below 13px.
- Trust badges: must wrap with `flex-wrap: wrap` and never overflow the viewport.

---

## Form rules (contact / booking)

- Stack fields vertically on mobile — no two-column layouts.
- Above-the-fold fields on mobile: Name, Phone, City, Appliance Type, Message. Anything else moves below the fold.
- City and Appliance Type are `<select>` dropdowns, never free-text.
- Inputs must be 16px font minimum on mobile (smaller fonts trigger iOS auto-zoom).

---

## Portrait job photos

A free-standing job photo on a city hub (`<figure class="job-photo">`, not in a fixed-height grid)
should size its `<img>` with `width:100%;max-width:360px;height:auto`. A fixed `height` is allowed
only when paired with `object-fit` to keep a multi-photo row aligned (e.g.
`pages/appliance-repair-mission-viejo-ca.html` uses `height:480px;object-fit:cover`). A bare fixed
height, with no `object-fit`, stretches or squishes a portrait-orientation photo (taller than wide, e.g. 768x1024) to fill
a box whose aspect ratio doesn't match the source image; `height:auto` lets the browser derive
height from the image's own intrinsic ratio instead.

```html
<img src="..." style="width:100%;max-width:360px;height:auto;border-radius:12px;display:block;margin:0 auto;">
```

**This does not apply to `.card-photo`** (the fixed 240px-tall grid used on `pages/recent-repairs.html`
and similar galleries): that box is deliberately a fixed height so cards align in a row, so a portrait
source there is corrected with `style="object-fit:contain;"` on the `<img>` instead, not `height:auto`
(which would break the row alignment `.card-photo` exists to guarantee). Use `height:auto` only where
the image controls its own container height; use `object-fit:contain` where the container height is
fixed and the image must fit inside it without stretching.

## Decorative elements

- "Sticky note" style elements positioned with negative offsets (`right: -24px`) must be re-anchored or hidden on mobile to avoid clipping off-screen.

---

## Testing checklist (run before every PR)

A PR that touches HTML or CSS is not ready to merge until:

- [ ] Manual check at 375 × 812 (iPhone) and 414 × 896 (iPhone Plus) shows no horizontal scroll
- [ ] Hamburger opens, closes, and is keyboard accessible
- [ ] Sticky bar visible on mobile, hidden on desktop
- [ ] Tap-target sweep green in CI (`test/functional.spec.js`, see "Tap target sizes")
- [ ] Hero `<h1>` is fully visible without scrolling on a 375px viewport
- [ ] No element clips off the right edge of the viewport
