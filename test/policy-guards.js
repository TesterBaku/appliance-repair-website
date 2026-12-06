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
 * "Visible text" = the HTML with <script>, <style> and comments removed, tags replaced by a
 * space, `&nbsp;` decoded and whitespace collapsed. Attribute values (alt, title, content) are
 * therefore NOT visible text. JSON-LD lives in <script>, so it is excluded on purpose: the
 * parked-city areaServed arrays list Corona/Norco/Eastvale deliberately.
 *
 * Checks (name used in output):
 *   brand-name         "Fix Appliances Fast" is a URL, never a brand (checked after removing every
 *                      `fixappliancesfast.com`). Rule: .claude/skills/seo-content/SKILL.md.
 *   hvac-service       no HVAC / A/C repair / furnace repair SERVICE claim in visible text. Narrow on
 *                      purpose: "a refrigerator is a heat pump" or "no air conditioning" are fine.
 *   retired-labels     no <a>/<button> whose class contains `btn`, or that sits inside
 *                      .sticky-mobile-bar, labelled exactly "Book a Repair", "Book Online" or
 *                      "Book Now" (renamed to "Request ..." 2026-11-11). Prose links such as
 *                      `or <a>book online</a>` are deliberately allowed: the owner left sentences alone.
 *   parked-cities      indexed pages and llms.txt must not name Corona, Norco, Eastvale or the city of
 *                      Riverside in visible text (owner 2026-10-12: parked, never shown as served).
 *                      "Riverside County" and "Corona del Mar" are fine. noindex pages are skipped.
 *   yelp-solicitation  no yelp.com/writeareview link and no "review us on Yelp" style visible copy.
 *   no-tailwind        no mention of Tailwind in .html, .css or package.json (removed 2026-05).
 *   canonical          every page has exactly one <link rel="canonical"> equal to
 *                      https://fixappliancesfast.com/ + its repo path (index.html maps to the root).
 *   search-index       pagefind-entry.json page_count equals the tracked articles/article-*.html count.
 *   required-files     robots.txt, sitemap.xml, llms.txt exist and are tracked.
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

function isNoindex(html) {
  const metas = html.match(/<meta\b[^>]*>/gi) || [];
  return metas.some((m) => /name\s*=\s*["']robots["']/i.test(m) && /noindex/i.test(m));
}

function visibleText(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style\s*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// For llms.txt the file is already plain text.
function textOf(rel, content) {
  return rel.endsWith('.html') ? visibleText(content) : content.replace(/\s+/g, ' ');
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

  'parked-cities': (rel, content) => {
    if (rel.endsWith('.html') && (isNoindex(content) || isStub(content))) return [];
    const text = textOf(rel, content);
    const res = [/\bCorona\b(?!\s+del\b)/, /\bNorco\b/, /\bEastvale\b/, /\bRiverside\b(?!\s+(?:[Cc]ounty|[Cc]ounties)\b)/];
    const bad = [];
    for (const re of res) {
      const m = re.exec(text);
      if (m) bad.push(`parked city "${m[0]}": ...${snippet(text, m)}...`);
    }
    return bad;
  },

  'yelp-solicitation': (rel, content) => {
    const bad = [];
    if (/yelp\.com\/writeareview/i.test(content)) bad.push('link to yelp.com/writeareview');
    const text = textOf(rel, content);
    const m = /review us on yelp|leave (us )?a review on yelp|write (us )?a review on yelp/i.exec(text);
    if (m) bad.push(`Yelp review solicitation: "${m[0]}"`);
    return bad;
  },

  'no-tailwind': (rel, content) => (/tailwind/i.test(content) ? ['mentions Tailwind'] : []),

  'canonical': (rel, content) => {
    if (isStub(content)) return [];
    const tags = (content.match(/<link\b[^>]*>/gi) || []).filter((t) => /rel\s*=\s*["']canonical["']/i.test(t));
    if (tags.length !== 1) return [`expected exactly 1 canonical link, found ${tags.length}`];
    const href = (/href\s*=\s*["']([^"']*)["']/i.exec(tags[0]) || [, ''])[1];
    const expected = rel === 'index.html' ? SITE : SITE + rel;
    return href === expected ? [] : [`canonical is ${href}, expected ${expected}`];
  },
};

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
  'parked-cities': {
    bad: ['x.html', '<p>We serve Corona and Riverside.</p>'],
    good: ['x.html', '<p>We serve Riverside County and Corona del Mar.</p><script>{"areaServed":"Norco"}</script>'],
  },
  'yelp-solicitation': {
    bad: ['x.html', '<a href="https://www.yelp.com/writeareview/biz/abc">Review us</a>'],
    good: ['x.html', '<a href="https://www.yelp.com/biz/abc">Our Yelp page</a>'],
  },
  'no-tailwind': {
    bad: ['x.css', '/* uses Tailwind */'],
    good: ['x.css', 'body { margin: 0 }'],
  },
  'canonical': {
    bad: ['pages/a.html', '<link rel="canonical" href="https://fixappliancesfast.com/pages/b.html">'],
    good: ['pages/a.html', '<link rel="canonical" href="https://fixappliancesfast.com/pages/a.html">'],
  },
};

function selfTest() {
  const problems = [];
  for (const [name, f] of Object.entries(fixtures)) {
    if (!matchers[name](...f.bad).length) problems.push(`${name}: did not flag its violating fixture`);
    const g = matchers[name](...f.good);
    if (g.length) problems.push(`${name}: flagged its clean fixture (${g[0]})`);
  }
  // sticky-bar context: an unclassed link inside the bar is covered, one outside is not.
  const bar = '<div class="sticky-mobile-bar"><a href="/c">Book Now</a></div><a href="/d">Book Now</a>';
  if (matchers['retired-labels']('x.html', bar).length !== 1) problems.push('retired-labels: sticky-bar scoping wrong');
  if (!matchers['parked-cities']('llms.txt', 'Serving Norco').length) problems.push('parked-cities: llms.txt not scanned');
  if (matchers['parked-cities']('x.html', '<meta name="robots" content="noindex, follow"><p>Corona</p>').length) problems.push('parked-cities: noindex page not skipped');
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
  run('parked-cities', textFiles, matchers['parked-cities']);
  run('yelp-solicitation', textFiles, matchers['yelp-solicitation']);
  run('no-tailwind', all.filter((f) => isHtml(f) || f.endsWith('.css') || f === 'package.json'), matchers['no-tailwind']);
  run('canonical', pagesHtml.filter((f) => !f.startsWith('test/') && liveHtml(f)), matchers['canonical']);

  // search-index
  const articles = all.filter((f) => /^articles\/article-.*\.html$/.test(f));
  counts['search-index'] = articles.length;
  try {
    const entry = JSON.parse(read('pagefind/pagefind-entry.json'));
    const n = entry.languages && entry.languages.en && entry.languages.en.page_count;
    if (n !== articles.length) {
      failures.push(`[search-index] pagefind/pagefind-entry.json page_count is ${n}, but ${articles.length} articles/article-*.html are tracked. Run \`npm run build:search\` and commit pagefind/.`);
    }
  } catch (e) {
    failures.push(`[search-index] cannot read pagefind/pagefind-entry.json: ${e.message}. Run \`npm run build:search\` and commit pagefind/.`);
  }

  // required-files
  const tracked0 = new Set(execFileSync('git', ['ls-files', '-z'], { cwd: root }).toString('utf8').split('\0'));
  for (const f of ['robots.txt', 'sitemap.xml', 'llms.txt']) {
    if (!fs.existsSync(path.join(root, f)) || !tracked0.has(f)) failures.push(`[required-files] ${f} is missing or not tracked`);
  }

  if (failures.length) {
    console.error(`policy-guards: ${failures.length} violation(s):`);
    failures.forEach((v) => console.error('  ' + v));
    process.exit(1);
  }

  console.log(`policy-guards: ${Object.keys(fixtures).length} matchers self-tested, then ${all.length} tracked files scanned (${pagesHtml.length} html pages, ${articles.length} articles), 9 checks. OK`);
}

main();
