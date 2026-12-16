#!/usr/bin/env node
/*
 * sync-area-served.js: single-source the business `areaServed` list in every page's JSON-LD.
 *
 * Source of truth: the LocalBusiness `areaServed` string array in pages/service-areas.html (the
 * page whose list check 22 "area-served-parity" in test/content-integrity.js ties to its city
 * cards). Before this existed the shared list lived hand-copied on ~170 pages in 8 drifted
 * variants, and 161 pages omitted served cities (Riverside County, Cerritos, San Clemente, ...).
 *
 * Targets: every git-tracked .html page (except redirect stubs, pagefind/, .agents/,
 * node_modules/, partials/ and service-areas.html itself). In each JSON-LD block, an
 * `"areaServed": [ ... ]` array of 10 or more STRING entries is the shared business list and is
 * replaced by the canonical array text. A single string, a single object or an array of objects
 * (per-city Service nodes) is never touched. Only the array literal changes; line endings and
 * encoding are preserved.
 *
 *   node scripts/build/sync-area-served.js           # rewrite (apply)
 *   node scripts/build/sync-area-served.js --check    # verify only (exit 1 on drift), used by `npm test`
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const repoRoot = path.resolve(__dirname, '..', '..');
const CHECK = process.argv.includes('--check');
const SOURCE = 'pages/service-areas.html';
const MIN_ENTRIES = 10;
const SKIP = [/^pagefind\//, /^\.agents\//, /^node_modules\//, /^partials\//];
const ARRAY_RE = /^([ \t]*)"areaServed"[ \t]*:[ \t]*\[([^\[\]{}]*)\]/gm;

const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), 'utf8');
const stringEntries = (inner) => {
  try {
    const arr = JSON.parse('[' + inner + ']');
    return Array.isArray(arr) && arr.every((x) => typeof x === 'string') ? arr : null;
  } catch (e) {
    return null;
  }
};

const src = read(SOURCE);
const srcMatches = [...src.matchAll(ARRAY_RE)].filter((m) => {
  const e = stringEntries(m[2]);
  return e && e.length >= MIN_ENTRIES;
});
if (srcMatches.length !== 1) {
  console.error(`sync-area-served: expected exactly one shared areaServed array in ${SOURCE}, found ${srcMatches.length}`);
  process.exit(2);
}
const canonical = stringEntries(srcMatches[0][2]);
// Canonical inner text with LF endings; re-expanded to each file's own EOL on write.
const canonicalInner = srcMatches[0][2].replace(/\r\n/g, '\n');

const files = execSync('git ls-files "*.html"', { cwd: repoRoot, encoding: 'utf8' })
  .split('\n')
  .map((s) => s.trim())
  .filter((f) => f && f !== SOURCE && !SKIP.some((re) => re.test(f)));

const drift = [];
let scanned = 0;
let matched = 0;
for (const rel of files) {
  const text = read(rel);
  if (/<meta[^>]+http-equiv=["']refresh["']/i.test(text)) continue;
  scanned++;
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  let hits = 0;
  let missing = [];
  let extra = [];
  const out = text.replace(ARRAY_RE, (whole, indent, inner) => {
    const entries = stringEntries(inner);
    if (!entries || entries.length < MIN_ENTRIES) return whole;
    hits++;
    const want = canonicalInner.replace(/\n/g, eol);
    if (inner === want) return whole;
    missing = missing.concat(canonical.filter((x) => !entries.includes(x)));
    extra = extra.concat(entries.filter((x) => !canonical.includes(x)));
    return `${indent}"areaServed": [${want}]`;
  });
  if (hits) matched++;
  if (out !== text) {
    drift.push({ rel, missing, extra });
    if (!CHECK) fs.writeFileSync(path.join(repoRoot, rel), out, 'utf8');
  }
}

if (CHECK) {
  if (drift.length) {
    console.error(`areaServed drift in ${drift.length} file(s) (source: ${SOURCE}):`);
    for (const d of drift) {
      console.error(`  ${d.rel}: missing ${d.missing.length}${d.missing.length ? ' [' + d.missing.join('; ') + ']' : ''}, extra ${d.extra.length}${d.extra.length ? ' [' + d.extra.join('; ') + ']' : ''}`);
    }
    console.error('Fix: npm run build:area-served');
    process.exit(1);
  }
  console.log(`OK: areaServed matches ${SOURCE} on ${matched} pages (${canonical.length} entries)`);
} else {
  console.log(`areaServed: ${drift.length} file(s) rewritten, ${matched} pages carry the shared list (${canonical.length} entries)`);
}
