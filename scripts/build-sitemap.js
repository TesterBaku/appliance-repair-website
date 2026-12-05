'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const BASE_URL = 'https://fixappliancesfast.com';
// 'progress' and 'tasks' are gitignored local working notes (AGENTS.md, "progress.md Contract"):
// they are never part of the deployed artifact. They must be excluded here because this walker
// reads the filesystem, not `git ls-files`, so an untracked scratch .html sitting on someone's
// disk at build time would otherwise be published as a real URL. That happened: a staging file at
// progress/_norco_faq.html was emitted into sitemap.xml as a live <loc>, which would have returned
// 404 to Google and leaked an internal filename. Caught in review of PR #770.
const EXCLUDE_DIRS = new Set(['node_modules', 'scripts', 'test', 'tasks', 'progress', '.git', '.claude', 'logs', 'pagefind', 'partials']);
const EXCLUDE_FILES = new Set(['404.html']);

// A redirect stub (old WP URL / pretty-URL alias) is a meta-refresh page whose only
// job is to bounce to a canonical page. It is not itself indexable, so it must never
// appear in the sitemap. Detecting the meta-refresh keeps this list-free: any current
// or future stub (root faq/blog/services/testimonials.html, about/, contact/, etc.) is
// auto-excluded without a hardcoded path list to maintain.
function isRedirectStub(absPath) {
  const head = fs.readFileSync(absPath, 'utf8').slice(0, 1500);
  return /http-equiv=["']refresh["']/i.test(head);
}

// A noindexed page (offline by owner decision, kept live and reversible) must never
// appear in the sitemap either. Detecting the robots meta keeps this list-free, the
// same way isRedirectStub() is: any current or future noindexed page is auto-excluded
// without a hardcoded path list to maintain.
function isNoIndex(absPath) {
  const head = fs.readFileSync(absPath, 'utf8').slice(0, 1500);
  const match = head.match(/<meta\s+name=["']robots["']\s+content=["']([^"']*)["']/i);
  return !!match && /noindex/i.test(match[1]);
}

function priority(urlPath) {
  if (urlPath === '/') return '1.0';
  if (urlPath.startsWith('/pages/services')) return '0.9';
  if (urlPath.startsWith('/pages/blog')) return '0.8';
  if (urlPath.startsWith('/pages/')) return '0.7';
  if (urlPath.startsWith('/articles/')) return '0.6';
  return '0.5';
}

function changefreq(urlPath) {
  if (urlPath === '/' || urlPath.startsWith('/pages/blog')) return 'weekly';
  return 'monthly';
}

function gitLastmod(absPath) {
  try {
    const iso = execSync(
      `git log --follow -1 --format=%aI -- "${absPath}"`,
      { cwd: ROOT, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] }
    ).trim();
    return iso ? iso.slice(0, 10) : null;
  } catch (_) {
    return null;
  }
}

// Format a Date as ISO 8601 with a local UTC offset, matching the shape `git log
// --format=%aI` produces (e.g. `2026-08-24T09:41:03-07:00`). Used only so the fs-mtime
// fallback below carries the same precision/shape as the git path before both are
// truncated to a bare YYYY-MM-DD for the sitemap.
function toIsoWithOffset(date) {
  const pad = n => String(n).padStart(2, '0');
  const offsetMin = -date.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const offH = pad(Math.floor(Math.abs(offsetMin) / 60));
  const offM = pad(Math.abs(offsetMin) % 60);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${sign}${offH}:${offM}`;
}

// git quotes a path in double quotes (with C-style backslash/octal escapes) whenever it
// contains a space, a quote, a backslash, or — by default (core.quotepath) — any
// non-ASCII byte. Undo that quoting so the path matches what fs/path produce. A no-op for
// the plain-ASCII paths this repo actually uses, but correct for the general case.
function unquoteGitPath(p) {
  if (!(p.startsWith('"') && p.endsWith('"'))) return p;
  return p.slice(1, -1).replace(/\\([0-7]{1,3}|.)/g, (_, esc) => {
    if (/^[0-7]{1,3}$/.test(esc)) return String.fromCharCode(parseInt(esc, 8));
    if (esc === 'n') return '\n';
    if (esc === 't') return '\t';
    return esc; // \\ -> \, \" -> ", etc.
  });
}

// A file that is dirty or untracked in the working tree has no commit yet recording its
// current content, so `git log` returns the *previous* commit's date (or nothing, for a
// new file) — stale by construction whenever a content change and the sitemap rebuild
// land in the same commit, which is the workflow this repo uses on every PR (P6-51).
//
// One `git status --porcelain` call for the whole repo, parsed into a Set of resolved
// absolute paths, rather than a `git status --porcelain -- <path>` subprocess spawned per
// file: the per-file version measured 11.6s -> 22.4s on this repo's ~160 pages (PR #802
// review, WARNING). Porcelain v1 lines are `XY <path>` or, for a rename/copy (X or Y is
// 'R'/'C'), `XY <path> -> <newpath>` — only the (current, post-rename) path on the right
// of `->` matters here, since that is what's actually on disk to stat.
//
// `--untracked-files=all` is required: without it, git collapses a brand-new, entirely
// untracked directory into a single `?? dir/` line rather than listing the files inside
// it, so those files never matched an individual path in DIRTY_PATHS and silently fell
// back through to the git-log (stale) or `today` path instead of their real mtime (PR
// #802 review, follow-up after the two BLOCKERs).
function collectDirtyPaths() {
  let out;
  try {
    out = execSync('git status --porcelain --untracked-files=all', { cwd: ROOT, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] });
  } catch (_) {
    return new Set(); // no git / not a repo — treat everything as clean, same as the old per-file catch
  }
  const dirty = new Set();
  for (const rawLine of out.split('\n')) {
    if (!rawLine) continue;
    // Columns 1-2 are the two status characters, column 3 is a space, the path starts at 4.
    let rest = rawLine.slice(3);
    const arrow = rest.indexOf(' -> ');
    if (arrow !== -1) rest = rest.slice(arrow + 4);
    dirty.add(path.resolve(ROOT, unquoteGitPath(rest)));
  }
  return dirty;
}

const DIRTY_PATHS = collectDirtyPaths();

// lastmod() picks the source of truth per file: fs mtime for a file the working tree has
// touched since its last commit (git has nothing current to report), git log otherwise.
// On a clean tree DIRTY_PATHS is empty, so every file takes the git branch and a clean-tree
// rebuild is unaffected byte-for-byte (P6-51 option 2, backlog.md ~line 3046).
function lastmod(absPath) {
  if (DIRTY_PATHS.has(path.resolve(absPath))) {
    return toIsoWithOffset(fs.statSync(absPath).mtime).slice(0, 10);
  }
  return gitLastmod(absPath);
}

function collectFiles(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!EXCLUDE_DIRS.has(entry.name)) collectFiles(path.join(dir, entry.name), files);
    } else if (entry.name.endsWith('.html') && !EXCLUDE_FILES.has(entry.name)) {
      const abs = path.join(dir, entry.name);
      if (!isRedirectStub(abs) && !isNoIndex(abs)) files.push(abs);
    }
  }
  return files;
}

// Drop every file git ignores. EXCLUDE_DIRS above names the known local-only folders, but a
// name list cannot keep up: `.audits/redesign-preview/*.main.html` (gitignored scratch previews)
// sat on the disk of the machine that rebuilt the sitemap in #1016, were published as two <loc>
// entries, and Google reported both as 404 (found in the 2026-12-05 indexing read). Asking git
// covers every ignored path, present and future. A new page that is untracked but not ignored
// (the normal state of a new page before its first commit) is kept. One `git check-ignore
// --stdin` call for the whole list; without git, nothing is filtered (same fallback as above).
function dropIgnored(absPaths) {
  if (!absPaths.length) return absPaths;
  const relPaths = absPaths.map(abs => path.relative(ROOT, abs).replace(/\\/g, '/'));
  let out = '';
  try {
    out = execSync('git check-ignore --stdin', { cwd: ROOT, input: relPaths.join('\n') + '\n', encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] });
  } catch (err) {
    // Exit code 1 means "none of the paths is ignored": not an error.
    if (err && err.status === 1) return absPaths;
    if (err && typeof err.stdout === 'string') out = err.stdout; else return absPaths;
  }
  const ignored = new Set(out.split('\n').map(s => unquoteGitPath(s.trim())).filter(Boolean));
  return absPaths.filter((abs, i) => !ignored.has(relPaths[i]));
}

// Local calendar date, not UTC: a page created after 17:00 Pacific used to get tomorrow's
// date from toISOString() (P6-40). toIsoWithOffset() renders in the machine's own zone.
const today = toIsoWithOffset(new Date()).slice(0, 10);
const files = dropIgnored(collectFiles(ROOT));

const urls = files.map(abs => {
  const rel = path.relative(ROOT, abs).replace(/\\/g, '/');
  // Strip index.html from any directory-index path (root or subdirectory)
  const urlPath = rel.endsWith('/index.html')
    ? '/' + rel.slice(0, -'index.html'.length)
    : rel === 'index.html' ? '/' : '/' + rel;
  const loc = BASE_URL + urlPath;
  const urlLastmod = lastmod(abs) || today;
  return { loc, lastmod: urlLastmod, urlPath };
});

urls.sort((a, b) => {
  const rank = u => u === '/' ? 0 : u.startsWith('/pages/') ? 1 : 2;
  return rank(a.urlPath) - rank(b.urlPath) || a.loc.localeCompare(b.loc);
});

const entries = urls.map(({ loc, lastmod, urlPath }) => `  <url>
    <loc>${loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${changefreq(urlPath)}</changefreq>
    <priority>${priority(urlPath)}</priority>
  </url>`).join('\n');

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;

// --check (run by `npm test`): compare the URL set this script would write with the committed
// sitemap.xml, without writing. It compares <loc> only, never <lastmod>, which legitimately
// depends on the working tree (see lastmod() above). In CI's clean checkout it fails on a <loc>
// whose file does not exist in the repo (the #1016 leak) and on a page added, removed or renamed
// without a rebuild.
if (process.argv.includes('--check')) {
  const committed = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const have = new Set([...committed.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim()));
  const want = new Set(urls.map(u => u.loc));
  const extra = [...have].filter(l => !want.has(l));
  const missing = [...want].filter(l => !have.has(l));
  if (extra.length || missing.length) {
    for (const l of extra) console.error(`  sitemap.xml lists a URL with no indexable page behind it: ${l}`);
    for (const l of missing) console.error(`  sitemap.xml is missing an indexable page: ${l}`);
    console.error(`FAIL sitemap: ${extra.length} extra, ${missing.length} missing. Run \`npm run build:sitemap\` and commit sitemap.xml.`);
    process.exit(1);
  }
  console.log(`PASS sitemap: ${want.size} URLs match sitemap.xml`);
} else {
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), xml, 'utf8');
  console.log(`sitemap.xml written — ${urls.length} URLs`);
}
