/**
 * policy-guards.js: deterministic checks for standing rules that used to exist only as prose
 *
 * Each check turns a written rule (AGENTS.md, .claude/skills/*) into a pass/fail gate. All run
 * against `git ls-files` (so untracked scratch never counts) and all pass on the current tree
 * with no baseline: a violation introduced later fails immediately, there is nothing to ratchet.
 *
 * Scope for every check: tracked files, excluding `.agents/`, `pagefind/`, `node_modules/` and
 * redirect stubs (HTML carrying `http-equiv="refresh"`). `partials/` is excluded too, except
 * where a check says so (brand-name scans partials/*.html because the footer text is stamped
 * into every page from there).
 *
 * "Scanned text" (hvac-service, yelp-solicitation) = the HTML with <script>, <style>
 * and comments removed, tags replaced by a space, then the content of <meta name="description">,
 * og:description, twitter:description, og:title, twitter:title and every <img alt> appended.
 * Entities (&nbsp;, &amp;, &quot;, &#39;, numeric) are decoded and whitespace collapsed. Other
 * attributes (title, aria-label, ...) are NOT scanned. JSON-LD lives in <script>, so it is
 * excluded on purpose: areaServed arrays list cities that are not prose claims.
 *
 * Checks (name used in output):
 *   brand-name         "Fix Appliances Fast" is a URL, never a brand (checked after removing every
 *                      `fixappliancesfast.com`). Rule: .claude/skills/seo-content/SKILL.md.
 *   hvac-service       no HVAC / A/C repair / furnace repair SERVICE claim in scanned text. Narrow on
 *                      purpose: "a refrigerator is a heat pump" or "no air conditioning" are fine.
 *   retired-labels     no <a>/<button> whose class contains `btn`, or that sits inside
 *                      .sticky-mobile-bar, labelled exactly "Book a Repair", "Book Online" or
 *                      "Book Now" (renamed to "Request ..." 2026-11-11). Prose links such as
 *                      `or <a>book online</a>` are deliberately allowed: the owner left sentences alone.
 *   yelp-solicitation  no yelp.com/writeareview link and no Yelp review ask in scanned text ("review us
 *                      on Yelp", "rate us at Yelp", "leave us a Yelp review", ...).
 *   no-tailwind        no mention of Tailwind in .html, .css or package.json (removed 2026-05).
 *   canonical          every page has exactly one <link rel="canonical"> (HTML comments ignored) equal to
 *                      https://fixappliancesfast.com/ + its repo path (index.html maps to the root).
 *   faq-answer-placeholder  no indexed HTML page (redirect stubs and noindex pages skipped) has a
 *                      visible `.faq-a` element, or a JSON-LD `acceptedAnswer.text`, that is empty or
 *                      exactly `null` / `undefined` (trimmed, case-insensitive). An answer that merely
 *                      contains the word "null" in a sentence passes. Catches a template or script
 *                      that wrote a missing value into an answer (Norco warranty FAQ, 2026-12).
 *   unlinked-phone     the business number (949) 629-5365, in any format, must not appear in visible text
 *                      outside an <a> element (JSON-LD, meta and alt text are out of scope). Scans every
 *                      live page plus partials/*.html. One exact exception, PHONE_LABEL_ALLOW:
 *                      pages/contact.html prints it once as the label of its own tel: button (owner,
 *                      2026-12-09); any other count there still fails.
 *   dead-link          every <a> has an href that is present, non-empty, not exactly `#` and not
 *                      `javascript:`. In-page anchors such as `#main` are fine. Same scope.
 *   booking-control    a <button> labelled like a booking ask (request repair, book, schedule, call now/us)
 *                      must be type="submit" inside a <form>; and no element other than a, button or
 *                      input may carry a button class (btn, btn-*, sticky-call, sticky-book, nav-cta).
 *                      Same scope.
 *   search-index       pagefind-entry.json page_count equals the tracked articles/article-*.html count
 *                      (pure function searchIndexCheck, self-tested).
 *   required-files     robots.txt, sitemap.xml, llms.txt exist and are tracked (pure function
 *                      requiredFilesCheck, self-tested).
 *
 * What it deliberately does not catch: a brand/city/HVAC claim assembled by JavaScript at runtime,
 * text inside images, wording variants outside the listed patterns, and meaning (it is a text
 * scan, not a reader). A SELF-TEST runs first: every matcher must flag its violating fixture and
 * pass its clean fixture, otherwise the script exits 1 before touching the tree.
 *
 * Usage:
 *   node test/policy-guards.js
 */

'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const SITE = 'https://fixappliancesfast.com/';

// ---------- helpers ----------

function isStub(html) {
  return /http-equiv\s*=\s*["']refresh["']/i.test(html);
}

function decodeEntities(str) {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
}

function stripInert(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style\s*>/gi, ' ');
}

function attrValue(tag, name) {
  const m = new RegExp('\\s' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')', 'i').exec(tag);
  return m ? (m[1] !== undefined ? m[1] : m[2]) : null;
}

const META_KEYS = ['description', 'og:description', 'twitter:description', 'og:title', 'twitter:title'];

// Content of the description/title metas and every img alt, in document order.
function attributeText(html) {
  const clean = stripInert(html);
  const out = [];
  for (const tag of clean.match(/<(?:meta|img)\b[^>]*>/gi) || []) {
    if (/^<meta/i.test(tag)) {
      const key = (attrValue(tag, 'name') || attrValue(tag, 'property') || '').toLowerCase();
      if (META_KEYS.includes(key)) out.push(attrValue(tag, 'content') || '');
    } else {
      out.push(attrValue(tag, 'alt') || '');
    }
  }
  return out;
}

function visibleText(html) {
  return decodeEntities(stripInert(html).replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

// HTML: visible text plus the scanned attributes. For llms.txt the file is already plain text.
function textOf(rel, content) {
  if (!rel.endsWith('.html')) return content.replace(/\s+/g, ' ');
  const attrs = attributeText(content).map((a) => decodeEntities(a).replace(/\s+/g, ' ').trim()).filter(Boolean);
  return [visibleText(content)].concat(attrs).join(' | ');
}

function snippet(text, m) {
  const s = Math.max(0, m.index - 30);
  return text.slice(s, m.index + m[0].length + 30);
}

// Returns inner-HTML ranges of every element whose opening tag carries `className`.
function elementsWithClass(html, className) {
  const out = [];
  const openRe = new RegExp('<([a-zA-Z][a-zA-Z0-9]*)\\b[^>]*class\\s*=\\s*["\'][^"\']*\\b' + className + '\\b[^"\']*["\'][^>]*>', 'g');
  let m;
  while ((m = openRe.exec(html))) {
    const tag = m[1].toLowerCase();
    const tagRe = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'gi');
    tagRe.lastIndex = m.index + m[0].length;
    let depth = 1;
    let t;
    let end = html.length;
    while ((t = tagRe.exec(html))) {
      depth += t[1] ? -1 : 1;
      if (depth === 0) { end = t.index; break; }
    }
    out.push([m.index, end]);
  }
  return out;
}

// Business number in any common format: (949) 629-5365, 949-629-5365, 949.629.5365, 9496295365.
const PHONE_RE = /(?:\(\s*949\s*\)|\b949)[\s.\-]?629[\s.\-]?5365\b/g;

// Exact count of plain (unlinked) numbers a page may print. pages/contact.html: the "Call CTA" box
// prints the number as its label directly above its own tel: "Call Us Now" button (owner-accepted
// 2026-12-09). Any other count on that page, or any plain number elsewhere, fails.
const PHONE_LABEL_ALLOW = { 'pages/contact.html': 1 };

// A <button> with one of these labels is a booking control and must submit a form.
const BOOKING_LABEL_RE = /\b(request (a )?repair|book|schedule|call (now|us))\b/i;

// Classes that style an element as a button; on anything but a/button/input it has no link.
const BUTTON_CLASS_RE = /^(btn([-_][\w-]+)?|sticky-call|sticky-book|nav-cta)$/;

// ---------- matchers: (relPath, content) -> array of violation strings ----------

const matchers = {
  'brand-name': (rel, content) => {
    const stripped = content.replace(/fixappliancesfast\.com/gi, '');
    const m = /Fix Appliances Fast/i.exec(stripped);
    return m ? [`brand written as "Fix Appliances Fast": ...${snippet(stripped, m).replace(/\s+/g, ' ')}...`] : [];
  },

  'hvac-service': (rel, content) => {
    const text = textOf(rel, content);
    const m = /\b(HVAC|A\/C repair|AC repair|air[- ]conditioner repair|air[- ]conditioning repair|furnace repair)\b/i.exec(text);
    return m ? [`HVAC/A-C service claim: ...${snippet(text, m)}...`] : [];
  },

  'retired-labels': (rel, content) => {
    if (!rel.endsWith('.html')) return [];
    const bad = [];
    const sticky = elementsWithClass(content, 'sticky-mobile-bar');
    const re = /<(a|button)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi;
    let m;
    while ((m = re.exec(content))) {
      const attrs = m[2];
      const cls = (/class\s*=\s*["']([^"']*)["']/i.exec(attrs) || [, ''])[1];
      const inSticky = sticky.some(([s, e]) => m.index > s && m.index < e);
      if (!/btn/i.test(cls) && !inSticky) continue;
      const label = m[3].replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim();
      if (/^(book a repair|book online|book now)$/i.test(label)) bad.push(`retired button label "${label}"`);
    }
    return bad;
  },

  'yelp-solicitation': (rel, content) => {
    const bad = [];
    if (/yelp\.com\/writeareview/i.test(content)) bad.push('link to yelp.com/writeareview');
    const text = textOf(rel, content);
    const m = /review us on yelp|leave (us )?a review on yelp|write (us )?a review on yelp|(review|rate)\W+us\W+(on|at)\W+yelp|\b(leave|write|post)\b[^.<]{0,20}\byelp\s+review/i.exec(text);
    if (m) bad.push(`Yelp review solicitation: "${m[0]}"`);
    return bad;
  },

  'no-tailwind': (rel, content) => (/tailwind/i.test(content) ? ['mentions Tailwind'] : []),

  'faq-answer-placeholder': (rel, content) => {
    if (!rel.endsWith('.html')) return [];
    const bad = [];
    const isPlaceholder = (s) => /^(null|undefined)?$/i.test(s.trim());
    // Visible answers: every element with class faq-a.
    for (const [s, e] of elementsWithClass(content, 'faq-a')) {
      const inner = content.slice(s, e).replace(/^<[^>]*>/, '');
      const text = decodeEntities(inner.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
      if (isPlaceholder(text)) bad.push(`visible .faq-a is ${text === '' ? 'empty' : `"${text}"`}`);
    }
    // FAQPage JSON-LD: every acceptedAnswer.text.
    const walk = (node) => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node || typeof node !== 'object') return;
      if (node.acceptedAnswer && typeof node.acceptedAnswer === 'object') {
        const t = node.acceptedAnswer.text;
        if (typeof t !== 'string' || isPlaceholder(t)) bad.push(`JSON-LD acceptedAnswer.text is ${typeof t === 'string' && t.trim() ? `"${t.trim()}"` : 'empty or missing'}${node.name ? ` (question: ${String(node.name).slice(0, 60)})` : ''}`);
      }
      Object.values(node).forEach(walk);
    };
    const ld = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi;
    let m;
    while ((m = ld.exec(content))) {
      try { walk(JSON.parse(m[1])); } catch (e) { /* malformed JSON-LD is another check's job */ }
    }
    return bad;
  },

  'unlinked-phone': (rel, content) => {
    if (!rel.endsWith('.html')) return [];
    const text = decodeEntities(stripInert(content).replace(/<a\b[\s\S]*?<\/a\s*>/gi, ' ').replace(/<[^>]+>/g, ' '))
      .replace(/\s+/g, ' ')
      .trim();
    const hits = [];
    const re = new RegExp(PHONE_RE.source, 'g');
    let m;
    while ((m = re.exec(text))) hits.push(`phone number printed without a tel: link: ...${snippet(text, m)}...`);
    const allowed = PHONE_LABEL_ALLOW[rel] || 0;
    if (hits.length === allowed) return [];
    if (allowed) hits.push(`allowance for ${rel} is ${allowed} plain number(s) but ${hits.length} found; update PHONE_LABEL_ALLOW in test/policy-guards.js`);
    return hits;
  },

  'dead-link': (rel, content) => {
    if (!rel.endsWith('.html')) return [];
    const clean = stripInert(content);
    const bad = [];
    const re = /<a\b[^>]*>/gi;
    let m;
    while ((m = re.exec(clean))) {
      let href = attrValue(m[0], 'href');
      if (href === null) {
        const u = /\shref\s*=\s*([^\s>"']+)/i.exec(m[0]);
        href = u ? u[1] : null;
      }
      const v = href === null ? '' : href.trim();
      if (v !== '' && v !== '#' && !/^javascript:/i.test(v)) continue;
      const after = clean.slice(m.index + m[0].length);
      const end = after.search(/<\/a\s*>/i);
      const label = decodeEntities((end < 0 ? after.slice(0, 200) : after.slice(0, end)).replace(/<[^>]+>/g, ' '))
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 50);
      bad.push(`<a> with href=${href === null || v === '' ? (href === null ? 'missing' : '""') : v} goes nowhere: "${label}"`);
    }
    return bad;
  },

  'booking-control': (rel, content) => {
    if (!rel.endsWith('.html')) return [];
    const clean = stripInert(content);
    const bad = [];
    const forms = [];
    const formRe = /<form\b[^>]*>[\s\S]*?<\/form\s*>/gi;
    let f;
    while ((f = formRe.exec(clean))) forms.push([f.index, f.index + f[0].length]);
    // (a) booking-labelled <button> must be a submit button inside a form.
    const btnRe = /<button\b([^>]*)>([\s\S]*?)<\/button\s*>/gi;
    let m;
    while ((m = btnRe.exec(clean))) {
      const label = decodeEntities(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
      if (!BOOKING_LABEL_RE.test(label)) continue;
      // FAQ accordion toggles are questions ("Can I book online?"), not booking controls.
      if (/(^|\s)faq-q(\s|$)/.test(attrValue(m[0], 'class') || '')) continue;
      const type = (attrValue(m[0], 'type') || '').trim().toLowerCase();
      const inForm = forms.some(([s, e]) => m.index > s && m.index < e);
      if (type !== 'submit' || !inForm) bad.push(`<button> "${label.slice(0, 50)}" goes nowhere (needs type="submit" inside a <form>)`);
    }
    // (b) button-styled element that is not a link, button or input.
    const openRe = /<([a-zA-Z][\w-]*)\b([^>]*)>/g;
    while ((m = openRe.exec(clean))) {
      const tag = m[1].toLowerCase();
      if (tag === 'a' || tag === 'button' || tag === 'input') continue;
      const cls = (attrValue(m[0], 'class') || '').split(/\s+/).filter(Boolean);
      const hit = cls.find((c) => BUTTON_CLASS_RE.test(c));
      if (hit) bad.push(`<${tag}> styled as a button (class "${hit}") but is not a link`);
    }
    return bad;
  },

  'canonical': (rel, content) => {
    if (isStub(content)) return [];
    const tags = (content.replace(/<!--[\s\S]*?-->/g, ' ').match(/<link\b[^>]*>/gi) || []).filter((t) => /rel\s*=\s*["']canonical["']/i.test(t));
    if (tags.length !== 1) return [`expected exactly 1 canonical link, found ${tags.length}`];
    const href = (/href\s*=\s*["']([^"']*)["']/i.exec(tags[0]) || [, ''])[1];
    const expected = rel === 'index.html' ? SITE : SITE + rel;
    return href === expected ? [] : [`canonical is ${href}, expected ${expected}`];
  },
};

// ---------- pure checks (inputs passed in, so the self-test can drive them) ----------

function searchIndexCheck(pageCount, articleCount) {
  return pageCount === articleCount ? [] : [`pagefind/pagefind-entry.json page_count is ${pageCount}, but ${articleCount} articles/article-*.html are tracked. Run \`npm run build:search\` and commit pagefind/.`];
}

function requiredFilesCheck(trackedPaths, exists) {
  const set = new Set(trackedPaths);
  const out = [];
  for (const f of ['robots.txt', 'sitemap.xml', 'llms.txt']) {
    if (!set.has(f) || (exists && !exists(f))) out.push(`${f} is missing or not tracked`);
  }
  return out;
}

// ---------- self-test ----------

const fixtures = {
  'brand-name': {
    bad: ['x.html', '<p>Call Fix Appliances Fast today</p>'],
    good: ['x.html', '<a href="https://fixappliancesfast.com/">Universal Appliances Repair</a>'],
  },
  'hvac-service': {
    bad: ['x.html', '<p>We also offer HVAC and furnace repair.</p>'],
    good: ['x.html', '<p>A refrigerator is a heat pump; the building has no air conditioning.</p>'],
  },
  'retired-labels': {
    bad: ['x.html', '<a class="btn-primary" href="/c">Book a Repair</a>'],
    good: ['x.html', '<p>or <a href="../pages/contact.html">book online</a> today</p><a class="btn-primary" href="/c">Request a Repair</a>'],
  },
  'yelp-solicitation': {
    bad: ['x.html', '<a href="https://www.yelp.com/writeareview/biz/abc">Review us</a>'],
    good: ['x.html', '<a href="https://www.yelp.com/biz/abc">Our Yelp page</a>'],
  },
  'no-tailwind': {
    bad: ['x.css', '/* uses Tailwind */'],
    good: ['x.css', 'body { margin: 0 }'],
  },
  'faq-answer-placeholder': {
    bad: ['x.html', '<div class="faq-a">null</div>'],
    good: ['x.html', '<div class="faq-a">Yes. We cover it.</div><script type="application/ld+json">{"@type":"FAQPage","mainEntity":[{"@type":"Question","name":"Q?","acceptedAnswer":{"@type":"Answer","text":"Yes."}}]}</script>'],
  },
  'canonical': {
    bad: ['pages/a.html', '<link rel="canonical" href="https://fixappliancesfast.com/pages/b.html">'],
    good: ['pages/a.html', '<link rel="canonical" href="https://fixappliancesfast.com/pages/a.html">'],
  },
  'unlinked-phone': {
    bad: ['x.html', '<p>Call (949) 629-5365 today</p>'],
    good: ['x.html', '<p>Call <a href="tel:+19496295365">(949) 629-5365</a></p><script type="application/ld+json">{"text":"Call (949) 629-5365"}</script>'],
  },
  'dead-link': {
    bad: ['x.html', '<a>Request a Repair</a>'],
    good: ['x.html', '<a href="#main">Skip</a><a href="tel:+19496295365">Call</a>'],
  },
  'booking-control': {
    bad: ['x.html', '<button class="x">Request a Repair</button>'],
    good: ['x.html', '<form action="/f"><button type="submit">Request a Repair</button></form><button>Send another request</button><button class="faq-q">How much does a service call cost?</button>'],
  },
};

// Extra cases beyond one bad/good pair per matcher: [matcher, rel, content, shouldFlag, label].
const cases = [
  ['yelp-solicitation', 'x.html', '<p>Leave us a Yelp review</p>', true, 'leave us a Yelp review'],
  ['yelp-solicitation', 'x.html', '<p>Rate us on Yelp!</p>', true, 'rate us on Yelp'],
  ['yelp-solicitation', 'x.html', '<p>Please review us at Yelp.</p>', true, 'review us at Yelp'],
  ['yelp-solicitation', 'x.html', '<p>Write a Yelp review today</p>', true, 'write a Yelp review'],
  ['yelp-solicitation', 'x.html', '<p>Find us on Yelp or Google.</p>', false, 'plain mention of Yelp'],
  ['yelp-solicitation', 'x.html', '<p>Our rating on Yelp is 4.2</p>', false, 'honest rating on Yelp'],
  ['yelp-solicitation', 'x.html', '<p>Read a review on Yelp</p>', false, 'read a review on Yelp'],
  ['hvac-service', 'x.html', '<meta name="description" content="Fast HVAC repair">', true, 'HVAC in meta description'],
  ['hvac-service', 'x.html', '<meta property="og:title" content="Furnace repair now">', true, 'furnace repair in og:title'],
  ['hvac-service', 'x.html', '<img src="a.jpg" alt="Technician doing A/C&nbsp;repair">', true, 'A/C repair in img alt with &nbsp;'],
  ['hvac-service', 'x.html', '<meta name="description" content="Refrigerator repair"><img alt="A refrigerator">', false, 'clean meta and alt'],
  ['hvac-service', 'x.html', '<script type="application/ld+json">{"description":"HVAC repair"}</script>', false, 'HVAC only in JSON-LD'],
  ['faq-answer-placeholder', 'x.html', '<script type="application/ld+json">{"@type":"FAQPage","mainEntity":[{"@type":"Question","name":"Q?","acceptedAnswer":{"@type":"Answer","text":"null"}}]}</script>', true, 'JSON-LD answer text "null"'],
  ['faq-answer-placeholder', 'x.html', '<div class="faq-a">  </div>', true, 'empty visible answer'],
  ['faq-answer-placeholder', 'x.html', '<div class="faq-a"><span></span></div>', true, 'visible answer with only an empty tag'],
  ['faq-answer-placeholder', 'x.html', '<script type="application/ld+json">{"mainEntity":[{"acceptedAnswer":{"text":""}}]}</script>', true, 'empty JSON-LD answer'],
  ['faq-answer-placeholder', 'x.html', '<div class="faq-a">Undefined</div>', true, 'visible answer "Undefined"'],
  ['faq-answer-placeholder', 'x.html', '<div class="faq-a">The value is null when no part is needed.</div>', false, 'answer merely containing the word null'],
  ['faq-answer-placeholder', 'x.html', '<script type="application/ld+json">{"mainEntity":[{"acceptedAnswer":{"text":"A null reading means the sensor failed."}}]}</script>', false, 'JSON-LD answer containing the word null'],
  ['canonical', 'pages/a.html', '<!-- <link rel="canonical" href="https://fixappliancesfast.com/pages/b.html"> --><link rel="canonical" href="https://fixappliancesfast.com/pages/a.html">', false, 'commented canonical ignored'],
  ['canonical', 'pages/a.html', '<!-- <link rel="canonical" href="https://fixappliancesfast.com/pages/a.html"> -->', true, 'only a commented canonical'],
  ['unlinked-phone', 'x.html', '<p>Call 949-629-5365</p>', true, 'dashed number'],
  ['unlinked-phone', 'x.html', '<p>Call 949.629.5365</p>', true, 'dotted number'],
  ['unlinked-phone', 'x.html', '<p>Call 9496295365</p>', true, 'bare digits'],
  ['unlinked-phone', 'x.html', '<meta name="description" content="Call (949) 629-5365">', false, 'number only in meta description'],
  ['unlinked-phone', 'x.html', '<a href="tel:+19496295365"><span>(949)</span> <span>629-5365</span></a>', false, 'number in an a with nested spans'],
  ['unlinked-phone', 'pages/contact.html', '<div>(949) 629-5365</div><a href="tel:+19496295365">Call Us Now</a>', false, 'contact.html single allowed label'],
  ['unlinked-phone', 'pages/contact.html', '<div>(949) 629-5365</div><p>or 949-629-5365</p>', true, 'contact.html two plain numbers'],
  ['unlinked-phone', 'pages/contact.html', '<a href="tel:+19496295365">Call Us Now</a>', true, 'contact.html allowance not used'],
  ['dead-link', 'x.html', '<a href="#">x</a>', true, 'href="#"'],
  ['dead-link', 'x.html', '<a href="">x</a>', true, 'empty href'],
  ['dead-link', 'x.html', '<a href="javascript:void(0)">x</a>', true, 'javascript: href'],
  ['dead-link', 'x.html', '<a href="JavaScript:void(0)">x</a>', true, 'JavaScript: href, mixed case'],
  ['dead-link', 'x.html', '<a href="#cost-table">Costs</a>', false, 'in-page anchor'],
  ['dead-link', 'x.html', '<abbr title="x">AC</abbr><article>y</article>', false, 'abbr and article are not anchors'],
  ['booking-control', 'x.html', '<span class="btn-primary">Request a Repair</span>', true, 'span styled btn-primary'],
  ['booking-control', 'x.html', '<div class="sticky-book">Request Repair</div>', true, 'div styled sticky-book'],
  ['booking-control', 'x.html', '<form><button type="button">Book now</button></form>', true, 'booking button not submit'],
  ['booking-control', 'x.html', '<button>Send another request</button>', false, 'Send another request is not a booking label'],
  ['booking-control', 'x.html', '<button class="faq-q">How much does a service call cost?</button>', false, 'service call in a faq button'],
  ['booking-control', 'x.html', '<button class="faq-q" aria-expanded="false">Can I book appliance repair online?</button>', false, 'faq accordion question containing book'],
  ['booking-control', 'x.html', '<div class="sticky-mobile-bar"><a class="btn-primary" href="/c">Request Repair</a></div>', false, 'btn on a link, sticky-mobile-bar container'],
];

function selfTest() {
  const problems = [];
  for (const [name, rel, content, shouldFlag, label] of cases) {
    const flagged = matchers[name](rel, content).length > 0;
    if (flagged !== shouldFlag) problems.push(`${name}: ${label}: expected ${shouldFlag ? 'flag' : 'pass'}`);
  }
  // pure checks
  if (searchIndexCheck(75, 75).length) problems.push('search-index: equal counts flagged');
  if (!searchIndexCheck(74, 75).length) problems.push('search-index: count mismatch not flagged');
  if (!searchIndexCheck(undefined, 75).length) problems.push('search-index: missing page_count not flagged');
  if (requiredFilesCheck(['robots.txt', 'sitemap.xml', 'llms.txt']).length) problems.push('required-files: complete list flagged');
  if (requiredFilesCheck(['robots.txt', 'sitemap.xml']).length !== 1) problems.push('required-files: missing llms.txt not flagged');
  if (requiredFilesCheck(['robots.txt', 'sitemap.xml', 'llms.txt'], (f) => f !== 'robots.txt').length !== 1) problems.push('required-files: absent-on-disk file not flagged');
  for (const [name, f] of Object.entries(fixtures)) {
    if (!matchers[name](...f.bad).length) problems.push(`${name}: did not flag its violating fixture`);
    const g = matchers[name](...f.good);
    if (g.length) problems.push(`${name}: flagged its clean fixture (${g[0]})`);
  }
  // sticky-bar context: an unclassed link inside the bar is covered, one outside is not.
  const bar = '<div class="sticky-mobile-bar"><a href="/c">Book Now</a></div><a href="/d">Book Now</a>';
  if (matchers['retired-labels']('x.html', bar).length !== 1) problems.push('retired-labels: sticky-bar scoping wrong');
  return problems;
}

// ---------- tree scan ----------

const EXCLUDED = ['.agents/', 'pagefind/', 'node_modules/'];

function tracked() {
  const out = execFileSync('git', ['ls-files', '-z'], { cwd: root, maxBuffer: 1024 * 1024 * 64 });
  return out.toString('utf8').split('\0').filter(Boolean).filter((f) => !EXCLUDED.some((p) => f.startsWith(p)));
}

function main() {
  const st = selfTest();
  if (st.length) {
    console.error('policy-guards: SELF-TEST FAILED, matchers are not trustworthy:');
    st.forEach((p) => console.error('  ' + p));
    process.exit(1);
  }

  const all = tracked();
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  const isHtml = (f) => f.endsWith('.html');
  const inPartials = (f) => f.startsWith('partials/');
  const failures = [];
  const counts = {};
  const run = (name, files, fn) => {
    counts[name] = files.length;
    for (const f of files) {
      let content;
      try { content = read(f); } catch (e) { continue; }
      for (const v of fn(f, content)) failures.push(`[${name}] ${f}: ${v}`);
    }
  };

  const pagesHtml = all.filter((f) => isHtml(f) && !inPartials(f));
  const textFiles = pagesHtml.concat(all.includes('llms.txt') ? ['llms.txt'] : []);
  const liveHtml = (f) => !isStub(read(f));

  run('brand-name', all.filter((f) => (isHtml(f) && !f.startsWith('test/')) || f === 'llms.txt'), matchers['brand-name']);
  run('hvac-service', textFiles, matchers['hvac-service']);
  run('retired-labels', pagesHtml, matchers['retired-labels']);
  run('yelp-solicitation', textFiles, matchers['yelp-solicitation']);
  run('no-tailwind', all.filter((f) => isHtml(f) || f.endsWith('.css') || f === 'package.json'), matchers['no-tailwind']);
  run('canonical', pagesHtml.filter((f) => !f.startsWith('test/') && liveHtml(f)), matchers['canonical']);
  run('faq-answer-placeholder', pagesHtml.filter((f) => !f.startsWith('test/') && liveHtml(f) && !/<meta[^>]+name\s*=\s*["']robots["'][^>]*noindex/i.test(read(f))), matchers['faq-answer-placeholder']);

  // Links and booking controls: every page plus partials/ (footer and nav are stamped from there).
  const linkFiles = all.filter((f) => isHtml(f) && !f.startsWith('test/') && liveHtml(f));
  run('unlinked-phone', linkFiles, matchers['unlinked-phone']);
  run('dead-link', linkFiles, matchers['dead-link']);
  run('booking-control', linkFiles, matchers['booking-control']);

  // search-index
  const articles = all.filter((f) => /^articles\/article-.*\.html$/.test(f));
  counts['search-index'] = articles.length;
  try {
    const entry = JSON.parse(read('pagefind/pagefind-entry.json'));
    const n = entry.languages && entry.languages.en && entry.languages.en.page_count;
    searchIndexCheck(n, articles.length).forEach((v) => failures.push(`[search-index] ${v}`));
  } catch (e) {
    failures.push(`[search-index] cannot read pagefind/pagefind-entry.json: ${e.message}. Run \`npm run build:search\` and commit pagefind/.`);
  }

  // required-files
  const tracked0 = execFileSync('git', ['ls-files', '-z'], { cwd: root }).toString('utf8').split('\0');
  counts['required-files'] = tracked0.length;
  requiredFilesCheck(tracked0, (f) => fs.existsSync(path.join(root, f))).forEach((v) => failures.push(`[required-files] ${v}`));

  if (failures.length) {
    console.error(`policy-guards: ${failures.length} violation(s):`);
    failures.forEach((v) => console.error('  ' + v));
    process.exit(1);
  }

  console.log(`policy-guards: ${Object.keys(fixtures).length} matchers + ${cases.length} extra cases self-tested, then ${all.length} tracked files scanned (${pagesHtml.length} html pages, ${articles.length} articles), ${Object.keys(counts).length} checks. OK`);
}

main();
