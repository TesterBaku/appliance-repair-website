/**
 * html-integrity.js — raw HTML quality checks
 *
 * Three checks, all EXIT 1 on failure:
 *
 *   doctype  — every .html file must start with exactly `<!DOCTYPE html>` (no BOM,
 *              no truncation). EXIT 1 on any failure. Added after PR #294 fixed 32
 *              broken DOCTYPEs that caused quirks-mode rendering.
 *
 *   emdash   — no authored page may contain U+2014 `—` in editorial copy. Covers
 *              articles/, pages/, partials/ and the root redirect stubs; verbatim
 *              customer review text is exempt. Widened from articles-only after the
 *              LA wave-2 hubs had to be grepped by hand on every commit (2026-08-02).
 *              EXIT 1 on any failure. Added after PR #292 was blocked by 14 em
 *              dashes. Run `npm run test:integrity` to check; violations in files
 *              predating this rule are tracked in tasks/lessons.md.
 *
 *   dupattr  — no start tag may repeat an attribute (`<a href="x" href="y">`). Browsers
 *              keep the FIRST and drop the rest silently, so a duplicated class, href or
 *              alt ships a page that differs from its source. Comments and script/style bodies
 *              are blanked in one left-to-right pass; partials/ are scanned too. Two guards: a canary
 *              proves the scanner still catches a duplicate, and any tag opener the parser
 *              cannot read (`<a href="x"class="y">`) is reported instead of silently skipped
 *              (only `{{...}}` placeholder tags in partials/ are exempt). Added 2026-12-08
 *              (Copilot on #888).
 *
 *   grid     — no inline `style="…grid-template-columns:…"` with 2+ fixed tracks,
 *              since inline styles cannot be overridden by a CSS @media query and
 *              never collapse on mobile. Responsive `auto-fit`/`auto-fill` and
 *              single-column inline grids are exempt. Added after the about.html /
 *              laguna / newport mobile-collapse bug (2026-05-31).
 *
 * Usage:
 *   node test/html-integrity.js           — run all checks
 *   node test/html-integrity.js doctype   — DOCTYPE only
 *   node test/html-integrity.js emdash    — em-dash only
 *   node test/html-integrity.js grid      — inline-grid only
 *   node test/html-integrity.js dupattr   — duplicate attributes only
 */

'use strict';

const fs   = require('fs');
const path = require('path');

const root   = path.resolve(__dirname, '..');
const BOM    = Buffer.from([0xEF, 0xBB, 0xBF]);
const mode   = process.argv[2] || 'all';   // 'all' | 'doctype' | 'emdash' | 'grid' | 'dupattr'

const SKIP_DIRS = new Set(['node_modules', '.git', '.claude', '.agents', '.audits', '.playwright-mcp', 'partials']);

function collectHtmlFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { results.push(...collectHtmlFiles(full)); continue; }
    if (entry.isFile() && entry.name.endsWith('.html')) results.push(full);
  }
  return results;
}

const allHtml    = collectHtmlFiles(root);
// The em-dash ban covers every page we author, not just articles: the wave-2 LA
// hub pages had to be grepped by hand on every commit because `pages/` was
// outside this check. `partials/` is in SKIP_DIRS (fragments have no DOCTYPE, so
// they must stay out of allHtml) and is added back here explicitly. The root
// `llms.txt` (editorial copy read by AI crawlers) is appended the same way.
const partialsDir  = path.join(root, 'partials');
const emdashFiles  = allHtml.concat(
  fs.existsSync(partialsDir)
    ? fs.readdirSync(partialsDir)
        .filter(n => n.endsWith('.html'))
        .map(n => path.join(partialsDir, n))
    : []
).concat(fs.existsSync(path.join(root, 'llms.txt')) ? [path.join(root, 'llms.txt')] : []);

// Customer review body text is quoted VERBATIM and is exempt from the ban (see
// AGENTS.md "Em dashes"). Reviews reach the page as JSON-LD `reviewBody` /
// `previousBody` and as rendered `.testimonial-quote` / `.t-quote` paragraphs;
// editing an em dash out of one would falsify the quote.
const REVIEW_TEXT = /"(?:reviewBody|previousBody)"|class="(?:testimonial-quote|t-quote)"/;

// v2 hub review cards (`figure.v2-review`) render the quote as a one-line
// `<blockquote>...</blockquote>` directly after the card's stars span. Exempt exactly
// that shape (the line before must be the card's `v2-stars` span), so a blockquote
// anywhere else in v2 copy is still checked.
const V2_REVIEW_PREV  = /class="v2-stars" role="img"/;
const V2_REVIEW_QUOTE = /^\s*<blockquote>.*<\/blockquote>\s*$/;

const issues = [];
let   doctypeChecked = 0;
let   emdashChecked  = 0;
let   gridChecked    = 0;
let   dupattrTags    = 0;

// Inline `grid-template-columns` with 2+ FIXED tracks cannot be overridden by a
// CSS @media query, so it never collapses on mobile (cards render crammed side by
// side). Responsive forms (`auto-fit`/`auto-fill` with minmax) are fine. Move any
// fixed multi-column grid into a CSS class with a mobile breakpoint instead.
// Added after the about.html testimonials + laguna/newport gallery bug (2026-05-31).
function inlineFixedGridIssues(content, rel) {
  const out = [];
  content.split('\n').forEach((line, i) => {
    const re = /grid-template-columns\s*:\s*([^;"']+)/gi;
    let m;
    while ((m = re.exec(line)) !== null) {
      // only inline style attributes (a `style=` must precede the match on this line);
      // CSS inside <style> blocks (overridable by @media) is exempt.
      if (!/style\s*=/i.test(line.slice(0, m.index))) continue;
      const val = m[1].trim();
      if (/auto-fit|auto-fill/i.test(val)) continue;               // responsive — OK
      const repeatN = val.match(/repeat\(\s*(\d+)/i);
      const tracks  = val.replace(/\b(?:repeat|minmax|fit-content|calc)\([^)]*\)/gi, 'X')
                         .split(/\s+/).filter(Boolean);
      if ((repeatN && parseInt(repeatN[1], 10) >= 2) || tracks.length >= 2) {
        out.push(`[GRID] ${rel}:${i + 1} — inline fixed-column grid won't collapse on mobile: ${val}`);
      }
    }
  });
  return out;
}

// A start tag and its attributes. Attribute values may be double-quoted, single-quoted
// or unquoted; a `>` inside a quoted value does not end the tag.
const START_TAG = /<([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s=\/"'>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>/g;
const ATTR_NAME = /([^\s=\/"'>]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g;
const blankKeepLines = s => s.replace(/[^\n]/g, ' ');

// Returns one issue per repeated attribute name (case-insensitive, as HTML parses them).
// Comments and script/style bodies are blanked in ONE left-to-right pass, so whichever
// construct starts first wins: a `<!--` inside a script string stays inside the script, and
// a `<script>` inside a comment stays inside the comment. Markup in either is never read
// as a tag; line numbers are preserved. Any tag opener START_TAG cannot parse
// is reported (a silent skip would be a false negative); the only exemption is a tag
// carrying a `{{...}}` template placeholder inside partials/, which is expanded in the
// stamped pages that are scanned too.
const TAG_OPENER = /<[a-zA-Z][a-zA-Z0-9-]*[\s>\/]/g;
function duplicateAttributeIssues(content, rel) {
  const out = [];
  const scan = content.replace(/<!--[\s\S]*?-->|(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi,
    (m, open, _tag, body, close) => open === undefined ? blankKeepLines(m) : open + blankKeepLines(body) + close);
  const lineOf = idx => scan.slice(0, idx).split('\n').length;
  const spans = [];
  for (const m of scan.matchAll(START_TAG)) {
    spans.push([m.index, m.index + m[0].length]);
    dupattrTags++;
    const seen = new Set();
    for (const a of m[2].matchAll(ATTR_NAME)) {
      const name = a[1].toLowerCase();
      if (seen.has(name)) {
        out.push(`[DUPATTR] ${rel}:${lineOf(m.index)} — <${m[1]}> repeats the "${name}" attribute (the browser keeps only the first)`);
      }
      seen.add(name);
    }
  }
  const isPartial = /^partials[\\/]/.test(rel);
  for (const o of scan.matchAll(TAG_OPENER)) {
    if (spans.some(([a, z]) => o.index >= a && o.index < z)) continue;
    const end = scan.indexOf('>', o.index);
    const tagText = scan.slice(o.index, end === -1 ? o.index + 80 : end + 1);
    if (isPartial && tagText.includes('{{')) continue;
    out.push(`[DUPATTR] ${rel}:${lineOf(o.index)} — ${tagText.replace(/\s+/g, ' ').slice(0, 80)} could not be parsed; check its attributes`);
  }
  return out;
}

// ── Check 1: DOCTYPE integrity ────────────────────────────────────────────────
if (mode === 'all' || mode === 'doctype') {
  for (const filePath of allHtml) {
    const rel = path.relative(root, filePath);
    const buf = fs.readFileSync(filePath);
    doctypeChecked++;

    if (buf.slice(0, 3).equals(BOM)) {
      issues.push(`[DOCTYPE] ${rel} — UTF-8 BOM present (\\xEF\\xBB\\xBF); strip it`);
      continue;
    }
    const head = buf.slice(0, 15).toString('utf8');
    if (head !== '<!DOCTYPE html>') {
      issues.push(`[DOCTYPE] ${rel} — starts with ${JSON.stringify(head)} (expected "<!DOCTYPE html>")`);
    }
  }
}

// ── Check 2: No em dashes in authored editorial copy ──────────────────────────
if (mode === 'all' || mode === 'emdash') {
  for (const filePath of emdashFiles) {
    const rel     = path.relative(root, filePath);
    const content = fs.readFileSync(filePath, 'utf8');
    const lines   = content.split('\n');
    emdashChecked++;

    lines.forEach((line, i) => {
      if (!line.includes('—')) return;
      if (REVIEW_TEXT.test(line)) return;   // verbatim customer review, exempt
      if (V2_REVIEW_QUOTE.test(line) && V2_REVIEW_PREV.test(lines[i - 1] || '')) return;   // v2 review card quote, exempt
      issues.push(`[EM-DASH] ${rel}:${i + 1} — ${line.trim().slice(0, 80)}`);
    });
  }
}

// ── Check 3: No inline fixed-column grids (won't collapse on mobile) ───────────
if (mode === 'all' || mode === 'grid') {
  for (const filePath of allHtml) {
    const rel     = path.relative(root, filePath);
    const content = fs.readFileSync(filePath, 'utf8');
    gridChecked++;
    issues.push(...inlineFixedGridIssues(content, rel));
  }
}

// ── Check 4: No duplicate attributes on one start tag ─────────────────────────
if (mode === 'all' || mode === 'dupattr') {
  // Canary: if the scanner ever stops seeing a known duplicate, fail loudly rather than
  // report a clean site.
  const canary = duplicateAttributeIssues('<a href="x" class="c" HREF="y">t</a><script>"<p id=1 id=2>"</script>', 'canary');
  if (canary.length !== 1 || !canary[0].includes('"href"')) {
    issues.push(`[DUPATTR] canary — scanner returned ${JSON.stringify(canary)}, expected exactly one "href" duplicate`);
  }
  // Unparsed-opener guard: a tag START_TAG cannot read must be reported, a partial's
  // {{placeholder}} tag must not, and the same tag in a stamped page must be.
  const bad = '<a href="x"class="y">t</a>';
  const ph = '<a href="{{BASE}}b.html"{{ACTIVE}}>t</a>';
  const unparsed = duplicateAttributeIssues(bad, 'canary').filter(i => i.includes('could not be parsed'));
  const phPartial = duplicateAttributeIssues(ph, 'partials/canary.html');
  const phPage = duplicateAttributeIssues(ph, 'pages/canary.html').filter(i => i.includes('could not be parsed'));
  if (unparsed.length !== 1 || phPartial.length !== 0 || phPage.length !== 1) {
    issues.push(`[DUPATTR] canary — unparsed guard returned ${unparsed.length} / ${phPartial.length} / ${phPage.length}, expected 1 / 0 / 1`);
  }
  // A `<b c` inside a quoted value is not a tag; a commented-out <script> must not swallow
  // the real markup after it.
  const quoted = duplicateAttributeIssues('<a title="x <b c" href="y">t</a>', 'canary');
  const commented = duplicateAttributeIssues('<!-- <script src="a"> -->\n<p class="a" class="b">x</p>\n<script>var a=1</script>', 'canary');
  if (quoted.length !== 0 || commented.length !== 1 || !commented[0].includes('"class"')) {
    issues.push(`[DUPATTR] canary — quoted-value / commented-opener cases returned ${JSON.stringify(quoted)} / ${JSON.stringify(commented)}, expected [] / one "class" duplicate`);
  }
  dupattrTags = 0;
  const dupattrFiles = allHtml.concat(emdashFiles.filter(f => f.endsWith('.html') && !allHtml.includes(f)));
  for (const filePath of dupattrFiles) {
    const rel = path.relative(root, filePath);
    issues.push(...duplicateAttributeIssues(fs.readFileSync(filePath, 'utf8'), rel));
  }
}

// ── Report ────────────────────────────────────────────────────────────────────
if (issues.length) {
  const doctypeIssues = issues.filter(i => i.startsWith('[DOCTYPE]'));
  const emdashIssues  = issues.filter(i => i.startsWith('[EM-DASH]'));
  const gridIssues    = issues.filter(i => i.startsWith('[GRID]'));
  const dupattrIssues = issues.filter(i => i.startsWith('[DUPATTR]'));

  if (doctypeIssues.length) {
    console.error(`\nDOCTYPE failures (${doctypeIssues.length}):`);
    doctypeIssues.forEach(i => console.error('  ' + i));
  }
  if (emdashIssues.length) {
    console.error(`\nEm-dash violations (${emdashIssues.length}) — replace with comma, semicolon, colon, or parenthetical:`);
    emdashIssues.slice(0, 20).forEach(i => console.error('  ' + i));
    if (emdashIssues.length > 20) {
      console.error(`  ... and ${emdashIssues.length - 20} more (run with emdash mode to see all)`);
    }
  }
  if (gridIssues.length) {
    console.error(`\nInline fixed-column grid violations (${gridIssues.length}) — move to a CSS class with a mobile @media breakpoint (or use repeat(auto-fit, minmax(...))):`);
    gridIssues.forEach(i => console.error('  ' + i));
  }
  if (dupattrIssues.length) {
    console.error(`\nDuplicate attribute violations (${dupattrIssues.length}): remove the repeated attribute (for class or style, merge the values into one):`);
    dupattrIssues.forEach(i => console.error('  ' + i));
  }
  console.error('');
  process.exit(1);
} else {
  const parts = [];
  if (doctypeChecked) parts.push(`${doctypeChecked} files DOCTYPE-clean`);
  if (emdashChecked)  parts.push(`no em dashes in ${emdashChecked} pages (review quotes exempt)`);
  if (gridChecked)    parts.push(`no inline fixed-column grids in ${gridChecked} files`);
  if (dupattrTags)    parts.push(`no duplicate attributes in ${dupattrTags} start tags`);
  console.log(`html-integrity: ${parts.join(', ')}.`);
}
