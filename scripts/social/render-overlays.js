// Render a Short's text overlays (title card, one caption per photo, end card) as PNGs with
// Playwright, using the site's Inter font and DESIGN.md colors. The template is a JS string on
// purpose: an .html file in the repo would be published by build-sitemap.js and scanned by npm test.
const fs = require('node:fs');
const path = require('node:path');
const { screenshotWithRetry } = require('../lib/screenshot-retry.js');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const COLORS = { ember: '#e84c1e', steel: '#111111', surface: '#ffffff', mist: '#f7fafc' };
const BRAND = 'Universal Appliances Repair';
const SITE = 'fixappliancesfast.com';
const PHONE = '(949) 629-5365';

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function dataUrl(file, mime) {
  return `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
}

function page(width, height, body, extraCss) {
  const s = width / 1080; // every size below is designed at 1080 px wide
  const font = dataUrl(path.join(REPO_ROOT, 'fonts', 'inter-latin-var.woff2'), 'font/woff2');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face { font-family: Inter; src: url(${font}) format('woff2'); font-weight: 100 900; }
html, body { margin: 0; width: ${width}px; height: ${height}px; background: transparent; }
body { font-family: Inter, sans-serif; position: relative; overflow: hidden; --s: ${s}; }
${extraCss}
</style></head><body>${body}</body></html>`;
}

const px = (n) => `calc(${n}px * var(--s))`;

// Cards keep all text out of the right 15% of the frame, where YouTube's buttons sit.
function titleHtml(hook, count, width, height) {
  const countLine = count ? `<div class="count">${count} real repairs</div>` : '';
  return page(width, height, `
<div class="card"><div class="bar"></div>
  <div class="hook">${escapeHtml(hook)}</div>
  ${countLine}
  <div class="sub"><strong>${BRAND}</strong></div></div>`, `
.card { position: absolute; inset: 0; background: ${COLORS.steel}; display: flex; flex-direction: column;
  justify-content: center; padding: 0 ${px(170)} ${px(260)} ${px(90)}; box-sizing: border-box; }
.count { color: ${COLORS.ember}; font-weight: 800; font-size: ${px(60)}; margin-top: ${px(32)}; }
.bar { width: ${px(140)}; height: ${px(14)}; background: ${COLORS.ember}; margin-bottom: ${px(48)}; }
.hook { color: ${COLORS.surface}; font-weight: 800; font-size: ${px(112)}; line-height: 1.05; letter-spacing: ${px(-3)}; }
.sub { color: #d6d6d6; font-weight: 500; font-size: ${px(44)}; line-height: 1.3; margin-top: ${px(40)}; }
.sub strong { color: ${COLORS.surface}; font-weight: 700; }`);
}

function captionHtml(caption, width, height) {
  // Box starts at 64% of the height, clear of the bottom 20%; max-width keeps it out of the right
  // 15% (YouTube's buttons). Text stays full size and may wrap to a second line, never a third.
  // Non-breaking spaces keep the city (the text after the last comma) on one line.
  const text = caption.replace(/, [^,]+$/, (tail) => `, ${tail.slice(2).replace(/ /g, '\u00a0')}`);
  return page(width, height, `<div class="cap">${escapeHtml(text)}</div>`, `
.cap { position: absolute; left: ${px(56)}; top: 64%; max-width: 79%; box-sizing: border-box;
  background: rgba(17, 17, 17, 0.86); border-left: ${px(12)} solid ${COLORS.ember};
  color: ${COLORS.surface}; font-weight: 700; font-size: ${px(46)}; line-height: 1.2;
  padding: ${px(22)} ${px(30)}; }`);
}

function endHtml(width, height) {
  const logo = dataUrl(path.join(REPO_ROOT, 'images', 'source', 'logo-original.jpg'), 'image/jpeg');
  return page(width, height, `
<div class="card">
  <img src="${logo}" alt="">
  <div class="name">${BRAND}</div>
  <div class="site">${SITE}</div>
  <div class="phone">${PHONE}</div></div>`, `
.card { position: absolute; inset: 0; background: ${COLORS.surface}; display: flex; flex-direction: column;
  align-items: center; justify-content: center; padding: 0 ${px(170)} ${px(300)} ${px(10)}; box-sizing: border-box; text-align: center; }
img { width: ${px(360)}; height: ${px(360)}; object-fit: contain; margin-bottom: ${px(40)}; }
.name { color: ${COLORS.steel}; font-weight: 800; font-size: ${px(60)}; letter-spacing: ${px(-1.5)}; }
.site { color: ${COLORS.ember}; font-weight: 700; font-size: ${px(54)}; margin-top: ${px(28)}; }
.phone { color: ${COLORS.steel}; font-weight: 700; font-size: ${px(58)}; margin-top: ${px(18)}; }`);
}

async function renderOverlays(group, { width, height, outDir, count }) {
  const { chromium } = require('@playwright/test');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  try {
    const tab = await browser.newPage({ viewport: { width, height } });
    const shoot = async (html, name) => {
      await tab.setContent(html);
      await tab.evaluate(() => document.fonts.ready);
      // A caption may use two lines at full size; a third line (or a word wider than the box)
      // is refused rather than shipped small or clipped.
      const fits = await tab.evaluate(() => {
        const cap = document.querySelector('.cap');
        if (!cap) return true;
        const style = getComputedStyle(cap);
        const lineHeight = parseFloat(style.lineHeight);
        const textHeight = cap.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
        return Math.round(textHeight / lineHeight) <= 2 && cap.scrollWidth <= cap.clientWidth;
      });
      if (!fits) throw new Error(`caption does not fit in two lines: ${name}`);
      const file = path.join(outDir, name);
      await screenshotWithRetry(tab, { path: file, omitBackground: true }, name);
      return file;
    };
    const titleMarkup = titleHtml(group.hook, count, width, height);
    const title = await shoot(titleMarkup, 'title.png');
    const captions = [];
    for (const [i, photo] of group.photos.entries()) {
      captions.push(await shoot(captionHtml(photo.caption, width, height), `caption-${i}.png`));
    }
    const end = await shoot(endHtml(width, height), 'end.png');
    return { title, captions, end, html: { title: titleMarkup } };
  } finally {
    await browser.close();
  }
}

module.exports = { escapeHtml, captionHtml, renderOverlays };
