#!/usr/bin/env node
// One-off, already run (2026-12): phone layout for long articles.
//   Part A: price tables (a "$<digit>" figure, 3+ columns, not already stacked) become compact
//           rows at <=640px (class price-rows + role/data-label markup + one CSS block). The two
//           2-column price tables (Irvine Samsung, Long Beach) only get 14px phone cell text.
//   Part B: add the "In this guide" list (.article-toc) to the articles listed in
//           scripts/oneoff/article-phone-lists-2026-12.json, with ids on the target headings.
//   Part C: bump article:modified_time and JSON-LD dateModified (2026-12-21 UTC, fixed) on every changed file.
// Idempotent: a second run changes nothing. Preserves each file's EOL; UTF-8 without BOM.
// Usage: node scripts/oneoff/article-phone-layout-2026-12.mjs [--dry]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ART = path.join(ROOT, 'articles');
const DRY = process.argv.includes('--dry');
const TODAY = '2026-12-21'; // fixed: the UTC date this one-off ran
const STAMP = `${TODAY}T00:00:00+00:00`;

const ALREADY_STACKED = new Set([
  'repair-replace', 'built-in-refrigerator-repair-orange-county', 'dishwasher-cost-orange-county',
  'kitchenaid-dishwasher-control-board-santa-ana', 'freezer-cost-rancho-santa-margarita',
]);
const TWO_COL_14PX = {
  'samsung-fridge-not-cooling-irvine': '.cost-table td { font-size: 14px; } .cost-table th { font-size: 12px; }',
  'refrigerator-not-cooling-long-beach': '.stat-table td { font-size: 14px; } .stat-table th, .stat-table caption { font-size: 12px; }',
};
const INLINE_MODE = new Set(['mini-fridge', 'dorm-appliances']);
const TABLE_RULE_RE = /\.(cost-table|price-pill|decision-table|stat-table)\b|data-label/;
const MARK = 'price-rows: phone layout';
const fail = (m) => { throw new Error(m); };

const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const norm = (h) => strip(h).replace(/&amp;/g, '&').replace(/&(#39|apos|rsquo|#8217|#x27);/g, "'").replace(/[\u2018\u2019]/g, "'").replace(/&ndash;/g, '\u2013');

// ---------- CSS ----------
function priceRowsCss(eol, slug) {
  const L = `
    /* ${MARK} (2026-12). One block, last among the table rules so it wins. Phones only; desktop untouched.
       Each body row is one compact grid: name left, headline price right, every other cell full width below
       with its header as an inline label, all in a single bordered box under one slim header line
       (first and price column headers visible; the other headers stay readable by assistive tech). */
    @media (max-width: 640px) {
      .pr-wrap { overflow: visible !important; box-shadow: none !important; border-radius: 0 !important; }
      .price-rows { display: block; width: 100%; min-width: 0; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; font-size: 14px; }
      .price-rows[style] { box-shadow: none !important; }
      .price-rows thead { display: block; }
      .price-rows tr.pr-head:nth-child(n) { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 12px; align-items: start; padding: 8px 14px; background: #f1f5f9; border: 0; border-bottom: 1px solid #e2e8f0; }
      .price-rows tr.pr-head[style] { background: #f1f5f9 !important; }
      .price-rows th:nth-child(n) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; padding: 0; border: 0; }
      .price-rows th:first-child:not(.pr-num), .price-rows th.pr-name:nth-child(n), .price-rows th.pr-price:nth-child(n) { position: static; width: auto; height: auto; overflow: visible; clip-path: none; white-space: normal; grid-row: 1; font-size: 12px; font-weight: 700; line-height: 1.3; color: #444; text-transform: none; letter-spacing: 0; text-align: left; background: none; }
      .price-rows th:first-child:not(.pr-num), .price-rows th.pr-name:nth-child(n) { grid-column: 1; }
      .price-rows th.pr-price:nth-child(n) { grid-column: 2; justify-self: end; text-align: right; max-width: 13em; }
      .price-rows th[style]:first-child:not(.pr-num), .price-rows th[style].pr-name, .price-rows th[style].pr-price { padding: 0 !important; border: 0 !important; background: none !important; color: #444 !important; font-size: 12px !important; text-transform: none !important; letter-spacing: 0 !important; }
      .price-rows tbody { display: block; }
      .price-rows tbody tr:not(.pr-head):nth-child(n) { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 12px; row-gap: 6px; align-items: start; padding: 12px 14px; background: #fff; border: 0; border-top: 1px solid #e2e8f0; }
      .price-rows tbody tr:not(.pr-head):first-child:nth-child(n), .price-rows tbody tr.pr-head + tr:not(.pr-head):nth-child(n) { border-top: 0; }
      .price-rows td:nth-child(n) { display: block; grid-column: 1 / -1; min-width: 0; padding: 0; border: 0; font-size: 14px; font-weight: 400; line-height: 1.5; white-space: normal; overflow-wrap: break-word; }
      .price-rows td[style] { padding: 0 !important; border: 0 !important; }
      .price-rows td span[style] { font-size: 13px !important; }
      .price-rows td:first-child { grid-column: 1; grid-row: 1; font-size: 15px; font-weight: 700; line-height: 1.4; color: #111; }
      .price-rows td.pr-price:nth-child(n) { grid-column: 2; grid-row: 1; justify-self: end; text-align: right; font-size: 15px; font-weight: 700; line-height: 1.4; white-space: nowrap; font-variant-numeric: tabular-nums; }
      /* low specificity on purpose: near-black price, but the cost guides keep their green total */
      :where(.price-rows) td.pr-price { color: #111; }
      :where(.price-rows) td.pr-price[style] { color: #111 !important; }
      .price-rows .pr-note { display: block; width: max-content; max-width: 11em; margin-left: auto; font-size: 13px; font-weight: 400; line-height: 1.4; text-align: right; white-space: normal; }
      .price-rows td[data-label]:not(.pr-price)::before { content: attr(data-label) ": "; content: attr(data-label) ": " / ""; font-weight: 700; color: #555; }
      .price-rows td[data-label$="?"]:not(.pr-price)::before { content: attr(data-label) " "; content: attr(data-label) " " / ""; }
      .price-rows .price-pill, .price-rows [class^="verdict-"] { font-size: 13px; padding: 3px 10px; }
      .price-rows .pr-nw { white-space: nowrap; }
      /* short spec tables and parts/labor/total guides: spec cells flow inline and wrap so a row stays compact */
      .price-rows.pr-inline tbody tr:not(.pr-head):nth-child(n) { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 4px 14px; }
      .price-rows.pr-inline tbody tr:not(.pr-head)::before { content: ""; order: 1; flex: 0 0 100%; height: 0; }
      .price-rows.pr-inline td:nth-child(n) { flex: 0 1 auto; order: 2; }
      .price-rows.pr-inline td:first-child, .price-rows.pr-inline td.pr-name:nth-child(n), .price-rows.pr-inline td.pr-price:nth-child(n) { order: 0; }
      .price-rows.pr-inline td:first-child, .price-rows.pr-inline td.pr-name:nth-child(n) { flex: 1 1 0; }
      .price-rows.pr-inline td.pr-num:nth-child(n) { flex: 0 0 auto; margin-right: -6px; }
      .price-rows.pr-inline td.pr-name:nth-child(n) { font-size: 15px; font-weight: 700; line-height: 1.4; color: #111; }
      .price-rows.pr-inline td.pr-price:nth-child(n) { flex: 0 0 auto; }
    }`;
  // the price on this page is the cost of the major repair, so that line comes first under it
  const extra = slug === 'maintenance-skip-cost-los-angeles-county'
    ? `\n    @media (max-width: 640px) { .price-rows td[data-label="Preventive Task"] { order: 1; } }` : '';
  return (L + extra).split('\n').slice(1).join(eol);
}
function tocCss(eol) {
  const L = [
    '    .article-toc { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px 24px; margin: 0 0 32px; }',
    '    .article-toc__label { font-size: 12px; font-weight: 700; color: #666666; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 12px; }',
    '    .article-toc ol { margin: 0 0 0 18px; padding: 0; }',
    '    .article-toc li { font-size: 14px; color: #444; line-height: 1.7; margin-bottom: 4px; }',
    '    .article-toc a { color: #aa3210; text-decoration: none; }',
    '    .article-toc a:hover { text-decoration: underline; }',
    '    @media (max-width: 768px) { .article-toc li { margin-bottom: 0; } .article-toc a { display: flex; align-items: center; min-height: 44px; } }',
  ];
  return L.join(eol);
}

// Find the insertion offset (start of a line, depth 0) after the last table-related rule in the
// <style> block that holds it, else before the COMPACT NAV comment, else before the last </style>.
function cssInsertOffset(html, matchRe, fallbackRe) {
  const styles = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)];
  if (!styles.length) fail('no <style>');
  const lineAt = (s, base) => {
    const out = []; let pos = 0;
    for (const line of s.split('\n')) { out.push({ text: line, start: base + pos }); pos += line.length + 1; }
    return out;
  };
  // pick last style block with a match
  for (let k = styles.length - 1; k >= 0; k--) {
    const st = styles[k]; const base = st.index + st[0].indexOf(st[1]);
    const lines = lineAt(st[1], base);
    let depth = 0; const after = [];
    for (const l of lines) {
      const t = l.text.replace(/\/\*[\s\S]*?\*\//g, '');
      for (const ch of t) { if (ch === '{') depth++; else if (ch === '}') depth--; }
      after.push(depth);
    }
    let last = -1;
    lines.forEach((l, i) => { if (matchRe.test(l.text)) last = i; });
    if (last >= 0) {
      let j = last; while (j < lines.length && after[j] !== 0) j++;
      if (j >= lines.length) fail('unbalanced braces');
      return j + 1 < lines.length ? lines[j + 1].start : base + st[1].length;
    }
  }
  const st = styles[styles.length - 1]; const base = st.index + st[0].indexOf(st[1]);
  if (fallbackRe) {
    const lines = lineAt(st[1], base);
    const i = lines.findIndex((l) => fallbackRe.test(l.text));
    if (i >= 0) return lines[i].start;
  }
  // before the last line of the style block (the closing tag's indentation line)
  const lastNl = st[1].lastIndexOf('\n');
  return base + (lastNl >= 0 ? lastNl + 1 : st[1].length);
}
function insertCss(html, css, eol, matchRe, fallbackRe) {
  const off = cssInsertOffset(html, matchRe, fallbackRe);
  return html.slice(0, off) + css + eol + html.slice(off);
}

// ---------- Part A: table markup ----------
const withAttr = (attrs, name, value) => {
  if (name === 'class') {
    const m = attrs.match(/\bclass="([^"]*)"/);
    if (m) return attrs.replace(m[0], `class="${m[1]} ${value}"`);
    return `${attrs} class="${value}"`;
  }
  if (new RegExp(`\\b${name}=`).test(attrs)) fail(`attribute ${name} already present: ${attrs}`);
  return `${attrs} ${name}="${value}"`;
};
const RANGE_RE = /\$[\d,]+(?:\.\d+)?(?:\s*(?:\u2013|&ndash;|-)\s*\$?[\d,]+(?:\.\d+)?\+?|\+)/g;
function wrapRanges(inner) {
  // wrap each price range in a nowrap span, outside tags and outside a .price-pill span
  const parts = inner.split(/(<[^>]+>)/);
  let pill = 0;
  return parts.map((p) => {
    if (p.startsWith('<')) {
      if (/^<span\b[^>]*class="[^"]*price-pill/.test(p)) pill = 1;
      else if (pill && /^<\/span>/.test(p)) pill = 0;
      return p;
    }
    return pill ? p : p.replace(RANGE_RE, (m) => `<span class="pr-nw">${m}</span>`);
  }).join('');
}
function pickPriceCol(headers) {
  const ix = (re) => headers.findIndex((h, i) => i > 0 && re.test(h));
  let c = ix(/^total/i); if (c < 0) c = ix(/price|cost|range/i);
  if (c < 0) fail('no price column in: ' + headers.join(' | '));
  return c;
}
function transformTable(table, slug, info) {
  if (/\bprice-rows\b/.test(table)) return table;
  const rows = [...table.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/g)];
  const headers = [...rows[0][0].matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map((m) => strip(m[1]));
  const ncol = headers.length;
  const priceCol = pickPriceCol(headers);
  const multi = headers.slice(1).filter((h) => /price|cost|range|total/i.test(h)).length > 1;
  const inline = INLINE_MODE.has(slug) || multi;
  const numCol = headers[0] === '#';
  if (multi) info.push(`${slug}: MULTI price columns`);
  info.push(`${slug}: ${ncol} cols, price col = "${headers[priceCol]}"`);
  let out = table.replace(/^<table\b([^>]*)>/, (m, a) => {
    let at = withAttr(a, 'class', 'price-rows' + (inline ? ' pr-inline' : ''));
    at = withAttr(at, 'role', 'table');
    return `<table${at}>`;
  });
  out = out.replace(/<thead\b([^>]*)>/, (m, a) => `<thead${withAttr(a, 'role', 'rowgroup')}>`)
    .replace(/<tbody\b([^>]*)>/, (m, a) => `<tbody${withAttr(a, 'role', 'rowgroup')}>`);
  out = out.replace(/<tr\b([^>]*)>([\s\S]*?)<\/tr>/g, (m, ra, inner) => {
    let i = 0; let n = 0;
    const cells = inner.replace(/<(th|td)\b([^>]*)>([\s\S]*?)<\/\1>/g, (cm, tag, a, body) => {
      const idx = i++;
      if (tag === 'th') {
        let tat = withAttr(withAttr(a, 'scope', 'col'), 'role', 'columnheader');
        if (numCol && idx === 0) tat = withAttr(tat, 'class', 'pr-num');
        if (numCol && idx === 1) tat = withAttr(tat, 'class', 'pr-name');
        if (idx === priceCol) tat = withAttr(tat, 'class', 'pr-price');
        return `<th${tat}>${body}</th>`;
      }
      n++;
      let at = a;
      const isNameCell = numCol && idx === 1;
      if (idx === 0 && numCol) at = withAttr(at, 'class', 'pr-num');
      if (isNameCell) at = withAttr(at, 'class', 'pr-name');
      if (idx > 0 && !isNameCell) {
        const label = headers[idx].replace(/"/g, '&quot;');
        at = withAttr(at, 'data-label', label);
      }
      if (idx === priceCol) {
        at = withAttr(at, 'class', 'pr-price');
      }
      at = withAttr(at, 'role', 'cell');
      let nb = wrapRanges(body);
      if (idx === priceCol && strip(body).length > 24) {
        if (!/<\/span>\s*[^<]+?\s*$/.test(nb)) fail(`${slug}: price cell note not found: ${strip(body)}`);
        nb = nb.replace(/(<\/span>)\s*([^<]+?)\s*$/, '$1 <span class="pr-note">$2</span>');
        info.push(`${slug}: price cell with note "${strip(body)}"`);
      }
      return `<td${at}>${nb}</td>`;
    });
    if (n && n !== ncol) fail(`${slug}: row has ${n} cells, header ${ncol}`);
    const ra2 = /<th\b/.test(inner) ? withAttr(ra, 'class', 'pr-head') : ra;
    return `<tr${withAttr(ra2, 'role', 'row')}>${cells}</tr>`;
  });
  return out;
}
function priceTableNeeds(table) {
  const first = table.match(/<tr[\s\S]*?<\/tr>/)[0];
  const cols = (first.match(/<t[hd]\b/g) || []).length;
  return { cols, dollar: /\$\d/.test(table) };
}
function transformTables(html, slug, info) {
  let touched = 0;
  const out = html.replace(/(<div\b([^>]*)>(\s*))?(<table\b[\s\S]*?<\/table>)/g, (m, divOpen, divAttrs, ws, table) => {
    const { cols, dollar } = priceTableNeeds(table);
    if (!dollar || cols < 3) return m;
    if (/\bprice-rows\b/.test(table)) return m;
    if (/role="table"/.test(table) || /data-label/.test(table)) fail(`${slug}: unexpected stacked table`);
    touched++;
    const t = transformTable(table, slug, info);
    if (!divOpen) return t;
    const isWrap = /class="[^"]*-wrap\b/.test(divAttrs) || /overflow-x\s*:\s*auto/.test(divAttrs);
    if (!isWrap) return divOpen + t;
    const d = `<div${withAttr(divAttrs, 'class', 'pr-wrap')}>${ws}`;
    return d + t;
  });
  return { html: out, touched };
}

// ---------- Part B: lists ----------
function addLists(html, slug, spec, eol, info) {
  if (/<nav class="article-toc"/.test(html)) return html;
  const intro = html.match(/<p class="article-intro">[\s\S]*?<\/p>/);
  if (!intro) fail(`${slug}: no article-intro`);
  let out = html;
  const idsUsed = new Set([...out.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  const targets = [];
  for (const [id, key, label] of spec) {
    let finalId = id;
    if (key === '@tip-card') {
      const m = out.match(/<div class="tip-card"([^>]*)>/);
      if (!m) fail(`${slug}: no .tip-card`);
      if (/\bid=/.test(m[1])) fail(`${slug}: tip-card already has id`);
      if (idsUsed.has(id)) fail(`${slug}: duplicate id ${id}`);
      out = out.replace(m[0], `<div class="tip-card" id="${id}"${m[1]}>`);
      idsUsed.add(id);
    } else {
      const hs = [...out.matchAll(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/g)].filter((m) => norm(m[2]).startsWith(key));
      if (hs.length !== 1) fail(`${slug}: prefix "${key}" matched ${hs.length} h2`);
      const m = hs[0];
      const ex = m[1].match(/\bid="([^"]+)"/);
      if (ex) {
        if (ex[1] !== id) info.push(`${slug}: h2 "${key}" already has id "${ex[1]}", list says "${id}"; used the existing id`);
        finalId = ex[1];
      } else {
        if (idsUsed.has(id)) fail(`${slug}: duplicate id ${id}`);
        out = out.replace(m[0], `<h2${m[1]} id="${id}">${m[2]}</h2>`);
        idsUsed.add(id);
      }
      info.push(`${slug}: #${finalId} -> "${label}"  <=  h2 "${norm(m[2])}"`);
    }
    targets.push([finalId, label]);
  }
  const nav = [
    '    <nav class="article-toc" aria-label="In this guide">',
    '      <p class="article-toc__label">In this guide</p>',
    '      <ol>',
    ...targets.map(([id, label]) => `        <li><a href="#${id}">${label}</a></li>`),
    '      </ol>',
    '    </nav>',
  ].join(eol);
  const i2 = out.match(/<p class="article-intro">[\s\S]*?<\/p>/);
  const at = i2.index + i2[0].length;
  out = out.slice(0, at) + eol + eol + nav + out.slice(at);
  if (!/\.article-toc\s*\{/.test(out)) {
    out = insertCss(out, tocCss(eol), eol, /^\s*\.article-intro\s*\{/, null);
  }
  return out;
}

// An article already changed by Part A/B that carries an older list: make sure it has the list CSS and the 44px phone rule.
const TOC_RULE_RE = /^\s*\.article-toc(__label| ol| li| a(:hover)?)?\s*\{/;
function ensureTocCss(html, eol, info, slug) {
  if (!/<nav class="article-toc"/.test(html)) return html;
  if (!/\.article-toc\s*\{/.test(html)) {
    info.push(`${slug}: list CSS was missing, added`);
    return insertCss(html, tocCss(eol), eol, /^\s*\.article-intro\s*\{/, null);
  }
  if (!/\.article-toc a\s*\{[^}]*min-height:\s*44px/.test(html)) {
    info.push(`${slug}: list 44px phone rule was missing, added`);
    const line = '    @media (max-width: 768px) { .article-toc li { margin-bottom: 0; } .article-toc a { display: flex; align-items: center; min-height: 44px; } }';
    return insertCss(html, line, eol, TOC_RULE_RE, null);
  }
  return html;
}

// ---------- Part C ----------
function bumpDates(html, slug) {
  const mt = html.match(/<meta property="article:modified_time" content="([^"]+)"/g) || [];
  const dm = html.match(/"dateModified":\s*"([^"]+)"/g) || [];
  if (mt.length !== 1 || dm.length !== 1) fail(`${slug}: expected 1 modified_time + 1 dateModified, got ${mt.length}/${dm.length}`);
  return html
    .replace(/(<meta property="article:modified_time" content=")[^"]+(")/, `$1${STAMP}$2`)
    .replace(/("dateModified":\s*")[^"]+(")/, `$1${STAMP}$2`);
}

// ---------- main ----------
const lists = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/oneoff/article-phone-lists-2026-12.json'), 'utf8'));
delete lists._format;
const info = [];
const changed = []; const tableArticles = []; const listArticles = [];
for (const f of fs.readdirSync(ART).filter((x) => x.endsWith('.html')).sort()) {
  const slug = f.replace(/^article-/, '').replace(/\.html$/, '');
  const file = path.join(ART, f);
  const raw = fs.readFileSync(file);
  if (raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf) fail(`${f}: has BOM`);
  const orig = raw.toString('utf8');
  const eol = orig.includes('\r\n') ? '\r\n' : '\n';
  let html = orig;
  let did = false;

  if (!ALREADY_STACKED.has(slug)) {
    if (TWO_COL_14PX[slug]) {
      if (!html.includes('phone cell text 14px (2026-12)')) {
        const css = ['    /* phone cell text 14px (2026-12) */', `    @media (max-width: 640px) { ${TWO_COL_14PX[slug]} }`].join(eol);
        html = insertCss(html, css, eol, TABLE_RULE_RE, /\/\* COMPACT NAV/);
        did = true;
      }
    } else {
      if (slug === 'dorm-appliances') { // its table no longer scrolls: drop the static swipe hint and the keyboard stop
        html = html.replace(/ *<p class="table-scroll-hint">[^<]*<\/p>\r?\n/, '')
          .replace(/ *\.table-scroll-hint \{[^}]*\}\r?\n *@media \(max-width: 560px\) \{ \.table-scroll-hint \{[^}]*\} \}\r?\n/, '')
          .replace(' role="region" aria-label="Quick comparison table" tabindex="0"', '');
      }
      const r = transformTables(html, slug, info);
      if (r.touched) {
        html = r.html;
        if (!html.includes(MARK)) html = insertCss(html, priceRowsCss(eol, slug), eol, TABLE_RULE_RE, /\/\* COMPACT NAV/);
        tableArticles.push(slug); did = true;
      }
    }
  }
  if (lists[slug]) {
    const n = html;
    html = addLists(html, slug, lists[slug], eol, info);
    if (html !== n) { listArticles.push(slug); did = true; }
  }
  if (did) html = ensureTocCss(html, eol, info, slug);
  if (did && html !== orig) {
    html = bumpDates(html, slug);
    changed.push(slug);
    if (!DRY) fs.writeFileSync(file, Buffer.from(html, 'utf8'));
  }
}
for (const s of Object.keys(lists)) if (!fs.existsSync(path.join(ART, `article-${s}.html`))) fail(`list for missing article ${s}`);
console.log(info.join('\n'));
console.log(`\ntable articles: ${tableArticles.length}\nlist articles: ${listArticles.length}\nchanged files: ${changed.length}${DRY ? ' (dry run, nothing written)' : ''}`);
console.log('date stamp:', STAMP);
