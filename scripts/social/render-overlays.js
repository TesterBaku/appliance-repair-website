// Render a Short's text overlays (title card, one caption per photo, end card) as PNGs with
// Playwright, using the site's Inter font and DESIGN.md colors. The template is a JS string on
// purpose: an .html file in the repo would be published by build-sitemap.js and scanned by npm test.
const fs = require('node:fs');
const path = require('node:path');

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

function titleHtml(hook, width, height) {
  return page(width, height, `
<div class="card"><div class="bar"></div>
  <div class="hook">${escapeHtml(hook)}</div>
  <div class="sub">Real repairs by<br><strong>${BRAND}</strong></div></div>`, `
.card { position: absolute; inset: 0; background: ${COLORS.steel}; display: flex; flex-direction: column;
  justify-content: center; padding: 0 ${px(90)} ${px(260)}; box-sizing: border-box; }
.bar { width: ${px(140)}; height: ${px(14)}; background: ${COLORS.ember}; margin-bottom: ${px(48)}; }
.hook { color: ${COLORS.surface}; font-weight: 800; font-size: ${px(112)}; line-height: 1.05; letter-spacing: ${px(-3)}; }
.sub { color: #d6d6d6; font-weight: 500; font-size: ${px(44)}; line-height: 1.3; margin-top: ${px(40)}; }
.sub strong { color: ${COLORS.surface}; font-weight: 700; }`);
}

function captionHtml(caption, width, height) {
  // Box sits at 64-74% of the height: clear of the bottom 20% and the right 15% (YouTube's buttons).
  return page(width, height, `<div class="cap">${escapeHtml(caption)}</div>`, `
.cap { position: absolute; left: ${px(56)}; top: 64%; max-width: 79%; box-sizing: border-box;
  background: rgba(17, 17, 17, 0.86); border-left: ${px(12)} solid ${COLORS.ember};
  color: ${COLORS.surface}; font-weight: 700; font-size: ${px(46)}; line-height: 1.2;
  padding: ${px(22)} ${px(30)}; white-space: nowrap; overflow: hidden; }`);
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
  align-items: center; justify-content: center; padding-bottom: ${px(300)}; box-sizing: border-box; text-align: center; }
img { width: ${px(360)}; height: ${px(360)}; object-fit: contain; margin-bottom: ${px(40)}; }
.name { color: ${COLORS.steel}; font-weight: 800; font-size: ${px(66)}; letter-spacing: ${px(-1.5)}; }
.site { color: ${COLORS.ember}; font-weight: 700; font-size: ${px(54)}; margin-top: ${px(28)}; }
.phone { color: ${COLORS.steel}; font-weight: 700; font-size: ${px(58)}; margin-top: ${px(18)}; }`);
}

async function renderOverlays(group, { width, height, outDir }) {
  const { chromium } = require('@playwright/test');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  try {
    const tab = await browser.newPage({ viewport: { width, height } });
    const shoot = async (html, name) => {
      await tab.setContent(html);
      await tab.evaluate(() => document.fonts.ready);
      // A caption stays on one line inside its box (max-width keeps the box out of the right
      // 15%, where YouTube's buttons sit): shrink the text until it fits, never below 60% of the
      // design size. If it still overflows, refuse rather than ship clipped text.
      const fits = await tab.evaluate(() => {
        const cap = document.querySelector('.cap');
        if (!cap) return true;
        let size = parseFloat(getComputedStyle(cap).fontSize);
        const floor = size * 0.6;
        while (cap.scrollWidth > cap.clientWidth && size > floor) {
          size -= 1;
          cap.style.fontSize = `${size}px`;
        }
        return cap.scrollWidth <= cap.clientWidth;
      });
      if (!fits) throw new Error(`caption does not fit on one line: ${name}`);
      const file = path.join(outDir, name);
      await tab.screenshot({ path: file, omitBackground: true });
      return file;
    };
    const title = await shoot(titleHtml(group.hook, width, height), 'title.png');
    const captions = [];
    for (const [i, photo] of group.photos.entries()) {
      captions.push(await shoot(captionHtml(photo.caption, width, height), `caption-${i}.png`));
    }
    const end = await shoot(endHtml(width, height), 'end.png');
    return { title, captions, end };
  } finally {
    await browser.close();
  }
}

module.exports = { escapeHtml, renderOverlays };
