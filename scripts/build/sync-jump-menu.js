#!/usr/bin/env node
/*
 * sync-jump-menu.js: stamp the "On this page" menu under the hero of every v2 hub page.
 *
 * Targets: git-tracked pages/*.html whose name ends -orange-county.html or -ca.html and whose
 * <main> carries class "v2" (service, brand, city and luxury hubs; not service-areas.html, articles
 * or the old-template cost guides). The menu always has six links, taken from the sections the page
 * really has: per page type, the first six candidates (highest priority first) whose target exists,
 * then sorted by their position in the page. The markup sits directly before <section class="v2-facts".
 * A repair-cost panel (details.v2-disc whose summary says "Repair Costs") on a service or brand page
 * must carry id="cost-table" so the menu can open it (site.js, initCostPanel).
 *
 * Page type by filename: luxury-*; appliance-repair-*-ca (city); *-appliance-repair-* (brand); else service.
 * Line endings and encoding of each file are preserved.
 *
 *   node scripts/build/sync-jump-menu.js           # rewrite (apply)
 *   node scripts/build/sync-jump-menu.js --check    # verify only (exit 1 on drift or a bad page), used by `npm test`
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const repoRoot = path.resolve(__dirname, '..', '..');
const CHECK = process.argv.includes('--check');
const WANT = 6;

// Each candidate: [alternative target ids, label]. A label of null on 'neighborhoods' means derive it from the section's h2.
const NEIGHBORHOODS = [['neighborhoods'], null];
const CANDIDATES = {
  service: [
    [['jobs-title'], 'Recent repairs'], [['cost-table', 'ranges-title'], 'Repair costs'], [['problems-title'], 'Problems we fix'],
    [['brands-title'], 'Brands'], [['reviews-title'], 'Reviews'], [['faq-title'], 'FAQ'],
    [['pricing-title'], 'Pricing'], [['replace-title'], 'Repair or replace'],
  ],
  brand: [
    [['jobs-title'], 'Recent repairs'], [['costs-title', 'cost-table'], 'Repair costs'], [['issues-title'], 'Common problems'],
    [['models-title'], 'Models'], [['reviews-title'], 'Reviews'], [['faq-title'], 'FAQ'],
    [['pricing-title'], 'Pricing'], NEIGHBORHOODS, [['process-title'], 'How it works'],
  ],
  city: [
    [['jobs-title'], 'Recent repairs'], [['pricing-title'], 'Pricing'], NEIGHBORHOODS,
    [['brands-title'], 'Brands'], [['reviews-title'], 'Reviews'], [['faq-title'], 'FAQ'], [['fix-title'], 'What we fix'],
  ],
  luxury: [
    [['jobs-title'], 'Recent repairs'], [['pricing-title'], 'Pricing'], NEIGHBORHOODS,
    [['brands-title'], 'Brands'], [['fix-title'], 'What we repair'], [['faq-title'], 'FAQ'],
  ],
};

const typeOf = (file) => {
  const name = path.basename(file);
  if (/^luxury-/.test(name)) return 'luxury';
  if (/^appliance-repair-.+-ca\.html$/.test(name)) return 'city';
  if (/-appliance-repair-/.test(name)) return 'brand';
  return 'service';
};

const files = execSync('git ls-files "pages/*.html"', { cwd: repoRoot, encoding: 'utf8' })
  .split('\n')
  .map((s) => s.trim())
  .filter((f) => /\/[^/]+(-orange-county|-ca)\.html$/.test(f));

const MENU_RE = /[ \t]*<nav class="v2-jump"[\s\S]*?<\/nav>\r?\n(?:[ \t]*\r?\n)?/;
const FACTS_RE = /^[ \t]*<section class="v2-facts"/m;
const esc = (s) => s.replace(/&/g, '&amp;');

const problems = [];
const drift = [];
const writes = [];
let scanned = 0;

for (const rel of files) {
  const text = fs.readFileSync(path.join(repoRoot, rel), 'utf8');
  if (!/<main[^>]*class="[^"]*\bv2\b/.test(text)) continue;
  scanned++;
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const type = typeOf(rel);
  const bad = (msg) => problems.push(`${rel}: ${msg}`);

  // Menu markup is stripped before looking for targets, so its own links never count.
  const body = text.replace(MENU_RE, '');
  const posOf = (id) => {
    const re = new RegExp('\\sid="' + id + '"', 'g');
    const hits = [...body.matchAll(re)];
    if (hits.length > 1) bad(`duplicate id="${id}" (${hits.length} times)`);
    return hits.length ? hits[0].index : -1;
  };

  if (!FACTS_RE.test(body)) { bad('no <section class="v2-facts"> to place the menu before'); continue; }

  if (type === 'service' || type === 'brand') {
    const disc = /<details class="[^"]*\bv2-disc\b[^"]*"([^>]*)>\s*<summary>[^<]*Repair Costs/i.exec(body);
    if (disc && !/\sid="cost-table"/.test(disc[1])) bad('repair-cost details.v2-disc is missing id="cost-table"');
  }

  const picked = [];
  for (const [ids, label] of CANDIDATES[type]) {
    if (picked.length === WANT) break;
    const id = ids.find((i) => posOf(i) !== -1);
    if (!id) continue;
    let text2 = label;
    const from = body.lastIndexOf('<', posOf(id));   // the heading itself when the id sits on an h2, else the section's first h2
    const h2 = /<h2[^>]*>([\s\S]*?)<\/h2>/.exec(body.slice(body.startsWith('<h2', from) ? from : posOf(id)));
    const h2Text = h2 ? h2[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : '';
    if (!text2) text2 = /neighborhood/i.test(h2Text) ? 'Neighborhoods' : 'Areas we cover';
    // A brand page whose issues section is a model breakdown ("Every Speed Queen We Repair: ...") is not about problems.
    // A city page's fix section is "Services We Offer in ..." on most pages, which "What we fix" misdescribes.
    if (type === 'city' && id === 'fix-title' && /\bServices\b/.test(h2Text)) text2 = 'Services';
    if (type === 'brand' && id === 'issues-title' && /^Every\b/.test(h2Text) && !/wrong|break|fail|weak/i.test(h2Text)) text2 = 'Models';
    picked.push({ id, label: text2, pos: posOf(id) });
  }
  if (picked.length < WANT) { bad(`only ${picked.length} of ${WANT} jump links have a target`); continue; }
  if (picked.filter((p) => p.label === 'Models').length > 1) { bad('two "Models" links (models-title and a model-breakdown issues section)'); continue; }
  picked.sort((a, b) => a.pos - b.pos);

  const menu = [
    '  <nav class="v2-jump" aria-labelledby="jump-title">',
    '    <div class="v2-wrap">',
    '      <p id="jump-title">On this page</p>',
    '      <ul>',
    ...picked.map((p) => `        <li><a href="#${p.id}">${esc(p.label)}</a></li>`),
    '      </ul>',
    '    </div>',
    '  </nav>',
    '',
    '',
  ].join(eol);

  const out = body.replace(FACTS_RE, (m) => menu + m);
  if (out !== text) {
    drift.push(rel);
    writes.push([rel, out]);
  }
}

if (problems.length) {
  console.error('jump menu: cannot build');
  problems.forEach((p) => console.error('  ' + p));
  process.exit(1);
}
if (!CHECK) writes.forEach(([rel, out]) => fs.writeFileSync(path.join(repoRoot, rel), out, 'utf8'));
if (CHECK) {
  if (drift.length) {
    console.error(`jump menu drift in ${drift.length} file(s):`);
    drift.forEach((f) => console.error('  ' + f));
    console.error('Fix: npm run build:jump-menu');
    process.exit(1);
  }
  console.log(`OK: jump menu matches the page sections on ${scanned} hub pages`);
} else {
  console.log(`jump menu: ${drift.length} file(s) rewritten, ${scanned} hub pages checked`);
}
