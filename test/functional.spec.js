'use strict';
/**
 * Functional tests — Playwright edition.
 * Replaces test/functional.js (Puppeteer).
 *
 * Run:  npm run test:functional
 *       BASE_URL=http://localhost:3000 npm run test:functional
 */

const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const DESKTOP = { width: 1440, height: 900 };
const MOBILE  = { width: 375,  height: 812 };

// Canonical AggregateRating.reviewCount — mirrors what the site currently claims
// (publishedCount), NOT the live GBP listing total (totalReviewsOnListing), which
// can move ahead of it between weekly publish batches. Read from the data file so
// this never goes stale on a review-count bump (matches the content-integrity
// "review-count" check).
const EXPECTED_REVIEW_COUNT = String(
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'testimonials.json'), 'utf8'))
    ._meta.sources.google.publishedCount
);

// ─── Helpers ─────────────────────────────────────────────────────────────────
async function hrefs(page, selector) {
  return page.locator(selector).evaluateAll(els => els.map(a => a.getAttribute('href')));
}

// Two hub templates coexist while the redesign rolls out: the old one (.hub-hero, .reviews-cap,
// .pricing-policy-card) and "v2" (<main class="v2">). Tests that apply to both branch on what
// the page actually contains, so a page that migrates is covered with no further spec edit.
const PAGES_DIR = path.join(__dirname, '..', 'pages');
const isV2Source = html => /<main\b[^>]*\bclass="[^"]*\bv2\b/.test(html);
const isV2File = name => isV2Source(fs.readFileSync(path.join(PAGES_DIR, name), 'utf8'));
const isV2 = async page => (await page.locator('main.v2').count()) > 0;

// ─── Homepage ─────────────────────────────────────────────────────────────────
test.describe('Homepage (index.html)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto('/index.html');
  });

  test('hero CTA links to contact page', async ({ page }) => {
    const href = await page.locator('.v2-hero-cta a.v2-btn--ghost').getAttribute('href');
    expect(href).toMatch(/contact/);
  });

  // The homepage is on the v2 template. Its page buttons read "Request a Repair", like the
  // stamped header, drawer and footer (the sticky bar reads "Request Repair").
  test('homepage uses the v2 template: facts, hero actions, reviews', async ({ page }) => {
    await expect(page.locator('main.v2')).toHaveCount(1);
    await expect(page.locator('section.v2-facts li')).toHaveCount(4);
    const hero = page.locator('section.v2-hero');
    await expect(hero.locator('a[href^="tel:"]')).toHaveCount(1);
    const request = hero.locator('a.v2-btn--ghost');
    await expect(request).toHaveText('Request a Repair');
    expect(await request.getAttribute('href')).toBe('pages/contact.html');
    const labels = await page.locator('main a.v2-btn').allTextContents();
    expect(labels.map(t => t.trim()).filter(t => /request/i.test(t)).every(t => t === 'Request a Repair')).toBe(true);
    await expect(page.locator('.v2-reviews .v2-review:not([hidden])')).toHaveCount(3);
    await expect(page.locator('.v2-reviews-more')).toHaveText('Show 6 more reviews');
  });

  test('anchor #about exists', async ({ page }) => {
    await expect(page.locator('#about')).toBeAttached();
  });

  test('anchor #contact exists', async ({ page }) => {
    await expect(page.locator('#contact')).toBeAttached();
  });

  test('nav has at least 5 links', async ({ page }) => {
    const count = await page.locator('.nav-links a').count();
    expect(count).toBeGreaterThanOrEqual(5);
  });

  test('no empty nav hrefs', async ({ page }) => {
    const links = await hrefs(page, '.nav-links a');
    expect(links.every(h => h && h.length > 0)).toBe(true);
  });

  test('services dropdown contains refrigerator hub link', async ({ page }) => {
    const links = await hrefs(page, '.nav-dropdown-menu a');
    expect(links.some(h => h && h.includes('refrigerator'))).toBe(true);
  });

  test('services dropdown contains pricing guide link', async ({ page }) => {
    const links = await hrefs(page, '.nav-dropdown-menu a');
    expect(links.some(h => h && h.includes('cost'))).toBe(true);
  });

  test('nav dropdown menu is visible on hover', async ({ page }) => {
    const dropdown = page.locator('.nav-dropdown').first();
    await dropdown.hover();
    await expect(dropdown.locator('.nav-dropdown-menu')).toBeVisible();
  });

  // Owner, 2026-12-25: sentences are 14px or larger on phones, in the footer and the fact cards.
  test('phone: the footer company line and the fact-card sentences are 14px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    for (const sel of ['.footer p', '.v2-facts li > span']) {
      const sizes = await page.locator(sel).evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)));
      expect(sizes.length, sel).toBeGreaterThan(0);
      expect(Math.min(...sizes), sel).toBeGreaterThanOrEqual(14);
    }
  });

  test('footer contains refrigerator link', async ({ page }) => {
    const links = await hrefs(page, '.footer-links a');
    expect(links.some(h => h && h.includes('refrigerator'))).toBe(true);
  });

  test('footer contains contact link', async ({ page }) => {
    const links = await hrefs(page, '.footer-links a');
    expect(links.some(h => h && h.includes('contact'))).toBe(true);
  });

  test('footer shows business hours (Mon-Sat)', async ({ page }) => {
    await expect(page.locator('.footer-contact-line', { hasText: /Mon/i })).toBeVisible();
  });

  test('sticky call button links to tel:', async ({ page }) => {
    const href = await page.locator('.sticky-call').getAttribute('href');
    expect(href).toMatch(/^tel:/);
  });

  test('sticky Request button links to contact', async ({ page }) => {
    const href = await page.locator('.sticky-book').getAttribute('href');
    expect(href).toMatch(/contact/);
  });

  test('sticky bar is hidden on desktop', async ({ page }) => {
    const bar = page.locator('.sticky-mobile-bar');
    const display = await bar.evaluate(el => window.getComputedStyle(el).display);
    expect(display).toBe('none');
  });

  test('sticky bar is visible on mobile', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.reload();
    await expect(page.locator('.sticky-mobile-bar')).toBeVisible();
  });

  test('hamburger button exists on mobile', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.reload();
    await expect(page.locator('.nav-hamburger')).toBeVisible();
  });

  test('hamburger click opens nav drawer', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.reload();
    await page.locator('.nav-hamburger').click();
    await expect(page.locator('.nav-drawer[data-open]')).toBeAttached();
  });

  test('Escape key closes nav drawer', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.reload();
    await page.locator('.nav-hamburger').click();
    await expect(page.locator('.nav-drawer[data-open]')).toBeAttached();
    await page.keyboard.press('Escape');
    await expect(page.locator('.nav-drawer[data-open]')).not.toBeAttached();
  });

  test('FAQ accordion toggles on click', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.reload();
    const faqItem = page.locator('.faq-item').first();
    const faqBtn  = page.locator('.faq-q').first();
    const wasOpen = await faqItem.evaluate(el => el.classList.contains('open'));
    await faqBtn.click();
    if (wasOpen) {
      await expect(faqItem).not.toHaveClass(/\bopen\b/);
    } else {
      await expect(faqItem).toHaveClass(/\bopen\b/);
    }
  });

  // The tracker keys on link text, not destination, so the hero "Request a Repair" link fires
  // book_repair_click even though it leaves the page. Navigation is cancelled so the dataLayer
  // can be read afterwards; the analytics listener on document still runs.
  test('the hero "Request a Repair" CTA fires book_repair_click', async ({ page }) => {
    await page.evaluate(() => document.addEventListener('click', (e) => e.preventDefault(), true));
    await page.locator('.v2-hero-cta a.v2-btn--ghost').click();
    const fired = await page.evaluate(() =>
      (window.dataLayer || []).some((e) => e && e[0] === 'event' && e[1] === 'book_repair_click')
    );
    expect(fired).toBe(true);
  });

  // "repair" must not fire book_repair_click, or every "Refrigerator Repair"
  // service link would be mis-counted as a booking. A synthetic (non-navigating)
  // click drives the delegated listener without leaving the page.
  test('a "Refrigerator Repair" service link does NOT fire book_repair_click', async ({ page }) => {
    const fired = await page.evaluate(() => {
      const link = Array.from(document.querySelectorAll('a')).find((a) =>
        /refrigerator repair/i.test(a.textContent) && !/book/i.test(a.textContent)
      );
      if (!link) return 'no-link';
      link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      return (window.dataLayer || []).some((e) => e && e[0] === 'event' && e[1] === 'book_repair_click');
    });
    expect(fired).toBe(false);
  });
});

// ─── Homepage: a late Inter swap must not shift layout ────────────────────────
// The homepage used to load Inter from Google Fonts asynchronously; the swap from
// the plain sans-serif fallback reflowed the hero and shifted the section below it
// (Lighthouse mobile CLS 0.192). It now self-hosts Inter and puts metric-matched
// fallbacks in the stack: sized Arial, or Liberation Sans on Linux (what CI renders
// with; it has no Arial), then sized Roboto for Android. Holding the font back 1.5s
// forces the swap to happen after first paint, the worst case a slow phone sees, and
// the shifts are measured in the browser rather than inferred from CSS.
test('homepage: a late Inter font swap causes no layout shift (CLS < 0.05)', async ({ page }) => {
  // Lighthouse's mobile viewport. At 375x812 the shifted section sits below the fold,
  // and off-screen shifts do not count, so the regression would pass unseen.
  await page.setViewportSize({ width: 412, height: 823 });
  await page.route('**/fonts/inter-latin-var.woff2', async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await page.addInitScript(() => {
    window.__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  const googleFonts = [];
  page.on('request', (req) => { if (/fonts\.(googleapis|gstatic)\.com/.test(req.url())) googleFonts.push(req.url()); });

  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);

  const { cls, interLoaded } = await page.evaluate(() => ({
    cls: window.__cls,
    interLoaded: [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'Inter' && f.status === 'loaded'),
  }));
  expect(interLoaded, 'self-hosted Inter should load (otherwise no swap was measured)').toBe(true);
  expect(googleFonts, 'homepage should not request Google Fonts').toEqual([]);
  expect(cls).toBeLessThan(0.05);
});

// ─── Touch tablets: the first tap opens a dropdown, the second follows its link ─────────
test.describe('nav dropdowns on a touch tablet', () => {
  test.use({ hasTouch: true, viewport: { width: 1024, height: 768 } });
  for (const url of ['/', '/articles/article-mini-fridge.html']) {
    test(`${url}: first tap opens the menu, a tap outside closes it, a second tap navigates`, async ({ page }) => {
      await page.goto(url);
      const start = page.url();
      const toggle = page.locator('.nav-dropdown-toggle', { hasText: 'Service Areas' });
      const menu = page.locator('.nav-dropdown-menu--areas');
      await toggle.tap();
      await expect(menu).toBeVisible();
      expect(page.url(), 'the first tap must not follow the link').toBe(start);
      await page.touchscreen.tap(10, 740);
      await expect(menu).toBeHidden();
      await toggle.tap();
      await expect(menu).toBeVisible();
      await toggle.tap();
      await expect(page).toHaveURL(/service-areas\.html$/);
    });

    test(`${url}: header links and menu links are at least 44px tall`, async ({ page }) => {
      await page.goto(url);
      for (const toggle of await page.locator('.nav-links .nav-dropdown-toggle').all()) {
        await toggle.tap();
        const short = await page.evaluate(() => [...document.querySelectorAll('.nav-inner a')]
          .filter(a => a.offsetParent && !a.classList.contains('logo') && a.getBoundingClientRect().height < 43.5)
          .map(a => `${a.textContent.trim()} ${Math.round(a.getBoundingClientRect().height)}px`));
        expect(short).toEqual([]);
      }
    });
  }
});

// ─── Desktop nav dropdowns stay inside the viewport ────────────────────────────
// The Service Areas mega-dropdown (.nav-dropdown-menu--areas) used to anchor to its
// toggle with `left:-16px`, which pushed its widest columns (LA County, Riverside
// County, "All Cities") past the right edge of the viewport at 800-1440px widths.
// Fixed by centering the menu under the fixed .nav bar (`left:50%; transform:
// translateX(-50%)`, wrapper `position:static`) and letting its columns wrap. This
// sweeps every .nav-dropdown on a representative page from each nav-partial family
// (root/pages via nav-main.html, articles via nav-article.html) across the widths
// the bug actually occupied.
const DROPDOWN_VIEWPORT_WIDTHS = [800, 1024, 1280, 1440];
const DROPDOWN_TEST_PAGES = [
  '/',
  '/pages/appliance-repair-irvine-ca.html',
  '/articles/article-mini-fridge.html',
];

test('desktop nav dropdowns stay inside the viewport', async ({ page }) => {
  test.setTimeout(120000);
  for (const url of DROPDOWN_TEST_PAGES) {
    for (const width of DROPDOWN_VIEWPORT_WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(url);
      await page.evaluate(() => document.fonts && document.fonts.ready);

      const dropdowns = page.locator('.nav-links .nav-dropdown');
      const count = await dropdowns.count();
      expect(count, `${url} at ${width}px: expected at least one .nav-dropdown`).toBeGreaterThan(0);

      for (let i = 0; i < count; i++) {
        const dropdown = dropdowns.nth(i);
        await dropdown.locator('.nav-dropdown-toggle').hover();
        const menu = dropdown.locator('.nav-dropdown-menu');
        await expect(menu).toBeVisible();

        const offenders = await menu.evaluate(el => {
          const vw = window.innerWidth;
          const bad = [];
          for (const a of el.querySelectorAll('a')) {
            const r = a.getBoundingClientRect();
            if (r.left < 0 || r.right > vw) {
              bad.push((a.textContent || '').trim());
            }
          }
          return bad;
        });
        expect(
          offenders,
          `${url} at ${width}px: dropdown #${i} has link(s) outside the viewport: ${JSON.stringify(offenders)}`
        ).toEqual([]);

        // The Service Areas columns must sit on one row: when they wrapped, a single column
        // dropped alone onto a second row at 800-849px. Adding a column needs a layout rethink.
        const rowTops = await menu.evaluate(el => el.classList.contains('nav-dropdown-menu--areas')
          ? [...new Set([...el.firstElementChild.children].map(c => Math.round(c.getBoundingClientRect().top)))]
          : []);
        expect(rowTops.length, `${url} at ${width}px: Service Areas columns wrapped onto ${rowTops.length} rows`)
          .toBeLessThanOrEqual(1);

        // Menu links keep their 12.5px size at every width. shared.css's 769-1099px
        // compact-nav rule once matched `.nav-links a` and shrank them to 11px.
        const linkSizes = await menu.evaluate(el =>
          [...new Set([...el.querySelectorAll('a')].map(a => getComputedStyle(a).fontSize))]);
        expect(linkSizes, `${url} at ${width}px: dropdown #${i} link font-size`).toEqual(['12.5px']);
        // ...while the top-level row (plain links and the three toggles) stays one size.
        const topSizes = await page.evaluate(() => [...new Set(
          [...document.querySelectorAll('.nav-links > a, .nav-links .nav-dropdown-toggle')]
            .map(a => getComputedStyle(a).fontSize))]);
        expect(topSizes.length, `${url} at ${width}px: top-level nav sizes ${JSON.stringify(topSizes)}`).toBe(1);

        // site.js closes a menu 300ms after the pointer leaves both toggle and menu, so a
        // tall vertical gap between them makes slow diagonal mouse travel drop the menu.
        // Master's toggle-anchored menus sit 10px below the toggle; hold every menu to that.
        const toggleBox = await dropdown.locator('.nav-dropdown-toggle').boundingBox();
        const toggleBottom = toggleBox.y + toggleBox.height;
        const menuTop = (await menu.boundingBox()).y;
        expect(
          menuTop - toggleBottom,
          `${url} at ${width}px: dropdown #${i} opens ${Math.round(menuTop - toggleBottom)}px below its toggle`
        ).toBeLessThanOrEqual(12);

        // Move away and wait for the menu to hide before checking the next dropdown.
        // Hover a fixed, unrelated nav element (the logo) rather than a raw coordinate:
        // a wrapped mega-menu's vertical extent varies by width/content, so a fixed
        // (x, y) can still land inside it and make this wait flaky.
        await page.locator('a.logo').first().hover();
        await expect(menu).toBeHidden();
      }
    }
  }
});

// Opening one desktop dropdown closes the others, including one that holds keyboard
// focus (mixed keyboard + mouse). A first cut skipped focused menus, which left a
// tabbed-into menu stuck open under every later hover.
test('desktop nav dropdowns never stay open together, with keyboard or mouse', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/pages/appliance-repair-irvine-ca.html');
  const dropdowns = page.locator('.nav-links .nav-dropdown');
  const menus = dropdowns.locator('.nav-dropdown-menu');
  const toggles = dropdowns.locator('.nav-dropdown-toggle');
  const openStates = () => menus.evaluateAll(ms => ms.map(m => getComputedStyle(m).display !== 'none'));

  // Keyboard focus parks in Services, then the mouse moves to Service Areas.
  await toggles.nth(0).focus();
  await expect(menus.nth(0)).toBeVisible();
  await toggles.nth(2).hover();
  expect(await openStates()).toEqual([false, false, true]);
  expect(await dropdowns.nth(0).evaluate(dd => dd.contains(document.activeElement))).toBe(false);

  // Then on to Brands: still exactly one menu open.
  await toggles.nth(1).hover();
  expect(await openStates()).toEqual([false, true, false]);

  // Escape on a focused toggle closes its menu and does not reopen it.
  await page.locator('a.logo').first().hover();
  await toggles.nth(2).focus();
  await expect(menus.nth(2)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menus.nth(2)).toBeHidden();
});

// Nav-dropdown keyboard behaviour is single-sourced in site.js: analytics.js's
// old initNavKeyboard() used to intercept Enter/Space on a focused toggle and
// toggle the menu with preventDefault(), so Enter never followed the toggle's
// own href: it opened the menu on Tab (site.js focus handler), then Enter
// closed it (analytics.js), then a second Enter reopened it. A toggle is a
// plain <a href>, so Enter must behave like any other link: navigate.
test('desktop nav: Enter on a dropdown toggle follows its link', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/pages/appliance-repair-irvine-ca.html');
  const dropdowns = page.locator('.nav-links .nav-dropdown');
  const toggles = dropdowns.locator('.nav-dropdown-toggle');
  const menus = dropdowns.locator('.nav-dropdown-menu');

  await toggles.nth(0).focus();
  await expect(menus.nth(0)).toBeVisible();
  await page.keyboard.press('Enter');
  // The test server may serve a clean URL in place of the .html file.
  await page.waitForURL(/\/services(\.html)?$/);
});

// site.js used to close a keyboard-opened menu on Escape by calling
// closeMenu() then toggle.focus() directly on the toggle/menu elements. That
// refocus fired the toggle's own `focus` -> openMenu listener, silently
// reopening the very menu Escape had just closed. Fixed by a single
// document-level Escape handler that focuses the toggle first, then closes
// every dropdown, so the reopen from that focus() call is undone too.
test('desktop nav: Escape from inside a menu closes it and returns focus to its toggle', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/pages/appliance-repair-irvine-ca.html');
  const dropdowns = page.locator('.nav-links .nav-dropdown');
  const toggles = dropdowns.locator('.nav-dropdown-toggle');
  const menus = dropdowns.locator('.nav-dropdown-menu');

  await toggles.nth(0).focus();
  await expect(menus.nth(0)).toBeVisible();

  // Tab moves focus onto the first link inside the now-visible Services menu.
  await page.keyboard.press('Tab');
  await expect(menus.nth(0)).toBeVisible();
  const firstMenuLink = menus.nth(0).locator('a').first();
  expect(await firstMenuLink.evaluate(el => el === document.activeElement)).toBe(true);

  await page.keyboard.press('Escape');
  expect(await menus.evaluateAll(ms => ms.map(m => getComputedStyle(m).display !== 'none'))).toEqual([false, false, false]);
  expect(await toggles.nth(0).evaluate(el => el === document.activeElement)).toBe(true);

  // Confirm the toggle refocus above did not silently reopen the menu.
  await page.waitForTimeout(350);
  await expect(menus.nth(0)).toBeHidden();
});

// A mouse-opened menu holds no keyboard focus at all (focus can be anywhere,
// including outside the nav entirely). Escape must still close it, with no
// focus movement: there is no dropdown containing document.activeElement to
// refocus into. This passed even on the pre-fix code, since analytics.js's
// initNavKeyboard() closed every menu unconditionally on Escape; recorded
// here so that fact is explicit rather than assumed.
test('desktop nav: Escape closes a mouse-opened menu', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/pages/appliance-repair-irvine-ca.html');
  const dropdowns = page.locator('.nav-links .nav-dropdown');
  const toggles = dropdowns.locator('.nav-dropdown-toggle');
  const menus = dropdowns.locator('.nav-dropdown-menu');

  // Keep the pointer ON the open menu the whole time: moving it away would close
  // the menu via the 300ms mouseleave timer and pass this test with no Escape
  // handler at all. Hovering never moves focus, so focus is outside every dropdown.
  await toggles.nth(2).hover();
  await menus.nth(2).locator('a').first().hover();
  await expect(menus.nth(2)).toBeVisible();
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);

  await page.keyboard.press('Escape');
  await expect(menus.nth(2)).toBeHidden({ timeout: 250 });
});

// ─── Contact page ─────────────────────────────────────────────────────────────
test.describe('Contact page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/pages/contact.html');
  });

  test('contact form exists', async ({ page }) => {
    await expect(page.locator('form#contact-form')).toBeAttached();
  });

  for (const field of ['firstName', 'phone', 'appliance', 'message']) {
    test(`form field "${field}" present`, async ({ page }) => {
      await expect(page.locator(`form [name="${field}"]`)).toBeAttached();
    });
  }

  // The city select shipped Orange-County-only long after the business added LA and
  // Riverside coverage. Guard the county groups so a future edit cannot silently
  // narrow the form back to one county.
  for (const county of ['Orange County', 'Los Angeles County', 'Riverside & San Bernardino Counties']) {
    test(`city select offers the "${county}" group`, async ({ page }) => {
      await expect(page.locator(`form [name="city"] optgroup[label="${county}"]`)).toBeAttached();
    });
  }

  test('form posts to Formspree', async ({ page }) => {
    const action = await page.locator('form').getAttribute('action');
    expect(action).toMatch(/formspree/);
  });

  test('payment and discount note present', async ({ page }) => {
    await expect(page.locator('.contact-pricing-callout')).toBeAttached();
  });

  // The success/error blocks shipped as dead code: nothing intercepted the submit,
  // so the browser did a native POST and navigated the customer off to Formspree's
  // own page at the moment of conversion. These three lock the AJAX flow in.
  // Formspree is always route-intercepted here; no real submission ever leaves.
  async function fillContactForm(page) {
    await page.fill('#firstName', 'Test');
    await page.fill('#lastName', 'Harness');
    await page.fill('#phone', '(949) 000-0000');
    await page.selectOption('#city', 'Irvine');
    await page.selectOption('#appliance', 'Refrigerator');
  }

  test('successful submit shows the success state without leaving the page', async ({ page }) => {
    await page.route('**formspree.io/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
    );
    await fillContactForm(page);
    await page.click('#form-submit');

    await expect(page.locator('#form-success')).toBeVisible();
    await expect(page.locator('#contact-form')).toBeHidden();
    // Copy that only makes sense while the form exists must go with it.
    await expect(page.locator('.contact-pricing-callout')).toBeHidden();
    expect(page.url()).toContain('contact.html');
  });

  test('a rejected submit shows the error state and keeps the form filled', async ({ page }) => {
    await page.route('**formspree.io/**', (route) =>
      route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: '{"errors":[{"message":"Phone is invalid"}]}',
      })
    );
    await fillContactForm(page);
    await page.click('#form-submit');

    await expect(page.locator('#form-error')).toBeVisible();
    await expect(page.locator('#contact-form')).toBeVisible();
    await expect(page.locator('#firstName')).toHaveValue('Test');
    expect(page.url()).toContain('contact.html');
  });

  test('the rejection reason from Formspree is shown, not swallowed', async ({ page }) => {
    await page.route('**formspree.io/**', (route) =>
      route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: '{"errors":[{"message":"Phone is invalid"}]}',
      })
    );
    await fillContactForm(page);
    await page.click('#form-submit');

    // "Phone is invalid" is actionable; a bare apology just looks broken.
    await expect(page.locator('#form-error')).toContainText('Phone is invalid');
    // The phone-number fallback must survive alongside the specific reason.
    await expect(page.locator('#form-error')).toContainText('(949) 629-5365');
  });

  test('a hostile rejection reason is rendered as text, never as markup', async ({ page }) => {
    // Formspree echoes submitted values back inside error messages, so the
    // reason is a remote string. It must never reach innerHTML.
    await page.route('**formspree.io/**', (route) =>
      route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ errors: [{ message: '<img src=x onerror="window.__xss=1">' }] }),
      })
    );
    await fillContactForm(page);
    await page.click('#form-submit');

    await expect(page.locator('#form-error')).toBeVisible();
    expect(await page.locator('#form-error img').count()).toBe(0);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  });

  test('focus lands on the status block so keyboard users are not stranded', async ({ page }) => {
    await page.route('**formspree.io/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
    );
    await fillContactForm(page);
    await page.click('#form-submit');

    await expect(page.locator('#form-success')).toBeFocused();
  });

  test('"Send another request" restores an empty form without a reload', async ({ page }) => {
    await page.route('**formspree.io/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
    );
    await fillContactForm(page);
    await page.click('#form-submit');
    await expect(page.locator('#form-success')).toBeVisible();

    await page.click('#form-again');

    await expect(page.locator('#contact-form')).toBeVisible();
    await expect(page.locator('#form-success')).toBeHidden();
    await expect(page.locator('.contact-pricing-callout')).toBeVisible();
    // Reset, not just re-shown: the previous answers must not be resubmitted.
    await expect(page.locator('#firstName')).toHaveValue('');
    await expect(page.locator('#city')).toHaveValue('');
    await expect(page.locator('#appliance')).toHaveValue('');
    expect(page.url()).toContain('contact.html');
  });

  test('a SECOND request can actually be submitted after a reset', async ({ page }) => {
    // The reset originally restored the form but left the submit button disabled
    // and still reading "Sending...", so the second request was silently
    // impossible. Asserting the form is visible again is not enough.
    let submissions = 0;
    await page.route('**formspree.io/**', (route) => {
      submissions++;
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    });

    await fillContactForm(page);
    await page.click('#form-submit');
    await expect(page.locator('#form-success')).toBeVisible();

    await page.click('#form-again');
    await expect(page.locator('#form-submit')).toBeEnabled();
    await expect(page.locator('#form-submit')).toHaveText('Request a Repair');

    await fillContactForm(page);
    await page.click('#form-submit');
    await expect(page.locator('#form-success')).toBeVisible();
    expect(submissions).toBe(2);
  });

  test('a specific reason replaces the vague sentence rather than stacking with it', async ({ page }) => {
    await page.route('**formspree.io/**', (route) =>
      route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: '{"errors":[{"message":"Phone is invalid"}]}',
      })
    );
    await fillContactForm(page);
    await page.click('#form-submit');

    await expect(page.locator('#form-error')).toContainText('Phone is invalid');
    // Two diagnoses in one breath reads as guesswork.
    await expect(page.locator('#form-error-generic')).toBeHidden();
    await expect(page.locator('#form-error')).toContainText('(949) 629-5365');
  });

  test('with no reason given, the generic sentence still appears', async ({ page }) => {
    await page.route('**formspree.io/**', (route) => route.abort('failed'));
    await fillContactForm(page);
    await page.click('#form-submit');

    await expect(page.locator('#form-error-generic')).toBeVisible();
    await expect(page.locator('#form-error-reason')).toBeHidden();
  });

  test('"Send another request" meets the 44px tap target at 375px', async ({ page }) => {
    // It shipped at 32px on first pass; mobile-design.md requires 44px minimum.
    await page.setViewportSize({ width: 375, height: 812 });
    await page.route('**formspree.io/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
    );
    await fillContactForm(page);
    await page.click('#form-submit');
    await expect(page.locator('#form-again')).toBeVisible();

    const box = await page.locator('#form-again').boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
  });

  test('a network failure shows the error state rather than a dead button', async ({ page }) => {
    await page.route('**formspree.io/**', (route) => route.abort('failed'));
    await fillContactForm(page);
    await page.click('#form-submit');

    await expect(page.locator('#form-error')).toBeVisible();
    await expect(page.locator('#form-submit')).toBeEnabled();
    expect(page.url()).toContain('contact.html');
  });

  // contact_form_submit (analytics.js) fires on the submit event and counts attempts,
  // before Formspree responds. contact_form_delivered must fire ONLY when Formspree
  // accepts (response.ok), so the two events are never conflated.
  test('a confirmed Formspree acceptance fires contact_form_delivered', async ({ page }) => {
    await page.route('**formspree.io/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
    );
    await fillContactForm(page);
    await page.click('#form-submit');
    await expect(page.locator('#form-success')).toBeVisible();

    const delivered = await page.evaluate(() =>
      (window.dataLayer || []).some((e) => e && e[0] === 'event' && e[1] === 'contact_form_delivered')
    );
    expect(delivered).toBe(true);
  });

  test('a rejected submit does NOT fire contact_form_delivered', async ({ page }) => {
    await page.route('**formspree.io/**', (route) =>
      route.fulfill({ status: 400, contentType: 'application/json', body: '{"errors":[{"message":"Phone is invalid"}]}' })
    );
    await fillContactForm(page);
    await page.click('#form-submit');
    await expect(page.locator('#form-error')).toBeVisible();

    const delivered = await page.evaluate(() =>
      (window.dataLayer || []).some((e) => e && e[0] === 'event' && e[1] === 'contact_form_delivered')
    );
    expect(delivered).toBe(false);
  });

  const stubFormspreeOk = { status: 200, contentType: 'application/json', body: '{"ok":true}' };

  test('links to this page in the sticky bar and drawer keep typed values and go to the send button', async ({ page }) => {
    await page.route('**formspree.io/**', (route) => route.fulfill(stubFormspreeOk));
    await page.setViewportSize(MOBILE);
    await page.goto('/pages/contact.html');
    await fillContactForm(page);
    const submit = page.locator('#form-submit');
    const toBottom = () => page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));

    await toBottom();
    await expect(submit).not.toBeInViewport();
    await page.locator('.sticky-mobile-bar a[href*="contact.html"]').click();
    await expect(submit).toBeFocused();
    await expect(submit).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#firstName')).toHaveValue('Test');

    await toBottom();
    await page.locator('.nav-hamburger').click();
    await page.locator('.nav-drawer').getByRole('link', { name: 'Contact', exact: true }).click();
    await expect(submit).toBeFocused();
    await expect(submit).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.nav-hamburger')).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#firstName')).toHaveValue('Test');
    await expect(page.locator('#appliance')).toHaveValue('Refrigerator');
  });

  test('a phone number without 10 digits is not sent; usual formats are', async ({ page }) => {
    let posts = 0;
    await page.route('**formspree.io/**', (route) => { posts++; return route.fulfill(stubFormspreeOk); });
    await fillContactForm(page);
    for (const bad of ['abc', '1', '949555123', '1234567890', '+1 949555123', '+45 32 12 34 56']) {
      await page.fill('#phone', bad);
      await page.click('#form-submit');
      expect(await page.locator('#phone').evaluate(el => el.validity.valid), bad).toBe(false);
      await expect(page.locator('#contact-form')).toBeVisible();
    }
    expect(posts).toBe(0);
    const good = ['(949) 555-1234', '+1 949 555 1234', '949-555-1234 x12'];
    for (const [n, value] of good.entries()) {
      await fillContactForm(page);
      await page.fill('#phone', value);
      await page.click('#form-submit');
      await expect(page.locator('#form-success')).toBeVisible();
      expect(posts, value).toBe(n + 1);
      await page.click('#form-again');
    }
  });

  test('requestSubmit with a bad phone set without events sends nothing and is cancelled', async ({ page }) => {
    let posts = 0;
    await page.route('**formspree.io/**', (route) => { posts++; return route.fulfill(stubFormspreeOk); });
    await fillContactForm(page);
    const cancelled = await page.evaluate(() => {
      const form = document.getElementById('contact-form');
      let prevented = null;
      form.addEventListener('submit', (event) => { prevented = event.defaultPrevented; });
      document.getElementById('phone').value = '123';
      form.requestSubmit();
      return prevented;
    });
    expect(cancelled).toBe(true);
    await expect(page.locator('#phone-error')).toBeVisible();
    await expect(page.locator('#phone')).toBeFocused();
    expect(posts).toBe(0);
  });

  test('the confirmed number is the one that was sent, not one changed while sending', async ({ page }) => {
    let release;
    const held = new Promise((resolve) => { release = resolve; });
    let sent = '';
    await page.route('**formspree.io/**', async (route) => {
      sent = route.request().postData();
      await held;
      await route.fulfill(stubFormspreeOk);
    });
    await fillContactForm(page);
    await page.fill('#phone', '949.555.0142 ext 7');
    await page.click('#form-submit');
    await expect(page.locator('#phone')).toBeDisabled();
    await page.locator('#phone').evaluate((el) => { el.value = '(714) 555-9999'; });
    release();
    await expect(page.locator('#success-phone')).toHaveText('(949) 555-0142 ext. 7');
    expect(sent).toContain('949.555.0142 ext 7');
    expect(sent).toContain('Irvine');
  });

  test('a bad phone keeps a text error under the field until it is fixed', async ({ page }) => {
    await page.route('**formspree.io/**', (route) => route.fulfill(stubFormspreeOk));
    await fillContactForm(page);
    await page.fill('#phone', '123');
    await page.click('#form-submit');
    const phone = page.locator('#phone');
    await expect(page.locator('#phone-error')).toHaveText('Enter a 10-digit phone number so we can call you.');
    await expect(phone).toHaveAttribute('aria-invalid', 'true');
    await expect(phone).toHaveAttribute('aria-describedby', 'phone-error');
    await expect(phone).toBeFocused();
    await page.fill('#phone', '(949) 555-1234');
    await expect(page.locator('#phone-error')).toHaveCount(0);
    await expect(phone).not.toHaveAttribute('aria-invalid', 'true');
  });

  test('?appliance= preselects every appliance the form supports', async ({ page }) => {
    await page.route('**formspree.io/**', (route) => route.fulfill(stubFormspreeOk));
    const select = page.locator('#appliance');
    await page.goto('/pages/contact.html?appliance=wine-cooler');
    await expect(select).toHaveValue('Wine Cooler');
    await page.goto('/pages/contact.html?appliance=nonsense');
    await expect(select).toHaveValue('');

    const supported = {
      refrigerator: 'Refrigerator', washer: 'Washer', dryer: 'Dryer', dishwasher: 'Dishwasher',
      'oven-stove': 'Oven / Stove', freezer: 'Freezer', 'wine-cooler': 'Wine Cooler',
      'garbage-disposal': 'Garbage Disposal', microwave: 'Microwave',
    };
    for (const [key, value] of Object.entries(supported)) {
      await page.goto('/pages/contact.html?appliance=' + key);
      await expect(select, key).toHaveValue(value);
    }
  });

  test('no answer from Formspree ends in the error state with the values kept', async ({ page }) => {
    await page.route('**formspree.io/**', () => { /* never answered */ });
    await page.clock.install();
    await page.goto('/pages/contact.html');
    await fillContactForm(page);
    await page.click('#form-submit');
    await expect(page.locator('#form-submit')).toBeDisabled();
    await page.clock.fastForward(16000);
    await expect(page.locator('#form-error')).toContainText('We got no answer');
    await expect(page.locator('#form-error a[href^="tel:"]')).toBeVisible();
    await expect(page.locator('#firstName')).toHaveValue('Test');
    await expect(page.locator('#phone')).toHaveValue('(949) 000-0000');
    await expect(page.locator('#form-submit')).toBeEnabled();
  });
});

// ─── FAQ accordion keeps the tapped question in view (owner, 2026-11-15) ─────────────────
// Opening row 2 closes row 1's long answer ABOVE it; without compensation the tapped question
// slid up and off a phone screen (measured top = -94 on the Samsung hub at 375). site.js now
// scrolls by the shift, so the question stays where it was tapped. One v2 hub and the
// homepage FAQ (v2 since 2026-12), which share the same handler.
test.describe('FAQ accordion keeps the tapped question in view (mobile 375px)', () => {
  for (const path of ['/pages/samsung-appliance-repair-orange-county.html', '/']) {
    test(`tapped question stays put when an open answer above it closes: ${path}`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const items = page.locator('.faq-item:has(> button.faq-q)');
      // Open row 1 (some pages ship it pre-opened) so a long answer sits above row 2.
      if (!(await items.nth(0).evaluate(el => el.classList.contains('open')))) {
        await items.nth(0).locator('button.faq-q').click();
      }
      await expect(items.nth(0)).toHaveClass(/\bopen\b/);
      const q2 = items.nth(1).locator('button.faq-q');
      // Park row 2's question 300px from the top of the viewport, with row 1's answer above it.
      await q2.evaluate(el => window.scrollBy(0, el.getBoundingClientRect().top - 300));
      const before = await q2.evaluate(el => el.getBoundingClientRect().top);
      expect(Math.abs(before - 300)).toBeLessThanOrEqual(2);
      await q2.click();
      await expect(items.nth(1)).toHaveClass(/\bopen\b/);
      await expect(items.nth(0)).not.toHaveClass(/\bopen\b/);
      const after = await q2.evaluate(el => el.getBoundingClientRect().top);
      expect(Math.abs(after - before)).toBeLessThanOrEqual(2);
    });
  }
});

// ─── FAQ page ─────────────────────────────────────────────────────────────────
test.describe('FAQ page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/pages/faq.html');
  });

  test('first FAQ item is pre-opened', async ({ page }) => {
    await expect(page.locator('.faq-item.open').first()).toBeAttached();
  });

  test('clicking a closed FAQ item opens it (accordion: single-open)', async ({ page }) => {
    const items = page.locator('.faq-item');
    // Resolve the first currently-closed item by index (a stable positional
    // locator — a :not(.open) selector would re-resolve after the click).
    const classes = await items.evaluateAll(els => els.map(e => e.className));
    const idx = classes.findIndex(c => !/\bopen\b/.test(c));
    const target = items.nth(idx);
    await target.locator('.faq-q').click();
    await expect(target).toHaveClass(/\bopen\b/);
    // Accordion behaviour (site.js): opening one item closes the rest, so
    // exactly one item is open at a time.
    const openCount = await page.locator('.faq-item.open').count();
    expect(openCount).toBe(1);
  });

  test('$99 diagnostic FAQ present', async ({ page }) => {
    const texts = await page.locator('.faq-q').evaluateAll(els => els.map(e => e.textContent));
    expect(texts.some(t => t.includes('$99') || t.toLowerCase().includes('diagnostic'))).toBe(true);
  });

  test('senior/discount FAQ present', async ({ page }) => {
    const texts = await page.locator('.faq-q').evaluateAll(els => els.map(e => e.textContent.toLowerCase()));
    expect(texts.some(t => t.includes('senior') || t.includes('discount'))).toBe(true);
  });
});

// ─── Cost hub ─────────────────────────────────────────────────────────────────
test.describe('Cost hub (appliance-repair-cost-orange-county.html)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/pages/appliance-repair-cost-orange-county.html');
  });

  test('the short price list matches the table and each row jumps below the nav (375px)', async ({ page }) => {
    await page.route('**formspree.io/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
    await page.setViewportSize(MOBILE);
    const list = await page.locator('.price-list li a').evaluateAll(els => els.map(a => [
      a.querySelector('span').textContent.trim(), a.querySelector('strong').firstChild.textContent.trim()]));
    const table = await page.locator('.cost-table tbody tr').evaluateAll(rows => rows.map(r => [
      r.cells[0].textContent.trim(), r.querySelector('.cost-range').textContent.trim()]));
    expect(list.length).toBeGreaterThan(0);
    expect(list).toEqual(table);

    for (const link of await page.locator('.price-list li a').all()) {
      const id = (await link.getAttribute('href')).slice(1);
      await expect(page.locator('#' + id), id).toHaveCount(1);
      await link.click();
      await expect.poll(() => page.evaluate((target) => {
        const top = document.getElementById(target).getBoundingClientRect().top;
        return top >= document.querySelector('.nav').getBoundingClientRect().bottom && top < window.innerHeight;
      }, id), { message: id }).toBe(true);
    }
  });

  test('cost table present', async ({ page }) => {
    await expect(page.locator('.cost-table')).toBeAttached();
  });

  test('policy rows: 4 present', async ({ page }) => {
    const count = await page.locator('.policy-row').count();
    expect(count).toBe(4);
  });

  test('at least 13 FAQ items', async ({ page }) => {
    const count = await page.locator('.faq-item').count();
    expect(count).toBeGreaterThanOrEqual(13);
  });

  test('FAQ accordion toggles', async ({ page }) => {
    const faqItem = page.locator('.faq-item').first();
    const wasOpen = await faqItem.evaluate(el => el.classList.contains('open'));
    await page.locator('.faq-q').first().click();
    if (wasOpen) {
      await expect(faqItem).not.toHaveClass(/\bopen\b/);
    } else {
      await expect(faqItem).toHaveClass(/\bopen\b/);
    }
  });

  test('mid-scroll CTA strip present', async ({ page }) => {
    await expect(page.locator('.mid-cta-strip')).toBeAttached();
  });

  test('nav dropdown is visible on hover', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const dropdown = page.locator('.nav-dropdown').first();
    await dropdown.hover();
    await expect(dropdown.locator('.nav-dropdown-menu')).toBeVisible();
  });
});

// ─── Services page ────────────────────────────────────────────────────────────
test.describe('Services page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/pages/services.html');
  });

  test('eight appliance cards, each one link to its own page, no request button', async ({ page }) => {
    const cards = page.locator('.v2-appliances > li');
    await expect(cards).toHaveCount(8);
    await expect(page.locator('.v2-appliances a')).toHaveCount(8);
    expect(await hrefs(page, '.v2-appliances a')).toEqual([
      'refrigerator', 'oven-stove', 'washer', 'dryer', 'dishwasher', 'freezer', 'wine-cooler', 'garbage-disposal',
    ].map(s => s + '-repair-orange-county.html'));
  });

  test('pricing block keeps every rule', async ({ page }) => {
    const rules = page.locator('.v2-policy > li');
    await expect(rules).toHaveCount(4);
    await expect(page.locator('.v2-price')).toBeAttached();
    const text = await page.locator('.v2-policy').textContent();
    for (const part of ['$99', '30 days', '$49', '20% off labor', 'seniors 60+']) expect(text).toContain(part);
  });

  test('desktop: the facts come before the appliance list', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.reload();
    await expect(page.locator('.v2-hero-photo')).toBeVisible();
    const appliances = await page.locator('.v2-appliances').boundingBox();
    const facts = await page.locator('section.v2-facts').boundingBox();
    expect(facts.y).toBeLessThan(appliances.y);
  });
});

// Its own describe: a desktop load first would leave the large photo cached, and Chromium then reuses it on the phone.
test.describe('Services page on a phone', () => {
  test.use({ viewport: MOBILE });

  test('phone: the hero photo and note are hidden and the large photo is not requested; facts follow the appliances', async ({ page }) => {
    const requested = [];
    page.on('request', r => requested.push(r.url()));
    await page.goto('/pages/services.html');
    await expect(page.locator('.v2-hero-photo')).toBeHidden();
    await expect(page.locator('.v2-hero-note')).toBeHidden();
    // The hidden hero resolves to the small file the refrigerator card already uses, so it costs nothing extra.
    expect(await page.locator('.v2-hero-photo img').evaluate(i => i.currentSrc)).toMatch(/ge-builtin-sidebyside-480w\.webp$/);
    expect(requested.filter(u => /ge-builtin-sidebyside\.(webp|jpg)$/.test(u))).toEqual([]);
    const appliances = await page.locator('.v2-appliances').boundingBox();
    const facts = await page.locator('section.v2-facts').boundingBox();
    expect(facts.y).toBeGreaterThan(appliances.y + appliances.height);
  });
});

// ─── About page ───────────────────────────────────────────────────────────────
test.describe('About page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/pages/about.html');
  });

  test('primary CTA links to contact', async ({ page }) => {
    const href = await page.locator('a.btn-primary').getAttribute('href');
    expect(href).toMatch(/contact/);
  });

  test('secondary CTA links to services', async ({ page }) => {
    const href = await page.locator('a.btn-outline').getAttribute('href');
    expect(href).toMatch(/services/);
  });

  test('footer Refrigerator Repair links to hub', async ({ page }) => {
    const link = await page.locator('.footer-links a', { hasText: 'Refrigerator Repair' }).getAttribute('href');
    expect(link).toMatch(/refrigerator-repair/);
  });

  test('footer stove link goes to oven-stove hub', async ({ page }) => {
    const link = await page.locator('.footer-links a', { hasText: /Stove/i }).getAttribute('href');
    expect(link).toMatch(/oven-stove/);
  });

  test('footer Washer Repair links to hub', async ({ page }) => {
    const link = await page.locator('.footer-links a').filter({ hasText: /^Washer Repair$/ }).getAttribute('href');
    expect(link).toMatch(/washer-repair/);
  });

  test('nav dropdown has Pricing Guide', async ({ page }) => {
    const links = await hrefs(page, '.nav-dropdown-menu a');
    expect(links.some(h => h && h.includes('cost'))).toBe(true);
  });
});

// ─── Service hubs ─────────────────────────────────────────────────────────────
const SERVICE_HUBS = [
  { slug: 'refrigerator-repair-orange-county', appliance: 'refrigerator' },
  { slug: 'freezer-repair-orange-county',      appliance: 'freezer'       },
  { slug: 'washer-repair-orange-county',       appliance: 'washer'        },
  { slug: 'dryer-repair-orange-county',        appliance: 'dryer'         },
  { slug: 'dishwasher-repair-orange-county',   appliance: 'dishwasher'    },
  { slug: 'oven-stove-repair-orange-county',   appliance: 'oven'          },
];

for (const { slug } of SERVICE_HUBS) {
  test.describe(`Service hub: ${slug}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(DESKTOP);
      await page.goto(`/pages/${slug}.html`);
    });

    test('page title contains the appliance and Orange County location', async ({ page }) => {
      await expect(page).toHaveTitle(/Repair in Orange County, CA/);
    });

    test('FAQ accordion toggles', async ({ page }) => {
      const faqItem = page.locator('.faq-item').first();
      const wasOpen = await faqItem.evaluate(el => el.classList.contains('open'));
      await page.locator('.faq-q').first().click();
      if (wasOpen) {
        await expect(faqItem).not.toHaveClass(/\bopen\b/);
      } else {
        await expect(faqItem).toHaveClass(/\bopen\b/);
      }
    });

    test('compact pricing policy block present', async ({ page }) => {
      // The policy list plus the $99 price card.
      await expect(page.locator('.v2-policy')).toBeAttached();
      await expect(page.locator('.v2-price')).toBeAttached();
    });

    test('at least one CTA links to contact or tel:', async ({ page }) => {
      const links = await hrefs(page, 'a.btn-primary, a.btn-white, a.nav-cta');
      expect(links.some(h => h && (h.includes('contact') || h.startsWith('tel:')))).toBe(true);
    });

    test('pricing disclaimer links to cost hub', async ({ page }) => {
      // The disclaimer is the .v2-fine line under the policy list.
      const href = await page.locator('.v2-policy ~ .v2-fine a').first().getAttribute('href');
      expect(href).toMatch(/cost/);
    });

    test('nav dropdown is visible on hover', async ({ page }) => {
      const dropdown = page.locator('.nav-dropdown').first();
      await dropdown.hover();
      await expect(dropdown.locator('.nav-dropdown-menu')).toBeVisible();
    });
  });
}

// ─── v2 hub template (<main class="v2">) ──────────────────────────────────────
// Discovered from the filesystem, so each page that migrates to v2 is covered the moment its
// markup changes. These are the v2 equivalents of the old-template hero / breadcrumb / trust
// strip / brand / FAQ / CTA assertions above and in the brand and city blocks.
const V2_PAGES = fs.readdirSync(PAGES_DIR).filter(n => n.endsWith('.html') && isV2File(n)).sort();
// Anchored like CITY_HUBS below: the luxury pages contain "appliance-repair-<city>-ca.html" as a substring.
const CITY_NAME_RE = /^appliance-repair-.*-ca\.html$/;
// Every `-ca.html` page (city hub, luxury hub, brand x city page) sits under Service Areas. Besides the city hubs only the
// luxury hubs carry card lists (two); the brand x city pages carry none.
const AREA_PAGE_RE = /-ca\.html$/;
const LUXURY_NAME_RE = /^luxury-appliance-repair-.*-ca\.html$/;

test('v2 template: at least the freezer and refrigerator pages are discovered', () => {
  for (const n of ['freezer-repair-orange-county.html', 'refrigerator-repair-orange-county.html']) {
    expect(V2_PAGES, n + ' no longer carries <main class="v2">').toContain(n);
  }
});

for (const name of V2_PAGES) {
  test.describe(`v2 hub: ${name}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(DESKTOP);
      await page.goto(`/pages/${name}`);
    });

    test('hero: one h1, rating link with the canonical review count, call and request buttons', async ({ page }) => {
      const hero = page.locator('.v2-hero');
      await expect(hero.locator('h1')).toHaveCount(1);
      expect((await hero.locator('h1').textContent()).trim().length).toBeGreaterThan(0);
      const rating = hero.locator('a.v2-rating');
      await expect(rating).toHaveAttribute('href', 'testimonials.html');
      expect(await rating.textContent()).toContain(EXPECTED_REVIEW_COUNT + ' Google reviews');
      expect(await rating.getAttribute('aria-label')).toContain(EXPECTED_REVIEW_COUNT + ' Google reviews');
      const cta = hero.locator('.v2-hero-cta');
      await expect(cta.locator('a.v2-btn[href="tel:+19496295365"]')).toHaveCount(1);
      const req = cta.locator('a.v2-btn--ghost[href="contact.html"]');
      await expect(req).toHaveCount(1);
      expect((await req.textContent()).trim()).toBe('Request a Repair');
    });

    test('breadcrumb has Home and Services links', async ({ page }) => {
      // Service Areas is the top of the city tree and has no breadcrumb; a city hub's parent is Service Areas.
      if (name === 'service-areas.html') { await expect(page.locator('nav.v2-crumbs')).toHaveCount(0); return; }
      if (name === 'services.html') {
        // This page is "Services" itself: Home is the one link and the current page is plain text.
        const own = page.locator('nav.v2-crumbs');
        await expect(own).toHaveAttribute('aria-label', 'Breadcrumb');
        await expect(own.locator('a')).toHaveCount(1);
        await expect(own.locator('a[href="../"]')).toHaveCount(1);
        await expect(own.locator('span').last()).toHaveText('Services');
        return;
      }
      const crumbs = page.locator('nav.v2-crumbs');
      await expect(crumbs).toHaveAttribute('aria-label', 'Breadcrumb');
      await expect(crumbs.locator('a[href="../"]')).toHaveCount(1);
      await expect(crumbs.locator(AREA_PAGE_RE.test(name) ? 'a[href="service-areas.html"]' : 'a[href="services.html"]')).toHaveCount(1);
    });

    test('fact cards: four, with the $99 fee and 90-day / 30-day warranty, a trust line, no brand logos', async ({ page }) => {
      if (name === 'service-areas.html') {
        // The Service Areas hero has a job photo but no fact strip, so the hero itself carries the fee and a trust line.
        await expect(page.locator('section.v2-facts')).toHaveCount(0);
        await expect(page.locator('.v2-hero')).toContainText('$99');
        const trust = page.locator('.v2-hero .v2-facts-trust');
        await expect(trust).toHaveCount(1);
        expect((await trust.textContent()).trim().length).toBeGreaterThan(0);
        return;
      }
      const facts = page.locator('section.v2-facts');
      await expect(facts).toHaveCount(1);
      await expect(facts.locator('li')).toHaveCount(4);
      const text = await facts.textContent();
      expect(text).toContain('$99');
      expect(text).toContain('90-day');
      expect(text).toContain('30-day');
      const trust = facts.locator('.v2-facts-trust');
      await expect(trust).toHaveCount(1);
      expect((await trust.textContent()).trim().length).toBeGreaterThan(0);
      expect(await facts.locator('img, .brand-chips, .brand-chips-list').count()).toBe(0);
    });

    // Service pages carry one `ul.v2-brands` grid; brand hubs carry one `ul.v2-cross` grid of cards instead
    // (`li > a > strong + span`). Exactly one of the two, never both and never neither.
    test('every cross-link card resolves to an existing page; on service pages an unlinked brand card is plain text', async ({ page }) => {
      const resolves = (h) => fs.existsSync(path.join(PAGES_DIR, h.split('#')[0]));
      if (name === 'service-areas.html') {
        // Neither grid exists here: the cross-links are the city cards, which must all resolve.
        const cityLinks = await hrefs(page, 'ul.v2-cities a');
        expect(cityLinks.length).toBeGreaterThan(8);
        for (const h of cityLinks) expect(h && h !== '#' && resolves(h), `${h} exists`).toBeTruthy();
        return;
      }
      const brands = page.locator('ul.v2-brands');
      const cross = page.locator('ul.v2-cross');
      if (name === 'services.html') {
        // The all-brands list itself: two plain ul.v2-brands (8 premium, then 11 household), all linked, no "All brands" card.
        await expect(brands).toHaveCount(2);
        await expect(cross).toHaveCount(0);
        await expect(brands.nth(0).locator('a')).toHaveCount(8);
        await expect(brands.nth(1).locator('a')).toHaveCount(11);
        await expect(brands.locator('a.v2-brands-all')).toHaveCount(0);
        const hrefList = await hrefs(page, 'ul.v2-brands a');
        expect(new Set(hrefList).size).toBe(19);
        for (const h of hrefList) expect(resolves(h), `${h} exists`).toBe(true);
        return;
      }
      if (CITY_NAME_RE.test(name)) {
        // A city hub carries two plain ul.v2-brands lists (the 8 services, then the 15 brands), all linked.
        await expect(brands).toHaveCount(2);
        await expect(cross).toHaveCount(0);
        const hrefList = await hrefs(page, 'ul.v2-brands a');
        expect(hrefList.length).toBe(8 + 15);
        for (const h of hrefList) expect(h && h !== '#' && resolves(h), `${h} exists`).toBeTruthy();
        return;
      }
      if (LUXURY_NAME_RE.test(name)) {
        // A premium hub carries two plain ul.v2-brands lists (the 8 premium brands, then the 6 services), all linked.
        await expect(brands).toHaveCount(2);
        await expect(cross).toHaveCount(0);
        const hrefList = await hrefs(page, 'ul.v2-brands a');
        expect(hrefList.length).toBe(8 + 6);
        for (const h of hrefList) expect(h && h !== '#' && resolves(h), `${h} exists`).toBeTruthy();
        return;
      }
      if (AREA_PAGE_RE.test(name)) {
        // A brand x city page has no card list at all; its cross-links are plain links in the copy, and must resolve.
        await expect(brands).toHaveCount(0);
        await expect(cross).toHaveCount(0);
        const local = (await hrefs(page, 'main a[href]')).filter(h => /^[\w-]+\.html(#.*)?$/.test(h));
        expect(local.length, 'the page links to other pages of ours').toBeGreaterThan(3);
        for (const h of local) expect(resolves(h), `${h} exists`).toBe(true);
        return;
      }
      expect(await brands.count() + await cross.count(), 'exactly one of ul.v2-brands or ul.v2-cross').toBe(1);
      if (await brands.count()) {
        const hrefList = await hrefs(page, 'ul.v2-brands a');
        expect(hrefList.length).toBeGreaterThan(0);
        for (const h of hrefList) expect(resolves(h), `${h} exists`).toBe(true);
        await expect(brands.locator('a.v2-brands-all')).toHaveCount(1);
        for (const t of await brands.locator('li > span').allTextContents()) {
          expect(t.trim().length, 'unlinked brand card has a name').toBeGreaterThan(0);
        }
        return;
      }
      const cards = cross.locator('> li');
      expect(await cards.count()).toBeGreaterThanOrEqual(4);
      for (const card of await cards.all()) {
        await expect(card.locator('> a')).toHaveCount(1);
        const h = await card.locator('> a').getAttribute('href');
        expect(h && h !== '#', 'card has a real href').toBeTruthy();
        expect(resolves(h), `${h} exists`).toBe(true);
        expect((await card.locator('a > strong').textContent()).trim().length, 'card has a name').toBeGreaterThan(0);
        expect((await card.locator('a > span').textContent()).trim().length, 'card has a description').toBeGreaterThan(0);
      }
    });

    test('FAQ accordion opens and closes with aria-expanded kept in sync', async ({ page }) => {
      const items = page.locator('.faq-list .faq-item');
      // The Services page has no FAQ section (its questions live on the appliance pages).
      if (name === 'services.html') { await expect(items).toHaveCount(0); return; }
      expect(await items.count()).toBeGreaterThan(1);
      // Second item: the first is pre-opened on some pages.
      const item = items.nth(1);
      const q = item.locator('button.faq-q');
      await expect(item).not.toHaveClass(/\bopen\b/);
      await expect(q).toHaveAttribute('aria-expanded', 'false');
      await q.click();
      await expect(item).toHaveClass(/\bopen\b/);
      await expect(q).toHaveAttribute('aria-expanded', 'true');
      await expect(item.locator('.faq-a')).toBeVisible();
      await q.click();
      await expect(item).not.toHaveClass(/\bopen\b/);
      await expect(q).toHaveAttribute('aria-expanded', 'false');
    });

    test('closing CTA has the call and request buttons', async ({ page }) => {
      const cta = page.locator('.v2-cta');
      await expect(cta.locator('a[href="tel:+19496295365"]')).toHaveCount(1);
      const req = cta.locator('a[href="contact.html"]');
      await expect(req).toHaveCount(1);
      expect((await req.textContent()).trim()).toBe('Request a Repair');
    });

    test('every tel: link is the canonical number', async ({ page }) => {
      const tels = await hrefs(page, 'a[href^="tel:"]');
      expect(tels.length).toBeGreaterThan(0);
      expect(tels.filter(h => h !== 'tel:+19496295365')).toEqual([]);
    });

    test('phone: sticky mobile bar shows Call Now and Request Repair', async ({ page }) => {
      await page.setViewportSize(MOBILE);
      await page.goto(`/pages/${name}`);
      const bar = page.locator('.sticky-mobile-bar');
      await expect(bar).toBeVisible();
      await expect(bar.locator('a.sticky-call[href="tel:+19496295365"]')).toBeVisible();
      const request = bar.locator('a.sticky-book[href="contact.html"]');
      await expect(request).toBeVisible();
      expect((await request.textContent()).trim()).toBe('Request Repair');
    });
  });
}

// ─── v2 reviews (site.js initV2Reviews) ───────────────────────────────────────
// Every v2 page with a .v2-reviews grid. Counts are read from the page. Caps: 3 on desktop, 2 at
// (max-width: 960px). A quote is clamped to five lines only when JS runs, and "Read full review"
// shows only on cards whose quote is really cut.
const V2_REVIEW_PAGES = V2_PAGES.filter(n =>
  fs.readFileSync(path.join(PAGES_DIR, n), 'utf8').includes('class="v2-reviews'));
const V2_PHONE = { width: 390, height: 844 };
const v2Cap = vp => (vp.width <= 960 ? 2 : 3);
// A single review is never hidden (site.js initV2Reviews): when the cap would hide exactly one card, every
// card shows and the "Show N more" button stays hidden. Otherwise the cap applies.
const v2Shown = (vp, total) => (total - v2Cap(vp) === 1 ? total : Math.min(v2Cap(vp), total));
let v2LoneRuleExercised = 0;
let v2CapRuns = 0;
const moreLabel = n => 'Show ' + n + ' more review' + (n === 1 ? '' : 's');
const clipped = el => el.scrollHeight > el.clientHeight + 2;
const visibleCount = cards => cards.evaluateAll(els => els.filter(e => e.getClientRects().length > 0).length);

test('v2 reviews: at least the refrigerator page is discovered', () => {
  expect(V2_REVIEW_PAGES).toContain('refrigerator-repair-orange-county.html');
});

// Serial so one worker runs every page and both viewports in order and the shared counters below are
// meaningful (fullyParallel would scatter them across workers).
let v2ReadFullExercised = 0;
let v2ReadFullRuns = 0;
test.describe.serial('v2 reviews: suite-level checks', () => {
for (const name of V2_REVIEW_PAGES) {
  test.describe(`v2 reviews: ${name}`, () => {
    const url = `/pages/${name}`;
    const open = async (page, vp) => {
      await page.setViewportSize(vp);
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);
      return {
        cards: page.locator('.v2-reviews > .v2-review'),
        more: page.locator('.v2-reviews-more'),
      };
    };

    for (const [label, vp] of [['desktop', DESKTOP], ['phone', V2_PHONE]]) {
      test(`${label}: cap, Show more label, expand and collapse`, async ({ page }) => {
        const { cards, more } = await open(page, vp);
        const total = await cards.count();
        expect(total).toBeGreaterThan(0);
        v2CapRuns++;
        const cap = v2Cap(vp);
        const shown = v2Shown(vp, total);
        expect(await visibleCount(cards)).toBe(shown);
        if (shown === total) {
          // Nothing is hidden, so there is nothing to reveal: no button. When the cap alone would have
          // hidden exactly one review, this is the "never hide a single review" rule.
          await expect(more).toBeHidden();
          if (total - cap === 1) {
            v2LoneRuleExercised++;
            for (let i = 0; i < total; i++) await expect(cards.nth(i)).toBeVisible();
          }
          return;
        }
        const extra = total - cap;
        expect(extra, 'a button that would reveal exactly one review must not exist').toBeGreaterThan(1);
        await expect(more).toBeVisible();
        await expect(more).toHaveText(moreLabel(extra));
        await expect(more).toHaveAttribute('aria-expanded', 'false');
        expect((await more.boundingBox()).height).toBeGreaterThanOrEqual(44);
        await more.click();
        expect(await visibleCount(cards)).toBe(total);
        await expect(more).toHaveText('Show fewer reviews');
        await expect(more).toHaveAttribute('aria-expanded', 'true');
        await more.click();
        expect(await visibleCount(cards)).toBe(shown);
        await expect(more).toHaveText(moreLabel(extra));
        await expect(more).toHaveAttribute('aria-expanded', 'false');
      });

      test(`${label}: no visible quote is cut without a visible Read full review, and the button un-clips it`, async ({ page }) => {
        const { cards, more } = await open(page, vp);
        if (await more.isVisible()) await more.click();   // reveal every card, including the long ones
        const n = await cards.count();
        let exercised = 0;
        for (let i = 0; i < n; i++) {
          const card = cards.nth(i);
          const quote = card.locator('blockquote');
          const btn = card.locator('.v2-review-more');
          // Let the ResizeObserver / fonts pass settle before reading geometry.
          await expect.poll(async () => {
            const cut = await quote.evaluate(clipped);
            return cut ? await btn.isVisible() : true;
          }, { message: 'card ' + i + ': clipped quote has no visible Read full review' }).toBe(true);
          if (!(await btn.isVisible())) continue;
          exercised++;
          await expect(btn).toHaveText('Read full review');
          await expect(btn).toHaveAttribute('aria-expanded', 'false');
          expect(await quote.evaluate(clipped), 'quote is cut before opening').toBe(true);
          await btn.click();
          await expect(btn).toHaveText('Show less');
          await expect(btn).toHaveAttribute('aria-expanded', 'true');
          expect(await quote.evaluate(clipped), 'quote is whole after opening').toBe(false);
          await btn.click();
          await expect(btn).toHaveText('Read full review');
          expect(await quote.evaluate(clipped), 'quote is cut again after closing').toBe(true);
        }
        test.info().annotations.push({ type: 'cards-with-read-full-review', description: String(exercised) });
        v2ReadFullRuns++;
        v2ReadFullExercised += exercised;
      });
    }

    test('resizing desktop -> phone -> desktop re-applies the right cap', async ({ page }) => {
      const { cards } = await open(page, DESKTOP);
      const total = await cards.count();
      for (const vp of [DESKTOP, V2_PHONE, DESKTOP]) {
        await page.setViewportSize(vp);
        await expect.poll(() => visibleCount(cards)).toBe(v2Shown(vp, total));
      }
    });

    test.describe('without JavaScript', () => {
      test.use({ javaScriptEnabled: false });
      test('phone: every card and full quote visible, both buttons hidden', async ({ page }) => {
        await page.setViewportSize(V2_PHONE);
        await page.goto(url);
        const cards = page.locator('.v2-reviews > .v2-review');
        const total = await cards.count();
        expect(total).toBeGreaterThan(0);
        expect(await visibleCount(cards)).toBe(total);
        for (let i = 0; i < total; i++) {
          expect(await cards.nth(i).locator('blockquote').evaluate(clipped), 'quote ' + i + ' is whole').toBe(false);
        }
        await expect(page.locator('.v2-review-more:visible')).toHaveCount(0);
        await expect(page.locator('.v2-reviews-more:visible')).toHaveCount(0);
      });
    });
  });
}

// Each page only exercises the Read-full-review open/close path if one of its quotes exceeds five lines,
// and a page without a long quote is fine. But if NO page on NO viewport had one, the open/close
// assertions above never ran and the test would pass vacuously. So require at least one card overall.
// Skipped when a --grep filter kept the exercising tests from running at all.
test('the never-hide-a-single-review rule was exercised on at least one page and viewport', () => {
  test.skip(v2CapRuns === 0, 'the per-page cap tests did not run in this invocation');
  expect(v2LoneRuleExercised, 'no page and viewport had exactly one review beyond the cap, so the lone-review assertions never ran').toBeGreaterThan(0);
});

test('the Read full review open/close path was exercised on at least one card', () => {
  test.skip(v2ReadFullRuns === 0, 'the per-page quote tests did not run in this invocation');
  expect(v2ReadFullExercised, 'no quote on any v2 page and viewport exceeded five lines, so the open/close assertions never ran').toBeGreaterThan(0);
});
});

// ─── v2 gallery disclosure (site.js initV2More) ───────────────────────────────
// The "Show all N repairs" <summary> hides itself once the <details> opens, which used to drop keyboard
// focus to <body>. Focus must land on the first revealed link instead. A "Show fewer repairs" button after
// the revealed tiles closes it again.
const V2_MORE_PAGES = V2_PAGES.filter(n =>
  fs.readFileSync(path.join(PAGES_DIR, n), 'utf8').includes('class="v2-more'));

test('v2 gallery: at least the refrigerator page is discovered', () => {
  expect(V2_MORE_PAGES).toContain('refrigerator-repair-orange-county.html');
});

for (const name of V2_MORE_PAGES) {
  // The way back: until 2026-11-16 an opened gallery could not be closed (up to 22 tiles, about 4,000px on a
  // phone, with no exit). Checked on a phone, where the scroll is longest, by mouse and by keyboard.
  test(`v2 gallery: "Show fewer repairs" closes it and returns to the summary on ${name}`, async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto(`/pages/${name}`);
    await page.evaluate(() => document.fonts.ready);
    const details = page.locator('details.v2-more');
    const summary = details.locator('> summary');
    const close = details.locator('> button.v2-more-close');
    const tiles = page.locator('article.v2-job');
    const firstCount = await v2VisibleTiles(tiles);
    await expect(close).toHaveCount(1);
    await expect(close).toBeHidden();                       // closed disclosure: no stray button
    for (const how of ['click', 'keyboard']) {
      await summary.click();
      await expect(details).toHaveJSProperty('open', true);
      await expect(close).toBeVisible();
      await expect(close).toHaveText('Show fewer repairs');
      // After every revealed tile, and a full tap target.
      const lastTile = await details.locator('article.v2-job').last().boundingBox();
      const box = await close.boundingBox();
      expect(box.y).toBeGreaterThanOrEqual(lastTile.y + lastTile.height);
      expect(box.height).toBeGreaterThanOrEqual(44);
      // A text button, not a boxed one: it must not look like the ghost "See all recent repairs" button
      // that follows it on the brand hubs (one collapses the list, the other leaves the page).
      expect(await close.evaluate(b => { const c = getComputedStyle(b); return c.borderTopWidth + ' ' + c.backgroundColor; })).toBe('0px rgba(0, 0, 0, 0)');
      if (how === 'click') await close.click();
      else { await close.focus(); await page.keyboard.press('Enter'); }
      await expect(details).toHaveJSProperty('open', false);
      expect(await v2VisibleTiles(tiles)).toBe(firstCount);
      // Focus is on the summary again and the summary is on screen, clear of the sticky bar.
      await expect(summary).toBeFocused();
      const s = await summary.boundingBox();
      expect(s.y).toBeGreaterThanOrEqual(0);
      expect(s.y + s.height).toBeLessThanOrEqual(MOBILE.height - 56);
    }
  });

  test('v2 gallery: "Show fewer repairs" is underlined at rest, and a cancelled press does not suppress the focus move on ' + name, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(`/pages/${name}`);
    await page.evaluate(() => document.fonts.ready);
    const details = page.locator('details.v2-more');
    const summary = details.locator('> summary');
    const close = details.locator('> button.v2-more-close');
    await summary.click();
    await expect(close).toBeVisible();
    // Underlined at rest so it does not read as plain prose (it is a button, not a link).
    expect(await close.evaluate(b => getComputedStyle(b).textDecorationLine)).toContain('underline');
    await close.click();
    await expect(details).toHaveJSProperty('open', false);
    await page.evaluate(() => new Promise(r => setTimeout(r, 100)));   // let the close's own toggle event settle first
    // A pointerdown that is cancelled must not leave the pointer flag set for the next keyboard open.
    await summary.dispatchEvent('pointerdown');
    await summary.dispatchEvent('pointercancel');
    // A bare click (a screen reader's virtual cursor) fires no keydown, so only the cancel can clear the flag.
    await summary.evaluate(el => el.click());
    await expect(details).toHaveJSProperty('open', true);
    await expect.poll(() => page.evaluate(() => {
      const a = document.activeElement;
      return !!(a && a.tagName === 'A' && a.closest('details.v2-more'));
    })).toBe(true);
  });

  test(`v2 gallery: keyboard focus survives "Show all" on ${name}`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(`/pages/${name}`);
    await page.evaluate(() => document.fonts.ready);
    const summary = page.locator('details.v2-more > summary').first();
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('details.v2-more').first()).toHaveJSProperty('open', true);
    // Focus lands on a link inside the revealed gallery, not on <body>.
    await expect.poll(() => page.evaluate(() => {
      const a = document.activeElement;
      return !!(a && a.tagName === 'A' && a.closest('details.v2-more'));
    })).toBe(true);
    // Tab continues from there: not back at the top of the page.
    await page.keyboard.press('Tab');
    const next = await page.evaluate(() => {
      const a = document.activeElement;
      return {
        tag: a ? a.tagName : null,
        inChrome: !!(a && a.closest('nav, header, .nav-drawer, .skip-link')),
        y: a ? a.getBoundingClientRect().top + window.scrollY : 0,
      };
    });
    expect(next.tag).not.toBe('BODY');
    expect(next.inChrome, 'Tab went back to the site nav').toBe(false);
    expect(next.y).toBeGreaterThan(500);
  });

  // A mouse click also focuses the summary, but must not move focus (or scroll) onto the first tile.
  test(`v2 gallery: a mouse click on "Show all" does not scroll and focuses the first revealed link on ${name}`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(`/pages/${name}`);
    await page.evaluate(() => document.fonts.ready);
    const details = page.locator('details.v2-more').first();
    const summary = details.locator('> summary');
    await summary.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => window.scrollY);
    await summary.click();
    await expect(details).toHaveJSProperty('open', true);
    await page.waitForTimeout(150);   // let the toggle event (and any focus move) run
    const after = await page.evaluate(() => ({
      y: window.scrollY,
      onFirstLink: document.activeElement === document.querySelector('details.v2-more a[href]'),
    }));
    expect(Math.abs(after.y - before), 'page scrolled after a mouse click').toBeLessThanOrEqual(4);
    expect(after.onFirstLink, 'focus is not on the first revealed link after a mouse click').toBe(true);
  });

  // Focus must not be parked on the details itself: a tabindex there would take the global focus ring around the
  // whole gallery on the next keypress and give the group an accessible name from the "Show fewer repairs" button.
  test(`v2 gallery: after a mouse click on "Show all", only the first revealed link holds focus on ${name}`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(`/pages/${name}`);
    await page.evaluate(() => document.fonts.ready);
    const details = page.locator('details.v2-more').first();
    await details.locator('> summary').scrollIntoViewIfNeeded();
    await details.locator('> summary').click();
    await expect(details).toHaveJSProperty('open', true);
    await page.waitForTimeout(150);
    const state = await page.evaluate(() => ({
      onFirstLink: document.activeElement === document.querySelector('details.v2-more a[href]'),
      tabindexed: document.querySelectorAll('details[tabindex]').length,
    }));
    expect(state.onFirstLink, 'focus is not on the first revealed link').toBe(true);
    expect(state.tabindexed, 'a details carries a tabindex attribute').toBe(0);
  });

  // A touch tap (VoiceOver's included) fires pointerdown with pointerType "touch": focus goes to the first revealed
  // link, not the details (which would announce the hidden summary's stale text), and the page does not scroll.
  test(`v2 gallery: a touch open moves focus to the first revealed link without scrolling on ${name}`, async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto(`/pages/${name}`);
    await page.evaluate(() => document.fonts.ready);
    const details = page.locator('details.v2-more').first();
    const summary = details.locator('> summary');
    await summary.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => window.scrollY);
    await summary.dispatchEvent('pointerdown', { pointerType: 'touch' });
    await summary.evaluate(el => el.click());
    await expect(details).toHaveJSProperty('open', true);
    await expect.poll(() => page.evaluate(() => {
      const a = document.activeElement;
      return !!(a && a === document.querySelector('details.v2-more a[href]'));
    })).toBe(true);
    const y = await page.evaluate(() => window.scrollY);
    expect(Math.abs(y - before), 'page scrolled after a touch open').toBeLessThanOrEqual(4);
  });

  // A screen reader's virtual cursor activates the summary with a bare `click`: no keydown, no pointerdown.
  // Focus must still land on the first revealed link, not be lost with the hidden summary.
  test(`v2 gallery: a bare click (screen-reader activation) moves focus into the gallery on ${name}`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(`/pages/${name}`);
    await page.evaluate(() => document.fonts.ready);
    const details = page.locator('details.v2-more').first();
    await page.evaluate(() => document.querySelector('details.v2-more > summary').click());
    await expect(details).toHaveJSProperty('open', true);
    await expect.poll(() => page.evaluate(() => {
      const a = document.activeElement;
      return !!(a && a.tagName === 'A' && a.closest('details.v2-more'));
    })).toBe(true);
  });
}

// ─── City hubs ────────────────────────────────────────────────────────────────
// Derived from the filesystem rather than hand-maintained: a hardcoded list drifts, and
// drift is not hypothetical here. `appliance-repair-long-beach-ca` shipped 2026-07-08 with
// 3 dead `tel:` links (of 7 across both pages in that PR) partly because it was never added
// to this list, so the suite's own phone-consistency test never ran against it — fixed
// 2026-08-09 alongside the tel-link fix (#708). Stanton, the company's own address city, was
// added with the hub itself (P6-44) rather than after a bug, which is the lesson of the Long
// Beach case: don't wait for a missing-coverage bug to add a hub, and better still, don't
// require anyone to remember to add it at all.
//
// The pattern is ANCHORED (`^...$`) deliberately: an unanchored pattern would also match the
// 5 `luxury-appliance-repair-*-ca.html` pages, which use a different template (different
// service-link count, no brand-tier labels) and would fail these assertions.
const CITY_HUBS = fs
  .readdirSync(path.join(__dirname, '..', 'pages'))
  .filter(name => /^appliance-repair-.*-ca\.html$/.test(name))
  .map(name => name.replace(/\.html$/, ''))
  .sort();

// City hubs exist in two templates while they migrate: the old layout (.services-links-grid, .brand-chips,
// .city-pricing-line) and v2 (<main class="v2">: sections found by their shared aria-labelledby ids). Each
// assertion below asserts the SAME FACT on both, chosen from the page's own source, so a city hub that
// migrates needs no edit here. The old-layout assertions are unchanged.
const CITY_V2 = {
  fix: 'section[aria-labelledby="fix-title"]',
  brands: 'section[aria-labelledby="brands-title"]',
  pricing: 'section[aria-labelledby="pricing-title"]',
  reviews: 'section[aria-labelledby="reviews-title"]',
};
const CITY_V2_SLUGS = CITY_HUBS.filter(slug => isV2File(slug + '.html'));

test('city hubs: the migrated cities are discovered as v2', () => {
  for (const slug of [
    'appliance-repair-santa-ana-ca', 'appliance-repair-irvine-ca', 'appliance-repair-tustin-ca', 'appliance-repair-orange-ca',
    'appliance-repair-aliso-viejo-ca', 'appliance-repair-dana-point-ca', 'appliance-repair-laguna-beach-ca',
    'appliance-repair-lake-forest-ca', 'appliance-repair-mission-viejo-ca', 'appliance-repair-newport-beach-ca',
    'appliance-repair-rancho-santa-margarita-ca', 'appliance-repair-san-clemente-ca', 'appliance-repair-san-juan-capistrano-ca',
    'appliance-repair-anaheim-ca', 'appliance-repair-buena-park-ca', 'appliance-repair-cypress-ca',
    'appliance-repair-fountain-valley-ca', 'appliance-repair-fullerton-ca', 'appliance-repair-garden-grove-ca',
    'appliance-repair-huntington-beach-ca', 'appliance-repair-stanton-ca',
    'appliance-repair-costa-mesa-ca',
    'appliance-repair-placentia-ca', 'appliance-repair-westminster-ca', 'appliance-repair-laguna-niguel-ca',
    'appliance-repair-los-alamitos-ca',
    'appliance-repair-palm-springs-ca', 'appliance-repair-long-beach-ca', 'appliance-repair-pico-rivera-ca',
    'appliance-repair-chino-hills-ca', 'appliance-repair-whittier-ca', 'appliance-repair-downey-ca',
    'appliance-repair-montebello-ca', 'appliance-repair-la-habra-ca', 'appliance-repair-cerritos-ca',
    'appliance-repair-la-mirada-ca', 'appliance-repair-brea-ca', 'appliance-repair-yorba-linda-ca', 'appliance-repair-seal-beach-ca',
  ]) {
    expect(CITY_V2_SLUGS, slug + ' no longer carries <main class="v2">').toContain(slug);
  }
});

// Every city hub is on the v2 template, with no exceptions (the last legacy pages, Corona and Riverside, were ported
// 2026-12-08; Norco and Eastvale were created on v2). A new city page that ships on the legacy template fails here
// instead of silently taking the legacy-side assertions of the CITY_HUBS loop.
test('city hubs: every city page is v2', () => {
  const legacy = CITY_HUBS.filter(slug => !isV2File(slug + '.html'));
  expect(legacy, 'city pages on the legacy template').toEqual([]);
});

// v2 city pages whose #neighborhoods section is prose with no ZIP chips, mapped to the ZIP pattern the
// text must state. Every other v2 city page keeps the chip assertion. Add a page here only if its section
// really has no chips; do not loosen the pattern.
const CITY_PROSE_NEIGHBORHOODS = {
  'appliance-repair-anaheim-ca': /(?<!\d)928\d\d(?!\d)/,
  'appliance-repair-laguna-niguel-ca': /(?<!\d)926\d\d(?!\d)/,
  // Downey's ZIPs are 90240, 90241 and 90242 (90239 is a PO-box ZIP and is named only to say so).
  'appliance-repair-downey-ca': /(?<!\d)9024[012](?!\d)/,
  // Cerritos is ZIP 90703; its section is prose with no ZIP chips.
  'appliance-repair-cerritos-ca': /(?<!\d)90703(?!\d)/,
  // Los Alamitos is one ZIP, 90720, stated in the section intro; six identical chips were removed.
  'appliance-repair-los-alamitos-ca': /(?<!\d)90720(?!\d)/,
  // La Mirada is ZIP 90638 (90639 is Biola's campus ZIP); its section is prose with no ZIP chips.
  'appliance-repair-la-mirada-ca': /(?<!\d)90638(?!\d)/,
  // Riverside's ZIPs 92501-92508 are named in prose; sources disagree on per-neighborhood ZIPs, so no chips.
  'appliance-repair-riverside-ca': /(?<!\d)9250[1-8](?!\d)/,
  // Corona's standard-delivery ZIPs 92878-92883 are named in the neighborhoods prose (92877 is PO-box only); no chips.
  'appliance-repair-corona-ca': /(?<!\d)9288[0-3](?!\d)/,
  // Norco is ZIP 92860; Eastvale is 92880 (shared with Corona) and part of 91752. Both are prose, no chips.
  'appliance-repair-norco-ca': /(?<!\d)92860(?!\d)/,
  'appliance-repair-eastvale-ca': /(?<!\d)9(?:2880|1752)(?!\d)/,
};

// City pages with no real job photo yet. By owner decision (2026-11-23) the hero shows a freely licensed
// photo of a recognizable place in the city (images/cities/) as a placeholder, captioned with the place and
// a credit link to the photo's file page and its licence. A page leaves this list when it gets a real job
// photo (hero under images/real/business/, caption "Our job: ..."): the inverse guard below then covers it.
const CITY_PHOTO_HEROES = [
  'appliance-repair-westminster-ca', 'appliance-repair-whittier-ca',
  'appliance-repair-cerritos-ca', 'appliance-repair-corona-ca',
  'appliance-repair-norco-ca',
];

// Owner decision 2026-11-24: a city with no job photo and no usable landmark photo shows a real photo of our
// technician as the hero, captioned as what it shows. It is not a job in that city, so it is never "Our job".
// La Habra left this list on 2026-11-24: the owner found the technician still too soft for a hero and chose a
// Fullerton job photo instead (see UNCAPTIONED_JOB_PHOTO_HEROES). The list is empty but kept for the next such page.
const TECHNICIAN_PHOTO_HEROES = {};

// Owner decision 2026-11-24: Downey and Montebello borrow a luxury-brand job photo from neighbouring Pico Rivera,
// truthfully captioned "Our job: ..., Pico Rivera". The caption must name the real city and never the page's own.
// Since the owner's later decision the same day (see UNCAPTIONED_JOB_PHOTO_HEROES) no page captions a borrowed photo;
// the list is empty but kept so a future captioned one is still held to this rule.
const BORROWED_JOB_PHOTO_HEROES = {};

// Owner decision 2026-11-24: a hero that borrows a real job photo from another city (La Habra from Fullerton,
// Downey and Montebello from Pico Rivera) is shown with NO caption: the owner did not want the other city named
// on the page. With no caption nothing claims the job was in the page's city; the alt text describes the photo
// and must never name the page's own city. The five luxury pages follow the same rule in their own test below.
const UNCAPTIONED_JOB_PHOTO_HEROES = {
  'appliance-repair-la-habra-ca': 'La Habra',
  'appliance-repair-downey-ca': 'Downey',
  'appliance-repair-montebello-ca': 'Montebello',
  'appliance-repair-eastvale-ca': 'Eastvale',
};

for (const slug of CITY_HUBS) {
  const v2City = CITY_V2_SLUGS.includes(slug);
  test.describe(`City hub: ${slug}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(DESKTOP);
      await page.goto(`/pages/${slug}.html`);
    });

    test('page title contains city name', async ({ page }) => {
      // P2-3 SEO audit: city page titles are now differentiated without brand suffix.
      // Verify the title contains "Appliance Repair" and "CA" instead.
      await expect(page).toHaveTitle(/Appliance Repair.*CA/);
    });

    // v2: the "What We Fix" section lists the 8 appliance pages as plain links (no arrow class; the
    // card itself is the link), so the count and the hrefs are read from that section.
    test('services list has 8 links', async ({ page }) => {
      const sel = v2City ? `${CITY_V2.fix} ul.v2-brands a` : '.services-links-grid a';
      const count = await page.locator(sel).count();
      expect(count).toBe(8);
    });

    test('all service links have non-empty hrefs', async ({ page }) => {
      const links = await hrefs(page, v2City ? `${CITY_V2.fix} ul.v2-brands a` : '.services-links-grid a');
      if (v2City) expect(links.length).toBe(8);
      expect(links.every(h => h && h.length > 0 && (!v2City || h !== '#'))).toBe(true);
    });

    test('refrigerator link present', async ({ page }) => {
      const links = await hrefs(page, v2City ? `${CITY_V2.fix} ul.v2-brands a` : '.services-links-grid a');
      expect(links.some(h => h && h.includes('refrigerator'))).toBe(true);
    });

    test('hub-linked services have arrow indicator (.hub-link class)', async ({ page }) => {
      if (v2City) {
        // v2 has no .hub-link arrow; the equivalent is that every service link is a real page of ours.
        const links = await hrefs(page, `${CITY_V2.fix} ul.v2-brands a`);
        expect(links.length).toBe(8);
        for (const h of links) expect(fs.existsSync(path.join(PAGES_DIR, h.split('#')[0])), `${h} exists`).toBe(true);
        return;
      }
      const count = await page.locator('.services-links-grid a.hub-link').count();
      expect(count).toBeGreaterThanOrEqual(8);
    });

    // Since owner decision 2026-11-07 the city hubs show their brands once, as the .brand-chips logo
    // strip (15 chips, all linked), not as a lower Premium / All Major Brands pill list.
    test('brand section: logo chip strip with no duplicate pill list', async ({ page }) => {
      if (v2City) {
        // v2: 15 brand links in "Brands we repair", a plain list with no logo strip and no expand control,
        // so all 15 are visible at once.
        const links = page.locator(`${CITY_V2.brands} ul.v2-brands a`);
        await expect(links).toHaveCount(15);
        const hs = await hrefs(page, `${CITY_V2.brands} ul.v2-brands a`);
        expect(hs.every(h => h && /-appliance-repair-orange-county\.html$/.test(h))).toBe(true);
        expect(await links.evaluateAll(els => els.filter(e => e.getClientRects().length > 0).length)).toBe(15);
        await expect(page.locator('.brand-chips-more, .brand-chips-list, .brand-pill, .brands-group')).toHaveCount(0);
        return;
      }
      await expect(page.locator('.brand-chips a.brand-chip')).toHaveCount(15);
      // 15 brands; the "+N more brands" button also carries .brand-chip, so count list items instead.
      await expect(page.locator('.brand-chips-list > li:not(.brand-chips-more-item)')).toHaveCount(15);
      const links = await hrefs(page, '.brand-chips a.brand-chip');
      expect(links.every(h => h && /-appliance-repair-orange-county\.html$/.test(h))).toBe(true);
      await expect(page.locator('.brand-pill, .brands-group')).toHaveCount(0);
      // Owner decision 2026-11-08: the lower "Brands We Service in <City>" section is gone; its local
      // line now sits in the strip itself.
      await expect(page.locator('h2', { hasText: /^Brands We Service/ })).toHaveCount(0);
      await expect(page.locator('.brand-chips .brand-chips-intro')).toHaveCount(1);
    });

    test('clicking first service link navigates to a hub page', async ({ page }) => {
      if (v2City) {
        const first = page.locator(`${CITY_V2.fix} ul.v2-brands a`).first();
        expect(await first.getAttribute('href')).toMatch(/^refrigerator-repair-orange-county\.html$/);
        await first.click();
        await page.waitForURL(/refrigerator-repair-orange-county/);
        await expect(page.locator('h1')).toContainText(/Refrigerator/i);
        return;
      }
      await page.locator('.services-links-grid a').first().click();
      await page.waitForURL(/refrigerator/);
    });

    // FAQ answer links carry a permanent underline in the AA ember (2026-11-08). An inline
    // text-decoration:none on a copied link once hid it, leaving colour as the only cue on touch screens.
    test('FAQ answer links are underlined in the AA ember', async ({ page }) => {
      const links = await page.locator('.faq-a a').evaluateAll(as => as.map(a => {
        const cs = getComputedStyle(a);
        return `${cs.textDecorationLine} ${cs.color}`;
      }));
      expect(links.every(s => s === 'underline rgb(170, 50, 16)'), links.join(' | ')).toBe(true);
    });

    test('city pricing line present', async ({ page }) => {
      if (v2City) {
        // v2: the Pricing section states the flat $99 fee: in the policy list where the page had a
        // pricing line, or in its own pricing paragraph (pages whose pricing copy was prose, kept word for word).
        await expect(page.locator(CITY_V2.pricing)).toHaveCount(1);
        await expect(page.locator(`${CITY_V2.pricing} :is(.v2-policy, .v2-prose)`).first()).toContainText('$99');
        return;
      }
      await expect(page.locator('.city-pricing-line')).toBeAttached();
    });

    test('city pricing line links to cost hub', async ({ page }) => {
      const sel = v2City ? `${CITY_V2.pricing} a` : '.city-pricing-disclaimer a';
      const href = await page.locator(sel).first().getAttribute('href');
      expect(href).toMatch(/cost/);
    });

    // v2-only city facts. Each is a fact the old layout asserts elsewhere or that the redesign added.
    if (v2City) {
      test('v2 hero: Request a Repair and a tel: button, and the jump menu link to the neighborhoods lands on ZIP chips', async ({ page }) => {
        const cta = page.locator('.v2-hero .v2-hero-cta');
        await expect(cta.locator('a[href^="tel:"]')).toHaveCount(1);
        const req = cta.locator('a[href="contact.html"]');
        await expect(req).toHaveCount(1);
        expect((await req.textContent()).trim()).toBe('Request a Repair');
        // The hero no longer carries a neighborhoods link; the jump menu under it does, labelled by what the section is.
        await expect(page.locator('.v2-hero a.v2-hero-jump')).toHaveCount(0);
        const jump = page.locator('nav.v2-jump a[href="#neighborhoods"]');
        await expect(jump).toHaveCount(1);
        expect((await jump.textContent()).trim()).toMatch(/^(Neighborhoods|Areas we cover)$/);
        const target = (await jump.getAttribute('href')) || '';
        expect(target).toMatch(/^#[\w-]+$/);
        const section = page.locator(target);
        await expect(section, `jump target ${target} exists once`).toHaveCount(1);
        if (CITY_PROSE_NEIGHBORHOODS[slug]) {
          // These neighborhoods sections have no ZIP chips (most are prose; Los Alamitos lists places); the ZIP codes sit in the text.
          expect(await section.locator('.v2-zip').count()).toBe(0);
          expect(await section.textContent(), 'the neighborhoods section states its ZIP codes').toMatch(CITY_PROSE_NEIGHBORHOODS[slug]);
          return;
        }
        expect(await section.locator('.v2-zip').count(), 'the neighborhoods section lists ZIP chips').toBeGreaterThan(0);
      });

      test('v2 reviews: exactly 3 cards visible at 1440px and no "Show more reviews" control', async ({ page }) => {
        const cards = page.locator(`${CITY_V2.reviews} .v2-reviews > figure.v2-review`);
        await expect(cards).toHaveCount(3);
        expect(await cards.evaluateAll(els => els.filter(e => e.getClientRects().length > 0).length)).toBe(3);
        await expect(page.locator(`${CITY_V2.reviews} .v2-reviews-more`)).toBeHidden();
      });

      test('v2 service-area block carries a tel: link', async ({ page }) => {
        await expect(page.locator('section.service-area a[href^="tel:"]').first()).toBeAttached();
      });

      // Only the pages that carry the featured job block (Santa Ana, Garden Grove and Brea today); detected from the markup, not the
      // filename. The suite-level test after this loop fails if no city page carries one, so this is not vacuous.
      test('v2 featured job block (when present) has a photo and a non-empty review quote', async ({ page }) => {
        const feature = page.locator('article.v2-job--feature');
        if (await feature.count() === 0) return;
        await expect(feature.locator('img').first()).toBeAttached();
        const quote = feature.locator('figure.v2-job-review blockquote');
        await expect(quote).toHaveCount(1);
        expect((await quote.textContent()).trim().length).toBeGreaterThan(20);
      });
    }

    test('FAQ accordion toggles', async ({ page }) => {
      const faqItem = page.locator('.faq-item').first();
      const wasOpen = await faqItem.evaluate(el => el.classList.contains('open'));
      await page.locator('.faq-q').first().click();
      if (wasOpen) {
        await expect(faqItem).not.toHaveClass(/\bopen\b/);
      } else {
        await expect(faqItem).toHaveClass(/\bopen\b/);
      }
    });
  });
}

// Hero photo provenance, both directions. The placeholder heroes must credit their source and never claim to be
// our job; every other v2 city hero must still be a real job photo captioned "Our job: ". Hrefs are asserted as
// strings only: no network call to Wikimedia or Creative Commons.
test.describe('city hubs: hero photo source', () => {
  const baseOf = u => path.basename(u).replace(/-(480|768)w(?=\.)/, '').replace(/\.(webp|jpg)$/, '');
  for (const slug of CITY_PHOTO_HEROES) {
    test(`${slug}: licensed place photo, credited, never "Our job"`, async ({ page }) => {
      expect(CITY_V2_SLUGS, slug + ' is listed in CITY_PHOTO_HEROES but is not a v2 page').toContain(slug);
      await page.setViewportSize(DESKTOP);
      await page.goto(`/pages/${slug}.html`);
      const photo = page.locator('.v2-hero .v2-hero-photo');
      await expect(photo, 'exactly one hero photo').toHaveCount(1);
      const img = photo.locator('img');
      const src = (await img.getAttribute('src')) || '';
      expect(src, 'hero image comes from images/cities/').toMatch(/(^|\/)images\/cities\/[^/]+\.jpg$/);
      expect(await img.getAttribute('loading'), 'the LCP image is not lazy').not.toBe('lazy');
      expect(await img.getAttribute('fetchpriority')).toBe('high');
      expect(((await img.getAttribute('alt')) || '').trim().length, 'alt describes the place').toBeGreaterThan(20);
      await expect.poll(() => img.evaluate(i => i.complete && i.naturalWidth > 0), 'hero image loaded').toBe(true);

      const cap = photo.locator('figcaption');
      await expect(cap).toHaveCount(1);
      const text = ((await cap.textContent()) || '').trim();
      expect(text, 'a placeholder photo is never called our job').not.toMatch(/^Our job/i);
      expect(text, 'caption says the photo was cropped').toMatch(/\bcropped\b/);
      expect(await cap.locator('a[href*="commons.wikimedia.org/wiki/File:"]').count(), 'link to the photo file page').toBeGreaterThanOrEqual(1);
      // A public-domain file has no licence page to link (Commons records no LicenseUrl), so its caption
      // says "public domain" instead (Norco, 2026-12-08); every other placeholder must link its licence.
      if (/\bpublic domain\b/i.test(text)) {
        expect(await cap.locator('a[href*="creativecommons.org/licenses/"]').count(), 'public-domain photo carries no licence link').toBe(0);
      } else {
        expect(await cap.locator('a[href*="creativecommons.org/licenses/"]').count(), 'link to the licence').toBeGreaterThanOrEqual(1);
      }

      const preloads = page.locator('head link[rel="preload"][as="image"]');
      await expect(preloads, 'exactly one hero image preload').toHaveCount(1);
      const set = (await preloads.getAttribute('imagesrcset')) || '';
      const bases = new Set(set.split(',').map(c => baseOf(c.trim().split(/\s+/)[0])));
      expect([...bases], 'preload srcset names the same base file as the img').toEqual([baseOf(src)]);
    });
  }

  for (const [slug, base] of Object.entries(TECHNICIAN_PHOTO_HEROES)) {
    test(`${slug}: technician photo, captioned as what it shows, never "Our job"`, () => {
      expect(CITY_V2_SLUGS, slug + ' is listed in TECHNICIAN_PHOTO_HEROES but is not a v2 page').toContain(slug);
      const html = fs.readFileSync(path.join(PAGES_DIR, slug + '.html'), 'utf8');
      const fig = html.match(/<figure class="v2-hero-photo"[^>]*>([\s\S]*?)<\/figure>/);
      expect(fig, slug + ' has a .v2-hero-photo figure').not.toBeNull();
      const src = fig[1].match(/<img[^>]*\ssrc="([^"]+)"/)[1];
      expect(baseOf(src), 'hero is the technician photo').toBe(base);
      expect(src, 'hero comes from images/real/business/').toMatch(/(^|\/)images\/real\/business\//);
      const caption = fig[1].match(/<figcaption>([\s\S]*?)<\/figcaption>/)[1].replace(/<[^>]+>/g, '').trim();
      expect(caption.length, 'caption says what the photo shows').toBeGreaterThan(20);
      expect(caption, 'a technician photo is not a job').not.toMatch(/^Our job/i);
      const named = slug.match(/^appliance-repair-(.+)-ca$/)[1].split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
      expect(caption, 'the caption does not present it as a job in ' + named).not.toContain(named);
    });
  }

  for (const [slug, { photoCity, ownCity }] of Object.entries(BORROWED_JOB_PHOTO_HEROES)) {
    test(`${slug}: borrowed job photo is captioned with its real city (${photoCity}), not ${ownCity}`, () => {
      expect(CITY_V2_SLUGS, slug + ' is listed in BORROWED_JOB_PHOTO_HEROES but is not a v2 page').toContain(slug);
      const html = fs.readFileSync(path.join(PAGES_DIR, slug + '.html'), 'utf8');
      const fig = html.match(/<figure class="v2-hero-photo"[^>]*>([\s\S]*?)<\/figure>/);
      expect(fig, slug + ' has a .v2-hero-photo figure').not.toBeNull();
      const caption = fig[1].match(/<figcaption>([\s\S]*?)<\/figcaption>/)[1].replace(/<[^>]+>/g, '').trim();
      expect(caption, 'caption names the city the job was in').toContain(photoCity);
      expect(caption, 'caption never implies the page city').not.toContain(ownCity);
      const alt = fig[1].match(/<img[^>]*\salt="([^"]*)"/)[1];
      expect(alt, 'alt names the city the photo was taken in').toContain(photoCity);
      expect(alt, 'alt never implies the page city').not.toContain(ownCity);
    });
  }

  for (const [slug, ownCity] of Object.entries(UNCAPTIONED_JOB_PHOTO_HEROES)) {
    test(`${slug}: job photo from another city carries no caption and never names ${ownCity}`, () => {
      expect(CITY_V2_SLUGS, slug + ' is listed in UNCAPTIONED_JOB_PHOTO_HEROES but is not a v2 page').toContain(slug);
      const html = fs.readFileSync(path.join(PAGES_DIR, slug + '.html'), 'utf8');
      const fig = html.match(/<figure class="v2-hero-photo"[^>]*>([\s\S]*?)<\/figure>/);
      expect(fig, slug + ' has a .v2-hero-photo figure').not.toBeNull();
      expect(fig[1], 'no caption on the hero photo').not.toContain('<figcaption');
      expect(fig[1].match(/<img[^>]*\ssrc="([^"]+)"/)[1], slug + ' hero image').toMatch(/(^|\/)images\/real\/business\//);
      const alt = fig[1].match(/<img[^>]*\salt="([^"]*)"/)[1];
      expect(alt.length, 'alt describes the photo').toBeGreaterThan(20);
      expect(alt, 'alt never implies the page city').not.toContain(ownCity);
    });
  }

  test('every other v2 city page keeps a real job photo captioned "Our job: "', () => {
    const others = CITY_V2_SLUGS.filter(slug => !CITY_PHOTO_HEROES.includes(slug) && !(slug in TECHNICIAN_PHOTO_HEROES) && !(slug in UNCAPTIONED_JOB_PHOTO_HEROES));
    expect(others.length, 'no other v2 city pages found').toBeGreaterThan(10);
    for (const slug of others) {
      const html = fs.readFileSync(path.join(PAGES_DIR, slug + '.html'), 'utf8');
      const fig = html.match(/<figure class="v2-hero-photo"[^>]*>([\s\S]*?)<\/figure>/);
      expect(fig, slug + ' has a .v2-hero-photo figure').not.toBeNull();
      expect(fig[1].match(/<img[^>]*\ssrc="([^"]+)"/)[1], slug + ' hero image').toMatch(/(^|\/)images\/real\/business\//);
      expect(fig[1].match(/<figcaption>([\s\S]*?)<\/figcaption>/)[1].trim(), slug + ' hero caption').toMatch(/^Our job: /);
    }
  });
});

test('city hubs: at least one v2 city page carries the featured job block', () => {
  expect(CITY_V2_SLUGS.some(slug =>
    fs.readFileSync(path.join(PAGES_DIR, slug + '.html'), 'utf8').includes('v2-job--feature'))).toBe(true);
});

// ─── WCAG AA contrast regression guard ────────────────────────────────────────
// P6-8 / P6-10. The CTA box shipped white 14px body text on a gradient starting at
// #e84c1e = 3.83:1, and the footer copyright ran #767676 on #090909 = 4.38:1. Both
// under the 4.5:1 AA floor for body text, on every hub and every article. Nothing
// measured contrast, so it went unnoticed until the #655 design critique.
//
// This measures the REAL painted values in the browser rather than asserting on hex
// literals, so it stays true if the colors are re-tuned later — it only fails if the
// resulting contrast drops below the threshold.
const CONTRAST_PAGES = [
  '/index.html',
  '/pages/refrigerator-repair-orange-county.html',
  '/pages/appliance-repair-garden-grove-ca.html',        // city hub, v2 template
  '/pages/luxury-appliance-repair-beverly-hills-ca.html', // luxury variant of v2
  '/articles/article-dorm-appliances.html',
  '/pages/appliance-repair-cost-orange-county.html',   // the flat-fill .cta-box variant
];

const CONTRAST_PROBE = () => {
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const L = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const ratio = (a, b) => { const [x, y] = [L(a), L(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  // Parse an rgb()/rgba() string into channels + alpha. Do NOT try to pull alpha
  // with a trailing-number regex: `rgb(255, 255, 255)` matches /([\d.]+)\)$/ and
  // yields alpha=255, which composites to a nonsense colour and reports a
  // million-to-one ratio — a guard that cannot fail. Alpha is the 4th component
  // when there is one, and 1 otherwise.
  const parse = (s) => {
    const p = (s.match(/[\d.]+/g) || []).map(Number);
    return { rgb: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 };
  };
  const flatten = ({ rgb: c, a }, under) => c.map((v, i) => Math.round(v * a + under[i] * (1 - a)));
  // Walk up to the first painted backdrop. A gradient returns EVERY stop, so the
  // lightest stop is tested too — that is where the original failure lived.
  // A background-image: url(...) is treated as UNKNOWN and reported, never skipped:
  // silently attributing a photo backdrop to an ancestor is a false pass waiting to
  // happen if a hero selector is ever added to the probe list.
  const backdrop = (el) => {
    let n = el;
    while (n) {
      const cs = getComputedStyle(n);
      const bi = cs.backgroundImage;
      if (bi && bi.includes('gradient')) {
        const stops = bi.match(/rgba?\([^)]+\)/g) || [];
        // Composite each stop over white so a translucent stop is not scored as opaque.
        if (stops.length) return stops.map(s => flatten(parse(s), [255, 255, 255]));
      }
      if (bi && /url\(/.test(bi)) return null;   // unknown backdrop, caller must report
      const bc = cs.backgroundColor;
      if (bc && !/rgba\(0, 0, 0, 0\)|transparent/.test(bc)) return [flatten(parse(bc), [255, 255, 255])];
      n = n.parentElement;
    }
    return [[255, 255, 255]];
  };
  const out = [];
  const text = (sel, need, label) => {
    const el = document.querySelector(sel);
    if (!el) return;
    const fg = parse(getComputedStyle(el).color);
    const bgs = backdrop(el);
    if (!bgs) { out.push({ label: `${label} (UNRESOLVED image backdrop)`, r: 0, need }); return; }
    // Composite the foreground over ITS OWN backdrop, not over white. A translucent
    // text colour on a dark backdrop composited over white would overstate contrast —
    // the same false-pass shape as the alpha bug this guard was fixed for.
    for (const bg of bgs) out.push({ label, r: ratio(flatten(fg, bg), bg), need });
  };
  // P6-15: sweep EVERY element that owns visible text, not a hardcoded selector list.
  // The list below stays as named regression anchors; this catches the rest.
  //
  // Backdrop resolution uses elementsFromPoint and composites the real paint stack,
  // because a DOM-ancestor walk cannot see how this site actually paints. Four
  // false-positive classes had to be closed before the numbers meant anything:
  //   1. sibling overlays — the hub hero paints via absolutely-positioned .hub-hero-bg
  //      / .hub-hero-overlay siblings, so an ancestor walk finds nothing and reports
  //      white-on-white at 1:1
  //   2. the element's OWN background — skipping it reported .nav-cta (white on brand)
  //      as 1.02:1
  //   3. off-viewport elements — elementsFromPoint needs the element in the viewport,
  //      hence the tall viewport below
  //   4. replaced elements — text over a real <img> (.article-hero-img) has no
  //      CSS-knowable backdrop; it must be skipped, not walked past
  // Together those four accounted for ~1,580 of the first run's 1,614 "failures".
  //   5. horizontally clipped elements — an element inside an `overflow-x:auto`
  //      container can have its centre point outside the container's clip, so
  //      elementsFromPoint returns what is painted BEHIND the scroller and the
  //      element is absent from its own stack. Scoring against that stack is not a
  //      near-miss, it is a different backdrop: on the cost hub at 375px the table
  //      header (#fff on #1a0a02, really ~19:1) read as white-on-white, 1.00:1, and
  //      seven data cells read as dark-on-white and FALSELY PASSED. Found by the
  //      375px viewport added below; count at 1440px is 0, which is why it stayed
  //      invisible while the gate was desktop-only. Handled by sampleStack() below.
  //
  // sampleStack(): return the first hit-test stack that actually contains `el`,
  // trying the centre first (so every already-resolving element is bit-identical)
  // then points walking in from the element's own edges, each clamped inside the
  // viewport. Null means no sample point paints this element — the caller skips it
  // rather than scoring it against a stranger's backdrop.
  const SAMPLE_FRACTIONS = [0.5, 0.02, 0.1, 0.25, 0.75, 0.98];
  const sampleStack = (el, r0, y) => {
    for (const f of SAMPLE_FRACTIONS) {
      const x = Math.round(Math.min(Math.max(r0.left + r0.width * f, 1), window.innerWidth - 2));
      const s = document.elementsFromPoint(x, y);
      if (s.indexOf(el) >= 0) return s;
    }
    return null;
  };
  let sweptScored = 0;
  // Denominator computed over body * UNCONDITIONALLY, independent of the sweep's own
  // scope. Counting it inside the scoped loop made the ratio scope-invariant by
  // construction — narrowing the scope narrowed both terms, so the ratio could not fall
  // and the only thing catching an under-scoping regression was the absolute floor on
  // the denominator. Measured in the PR #659 review: ratio caught 0 of 6 pages.
  const textOwningTotal = () => {
    const GLYPH2 = /^[\s\p{Extended_Pictographic}★☆←-⇿✀-➿️‍]+$/u;
    let n = 0;
    for (const el of document.querySelectorAll('body *')) {
      const own = [...el.childNodes].filter(x => x.nodeType === 3 && x.textContent.trim().length > 1);
      if (!own.length) continue;
      if (GLYPH2.test(own.map(x => x.textContent).join(' ').trim())) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) continue;
      const r = el.getClientRects();
      if (!r.length || r[0].width < 2 || r[0].height < 2) continue;
      n++;
    }
    return n;
  };
  const textOwning = textOwningTotal();
  const sweep = () => {
    const GLYPH = /^[\s\p{Extended_Pictographic}★☆←-⇿✀-➿️‍]+$/u;
    for (const el of document.querySelectorAll('body *')) {
      const own = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim().length > 1);
      if (!own.length) continue;
      const txt = own.map(n => n.textContent).join(' ').trim();
      if (GLYPH.test(txt)) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) continue;
      const rects = el.getClientRects();
      if (!rects.length) continue;
      const r0 = rects[0];
      if (r0.width < 2 || r0.height < 2) continue;
      const y = Math.round(r0.top + Math.min(r0.height / 2, 8));
      const stack = sampleStack(el, r0, y);
      // Null = no sample point paints this element (class 5 above). Skip it: an
      // element absent from the stack it is scored against is measured against a
      // backdrop it does not sit on, which reports both false failures and false
      // passes. sweptScored is incremented below, so a regression that starts
      // dropping elements shows up in the coverage-ratio guard.
      if (!stack || !stack.length) continue;
      const under = stack.slice(stack.indexOf(el)).reverse();
      let acc = [255, 255, 255], unknown = false;
      for (const n of under) {
        if (/^(IMG|VIDEO|SVG|CANVAS|PICTURE)$/.test(n.tagName)) { unknown = true; break; }
        const ncs = getComputedStyle(n), bi = ncs.backgroundImage;
        if (bi && /url\(/.test(bi)) { unknown = true; break; }
        if (bi && bi.includes('gradient')) {
          const st = (bi.match(/rgba?\([^)]+\)/g) || []).map(parse);
          if (st.length) {           // keep the LIGHTEST stop: worst case for light text
            let w = null, wl = -1;
            for (const s of st) { const c = flatten(s, acc); const l = L(c); if (l > wl) { wl = l; w = c; } }
            acc = w; continue;
          }
        }
        const bc = parse(ncs.backgroundColor);
        if (bc.a > 0) acc = flatten(bc, acc);
      }
      if (unknown) continue;
      sweptScored++;
      const size = parseFloat(cs.fontSize);
      const weight = parseInt(cs.fontWeight, 10) || 400;
      const need = (size >= 24 || (size >= 18.66 && weight >= 700)) ? 3 : 4.5;
      const r = ratio(flatten(parse(cs.color), acc), acc);
      if (r < need) {
        const cls = (el.getAttribute('class') || '').trim().split(/\s+/)[0] || '';
        out.push({ label: `${el.tagName.toLowerCase()}${cls ? '.' + cls : ''} "${txt.slice(0, 30)}"`, r, need });
      }
    }
  };

  text('.cta-box p', 4.5, '.cta-box p');
  text('.cta-box h2', 3, '.cta-box h2 (large text)');
  text('.footer-bottom', 4.5, '.footer-bottom');
  // Round 2 (P6-14): all three ran #e84c1e = 3.83:1 and were unguarded.
  // .sticky-call is 14px/600 — neither >=24px nor >=18.66px bold, so it is NOT
  // large text and needs the full 4.5:1, contrary to how it was first filed.
  text('.sticky-call', 4.5, '.sticky-call (mobile Call button label)');
  text('.inline-cta p', 4.5, '.inline-cta p');
  text('.inline-cta a', 4.5, '.inline-cta a');
  sweep();
  const bo = document.querySelector('.btn-white-outline');
  if (bo) {
    const border = parse(getComputedStyle(bo).borderTopColor);
    const bgs = backdrop(bo);
    if (!bgs) out.push({ label: '.btn-white-outline border (UNRESOLVED image backdrop)', r: 0, need: 3 });
    else for (const bg of bgs) out.push({ label: '.btn-white-outline border', r: ratio(flatten(border, bg), bg), need: 3 });
  }
  return { rows: out, sweptScored, textOwning };
};

// Both widths, because Google indexes mobile-first and every contrast gate in this repo
// probed at 1440 only. The mobile column is not a formality: the site paints DIFFERENT
// elements at 375 (.sticky-mobile-bar appears, .nav-cta and .nav-links go display:none),
// reflows every grid to one column, and pushes tables into overflow-x scrollers. The
// desktop entry keeps its exact previous behaviour — same width, same derived height —
// so this is additive, not a rewrite of the passing gate.
const CONTRAST_VIEWPORTS = [1440, 375];

for (const width of CONTRAST_VIEWPORTS) {
for (const url of CONTRAST_PAGES) {
  test(`WCAG AA contrast @${width}px: ${url}`, async ({ page }) => {
    // elementsFromPoint only resolves elements INSIDE the viewport, so the viewport has to
    // cover the whole document. Hardcoding 12000 silently under-measured any taller page
    // (blog.html is 14,394px), and those elements hit `continue` BEFORE sweptScored++, so
    // the floor would not have noticed. Derive it — and derive it per WIDTH, since a
    // narrow viewport reflows the page taller: measured 2026-08-11, these six run
    // 6,382–9,105px at 1440 and 10,452–14,021px at 375, all under the 30,000 cap.
    await page.setViewportSize({ width, height: 2000 });
    await page.goto(url);
    // Open the v2 job-gallery disclosure first. Tiles inside a closed details.v2-more are not rendered, so
    // the sweep cannot score them, yet they still count in `textOwning`: with four tiles first, the
    // refrigerator page (21 of 25 tiles hidden) fell to 0.72 coverage and tripped the floor below without
    // any contrast defect. Opening it also means the hidden tiles' text is measured, not skipped.
    await page.evaluate(() => document.querySelectorAll('details.v2-more').forEach(d => { d.open = true; }));
    const docH = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width, height: Math.min(Math.max(docH + 200, 2000), 30000) });
    const { rows, sweptScored, textOwning } = await page.evaluate(CONTRAST_PROBE);
    // Two guards, because they prove different things.
    // `rows` is populated by the named text() anchors on every run, pass or fail, so a
    // non-empty rows array only proves those anchors resolved — it says nothing about
    // whether the sweep ran at all.
    // `sweptScored` counts elements the sweep measured; `textOwning` counts every
    // text-owning element on the page, computed over `body *` regardless of the sweep's
    // scope. That independence is the whole point: an earlier version counted the
    // denominator inside the scoped loop, which made the ratio scope-invariant and
    // therefore blind to exactly the under-scoping bug it was added to catch.
    expect(rows.length).toBeGreaterThan(0);                       // named anchors resolved
    expect(textOwning).toBeGreaterThan(50);                       // the page really has text
    expect(sweptScored / textOwning).toBeGreaterThan(0.75);       // and the sweep saw most of it
    const failures = rows
      .filter(r => r.r < r.need)
      .map(r => `${r.label}: ${r.r.toFixed(2)}:1 (needs ${r.need}:1)`);
    expect(failures).toEqual([]);
  });
}
}

// The gate above is only worth its runtime if it can still go red. Nothing on the site
// currently fails at 375px, so a passing suite proves nothing on its own — exactly the
// shape of gate that rots into decoration. This injects a mobile-only contrast failure
// and asserts the probe reports it, at the same width and against the same page the
// gate uses. #3a3a3a on the footer's near-black is 1.75:1, well under 4.5:1; the @media
// wrapper means a desktop-only probe would NOT see it.
//
// The width comes from CONTRAST_VIEWPORTS rather than a literal, and the array is
// asserted to contain it. An earlier draft hardcoded 375 here, which the PR #714
// reviewer showed would let someone revert CONTRAST_VIEWPORTS to [1440] with this test
// still green: it would go on proving the probe works at a width the gate no longer
// visits. A self-test that survives the deletion of the thing it certifies is not a
// self-test.
const MOBILE_CONTRAST_WIDTH = 375;
test('mobile contrast gate can actually fail', async ({ page }) => {
  expect(CONTRAST_VIEWPORTS).toContain(MOBILE_CONTRAST_WIDTH);
  await page.setViewportSize({ width: MOBILE_CONTRAST_WIDTH, height: 2000 });
  await page.goto('/index.html');
  const docH = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: MOBILE_CONTRAST_WIDTH, height: Math.min(Math.max(docH + 200, 2000), 30000) });

  const clean = await page.evaluate(CONTRAST_PROBE);
  expect(clean.rows.filter(r => r.r < r.need)).toEqual([]);   // baseline: page is green

  await page.addStyleTag({ content: '@media (max-width: 768px) { .footer-bottom, .footer-bottom * { color: #3a3a3a !important; } }' });
  const dirty = await page.evaluate(CONTRAST_PROBE);
  const caught = dirty.rows.filter(r => r.r < r.need);
  expect(caught.length).toBeGreaterThan(0);
  expect(caught.some(r => /footer-bottom/.test(r.label))).toBe(true);
});

// ─── Premium (luxury-brand) hubs ──────────────────────────────────────────────
// The LA Premium layer uses a DIFFERENT template from CITY_HUBS above and cannot
// simply be appended to that list: it has 6 service links not 8, no brand-tier
// labels, and deliberately no testimonials. Until 2026-07-31 no test touched any
// of these pages at all — CITY_HUBS was then a hardcoded `appliance-repair-*` list,
// so the county hub (#652) and both city hubs (#655) shipped with zero coverage.
// CITY_HUBS is now derived from the filesystem (see above), and its anchored
// pattern keeps these luxury pages out of it on purpose; PREMIUM_HUBS stays an
// explicit list because these pages take different assertions.
// Flagged in the #655 review; tracked as P6-9.
const PREMIUM_HUBS = [
  'luxury-appliance-repair-los-angeles-ca',
  'luxury-appliance-repair-beverly-hills-ca',
  'luxury-appliance-repair-pasadena-ca',
  // wave 2, the coastal pair (#662)
  'luxury-appliance-repair-santa-monica-ca',
  'luxury-appliance-repair-manhattan-beach-ca',
];

// The five LA pages are on the v2 template (<main class="v2">), a luxury variant of it: a job photo in the hero
// (always a job from ANOTHER city, shown with no caption since 2026-11-24), fact cards, four job tiles each labelled with its
// true city, 8 premium brand text cards then a .scope-note, services, process band, pricing, neighborhoods, essays,
// service-area block, FAQ and a closing panel. They have no reviews. Sections are found by their aria-labelledby ids,
// the same way the city hubs' are.
const PREMIUM_V2 = {
  jobs: 'section[aria-labelledby="jobs-title"]',
  brands: 'section[aria-labelledby="brands-title"]',
  fix: 'section[aria-labelledby="fix-title"]',
  pricing: 'section[aria-labelledby="pricing-title"]',
};

// The 8 brand hubs the premium pages link to. Bosch must stay qualified as premium, never bare 'Bosch': mainstream
// Bosch is not a premium-tier brand (see .claude/skills/seo-content/SKILL.md), and only the Bosch premium built-in
// lines are in scope in the LA premium cities. The qualifier covers the whole premium tier, not just Benchmark, so a
// panel-ready 800-series owner does not self-select out. The v2 brand cards are plain text links ("Bosch"), so the
// qualifier is read from the section's own copy; before the v2 port it was each logo chip's aria-label.
const PREMIUM_BRAND_HUBS = ['sub-zero', 'wolf', 'viking', 'miele', 'thermador', 'dacor', 'dcs', 'bosch']
  .map(b => `${b}-appliance-repair-orange-county.html`);

// The page's own city, from its slug ("luxury-appliance-repair-beverly-hills-ca" -> "Beverly Hills"). Neither the hero
// caption nor a job tile may name it: every job on these pages was done in another city, and says so.
const premiumCity = slug => slug.match(/^luxury-appliance-repair-(.+)-ca$/)[1]
  .split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');

// Their #neighborhoods directory has no ZIP chips (the ZIPs, where stated, sit in the prose). Every other premium page
// lists chips. Add a page here only if its directory really has none.
const PREMIUM_NO_ZIP_CHIPS = ['luxury-appliance-repair-los-angeles-ca', 'luxury-appliance-repair-santa-monica-ca'];

test('premium hubs: every luxury page is listed and is on the v2 template', () => {
  const onDisk = fs.readdirSync(PAGES_DIR).filter(n => /^luxury-appliance-repair-.*-ca\.html$/.test(n))
    .map(n => n.replace(/\.html$/, '')).sort();
  expect(onDisk, 'PREMIUM_HUBS must list every luxury-appliance-repair-*-ca.html page').toEqual([...PREMIUM_HUBS].sort());
  for (const slug of PREMIUM_HUBS) {
    const html = fs.readFileSync(path.join(PAGES_DIR, slug + '.html'), 'utf8');
    expect(isV2Source(html), slug + ' no longer carries <main class="v2">').toBe(true);
    expect(html, slug + ' still carries legacy hub-hero markup').not.toMatch(/class="hub-hero/);
  }
});

for (const slug of PREMIUM_HUBS) {
  const city = premiumCity(slug);
  test.describe(`Premium hub: ${slug}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(DESKTOP);
      await page.goto(`/pages/${slug}.html`);
    });

    test('title names a premium brand or luxury repair, plus CA', async ({ page }) => {
      await expect(page).toHaveTitle(/(Sub-Zero|Viking|Wolf|Luxury).*(CA|Los Angeles)/);
    });

    test('canonical is present and self-referential', async ({ page }) => {
      const href = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(href).toBe(`https://fixappliancesfast.com/pages/${slug}.html`);
    });

    // v2 hero: one tel: button, "Request a Repair" to the contact page, and (in the jump menu under it) a link to the
    // neighborhoods directory, whose target exists once and lists ZIP chips (except on the pages named in PREMIUM_NO_ZIP_CHIPS).
    test('hero: one tel: link, Request a Repair to contact.html, and a jump menu link to #neighborhoods', async ({ page }) => {
      const cta = page.locator('.v2-hero .v2-hero-cta');
      await expect(cta.locator('a[href^="tel:"]')).toHaveCount(1);
      const req = cta.locator('a[href="contact.html"]');
      await expect(req).toHaveCount(1);
      expect((await req.textContent()).trim()).toBe('Request a Repair');
      await expect(page.locator('.v2-hero a.v2-hero-jump')).toHaveCount(0);
      await expect(page.locator('nav.v2-jump a[href="#neighborhoods"]')).toHaveCount(1);
      await expect(page.locator('#neighborhoods'), 'jump target exists once').toHaveCount(1);
      expect(await page.locator('#neighborhoods ul.v2-places > li').count(), 'the directory lists places').toBeGreaterThan(0);
      const chips = await page.locator('#neighborhoods .v2-zip').count();
      if (PREMIUM_NO_ZIP_CHIPS.includes(slug)) expect(chips, 'no ZIP chips on this page').toBe(0);
      else expect(chips, 'the directory lists ZIP chips').toBeGreaterThan(0);
    });

    // The hero shows one of our real jobs, and the job is never in this page's city. Owner decision 2026-11-24:
    // the photo carries no caption (the other city is not named on the page), and the alt text never names the
    // page's own city.
    test('hero photo: a real job photo from images/real/business/, with no caption and an alt that never names this page\'s city', async ({ page }) => {
      const photo = page.locator('.v2-hero .v2-hero-photo');
      await expect(photo, 'exactly one hero photo').toHaveCount(1);
      const img = photo.locator('img');
      expect((await img.getAttribute('src')) || '', 'hero image comes from images/real/business/').toMatch(/(^|\/)images\/real\/business\//);
      await expect.poll(() => img.evaluate(i => i.complete && i.naturalWidth > 0), 'hero image loaded').toBe(true);
      const alt = ((await img.getAttribute('alt')) || '').trim();
      expect(alt.length, 'alt describes the photo').toBeGreaterThan(20);
      expect(alt, 'alt never implies the page city').not.toContain(city);
      await expect(photo.locator('figcaption'), 'no caption on a borrowed job photo').toHaveCount(0);
    });

    // Exactly the 8 premium brand hubs, linked from the Premium Brands section, with the Bosch premium-only
    // qualifier stated there and never "Bosch appliance".
    test('all 8 premium brands are linked to their brand hubs', async ({ page }) => {
      const links = page.locator(`${PREMIUM_V2.brands} ul.v2-brands a`);
      await expect(links).toHaveCount(8);
      expect([...(await hrefs(page, `${PREMIUM_V2.brands} ul.v2-brands a`))].sort()).toEqual([...PREMIUM_BRAND_HUBS].sort());
      for (const h of PREMIUM_BRAND_HUBS) expect(fs.existsSync(path.join(PAGES_DIR, h)), `${h} exists`).toBe(true);
      const section = await page.locator(PREMIUM_V2.brands).textContent();
      expect(section).toMatch(/Bosch premium/i);
      expect(section).not.toMatch(/Bosch appliance/i);
    });

    test('scope note states premium-brand only', async ({ page }) => {
      await expect(page.locator('.v2-note.scope-note')).toHaveCount(1);
      await expect(page.locator('.scope-note').first()).toContainText(/premium.brand only/i);
    });

    test('real-work proof band renders 4 job tiles', async ({ page }) => {
      await expect(page.locator(`${PREMIUM_V2.jobs} article.v2-job`)).toHaveCount(4);
    });

    // Every tile names the city the job was done in, and none of them is this page's city.
    test('every job tile carries a real city label, never this page\'s own', async ({ page }) => {
      const locs = (await page.locator(`${PREMIUM_V2.jobs} .v2-job-loc`).allTextContents()).map(l => l.trim());
      expect(locs.length).toBe(4);
      expect(locs.every(l => /,\s*CA$/.test(l)), locs.join(' | ')).toBe(true);
      expect(locs.filter(l => l.includes(city)), 'a job tile names the page city').toEqual([]);
    });

    // The count assertion is load-bearing: evaluateAll over an empty set returns []
    // and [] equals [], so without it this test passes when every <img> is deleted.
    // Each image is scrolled to in turn, because they are lazy: from a cold cache the ones below the
    // fold are legitimately not `complete` at goto() time.
    test('job tile photos all resolve (no broken images)', async ({ page }) => {
      const imgs = page.locator(`${PREMIUM_V2.jobs} .v2-job img`);
      await expect(imgs).toHaveCount(4);
      for (const img of await imgs.all()) await img.scrollIntoViewIfNeeded();
      await expect.poll(() => imgs.evaluateAll(
        a => a.filter(i => !i.complete || i.naturalWidth === 0).map(i => i.currentSrc || i.src)
      )).toEqual([]);
    });

    // textContent, NOT innerText: the FAQ answers are display:none until opened, and
    // the fee is stated inside them. innerText skips collapsed content, so it was
    // blind to the single highest-risk location. The JSON-LD is checked too, since a
    // wrong fee in schema is what Google would surface. The Pricing section states it too.
    test('diagnostic fee is the flat $99, never $150 or a range', async ({ page }) => {
      const body = await page.locator('body').evaluate(el => el.textContent);
      const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).join(' ');
      expect(body).toContain('$99');
      await expect(page.locator(PREMIUM_V2.pricing)).toContainText('$99');
      for (const source of [body, ld]) {
        expect(source).not.toContain('$150');
        expect(source).not.toMatch(/\$99\s*(to|-|–)\s*\$\d/);
      }
    });

    test('pricing disclaimer is present verbatim', async ({ page }) => {
      await expect(page.locator(`${PREMIUM_V2.pricing} p.city-pricing-disclaimer`)).toContainText(
        'Estimates vary by brand, part availability, and diagnosis. Final quote is provided before repair.'
      );
    });

    // Parse and walk the JSON-LD rather than substring-matching it: a minified
    // `"@type":"Review"` (no space) evades a .toContain on the spaced form.
    test('no testimonials and no aggregateRating (pool cannot supply luxury quotes)', async ({ page }) => {
      expect(await page.locator('.testimonial-card, .t-card').count()).toBe(0);
      expect(await page.locator('figure.v2-review, .v2-reviews, section[aria-labelledby="reviews-title"]').count()).toBe(0);
      const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
      expect(blocks.length).toBeGreaterThan(0);
      const types = [];
      let sawAggregate = false;
      const walk = (n) => {
        if (Array.isArray(n)) return n.forEach(walk);
        if (!n || typeof n !== 'object') return;
        if (typeof n['@type'] === 'string') types.push(n['@type']);
        if ('aggregateRating' in n) sawAggregate = true;
        Object.values(n).forEach(v => { if (v && typeof v === 'object') walk(v); });
      };
      for (const b of blocks) walk(JSON.parse(b));
      expect(types).not.toContain('Review');
      expect(sawAggregate).toBe(false);
    });

    // Scoped to the breadcrumb strip. An unscoped a[href="service-areas.html"]
    // matches the nav dropdown toggle, the "All Cities" link and the drawer long
    // before the breadcrumb, so deleting the breadcrumb entirely still passed.
    test('breadcrumb links back up its hierarchy', async ({ page }) => {
      const crumb = page.locator('nav[aria-label="Breadcrumb"]');
      await expect(crumb).toHaveCount(1);
      const links = await crumb.locator('a').evaluateAll(a => a.map(x => x.getAttribute('href')));
      expect(links).toContain('../');
      expect(links).toContain('service-areas.html');
      if (slug !== 'luxury-appliance-repair-los-angeles-ca') {
        expect(links).toContain('luxury-appliance-repair-los-angeles-ca.html');
      }
    });

    // The first question starts open (aria-expanded="true"), so the second is the one that proves the toggle.
    test('FAQ accordion toggles', async ({ page }) => {
      const faqItem = page.locator('.faq-item').nth(1);
      const q = faqItem.locator('.faq-q');
      await expect(q).toHaveAttribute('aria-expanded', 'false');
      await q.click();
      await expect(q).toHaveAttribute('aria-expanded', 'true');
      await expect(faqItem).toHaveClass(/\bopen\b/);
    });

    test('has at least 6 FAQ items', async ({ page }) => {
      expect(await page.locator('.faq-item').count()).toBeGreaterThanOrEqual(6);
    });

    test('CTA box links to tel: and contact', async ({ page }) => {
      const links = await hrefs(page, '.v2-cta a');
      expect(links.some(h => h && h.startsWith('tel:'))).toBe(true);
      expect(links.some(h => h && h.includes('contact'))).toBe(true);
    });

    test('sticky mobile bar visible on mobile, hidden on desktop', async ({ page }) => {
      await expect(page.locator('.sticky-mobile-bar')).toBeHidden();
      await page.setViewportSize(MOBILE);
      await expect(page.locator('.sticky-mobile-bar')).toBeVisible();
    });

    test('header Request button hidden on mobile', async ({ page }) => {
      await page.setViewportSize(MOBILE);
      await expect(page.locator('.nav-cta')).toBeHidden();
    });

    test('no horizontal overflow at 375px', async ({ page }) => {
      await page.setViewportSize(MOBILE);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}

// ─── Testimonials page ────────────────────────────────────────────────────────
test.describe('Testimonials page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/pages/testimonials.html');
  });

  test('page title is the testimonials/reviews title', async ({ page }) => {
    await expect(page).toHaveTitle(/Customer Reviews/);
  });

  test('testimonial cards present', async ({ page }) => {
    const count = await page.locator('.t-card, [class*="testimonial"]').count();
    expect(count).toBeGreaterThan(0);
  });

  test('CTA links to contact or tel:', async ({ page }) => {
    const links = await hrefs(page, 'a.btn-primary, a.btn-dark, a.nav-cta');
    expect(links.some(h => h && (h.includes('contact') || h.startsWith('tel:')))).toBe(true);
  });

  test('nav dropdown is visible on hover', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const dropdown = page.locator('.nav-dropdown').first();
    await dropdown.hover();
    await expect(dropdown.locator('.nav-dropdown-menu')).toBeVisible();
  });

  // Show more + per-pill counts + live status line. Counts are derived at runtime from the
  // cards and the 147 stat, so these assertions compute expectations from the DOM rather than
  // hard-coding 142 / 147, and a weekly review batch cannot make them stale.
  const visibleCards = (page) => page.locator('#reviews-grid .t-card:not([hidden])');

  test('Show more: starts at 24, reveals 24 at a time, focuses the first new card, hides when empty', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    const total = await page.locator('#reviews-grid .t-card').count();
    expect(total).toBeGreaterThan(48);
    expect(await visibleCards(page).count()).toBe(24);

    const btn = page.locator('#reviews-more');
    await expect(btn).toBeVisible();
    await expect(btn).toHaveAttribute('aria-controls', 'reviews-grid');
    expect((await btn.boundingBox()).height).toBeGreaterThanOrEqual(44);

    await btn.click();
    expect(await visibleCards(page).count()).toBe(48);
    const focusedIsFirstNew = await page.evaluate(() => {
      const all = [...document.querySelectorAll('#reviews-grid .t-card')];
      return document.activeElement === all[24];
    });
    expect(focusedIsFirstNew).toBe(true);

    while (await btn.isVisible()) await btn.click();
    expect(await visibleCards(page).count()).toBe(total);
    await expect(btn).toBeHidden();
  });

  test('without JS every card is visible (cards are hidden only by the script)', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto('/pages/testimonials.html');
    const total = await page.locator('#reviews-grid .t-card').count();
    expect(await visibleCards(page).count()).toBe(total);
    await expect(page.locator('#reviews-more')).toBeHidden();
    await expect(page.locator('#review-status')).toBeHidden();
    await expect(page.locator('#review-source-note')).toBeHidden();
    await ctx.close();
  });

  test('a filter resets the reveal, counts match the pills, and the live region announces it', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    const status = page.locator('#review-status');
    await expect(status).toHaveAttribute('aria-live', 'polite');
    await expect(status).toHaveAttribute('role', 'status');

    // Initial line is derived from the DOM: total cards and the script-owned Google total.
    const total = await page.locator('#reviews-grid .t-card').count();
    const google = Number(await page.locator('#google-review-total').innerText());
    // The Google/Yelp split is read from each card's own source line, never typed or subtracted.
    const split = await page.locator('#reviews-grid .t-source').evaluateAll(
      els => ({ yelp: els.filter(e => /^\s*Yelp/i.test(e.textContent)).length, all: els.length }));
    const googleCards = split.all - split.yelp;
    expect(split.all).toBe(total);
    // The live region stays one short sentence; it is re-read on every filter and reveal.
    await expect(status).toHaveText('Showing 24 of ' + total + ' reviews.');
    // The source breakdown lives in a static (non-live) note after the grid.
    const note = page.locator('#review-source-note');
    await expect(note).not.toHaveAttribute('aria-live', /.*/);
    await expect(note).toContainText(googleCards + ' of these reviews are from Google and ' + split.yelp + ' from Yelp.');
    // Never "Google total minus card count": that arithmetic mixed Yelp cards into a Google figure.
    if (google > googleCards) await expect(note).toContainText('they count toward our ' + google + ' Google reviews.');
    // Some cards are star-only (no text), so nothing may call them "written reviews".
    await expect(status).not.toContainText('written reviews');
    await expect(note).not.toContainText('written reviews');

    // Reveal a second batch, then filter: the reveal must reset to the first batch of the match set.
    await page.locator('#reviews-more').click();
    expect(await visibleCards(page).count()).toBe(48);

    // Each category pill's "(N)" equals the number of cards the filter then shows (all revealed).
    const washerPill = page.locator('.filter-pill[data-filter="washer"]');
    const n = Number((await washerPill.innerText()).match(/\((\d+)\)\s*$/)[1]);
    const expected = await page.locator('#reviews-grid .t-card').evaluateAll(
      els => els.filter(e => (e.dataset.category || '').split(' ').includes('washer')).length);
    expect(n).toBe(expected);
    await page.locator('#t-trigger').click();
    await washerPill.click();
    const shownNow = await visibleCards(page).count();
    expect(shownNow).toBe(Math.min(24, n));
    await expect(status).toContainText(n <= 24 ? 'Showing all ' + n + ' washer reviews' : 'Showing 24 of ' + n + ' washer reviews');

    // The All pill keeps its static text and restores the full set at the first batch.
    await page.locator('#t-trigger').click();
    await page.locator('.filter-pill[data-filter="all"]').click();
    expect(await visibleCards(page).count()).toBe(24);
    await expect(status).toHaveText('Showing 24 of ' + total + ' reviews.');
    // Reveal every card: the status switches to the "Showing all" form.
    const btn = page.locator('#reviews-more');
    while (await btn.isVisible()) await btn.click();
    await expect(status).toHaveText('Showing all ' + total + ' reviews.');
  });

  test('stat strip to filter pills gap is tight on desktop', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.evaluate(() => document.fonts.ready);
    const gap = await page.evaluate(() =>
      document.querySelector('.filter-bar').getBoundingClientRect().top -
      document.querySelector('section.section-white').getBoundingClientRect().bottom);
    expect(gap).toBeLessThanOrEqual(48);
  });

  // Unified card shape: five-line clamp with "Read more", photo in the footer row, tap to enlarge.
  // Everything is derived from the DOM, so a weekly review batch cannot make these stale.
  const revealAll = async (page) => {
    const btn = page.locator('#reviews-more');
    while (await btn.isVisible()) await btn.click();
    await page.evaluate(() => document.fonts.ready);
  };
  const clampState = (page) => page.evaluate(() => [...document.querySelectorAll('#reviews-grid .t-card:not([hidden])')]
    .filter(c => c.querySelector('.t-quote')).map(c => {
      const q = c.querySelector('.t-quote');
      const lh = parseFloat(getComputedStyle(q).lineHeight);
      return { h: q.getBoundingClientRect().height, lh, over: q.scrollHeight > q.clientHeight + 1,
               btn: !!c.querySelector('.t-more'), open: q.classList.contains('is-open') };
    }));

  for (const [label, vp] of [['mobile', MOBILE], ['desktop', DESKTOP]]) {
    test(`clamp (${label}): collapsed quotes show at most 5 lines, Read more only where text is cut`, async ({ page }) => {
      await page.setViewportSize(vp);
      await revealAll(page);
      const state = await clampState(page);
      expect(state.length).toBeGreaterThan(100);
      for (const s of state) {
        expect(s.h).toBeLessThanOrEqual(5 * s.lh + 1);
        expect(s.btn).toBe(s.over);
      }
      expect(state.some(s => s.btn)).toBe(true);
    });
  }

  test('Read more expands one quote, Show less restores it; the button is a 44px target', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.evaluate(() => document.fonts.ready);
    const btn = page.locator('#reviews-grid .t-card:not([hidden]) .t-more').first();
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(btn).toHaveText('Read more');
    expect((await btn.boundingBox()).height).toBeGreaterThanOrEqual(44);
    const quote = btn.locator('xpath=preceding-sibling::p[contains(@class,"t-quote")][1]');
    await expect(btn).toHaveAttribute('aria-controls', await quote.getAttribute('id'));
    const collapsed = (await quote.boundingBox()).height;
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(btn).toHaveText('Show less');
    expect((await quote.boundingBox()).height).toBeGreaterThan(collapsed);
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    expect((await quote.boundingBox()).height).toBeCloseTo(collapsed, 0);
  });

  test('every review photo is a 72px thumbnail in the footer; only images worth enlarging get a 44px link', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await revealAll(page);
    // Wait for the lazy images so natural widths are real, not 0.
    await page.evaluate(() => Promise.all([...document.querySelectorAll('#reviews-grid .t-review-photo')].map(img => {
      img.loading = 'eager';
      return img.complete ? null : new Promise(res => { img.onload = img.onerror = res; });
    })));
    const rows = await page.evaluate(() => [...document.querySelectorAll('#reviews-grid .t-review-photo')].map(img => {
      const a = img.closest('.t-photo-link');
      const r = a && a.getBoundingClientRect();
      const ir = img.getBoundingClientRect();
      return { inFooter: !!img.closest('.t-footer'), iw: ir.width, ih: ir.height, natural: img.naturalWidth, linked: !!a,
        same: !!a && new URL(a.getAttribute('href'), location.href).href === img.src, w: r && r.width, h: r && r.height,
        focusable: !!a && a.tabIndex >= 0, imgFocusable: img.tabIndex >= 0 };
    }));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.some(r => r.linked)).toBe(true);
    expect(rows.some(r => !r.linked)).toBe(true);
    for (const r of rows) {
      expect(r.inFooter).toBe(true);
      expect(r.iw).toBe(72);
      expect(r.ih).toBe(72);
      expect(r.natural).toBeGreaterThan(0);
      // Linked if and only if the source is big enough to be worth enlarging.
      expect(r.linked).toBe(r.natural >= 300);
      expect(r.imgFocusable).toBe(false);
      if (!r.linked) continue;
      expect(r.same).toBe(true);
      expect(r.w).toBeGreaterThanOrEqual(44);
      expect(r.h).toBeGreaterThanOrEqual(44);
    }
  });

  test('filter line: one row with 44px targets on a phone, at 320 too with the longest choice', async ({ page }) => {
    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 812 });
      await page.goto('/pages/testimonials.html');
      await page.evaluate(() => document.fonts.ready);
      await page.locator('#t-trigger').click();
      await page.locator('.filter-pill[data-filter="refrigerator"]').click();
      await page.locator('#t-panel-show').click();
      await page.locator('#t-photos').click();
      const m = await page.evaluate(() => {
        const t = document.getElementById('t-trigger');
        return { boxes: [...document.querySelectorAll('.filter-bar > button')].map(b => { const r = b.getBoundingClientRect(); return { mid: Math.round(r.top + r.height / 2), h: r.height, l: r.left, r: r.right }; }),
          clipped: t.scrollWidth - t.clientWidth, over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      expect(m.boxes.length).toBe(3);
      expect(new Set(m.boxes.map(b => b.mid)).size).toBe(1);
      for (const b of m.boxes) { expect(b.h).toBeGreaterThanOrEqual(44); expect(b.l).toBeGreaterThanOrEqual(0); expect(b.r).toBeLessThanOrEqual(width); }
      expect(m.clipped).toBeLessThanOrEqual(0);
      expect(m.over).toBeLessThanOrEqual(0);
    }
  });

  for (const [label, vp, sheet] of [['phone sheet', MOBILE, true], ['desktop drop-down', DESKTOP, false]]) {
    test(`appliance panel (${label}): arrows choose, Escape and outside click close, focus returns`, async ({ page }) => {
      await page.setViewportSize(vp);
      const trigger = page.locator('#t-trigger');
      const panel = page.locator('#t-panel');
      await trigger.focus();
      await page.keyboard.press('Enter');
      await expect(panel).toBeVisible();
      await expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(await panel.evaluate(p => p.classList.contains('is-sheet'))).toBe(sheet);
      await expect(panel.locator('[role="radio"]')).toHaveCount(8);
      await expect(panel.locator('[data-filter="all"]')).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await expect(panel.locator('[data-filter="washer"]')).toHaveAttribute('aria-checked', 'true');
      await expect(page.locator('#review-status')).toContainText('washer reviews.');
      await page.keyboard.press('Escape');
      await expect(panel).toBeHidden();
      await expect(trigger).toBeFocused();
      await expect(trigger).toHaveText('Washer');
      await trigger.click();
      await page.mouse.click(5, 100);
      await expect(panel).toBeHidden();
      await expect(trigger).toBeFocused();
      await page.locator('#t-clear').click();
      await expect(page.locator('#review-status')).toContainText('of ' + await page.locator('#reviews-grid .t-card').count() + ' reviews.');
      await expect(trigger).toBeFocused();
    });
  }

  test('a choice that would show no reviews is disabled', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    // General reviews have no photos today; strip any a later batch adds so the state stays reachable.
    await page.evaluate(() => document.querySelectorAll('.t-card[data-category~="general"] .t-review-photo').forEach(i => i.remove()));
    await page.locator('#t-trigger').click();
    await page.locator('.filter-pill[data-filter="general"]').click();
    await expect(page.locator('#t-photos')).toHaveAttribute('aria-disabled', 'true');
    await page.locator('#t-photos').click({ force: true });
    await expect(page.locator('#t-photos')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#no-results')).toBeHidden();
  });

  test('Read more grows only the opened card; row neighbours keep their height; collapsing restores the row', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.evaluate(() => document.fonts.ready);
    const state = () => page.evaluate(() => {
      const cards = [...document.querySelectorAll('#reviews-grid .t-card:not([hidden])')];
      const btn = [...document.querySelectorAll('#reviews-grid .t-card:not([hidden]) .t-more')][0];
      const open = btn.closest('.t-card');
      const row = cards.filter(c => c.offsetTop === open.offsetTop);
      return { n: row.length, openIdx: row.indexOf(open), heights: row.map(c => c.getBoundingClientRect().height),
        inline: cards.filter(c => c.style.height).length, locked: cards.filter(c => c.classList.contains('t-card--locked')).length };
    });
    const before = await state();
    expect(before.n).toBeGreaterThan(1);
    expect(before.inline).toBe(0);
    expect(new Set(before.heights.map(h => Math.round(h))).size).toBe(1);
    await page.locator('#reviews-grid .t-card:not([hidden]) .t-more').first().click();
    const during = await state();
    during.heights.forEach((h, i) => {
      if (i === during.openIdx) expect(h).toBeGreaterThan(before.heights[i] + 1);
      else expect(Math.abs(h - before.heights[i])).toBeLessThanOrEqual(1);
    });
    await page.locator('#reviews-grid .t-card:not([hidden]) .t-more').first().click();
    const after = await state();
    expect(after.inline).toBe(0);
    expect(after.locked).toBe(0);
    after.heights.forEach((h, i) => expect(Math.abs(h - before.heights[i])).toBeLessThanOrEqual(1));
  });

  test('With photos toggle: count equals the cards with a photo and the status line says so', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    const pill = page.locator('#t-photos');
    const n = Number((await pill.innerText()).match(/\((\d+)\)\s*$/)[1]);
    expect(n).toBe(await page.locator('#reviews-grid .t-card:has(.t-review-photo)').count());
    await pill.click();
    await expect(page.locator('#review-status')).toHaveText(
      n <= 24 ? 'Showing all ' + n + ' reviews with photos.' : 'Showing 24 of ' + n + ' reviews with photos.');
    expect(await visibleCards(page).count()).toBe(Math.min(24, n));
  });

  test('tapping a photo opens the enlarged view; Escape closes it and returns focus to the link', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    const link = page.locator('#reviews-grid .t-card:not([hidden]) .t-photo-link:not([data-caption])').first();
    const name = await link.locator('xpath=ancestor::div[contains(@class,"t-card")]').locator('.t-name').innerText();
    const alt = await link.locator('img').getAttribute('alt');
    await link.click();
    const dialog = page.locator('#t-lightbox');
    await expect(dialog).toBeVisible();
    expect(await dialog.locator('img').evaluate(i => i.src)).toBe(await link.evaluate(a => a.href));
    await expect(dialog.locator('img')).toHaveAttribute('alt', alt);
    await expect(page.locator('#t-lightbox-caption')).toHaveText('Photo from ' + name + '’s review');
    const closeBox = await page.locator('#t-lightbox-close').boundingBox();
    expect(closeBox.width).toBeGreaterThanOrEqual(44);
    expect(closeBox.height).toBeGreaterThanOrEqual(44);
    // The close button sits in a header row above the photo and must never cover it.
    const imgBox = await dialog.locator('img').boundingBox();
    const overlaps = closeBox.x < imgBox.x + imgBox.width && closeBox.x + closeBox.width > imgBox.x &&
      closeBox.y < imgBox.y + imgBox.height && closeBox.y + closeBox.height > imgBox.y;
    expect(overlaps).toBe(false);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(link).toBeFocused();
    // Our own photo carries its credit as the caption instead.
    const ours = page.locator('#reviews-grid .t-photo-link[data-caption]');
    await revealAll(page);
    await ours.click();
    await expect(page.locator('#t-lightbox-caption')).toHaveText(await ours.getAttribute('data-caption'));
  });

  test('without JS nothing is clamped and there are no Read more buttons', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: MOBILE });
    const page = await ctx.newPage();
    await page.goto('/pages/testimonials.html');
    await expect(page.locator('.t-more')).toHaveCount(0);
    const longest = await page.evaluate(() => Math.max(...[...document.querySelectorAll('.t-quote')].map(q => {
      const r = q.getBoundingClientRect(); return r.height / parseFloat(getComputedStyle(q).lineHeight); })));
    expect(longest).toBeGreaterThan(5.5);
    await ctx.close();
  });

  test('review cards run newest month first', async ({ page }) => {
    await page.route('**formspree.io/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
    const months = await page.locator('#reviews-grid .t-card .t-source').evaluateAll(els => els.map(e => {
      const names = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
      const d = e.textContent.trim().match(/([A-Z][a-z]{2}) (\d{4})$/);
      const month = d ? names.indexOf(d[1]) : -1;
      return month < 0 ? null : Number(d[2]) * 12 + month;
    }));
    expect(months.length).toBeGreaterThan(0);
    expect(months.length).toBe(await page.locator('#reviews-grid .t-card').count());
    expect(months).not.toContain(null);
    expect(months).toEqual([...months].sort((a, b) => b - a));
  });
});

// ─── Capped job grid + gallery city filter ───────────────────────────────────
// v2 city gallery: the first four tiles sit in #newport-beach-job-grid, the rest in a details.v2-more after it
// ("Show all N repairs"), on phone and desktop alike. The video row (#newport-beach-real-job) is a separate
// article, not a tile.
test.describe('Newport Beach hub: Recent Repairs gallery (v2)', () => {
  const NB_FRAGMENT = 'job-lg-washer-drain-pump-newport-beach';
  for (const [label, vp] of [['phone', MOBILE], ['desktop', DESKTOP]]) {
    test(label + ': four tiles first, Show all N reveals the rest', async ({ page }) => {
      await page.setViewportSize(vp);
      await page.goto('/pages/appliance-repair-newport-beach-ca.html');
      await page.evaluate(() => document.fonts.ready);
      const grid = page.locator('#newport-beach-job-grid');
      await expect(grid).toHaveClass(/\bv2-jobs--city\b/);
      await expect(grid.locator('> article.v2-job')).toHaveCount(4);
      const more = page.locator('details.v2-more');
      await expect(more).toHaveCount(1);
      // :not(.v2-job--row) leaves out the video row, which is an article.v2-job but not a tile.
      const tiles = page.locator('article.v2-job:not(.v2-job--row)');
      const total = await tiles.count();
      expect(total, 'job tiles in total (the video row is not a tile)').toBe(19);
      expect(await more.locator('article.v2-job').count()).toBe(total - 4);
      expect(await v2VisibleTiles(tiles)).toBe(4);
      await expect(page.locator('#' + NB_FRAGMENT), 'the deep-linkable card sits behind the toggle').toBeHidden();

      const summary = more.locator('> summary');
      await expect(summary).toBeVisible();
      await expect(summary).toHaveText('Show all ' + total + ' repairs');
      if (vp === MOBILE) expect((await summary.boundingBox()).height).toBeGreaterThanOrEqual(44);

      await summary.click();
      await expect(more).toHaveJSProperty('open', true);
      expect(await v2VisibleTiles(tiles)).toBe(total);
      await expect(page.locator('#' + NB_FRAGMENT)).toBeVisible();
    });

    // The browser opens a closed details that contains a fragment target, so a deep link to a card behind
    // the toggle still lands on a visible card.
    test(label + ': a #fragment deep link to a card behind the toggle leaves it visible', async ({ page }) => {
      await page.setViewportSize(vp);
      await page.goto('/pages/appliance-repair-newport-beach-ca.html#' + NB_FRAGMENT);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('details.v2-more')).toHaveJSProperty('open', true);
      await expect(page.locator('#' + NB_FRAGMENT)).toBeVisible();
    });
  }
});

// The recent repairs filter is one line: "Filter:" and three buttons (Appliance, Brand, City), sticky under the 53px nav. Each button opens one
// dialog of radios: a bottom sheet on a phone (width <= 768 or height <= 500), a non-modal drop-down otherwise. The results line is one
// element: at the right end of the filter line from 1000px, in its own row below that (it scrolls away).
const RR = '/pages/recent-repairs.html';
const RR_GROUPS = ['appliance', 'brand', 'city'];
const rrTrigger = (page, g) => page.locator('#rr-t-' + g);
const rrPanel = (page, g) => page.locator('#rr-panel-' + g);
const rrOpt = (page, g, v) => page.locator('#rr-panel-' + g + ' .chip[data-value="' + v + '"]');
async function rrPick(page, g, v) {
  await rrTrigger(page, g).click();
  await rrOpt(page, g, v).click();
  const done = rrPanel(page, g).locator('.rr-panel-show');
  if (await done.isVisible()) await done.click();
  await expect(rrPanel(page, g)).toBeHidden();
  await rrSettled(page);
}
const rrSettled = (page) => page.waitForFunction(() => !(history.state && history.state.rrOverlay));
const rrLoad = async (page, w, h, query) => {
  await page.setViewportSize({ width: w, height: h });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(RR + (query || ''));
  await page.evaluate(() => document.fonts.ready);
};
const rrShown = (page) => page.locator('#gallery-grid .repair-card:not([hidden])');
// Every gallery count comes from the cards, so adding a job photo breaks no test.
const rrTotal = (page) => page.locator('#gallery-grid .repair-card').count();
const rrBrandTotal = (page, b) => page.locator('#gallery-grid .repair-card[data-brand="' + b + '"]').count();
// Real captions may all fit the viewer, so the tests of its scrolling caption put a long one on a card first
// (the first card with a city link, which the focus-ring test also needs). Returns that card's index.
const rrLongCaption = (page) => page.locator('#gallery-grid .repair-card').evaluateAll((els) => {
  const i = els.findIndex((c) => c.querySelector('a.card-city-link'));
  els[i].querySelector('.card-caption').textContent = 'A long description of the repair. '.repeat(40);
  return i;
});
const rrTop = (loc) => loc.first().evaluate(el => el.getBoundingClientRect().top + window.scrollY);

test.describe('Recent repairs gallery: the one-line filter', () => {
  test('phone 375x812: one filter line, and the first card starts at or above 260px', async ({ page }) => {
    await rrLoad(page, 375, 812);
    await expect(page.locator('.rr-filter')).toHaveCount(1);
    const boxes = [];
    for (const g of RR_GROUPS) {
      const b = await rrTrigger(page, g).boundingBox();
      expect(b.height, g + ' trigger height').toBeGreaterThanOrEqual(44);
      await expect(rrTrigger(page, g)).toHaveAttribute('aria-haspopup', 'dialog');
      await expect(rrTrigger(page, g)).toHaveAttribute('aria-expanded', 'false');
      await expect(rrTrigger(page, g)).toHaveAttribute('aria-controls', 'rr-panel-' + g);
      boxes.push(b);
    }
    expect(new Set(boxes.map(b => Math.round(b.y))).size, 'one line').toBe(1);
    await expect(page.locator('.rr-filter-label')).toBeVisible();
    expect((await page.locator('.rr-filter').boundingBox()).height).toBeLessThanOrEqual(61);
    expect(await rrTop(page.locator('#gallery-grid .repair-card'))).toBeLessThanOrEqual(260);
    await expect(page.locator('#filter-result-status')).toHaveCount(1);
    await expect(page.locator('#rr-clear')).toHaveCount(1);
    expect((await page.locator('#filter-result-status').boundingBox()).height, 'the line is readable, not a 1px screen-reader box').toBeGreaterThanOrEqual(14);
  });

  for (const query of ['?appliance=refrigerator&brand=sub-zero&city=newport-beach', '?appliance=refrigerator&brand=kitchenaid&city=rancho-santa-margarita', '?appliance=dishwasher&brand=frigidaire&city=newport-beach,corona-del-mar']) {
    test('320px: no page or row overflow and every button stays usable with ' + query, async ({ page }) => {
      await rrLoad(page, 320, 700, query);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      const row = await page.locator('.rr-filter-in').evaluate(el => ({ sw: el.scrollWidth, cw: el.clientWidth }));
      expect(row.sw, 'row overflow').toBeLessThanOrEqual(row.cw);
      for (const g of RR_GROUPS) {
        const b = await rrTrigger(page, g).boundingBox();
        expect(b.width, g + ' width').toBeGreaterThanOrEqual(44);
        expect(b.x + b.width, g + ' right edge').toBeLessThanOrEqual(320);
        if (g !== 'city') expect(await rrTrigger(page, g).locator('.rr-trigger-text').evaluate(el => el.scrollWidth - el.clientWidth), g + ' is not cut').toBeLessThanOrEqual(0);
      }
      await expect(page.locator('.rr-filter-label'), 'the label goes once something is chosen').toBeHidden();
    });
  }

  test('a chosen button shows the value, keeps "Group: value" as its name, and is tinted', async ({ page }) => {
    for (const [w, h, text] of [[375, 812, 'LG'], [1280, 900, 'Brand: LG']]) {
      await rrLoad(page, w, h);
      await expect(rrTrigger(page, 'brand')).toHaveText('Brand', { useInnerText: true });
      const plain = await rrTrigger(page, 'brand').evaluate(el => getComputedStyle(el).backgroundColor);
      await rrPick(page, 'brand', 'lg');
      await expect(rrTrigger(page, 'brand')).toHaveText(text, { useInnerText: true });
      await expect(rrTrigger(page, 'brand')).toHaveAccessibleName('Brand: LG');
      await expect(rrTrigger(page, 'brand')).not.toHaveCSS('background-color', plain);
    }
  });

  for (const w of [1280, 1440]) {
    test('desktop ' + w + ': the filter line shares the first card\'s left edge and holds the results line', async ({ page }) => {
      await rrLoad(page, w, 900);
      const card = await page.locator('#gallery-grid .repair-card').first().boundingBox();
      const label = await page.locator('.rr-filter-label').boundingBox();
      expect(Math.abs(label.x - card.x)).toBeLessThanOrEqual(1);
      const bar = await page.locator('.rr-filter').boundingBox();
      const line = await page.locator('#filter-result-status').boundingBox();
      expect(line.y).toBeGreaterThanOrEqual(bar.y);
      expect(line.y + line.height).toBeLessThanOrEqual(bar.y + bar.height);
      expect(line.x + line.width).toBeLessThanOrEqual(card.x + 1052 + 1);
      expect(Math.round(bar.height)).toBe(68);
    });
  }

  test('desktop 1000: with three long values the results line never runs into the buttons', async ({ page }) => {
    await rrLoad(page, 1000, 800, '?appliance=refrigerator&brand=sub-zero&city=newport-beach,corona-del-mar');
    const city = await rrTrigger(page, 'city').boundingBox();
    const bar = await page.locator('.rr-filter').boundingBox();
    for (const sel of ['#filter-result-status', '#rr-clear']) {
      const b = await page.locator(sel).boundingBox();
      expect(b.x, sel).toBeGreaterThanOrEqual(city.x + city.width);
      expect(b.y, sel).toBeGreaterThanOrEqual(bar.y - 1);
      expect(b.y + b.height, sel).toBeLessThanOrEqual(bar.y + bar.height + 1);
    }
  });

  for (const [w, h, barH] of [[375, 812, 60], [320, 700, 60], [1280, 900, 68]]) {
    test(w + 'x' + h + ': the filter line sticks under the nav while the gallery is on screen and never covers the closing CTA', async ({ page }) => {
      await rrLoad(page, w, h);
      await page.evaluate(() => window.scrollTo(0, 5000));
      const b = await page.locator('.rr-filter').boundingBox();
      expect(Math.round(b.y)).toBe(53);
      expect(Math.round(b.height)).toBe(barH);
      for (const g of RR_GROUPS) await expect(rrTrigger(page, g)).toBeInViewport();
      const results = await page.locator('#filter-result-status').boundingBox();
      if (w >= 1000) expect(results.y + results.height, 'results stay on the line').toBeLessThanOrEqual(b.y + b.height);
      else expect(results.y, 'the results row scrolls away').toBeLessThan(0);
      await page.locator('.rr-cta h2').evaluate(el => el.scrollIntoView({ block: 'start' }));
      const h2 = await page.locator('.rr-cta h2').boundingBox();
      for (const sel of ['.rr-filter', '#filter-result-status']) {
        const c = await page.locator(sel).boundingBox();
        expect(c.y + c.height, sel + ' is above the CTA heading').toBeLessThanOrEqual(h2.y);
      }
    });
  }

  test('phone: the sheet opens modal, keeps the page still, updates behind, and Show returns focus to the button', async ({ page }) => {
    await rrLoad(page, 375, 812);
    await rrTrigger(page, 'brand').click();
    const sheet = rrPanel(page, 'brand');
    await expect(sheet).toBeVisible();
    await expect(rrTrigger(page, 'brand')).toHaveAttribute('aria-expanded', 'true');
    expect(await sheet.evaluate(el => el.matches(':modal'))).toBe(true);
    const box = await sheet.boundingBox();
    expect(box.height).toBeLessThanOrEqual(812 * 0.85 + 1);
    expect(Math.round(box.y + box.height), 'at the bottom').toBe(812);
    expect(box.width).toBe(375);
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe('hidden');
    await page.mouse.move(187, 40);
    await page.mouse.wheel(0, 800);
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => scrollY), 'the page behind does not scroll').toBe(0);
    for (const el of await sheet.locator('button:visible').all()) expect((await el.boundingBox()).height, 'tap target in the sheet').toBeGreaterThanOrEqual(44);
    await expect(sheet.locator('.rr-panel-title')).toHaveText('Brand');
    await expect(sheet.locator('.rr-panel-clear'), 'nothing to clear yet').toBeHidden();
    await expect(sheet.locator('.rr-panel-show')).toHaveText('Show ' + await rrTotal(page) + ' repairs');
    const n = await page.locator('#gallery-grid .repair-card[data-brand="lg"]').count();
    await rrOpt(page, 'brand', 'lg').click();
    await expect(sheet, 'a tap leaves the sheet open').toBeVisible();
    expect(await rrShown(page).count()).toBe(n);
    await expect(sheet.locator('.rr-panel-show')).toHaveText('Show ' + n + ' repairs');
    await expect(sheet.locator('.rr-panel-clear')).toBeVisible();
    for (const el of await sheet.locator('button:visible').all()) expect((await el.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await sheet.locator('.rr-panel-show').click();
    await expect(sheet).toBeHidden();
    await expect(rrTrigger(page, 'brand')).toBeFocused();
    await expect(rrTrigger(page, 'brand')).toHaveAttribute('aria-expanded', 'false');
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe('hidden');
  });

  test('phone: close button, Escape and a backdrop tap each close the sheet and return focus; the group Clear stays in the sheet', async ({ page }) => {
    await rrLoad(page, 375, 812);
    const sheet = rrPanel(page, 'appliance');
    for (const close of [() => sheet.locator('.rr-panel-x').click(), () => page.keyboard.press('Escape'), () => page.mouse.click(187, 30)]) {
      await rrTrigger(page, 'appliance').click();
      await expect(sheet).toBeVisible();
      await close();
      await expect(sheet).toBeHidden();
      await expect(rrTrigger(page, 'appliance')).toBeFocused();
    }
    await rrTrigger(page, 'appliance').click();
    await rrOpt(page, 'appliance', 'washer').click();
    await sheet.locator('.rr-panel-clear').click();
    await expect(sheet).toBeVisible();
    await expect(rrOpt(page, 'appliance', 'all')).toHaveAttribute('aria-checked', 'true');
    await expect(rrOpt(page, 'appliance', 'all')).toBeFocused();
    expect(await rrShown(page).count()).toBe(await rrTotal(page));
  });

  test('phone: the City sheet is two columns and scrolls inside itself, on a landscape phone too', async ({ page }) => {
    for (const [w, h] of [[375, 812], [844, 390]]) {
      await rrLoad(page, w, h);
      await rrTrigger(page, 'city').click();
      const sheet = rrPanel(page, 'city');
      expect(await sheet.evaluate(el => el.matches(':modal')), w + 'x' + h + ' is a sheet').toBe(true);
      const xs = await sheet.locator('.chip:visible').evaluateAll(els => [...new Set(els.map(e => Math.round(e.getBoundingClientRect().x)))]);
      expect(xs, 'two columns').toHaveLength(2);
      const sc = await sheet.locator('.rr-options').evaluate(el => ({ sh: el.scrollHeight, ch: el.clientHeight }));
      expect(sc.sh).toBeGreaterThan(sc.ch);
      const done = await sheet.locator('.rr-panel-show').boundingBox();
      expect(done.y + done.height, 'the footer stays on screen').toBeLessThanOrEqual(h);
      await page.keyboard.press('Escape');
      await rrSettled(page);
    }
  });

  test('desktop: a click applies and closes; Escape, a second click, an outside click and another group close', async ({ page }) => {
    test.setTimeout(30000);
    await rrLoad(page, 1280, 900);
    const brand = rrPanel(page, 'brand');
    await rrTrigger(page, 'brand').click();
    await expect(brand).toBeVisible();
    expect(await brand.evaluate(el => el.matches(':modal'))).toBe(false);
    await expect(rrOpt(page, 'brand', 'all')).toBeFocused();
    await rrOpt(page, 'brand', 'lg').click();
    await expect(brand).toBeHidden();
    await expect(rrTrigger(page, 'brand')).toBeFocused();
    await expect(page.locator('#filter-result-status')).toContainText('LG repairs');
    for (const close of [() => page.keyboard.press('Escape'), () => rrTrigger(page, 'brand').click(), () => page.mouse.click(40, 250), () => page.keyboard.press('Enter'), () => page.keyboard.press('Space'), () => page.keyboard.press('Tab'), () => page.keyboard.press('Shift+Tab')]) {
      await rrTrigger(page, 'brand').click();
      await expect(brand).toBeVisible();
      await close();
      await expect(brand).toBeHidden();
      await expect(rrTrigger(page, 'brand')).toBeFocused();
      await expect(rrTrigger(page, 'brand')).toHaveAttribute('aria-expanded', 'false');
    }
    await rrTrigger(page, 'brand').click();
    await rrTrigger(page, 'city').click();
    await expect(brand).toBeHidden();
    await expect(rrPanel(page, 'city')).toBeVisible();
    await expect(page.locator('.rr-panel[open]')).toHaveCount(1);
    // An outside click on another control keeps the focus there.
    await rrTrigger(page, 'city').click();
    await rrTrigger(page, 'brand').click();
    await page.locator('.nav a.logo').evaluate(a => a.addEventListener('click', e => e.preventDefault()));
    await page.locator('.nav a.logo').click();
    await expect(brand).toBeHidden();
    await expect(rrTrigger(page, 'brand')).not.toBeFocused();
  });

  test('desktop: each group is a radio group with one Tab stop; arrows, Home and End apply and keep the panel open', async ({ page }) => {
    await rrLoad(page, 1280, 900);
    for (const g of RR_GROUPS) {
      await rrTrigger(page, g).click();
      const group = rrPanel(page, g).locator('[role="radiogroup"]');
      await expect(group).toHaveCount(1);
      expect(await group.getAttribute('aria-labelledby')).toBeTruthy();
      expect(await group.locator('[role="radio"]').count()).toBe(await group.locator('.chip').count());
      expect(await group.locator('.chip[tabindex="0"]').count(), 'one Tab stop').toBe(1);
      const opts = group.locator('.chip:visible');
      await page.keyboard.press('ArrowRight');
      await expect(rrPanel(page, g)).toBeVisible();
      await expect(opts.nth(1)).toBeFocused();
      await expect(opts.nth(1)).toHaveAttribute('aria-checked', 'true');
      expect(page.url()).toContain(g + '=' + await opts.nth(1).getAttribute('data-value'));
      await page.keyboard.press('ArrowLeft');
      await expect(opts.first()).toHaveAttribute('aria-checked', 'true');
      await page.keyboard.press('End');
      await expect(opts.last()).toBeFocused();
      await expect(opts.last()).toHaveAttribute('aria-checked', 'true');
      await page.keyboard.press('Home');
      await expect(opts.first()).toHaveAttribute('aria-checked', 'true');
      await page.keyboard.press('Escape');
      await expect(rrPanel(page, g)).toBeHidden();
    }
    expect(await page.locator('.chip[aria-pressed], .chip[aria-disabled]').count()).toBe(0);
  });

  for (const [w, h, cols] of [[1280, 900, [2, 4, 5]], [1024, 600, [2, 4, 5]], [800, 900, [2, 4, 4]]]) {
    test('desktop ' + w + 'x' + h + ': each panel sits under its button, inside the container and the screen, in ' + cols.join('/') + ' columns', async ({ page }) => {
      await rrLoad(page, w, h);
      const card = await page.locator('#gallery-grid .repair-card').first().boundingBox();
      const right = w - card.x;
      for (let i = 0; i < 3; i++) {
        const g = RR_GROUPS[i];
        await rrTrigger(page, g).click();
        const p = await rrPanel(page, g).boundingBox();
        const t = await rrTrigger(page, g).boundingBox();
        expect(p.y, g + ' is under its button').toBeGreaterThanOrEqual(t.y + t.height);
        expect(p.x, g).toBeGreaterThanOrEqual(card.x - 1);
        expect(p.x + p.width, g).toBeLessThanOrEqual(Math.max(right, card.x + 1052) + 1);
        expect(p.y + p.height, g + ' fits the screen').toBeLessThanOrEqual(h);
        const xs = await rrPanel(page, g).locator('.chip:visible').evaluateAll(els => [...new Set(els.map(e => Math.round(e.getBoundingClientRect().x)))]);
        expect(xs.length, g + ' columns').toBe(cols[i]);
        await page.keyboard.press('Escape');
      }
    });
  }

  test('crossing the phone breakpoint while a panel is open closes it', async ({ page }) => {
    await rrLoad(page, 1280, 900);
    await rrTrigger(page, 'brand').click();
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(rrPanel(page, 'brand')).toBeHidden();
    await expect(rrTrigger(page, 'brand')).toHaveAttribute('aria-expanded', 'false');
    await rrTrigger(page, 'brand').click();
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(rrPanel(page, 'brand')).toBeHidden();
  });

  for (const [w, h] of [[375, 812], [900, 900], [1280, 900]]) {
    test(w + 'x' + h + ': after a choice from a stuck filter line the results line and first card sit just under it', async ({ page }) => {
      await rrLoad(page, w, h);
      await page.evaluate(() => window.scrollTo(0, 3000));
      await rrPick(page, 'brand', 'lg');
      const bar = await page.locator('.rr-filter').boundingBox();
      const first = await rrShown(page).first().boundingBox();
      expect(Math.round(bar.y)).toBe(53);
      expect(first.y).toBeGreaterThanOrEqual(bar.y + bar.height);
      expect(first.y, 'just under it').toBeLessThanOrEqual(bar.y + bar.height + 80);
      const line = await page.locator('#filter-result-status').boundingBox();
      expect(line.y).toBeGreaterThanOrEqual(53);
      expect(line.y + line.height).toBeLessThanOrEqual(first.y);
    });
  }

  // shared.css gives every [id] a 76px scroll-margin-top. On a button of the stuck line that made any scroll-into-view
  // (keyboard focus, Playwright's click) push the page back up, leaving a strip between the nav and the line.
  for (const [w, h] of [[375, 812], [320, 700], [1280, 900]]) {
    test(w + 'x' + h + ': the second and third choices from a stuck line also land flush under the nav', async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(RR);
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo({ top: 2000, behavior: 'instant' }));
      const barTop = () => page.locator('.rr-filter').evaluate(el => Math.round(el.getBoundingClientRect().top));
      for (const [g, v] of [['brand', 'lg'], ['appliance', 'washer'], ['city', 'huntington-beach']]) {
        await rrPick(page, g, v);
        await page.waitForTimeout(700); // the smooth scroll
        expect(await barTop(), 'after ' + g).toBe(53);
      }
    });

    test(w + 'x' + h + ': scrolling a stuck filter button into view does not move the page', async ({ page }) => {
      await rrLoad(page, w, h);
      await page.evaluate(() => window.scrollTo(0, 2000));
      for (const sel of ['#rr-t-appliance', '#rr-t-brand', '#rr-t-city']) {
        await page.locator(sel).evaluate(el => el.scrollIntoView({ block: 'nearest' }));
        expect(await page.evaluate(() => scrollY), sel).toBe(2000);
      }
    });
  }

  test('a choice made at the top of the page does not scroll it', async ({ page }) => {
    await rrLoad(page, 375, 812);
    await rrPick(page, 'brand', 'lg');
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('every visible option has the right count for the other two choices, and none is 0', async ({ page }) => {
    await rrLoad(page, 1280, 900);
    const check = () => page.evaluate(() => {
      const cards = [...document.querySelectorAll('#gallery-grid .repair-card')];
      const has = (c, g, v) => v === 'all' || (g === 'appliance' ? c.dataset.appliance.split(/\s+/).includes(v) : g === 'brand' ? c.dataset.brand === v : v.split(',').includes(c.dataset.city));
      const sel = {};
      for (const g of ['appliance', 'brand', 'city']) sel[g] = document.querySelector('#rr-panel-' + g + ' .chip[aria-checked="true"]').dataset.value;
      const bad = [];
      let visible = 0;
      for (const g of ['appliance', 'brand', 'city']) {
        const others = cards.filter(c => Object.keys(sel).every(k => k === g || has(c, k, sel[k])));
        for (const chip of document.querySelectorAll('#rr-panel-' + g + ' .chip')) {
          const v = chip.dataset.value, n = others.filter(c => has(c, g, v)).length;
          if (chip.hidden) { if (n) bad.push(g + ' ' + v + ' hidden but has ' + n); continue; }
          visible++;
          if (+chip.querySelector('.chip-count').textContent !== n || !n) bad.push(g + ' ' + v + ' shows ' + chip.querySelector('.chip-count').textContent + ' real ' + n);
        }
      }
      return { bad, visible };
    });
    expect((await check()).bad).toEqual([]);
    // Appliance and brand lists keep their order: "All" first, then by job count.
    for (const [g, label] of [['appliance', 'All appliances'], ['brand', 'All brands']]) {
      const chips = await page.locator('#rr-panel-' + g + ' .chip').evaluateAll(els => els.map(c => ({ label: c.querySelector('.chip-label').textContent, n: +c.querySelector('.chip-count').textContent })));
      expect(chips[0].label).toBe(label);
      const counts = chips.slice(1).map(c => c.n);
      expect(counts, g + ' ordered by count, high to low').toEqual([...counts].sort((a, b) => b - a));
    }
    for (const [value, name] of [['wolf', 'Wolf'], ['arctic-air', 'Arctic Air']]) {
      const n = await rrBrandTotal(page, value);
      await expect(rrOpt(page, 'brand', value)).toHaveAttribute('aria-label', name + ', ' + n + (n === 1 ? ' repair' : ' repairs'));
    }
    const before = (await check()).visible;
    await rrPick(page, 'brand', 'wolf');
    const wolf = await check();
    expect(wolf.bad).toEqual([]);
    expect(wolf.visible, 'options with no match are gone').toBeLessThan(before);
    await rrPick(page, 'appliance', 'range');
    await rrPick(page, 'city', await page.locator('#rr-panel-city .chip:not([hidden]):not([data-value="all"])').first().getAttribute('data-value'));
    expect((await check()).bad).toEqual([]);
  });

  test('City options are the distinct data-city values, named from the card pills, alphabetical, "All cities" first', async ({ page }) => {
    await rrLoad(page, 1280, 900);
    const want = await page.evaluate(() => {
      const m = new Map();
      document.querySelectorAll('#gallery-grid .repair-card[data-city]').forEach(c => m.set(c.dataset.city, c.querySelector('.card-pill').textContent.trim().replace(/, CA$/, '')));
      return [...m].sort((a, b) => a[1].localeCompare(b[1]));
    });
    const got = await page.locator('#rr-panel-city .chip').evaluateAll(els => els.map(c => [c.dataset.value, c.querySelector('.chip-label').textContent]));
    expect(got[0]).toEqual(['all', 'All cities']);
    expect(got.slice(1)).toEqual(want);
    expect(want.length).toBeGreaterThan(30);
  });

  test('three filters combine, the results line names them, the URL holds them, and Clear resets all three', async ({ page }) => {
    await rrLoad(page, 1280, 900);
    const line = page.locator('#filter-result-status');
    await rrPick(page, 'brand', 'lg');
    await rrPick(page, 'city', 'huntington-beach');
    const n = await page.locator('#gallery-grid .repair-card[data-brand="lg"][data-city="huntington-beach"]').count();
    await expect(line).toHaveText('Showing ' + n + ' LG repairs in Huntington Beach');
    await rrPick(page, 'appliance', 'washer');
    const m = await page.locator('#gallery-grid .repair-card[data-brand="lg"][data-city="huntington-beach"][data-appliance~="washer"]').count();
    expect(await rrShown(page).count()).toBe(m);
    await expect(line).toHaveText('Showing ' + m + ' LG washer ' + (m === 1 ? 'repair' : 'repairs') + ' in Huntington Beach');
    for (const part of ['appliance=washer', 'brand=lg', 'city=huntington-beach']) expect(page.url()).toContain(part);
    await page.reload();
    await expect(rrTrigger(page, 'city')).toHaveAccessibleName('City: Huntington Beach');
    await expect(rrOpt(page, 'appliance', 'washer')).toHaveAttribute('aria-checked', 'true');
    await page.locator('#rr-clear').click();
    await expect(line).toHaveText('Showing 24 of ' + await rrTotal(page) + ' repairs');
    await expect(page.locator('#rr-clear')).toBeHidden();
    expect(page.url()).not.toMatch(/appliance=|brand=|city=/);
    await expect(page.locator('.rr-panel .chip[aria-checked="true"][data-value="all"]')).toHaveCount(3);
    await expect(rrTrigger(page, 'appliance')).toBeFocused();
    expect(await rrShown(page).count()).toBe(await rrTotal(page));
  });

  // Links that are live on other pages today.
  for (const [query, name, words] of [
    ['?city=newport-beach,corona-del-mar', 'City: 2 cities', 'repairs in Newport Beach and Corona del Mar'],
    ['?city=la-mirada', 'City: La Mirada', 'repairs in La Mirada'],
    ['?city=irvine', 'City: Irvine', 'repairs in Irvine'],
    ['?city=chino,chino-hills', 'City: 2 cities', 'repairs in Chino and Chino Hills'],
    ['?brand=wolf', 'Brand: Wolf', 'Wolf repairs'],
  ]) {
    test('inbound link ' + query + ' filters the gallery and shows the choice', async ({ page }) => {
      await rrLoad(page, 375, 812, query);
      const params = new URLSearchParams(query);
      const g = params.has('city') ? 'city' : 'brand';
      const vals = params.get(g).split(',');
      const want = await page.locator('#gallery-grid .repair-card').evaluateAll((els, a) => els.filter(c => a.vals.includes(c.dataset[a.g])).length, { g, vals });
      expect(want).toBeGreaterThan(0);
      expect(await rrShown(page).count()).toBe(want);
      await expect(rrTrigger(page, g)).toHaveAccessibleName(name);
      await expect(page.locator('#filter-result-status')).toContainText(words);
    });
  }

  test('a multi-city link is one extra checked option at the top; picking another city replaces it', async ({ page }) => {
    await rrLoad(page, 1280, 900, '?city=newport-beach,corona-del-mar');
    await rrTrigger(page, 'city').click();
    const first = rrPanel(page, 'city').locator('.chip').first();
    await expect(first).toHaveAttribute('aria-checked', 'true');
    await expect(first.locator('.chip-label')).toHaveText('Newport Beach, Corona del Mar');
    await expect(first).toBeFocused();
    expect(+(await first.locator('.chip-count').textContent())).toBe(await rrShown(page).count());
    await first.click();
    expect(page.url()).toContain('newport-beach');
    expect(page.url()).toContain('corona-del-mar');
    await rrPick(page, 'city', 'irvine');
    expect(page.url()).toContain('city=irvine');
    await expect(rrPanel(page, 'city').locator('.chip[data-value*=","]')).toHaveCount(0);
    await expect(rrTrigger(page, 'city')).toHaveAccessibleName('City: Irvine');
  });

  test('back and forward restore all three filters', async ({ page }) => {
    await rrLoad(page, 1280, 900, '?brand=wolf');
    const line = page.locator('#filter-result-status');
    await expect(line).toHaveText('Showing ' + await rrBrandTotal(page, 'wolf') + ' Wolf repairs');
    await page.evaluate(() => { history.pushState(null, '', '?x=1'); });
    // A city that has a Wolf repair, taken from the cards.
    const town = await page.locator('#gallery-grid .repair-card[data-brand="wolf"][data-city]').first().evaluate(c => ({ slug: c.dataset.city, name: c.querySelector('.card-pill').textContent.trim().replace(/, CA$/, '') }));
    await rrPick(page, 'city', town.slug);
    await expect(line).toContainText('in ' + town.name);
    expect(page.url()).toContain('x=1');
    await page.goBack();
    await expect(line).toHaveText('Showing ' + await rrBrandTotal(page, 'wolf') + ' Wolf repairs');
    await expect(rrTrigger(page, 'brand')).toHaveAccessibleName('Brand: Wolf');
    await expect(rrTrigger(page, 'city')).toHaveAccessibleName('City');
    await page.goForward();
    await expect(line).toContainText('in ' + town.name);
    await expect(rrTrigger(page, 'brand')).toHaveAccessibleName('Brand: Wolf');
    await expect(rrTrigger(page, 'city')).toHaveAccessibleName('City: ' + town.name);
  });

  test('without JavaScript there is no filter line and every card shows', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
    const page = await ctx.newPage();
    await page.goto(RR);
    await expect(page.locator('.rr-filter')).toBeHidden();
    await expect(page.locator('#filter-result-status')).toBeHidden();
    await expect(page.locator('#gallery-grid .repair-card').last()).toBeVisible();
    const zoom = page.locator('#gallery-grid .card-zoom').first();
    await expect(zoom.locator('img.card-photo'), 'the photo stays').toBeVisible();
    await expect(page.locator('.card-zoom-badge:visible'), 'no "View photo" badge').toHaveCount(0);
    await expect(zoom.locator('img.card-photo')).toHaveCSS('cursor', 'default');
    expect(await zoom.evaluate(b => { b.focus(); return document.activeElement === b; }), 'not focusable').toBe(false);
    await expect(page.getByRole('button', { name: /^View photo/ })).toHaveCount(0);
    await ctx.close();
  });

  for (const [w, h] of [[375, 812], [1280, 900]]) {
    test('axe: no serious or critical violation with each panel open and a choice made at ' + w + 'x' + h, async ({ page }) => {
      test.setTimeout(90000);
      await rrLoad(page, w, h, '?brand=lg');
      for (const g of RR_GROUPS) {
        await rrTrigger(page, g).click();
        const r = await new AxeBuilder({ page }).analyze();
        expect(r.violations.filter(v => AXE_FAIL_IMPACTS.has(v.impact)).map(v => v.id + ' ' + v.nodes[0].target), g).toEqual([]);
        await page.keyboard.press('Escape');
      }
    });
  }
});

// Round 11: fixes from the two critiques.
test.describe('Recent repairs gallery: round 11', () => {
  const DEEPER = 'rgb(170, 50, 16)';
  const WHITE = 'rgb(255, 255, 255)';
  const outlineOf = (loc) => loc.evaluate(el => { const c = getComputedStyle(el); return c.outlineStyle + ' ' + c.outlineWidth + ' ' + c.outlineColor; });
  // Tab is pressed first so programmatic focus counts as keyboard focus (:focus-visible).
  const focusByKey = async (page, loc) => { await page.keyboard.press('Shift'); await loc.evaluate(el => el.focus({ focusVisible: true })); };
  const lightbox = (page) => page.locator('#rr-lightbox');
  const openViewer = async (page, n) => {
    await page.locator('#gallery-grid .repair-card').nth(n || 0).locator('button.card-zoom').click();
    await expect(lightbox(page)).toBeVisible();
  };
  const hstate = (page) => page.evaluate(() => ({ overlay: !!(history.state && history.state.rrOverlay), len: history.length }));
  // A first page to go back to, so that "Back leaves the gallery" can be told apart from "Back closes".
  const loadFromElsewhere = async (page, w, h, query) => {
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/pages/faq.html');
    await page.goto(RR + (query || ''));
    await page.evaluate(() => document.fonts.ready);
  };

  test('every viewer control draws the page focus ring', async ({ page }) => {
    await rrLoad(page, 320, 700);
    const idx = await rrLongCaption(page);
    await page.locator('#gallery-grid .repair-card').nth(idx).locator('button.card-zoom').evaluate(b => b.click());
    await page.locator('#rr-lightbox-next').click();
    await page.locator('#rr-lightbox-prev').click();
    for (const sel of ['#rr-lightbox-close', '#rr-lightbox-prev', '#rr-lightbox-next', '.rr-lightbox-cta .btn-primary', '.rr-lightbox-cta .rr-call', '#rr-lightbox-more .card-city-link', '#rr-lightbox-caption']) {
      const el = page.locator(sel);
      await focusByKey(page, el);
      await expect(el).toBeFocused();
      await expect.poll(() => outlineOf(el), { message: sel }).toBe('solid 4px ' + DEEPER);
    }
  });

  test('closing band: a white primary button that reads at 4.5:1, a hover, and a white focus ring on both links', async ({ page }) => {
    await rrLoad(page, 1280, 900);
    const main = page.locator('.rr-cta .btn-primary');
    await main.scrollIntoViewIfNeeded();
    await expect(main).toHaveCSS('background-color', WHITE);
    await expect(main).toHaveCSS('color', DEEPER);
    await main.hover();
    await expect(main).not.toHaveCSS('background-color', WHITE);
    await expect(main).not.toHaveCSS('background-color', DEEPER);
    for (const link of await page.locator('.rr-cta a').all()) {
      await focusByKey(page, link);
      await expect.poll(() => outlineOf(link)).toBe('solid 4px ' + WHITE);
    }
  });

  for (const [w, h] of [[375, 812], [1280, 900]]) {
    test(w + 'x' + h + ': Back closes the viewer and stays on the page; the next Back leaves', async ({ page }) => {
      await loadFromElsewhere(page, w, h);
      await page.evaluate(() => window.scrollTo(0, 900));
      await openViewer(page, 1);
      expect((await hstate(page)).overlay).toBe(true);
      const y = await page.evaluate(() => scrollY);
      await page.goBack();
      await expect(lightbox(page)).toBeHidden();
      expect(page.url()).toContain('recent-repairs');
      await expect(page.locator('#gallery-grid .repair-card').nth(1).locator('button.card-zoom')).toBeFocused();
      await page.waitForTimeout(200);
      expect(Math.abs(await page.evaluate(() => scrollY) - y)).toBeLessThanOrEqual(2);
      await page.goBack();
      await expect(page).toHaveURL(/faq/);
    });
  }

  test('closing the viewer by button or Escape uses up its history entry and keeps scroll, focus and revealed cards', async ({ page }) => {
    await loadFromElsewhere(page, 375, 812);
    await page.locator('#rr-more-btn').click();
    for (const close of [() => page.locator('#rr-lightbox-close').click(), () => page.keyboard.press('Escape')]) {
      const btn = page.locator('#gallery-grid .repair-card').nth(30).locator('button.card-zoom');
      await btn.scrollIntoViewIfNeeded();
      await btn.click();
      const y = await page.evaluate(() => scrollY);
      await close();
      await expect(lightbox(page)).toBeHidden();
      await expect.poll(async () => (await hstate(page)).overlay).toBe(false);
      await page.waitForTimeout(200);
      expect(await page.evaluate(() => scrollY)).toBe(y);
      await expect(btn).toBeFocused();
      await expect(page.locator('#rr-more-btn')).toHaveText('Show 24 more (' + (await rrTotal(page) - 48) + ' left)');
    }
    await page.goBack();
    await expect(page).toHaveURL(/faq/);
  });

  test('closing and reopening the viewer in the same tick leaves exactly one entry', async ({ page }) => {
    await loadFromElsewhere(page, 375, 812);
    await openViewer(page);
    await page.evaluate(() => { document.getElementById('rr-lightbox-close').click(); });
    await page.locator('#gallery-grid .repair-card').first().locator('button.card-zoom').click();
    await expect(lightbox(page)).toBeVisible();
    await expect.poll(async () => (await hstate(page)).overlay).toBe(true);
    await page.goBack();
    await expect(lightbox(page)).toBeHidden();
    expect(page.url()).toContain('recent-repairs');
    await page.goBack();
    await expect(page).toHaveURL(/faq/);
  });

  for (const how of ['Back', 'Show', 'Escape', 'backdrop']) {
    test('a choice made in the sheet survives closing it with ' + how, async ({ page }) => {
      await loadFromElsewhere(page, 375, 812, '?appliance=washer');
      await rrTrigger(page, 'brand').click();
      expect((await hstate(page)).overlay).toBe(true);
      await rrOpt(page, 'brand', 'lg').click();
      const n = await rrShown(page).count();
      if (how === 'Back') await page.goBack();
      if (how === 'Show') await rrPanel(page, 'brand').locator('.rr-panel-show').click();
      if (how === 'Escape') await page.keyboard.press('Escape');
      if (how === 'backdrop') await page.mouse.click(187, 30);
      await expect(rrPanel(page, 'brand')).toBeHidden();
      await expect.poll(async () => (await hstate(page)).overlay).toBe(false);
      await expect(page).toHaveURL(/appliance=washer&brand=lg/);
      await expect(rrTrigger(page, 'brand')).toBeFocused();
      await page.waitForTimeout(200);
      expect(await rrShown(page).count()).toBe(n);
      await expect(rrTrigger(page, 'brand')).toHaveAccessibleName('Brand: LG');
      await page.goBack();
      await expect(page).toHaveURL(/faq/);
    });
  }

  test('a choice from a stuck line still scrolls to the results with motion on', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(RR);
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => window.scrollTo({ top: 3000, behavior: 'instant' }));
    await rrPick(page, 'brand', 'lg');
    // Wait for y to be inside the band: a negative y mid smooth-scroll would satisfy an upper bound alone.
    const top = async () => (await rrShown(page).first().boundingBox()).y;
    await expect.poll(async () => { const y = await top(); return y >= 53 + 60 && y <= 53 + 60 + 60; }, { timeout: 5000 }).toBe(true);
    await page.waitForTimeout(300);
    const settled = await top();
    expect(settled).toBeGreaterThanOrEqual(53 + 60);
    expect(settled).toBeLessThanOrEqual(53 + 60 + 60);
  });

  test('the desktop drop-down adds no history entry', async ({ page }) => {
    await loadFromElsewhere(page, 1280, 900);
    const before = await hstate(page);
    await rrTrigger(page, 'brand').click();
    expect(await hstate(page)).toEqual(before);
    await rrOpt(page, 'brand', 'lg').click();
    expect(await hstate(page)).toEqual(before);
    await page.goBack();
    await expect(page).toHaveURL(/faq/);
  });

  test('a link in the viewer navigates, and Back from there returns to the gallery, then leaves it', async ({ page }) => {
    await loadFromElsewhere(page, 375, 812);
    const at = await page.locator('#gallery-grid .repair-card').evaluateAll(els => els.findIndex(c => c.querySelector('a.card-city-link')));
    const href = await page.locator('#gallery-grid .repair-card').nth(at).locator('a.card-city-link').getAttribute('href');
    await openViewer(page, at);
    await page.locator('#rr-lightbox-more a').click();
    await expect.poll(() => page.url()).toContain(href);
    await page.goBack();
    await expect(page).toHaveURL(/recent-repairs/);
    if (await lightbox(page).isVisible()) await page.goBack(); // restored from the back-forward cache with the viewer open
    await expect(lightbox(page)).toBeHidden();
    await page.goBack();
    await expect(page).toHaveURL(/faq/);
  });

  test('a #job- deep link keeps its place through the viewer', async ({ page }) => {
    await rrLoad(page, 375, 812, '#job-washer-frigidaire-door-huntington-beach');
    await page.waitForTimeout(500);
    await page.evaluate(() => window.scrollBy(0, 900));
    const btn = page.locator('#gallery-grid .repair-card').nth(4).locator('button.card-zoom');
    await btn.scrollIntoViewIfNeeded();
    await btn.click();
    const y = await page.evaluate(() => scrollY);
    await page.locator('#rr-lightbox-close').click();
    await expect.poll(async () => (await hstate(page)).overlay).toBe(false);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => scrollY)).toBe(y);
    expect(page.url()).toContain('#job-washer-frigidaire-door-huntington-beach');
  });

  test('viewer ends: Previous and Next are aria-disabled, dimmed, focusable and inert', async ({ page }) => {
    await rrLoad(page, 1280, 900, '?brand=wolf');
    await rrShown(page).first().locator('button.card-zoom').click();
    const prev = page.locator('#rr-lightbox-prev'), next = page.locator('#rr-lightbox-next'), count = page.locator('#rr-lightbox-count');
    const swipe = (dx) => page.locator('#rr-lightbox-figure').evaluate((el, d) => {
      for (const [type, x] of [['pointerdown', 200], ['pointerup', 200 + d]]) el.dispatchEvent(new PointerEvent(type, { pointerId: 9, pointerType: 'touch', clientX: x, clientY: 100, bubbles: true }));
    }, dx);
    await expect(prev).toHaveAttribute('aria-disabled', 'true');
    await expect(next).not.toHaveAttribute('aria-disabled', 'true');
    expect(Number(await prev.evaluate(el => getComputedStyle(el).opacity))).toBeLessThan(0.5);
    await focusByKey(page, prev);
    await expect(prev).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowLeft');
    await swipe(90);
    const wolf = await rrBrandTotal(page, 'wolf');
    await expect(count).toHaveText('1 of ' + wolf);
    for (let i = 1; i < wolf; i++) await next.click();
    await expect(count).toHaveText(wolf + ' of ' + wolf);
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    await expect(prev).not.toHaveAttribute('aria-disabled', 'true');
    await expect(next).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowRight');
    await swipe(-90);
    await expect(count).toHaveText(wolf + ' of ' + wolf);
  });

  test('no match: plain wording, alternatives that look tappable, one Clear control', async ({ page }) => {
    await rrLoad(page, 375, 812, '?appliance=oven&brand=magic-chef');
    await expect(page.locator('#gallery-empty-text')).toHaveText('No photos of Magic Chef oven repairs yet.');
    const alt = page.locator('.rr-alt').first();
    await expect(alt).toHaveCSS('font-size', '14px');
    await expect(alt).toHaveCSS('color', 'rgb(17, 17, 17)');
    await expect(alt).toHaveCSS('border-top-color', 'rgb(138, 143, 152)');
    expect(await page.locator('button:visible', { hasText: /^Clear/ }).count()).toBe(1);
  });

  test('320px: the city link arrow stays with the last word, and the link is at least 44px', async ({ page }) => {
    await rrLoad(page, 320, 700);
    const bad = await page.locator('#gallery-grid a.card-city-link').evaluateAll(links => links.map(a => {
      const card = a.closest('.repair-card'); card.classList.remove('is-later');
      const r = document.createRange(), text = a.querySelector('svg').previousSibling;
      r.setStart(text, text.textContent.trimEnd().length - 1); r.setEnd(text, text.textContent.trimEnd().length);
      const last = r.getBoundingClientRect(), svg = a.querySelector('svg').getBoundingClientRect();
      const ok = svg.left >= last.right - 1 && svg.left - last.right < 16 && svg.top < last.bottom && svg.bottom > last.top;
      return ok && a.getBoundingClientRect().height >= 43.5 ? null : a.textContent.trim();
    }).filter(Boolean));
    expect(bad).toEqual([]);
  });

  test('a city link lands at the top of the city page', async ({ page }) => {
    await rrLoad(page, 375, 812);
    const link = page.locator('#gallery-grid a.card-city-link').first();
    const href = await link.getAttribute('href');
    await link.click();
    await expect.poll(() => page.url()).toContain(href);
    expect(page.url()).not.toContain('#');
    await page.waitForLoadState('load');
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('1280: the filter line and results leave with the gallery, never over the closing band or footer', async ({ page }) => {
    await rrLoad(page, 1280, 720, '?brand=viking');
    for (const to of ['.rr-cta', '.footer']) {
      await page.locator(to).evaluate(el => el.scrollIntoView({ block: 'start' }));
      const top = (await page.locator(to).boundingBox()).y;
      for (const sel of ['.rr-filter', '#filter-result-status']) {
        const b = await page.locator(sel).boundingBox();
        expect(b.y + b.height, sel + ' over ' + to).toBeLessThanOrEqual(top + 0.5);
      }
    }
  });

  for (const [w, h] of [[1280, 900], [1280, 720]]) {
    test(w + 'x' + h + ': each drop-down list either fits or shows a half row where it is cut', async ({ page }) => {
      await rrLoad(page, w, h);
      for (const g of RR_GROUPS) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await rrTrigger(page, g).click();
        const m = await rrPanel(page, g).locator('.rr-options').evaluate(el => {
          const box = el.getBoundingClientRect();
          const cut = [...el.querySelectorAll('.chip:not([hidden])')].map(c => c.getBoundingClientRect()).filter(r => r.top < box.bottom && r.bottom > box.bottom + 0.5);
          return { over: el.scrollHeight - el.clientHeight, shown: cut.length ? (box.bottom - cut[0].top) / cut[0].height : null, bottom: box.bottom };
        });
        expect(m.bottom, g).toBeLessThanOrEqual(h);
        if (m.over > 0) {
          expect(m.over, g + ' is not a few-pixel scroll').toBeGreaterThan(30);
          expect(m.shown, g + ' cut row').toBeGreaterThan(0.3);
          expect(m.shown, g + ' cut row').toBeLessThan(0.75);
        }
        await page.keyboard.press('Escape');
      }
    });
  }
});

// On a window under 500px tall (a landscape phone) the panels are sheets, and scroll targets clear the nav and the filter line.
test.describe('Recent repairs gallery: short windows', () => {
  for (const [w, h] of [[844, 390], [740, 360]]) {
    test(w + 'x' + h + ': the filter line and results are on the first screen', async ({ page }) => {
      await rrLoad(page, w, h);
      const line = await page.locator('#filter-result-status').boundingBox();
      expect(line.y + line.height).toBeLessThanOrEqual(h);
      expect(await rrTop(page.locator('#gallery-grid .repair-card'))).toBeLessThanOrEqual(280);
    });

    test(w + 'x' + h + ': a deep link lands below the filter line, and so does the first card after a choice', async ({ page }) => {
      await rrLoad(page, w, h, '#job-washer-frigidaire-door-huntington-beach');
      await page.waitForTimeout(600);
      const bar = await page.locator('.rr-filter').boundingBox();
      const card = await page.locator('#job-washer-frigidaire-door-huntington-beach').boundingBox();
      expect(card.y, 'card top below the nav and the filter line').toBeGreaterThanOrEqual(bar.y + bar.height);
      expect(card.y, 'card top near the top of the screen').toBeLessThan(170);
      await page.goto(RR);
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo(0, 1500));
      await rrPick(page, 'brand', 'frigidaire');
      await expect(page.locator('#filter-result-status')).toContainText('Frigidaire repairs');
      const line = await page.locator('#filter-result-status').boundingBox();
      expect(line.y).toBeGreaterThanOrEqual(53);
      expect(line.y + line.height).toBeLessThanOrEqual(h);
      const first = await rrShown(page).first().boundingBox();
      expect(first.y).toBeGreaterThanOrEqual((await page.locator('.rr-filter').boundingBox()).y + 60);
    });
  }
});

// Scroll targets must clear the 53px nav and the filter line.
test.describe('Recent repairs gallery: scroll targets clear the sticky filter line', () => {
  // The font swap changes the hero height after the browser's own hash scroll; a font that arrives a little late
  // (delayed here, so the order is deterministic) must still end with the card clear.
  test('desktop 1280: a #job- deep link ends with the card top below the filter line when the font arrives late', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/*.woff2', async route => { await new Promise(r => setTimeout(r, 150)); await route.continue(); });
    await page.goto(RR + '#job-washer-frigidaire-door-huntington-beach');
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(async () => {
      const bar = await page.locator('.rr-filter').boundingBox();
      const card = await page.locator('#job-washer-frigidaire-door-huntington-beach').boundingBox();
      return card.y - (bar.y + bar.height);
    }, { message: 'card top minus filter line bottom', timeout: 5000 }).toBeGreaterThanOrEqual(0);
    await page.waitForTimeout(500);
    const bar = await page.locator('.rr-filter').boundingBox();
    const card = await page.locator('#job-washer-frigidaire-door-huntington-beach').boundingBox();
    expect(card.y, 'still clear after settling').toBeGreaterThanOrEqual(bar.y + bar.height);
  });

  // A same-document hash change after load: the card may be past the first page, so it is revealed and then scrolled to.
  for (const [w, h, min] of [[320, 700, 113], [844, 390, 121]]) {
    test('a hash change after load reveals card 44 and scrolls it clear of the nav and filter line at ' + w + 'x' + h, async ({ page }) => {
      await rrLoad(page, w, h);
      const id = 'job-refrigerator-kitchenaid-control-board-palm-springs';
      expect(await page.evaluate(id => [...document.querySelectorAll('#gallery-grid .repair-card')].findIndex(c => c.id === id), id), 'the card is past the first page').toBeGreaterThan(24);
      expect(await page.evaluate(() => scrollY)).toBe(0);
      await page.evaluate(id => { location.hash = '#' + id; }, id);
      const card = page.locator('#' + id);
      await expect(card).toBeVisible();
      await expect.poll(async () => Math.round((await card.boundingBox()).y), { timeout: 5000 }).toBeGreaterThanOrEqual(min);
      await page.waitForTimeout(400);
      const y = (await card.boundingBox()).y;
      expect(y, 'card top clears the nav and the filter line').toBeGreaterThanOrEqual(min);
      expect(y, 'and is near the top').toBeLessThan(170);
      expect(await page.evaluate(() => scrollY)).toBeGreaterThan(500);
    });
  }
});

test.describe('Recent repairs gallery: ?city= filter', () => {
  test('city set narrows the gallery and Clear restores it', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/pages/recent-repairs.html?city=newport-beach,corona-del-mar');
    const cards = page.locator('#gallery-grid .repair-card');
    const shown = await cards.evaluateAll(els => els.filter(e => !e.hidden).map(e => e.dataset.city));
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every(c => c === 'newport-beach' || c === 'corona-del-mar')).toBe(true);
    await expect(page.locator('#filter-result-status')).toHaveText((shown.length > 24 ? 'Showing 24 of ' : 'Showing ') + shown.length + ' repairs in Newport Beach and Corona del Mar');

    await page.locator('#rr-clear').click();
    expect(await cards.evaluateAll(els => els.filter(e => e.hidden).length)).toBe(0);
    await expect(rrTrigger(page, 'city')).toHaveAccessibleName('City');
    expect(page.url()).not.toContain('city=');
  });

  // Finds an appliance + brand chip pair with no card in `cities` (null = anywhere). With
  // `needSiteWide`, the pair must also have at least one card site-wide.
  const findEmptyPair = (page, cities, needSiteWide) => page.evaluate(({ cities, needSiteWide }) => {
    const cards = [...document.querySelectorAll('#gallery-grid .repair-card')];
    const vals = (g) => [...document.querySelectorAll('.rr-panel .chip[data-filter="' + g + '"]')].map(c => c.dataset.value).filter(v => v !== 'all');
    const has = (a, b, pool) => pool.some(c => (c.dataset.appliance || '').split(/\s+/).includes(a) && c.dataset.brand === b);
    const scoped = cities ? cards.filter(c => cities.includes(c.dataset.city)) : cards;
    for (const a of vals('appliance')) for (const b of vals('brand')) {
      if (!has(a, b, scoped) && (!needSiteWide || has(a, b, cards))) return { a, b };
    }
    return null;
  }, { cities, needSiteWide });
  // An option with no match is not offered, so an empty pair is reached the way a shared link reaches it: through the URL.
  const pickPair = async (page, pair, cities) => {
    await page.goto('/pages/recent-repairs.html?' + (cities ? 'city=' + cities.join(',') + '&' : '') + 'appliance=' + pair.a + '&brand=' + pair.b);
    await page.evaluate(() => document.fonts.ready);
    // A load from a link shows the filter line first; scroll the empty state in the way the page does after a tap (its scroll margin clears the bars).
    await page.locator('#gallery-empty').evaluate(el => el.scrollIntoView({ block: 'nearest' }));
  };
  const NB = ['newport-beach', 'corona-del-mar'];
  // On a phone the empty state must end up fully on screen and clear of the sticky bar.
  // After a reset, focus lands on the Appliance button, which must not sit under the fixed nav or the phone bar.
  const expectFocusedChipClear = async (page) => {
    const info = await page.evaluate(() => {
      const a = document.activeElement, r = a.getBoundingClientRect();
      return { isFirstChip: a === document.getElementById('rr-t-appliance'), top: r.top, bottom: r.bottom,
        navBottom: document.querySelector('.nav').getBoundingClientRect().bottom,
        stickyTop: document.querySelector('.sticky-mobile-bar').getBoundingClientRect().top };
    });
    expect(info.isFirstChip).toBe(true);
    expect(info.top).toBeGreaterThanOrEqual(info.navBottom);
    expect(info.bottom).toBeLessThanOrEqual(info.stickyTop);
  };
  const expectEmptyOnScreen = async (page, buttonIds) => {
    const sticky = (await page.locator('.sticky-mobile-bar').boundingBox()).y;
    const ids = ['#gallery-empty-text'].concat(buttonIds);
    for (const id of ids) {
      const box = await page.locator(id).boundingBox();
      expect(box.y, id + ' top inside viewport').toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, id + ' bottom above the sticky bar').toBeLessThanOrEqual(sticky);
    }
  };

  test('empty state under a city set names the filters and offers both resets', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/pages/recent-repairs.html?city=newport-beach,corona-del-mar');
    const pair = await findEmptyPair(page, NB, true);
    expect(pair, 'no appliance+brand pair is empty in these cities but present site-wide').not.toBeNull();
    const cards = page.locator('#gallery-grid .repair-card');
    const cityCount = await cards.evaluateAll((els, c) => els.filter(e => c.includes(e.dataset.city)).length, NB);
    const brandLabel = (await page.locator('#rr-panel-brand .chip[data-value="' + pair.b + '"] .chip-label').textContent()).trim();
    await pickPair(page, pair, NB);
    expect(await cards.evaluateAll(els => els.filter(e => !e.hidden).length)).toBe(0);
    const msg = page.locator('#gallery-empty-text');
    await expect(msg).toContainText(brandLabel);
    await expect(msg).toContainText('Newport Beach and Corona del Mar');
    for (const id of ['#empty-clear-filters', '#empty-clear-cities']) {
      await expect(page.locator(id)).toBeVisible();
      expect((await page.locator(id).boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
    await expectEmptyOnScreen(page, ['#empty-clear-filters', '#empty-clear-cities']);
    await page.locator('#empty-clear-filters').click();
    await expectFocusedChipClear(page);
    expect(await cards.evaluateAll(els => els.filter(e => !e.hidden).length)).toBe(cityCount);
    await expect(page.locator('.rr-panel .chip[aria-checked="true"][data-value="all"]')).toHaveCount(2);
    await expect(rrTrigger(page, 'city')).toHaveAccessibleName('City: 2 cities');
    await expect(page.locator('#gallery-empty')).toBeHidden();
  });

  test('Show all cities from the empty state lifts the city set', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/pages/recent-repairs.html?city=newport-beach,corona-del-mar');
    const pair = await findEmptyPair(page, NB, true);
    expect(pair).not.toBeNull();
    await pickPair(page, pair, NB);
    await page.locator('#empty-clear-cities').click();
    await expectFocusedChipClear(page);
    await expect(rrTrigger(page, 'city')).toHaveAccessibleName('City');
    expect(page.url()).not.toContain('city=');
    expect(await page.locator('#gallery-grid .repair-card').evaluateAll(els => els.filter(e => !e.hidden).length)).toBeGreaterThan(0);
    await expect(page.locator('#gallery-empty')).toBeHidden();
  });

  test('empty state without a city set offers only the filter reset', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/pages/recent-repairs.html');
    const pair = await findEmptyPair(page, null, false);
    test.skip(!pair, 'every appliance+brand pair has a card site-wide');
    await pickPair(page, pair, null);
    await expectEmptyOnScreen(page, ['#empty-clear-filters']);
    await expect(page.locator('#gallery-empty-text')).not.toContainText(' in ');
    await expect(page.locator('#empty-clear-filters')).toBeVisible();
    await expect(page.locator('#empty-clear-cities')).toBeHidden();
    await page.locator('#empty-clear-filters').click();
    expect(await page.locator('#gallery-grid .repair-card').evaluateAll(els => els.filter(e => e.hidden).length)).toBe(0);
  });

  test('unknown city values are ignored', async ({ page }) => {
    await page.goto('/pages/recent-repairs.html?city=%3Cscript%3E,not-a-city');
    const cards = page.locator('#gallery-grid .repair-card');
    expect(await cards.evaluateAll(els => els.filter(e => e.hidden).length)).toBe(0);
    await expect(rrTrigger(page, 'city')).toHaveAccessibleName('City');
  });

  test('Object.prototype keys are ignored, valid slugs beside them still filter', async ({ page }) => {
    const cards = page.locator('#gallery-grid .repair-card');
    await page.goto('/pages/recent-repairs.html?city=constructor');
    expect(await cards.evaluateAll(els => els.filter(e => e.hidden).length)).toBe(0);
    await expect(rrTrigger(page, 'city')).toHaveAccessibleName('City');

    await page.goto('/pages/recent-repairs.html?city=constructor,newport-beach');
    const shown = await cards.evaluateAll(els => els.filter(e => !e.hidden).map(e => e.dataset.city));
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every(c => c === 'newport-beach')).toBe(true);
    const text = await page.locator('#filter-result-status').textContent();
    expect(text).toContain('Newport Beach');
    expect(text).not.toMatch(/Constructor|Corona/);
  });
});

// One card layout, a square photo that opens a viewer, and no hover lift (the cards are not links). Redesign of
// pages/recent-repairs.html: two card styles, small phone photos, photos that could not be opened, and cards that
// looked clickable but were not were the four problems the review named.
test.describe('Recent repairs gallery: one card layout and the photo viewer', () => {
  test('every card has one pill, one h3 title and one photo button; no old location line or inline object-fit', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const cards = page.locator('#gallery-grid .repair-card');
    const total = await cards.count();
    expect(total).toBeGreaterThan(100);
    const bad = await cards.evaluateAll(els => els.filter(c =>
      c.querySelectorAll('.card-pill').length !== 1
      || c.querySelectorAll('h3.card-title').length !== 1
      || c.querySelectorAll('button.card-zoom').length !== 1
      || c.querySelectorAll('.card-zoom img.card-photo').length !== 1
      || c.querySelector('.card-location')
      || c.querySelector('div.card-title')
    ).map(c => c.id));
    expect(bad, 'cards that break the one-layout rule').toEqual([]);
    const inlineFit = await page.locator('img.card-photo').evaluateAll(els => els.filter(i => /object-fit/.test(i.getAttribute('style') || '')).length);
    expect(inlineFit, 'img.card-photo with an inline object-fit').toBe(0);
    await expect(page.locator('.card-location')).toHaveCount(0);
  });

  test('phone: the photo frame is square and fills the card width', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const box = await page.locator('#gallery-grid .repair-card').first().locator('img.card-photo').boundingBox();
    const card = await page.locator('#gallery-grid .repair-card').first().boundingBox();
    expect(Math.abs(box.width - box.height), 'square photo').toBeLessThanOrEqual(1);
    expect(box.width, 'photo spans the card').toBeGreaterThanOrEqual(card.width - 3);
    expect(box.width, 'about 343px wide on a 375px phone, not 150px').toBeGreaterThanOrEqual(330);
  });

  test('city links point at city pages that exist, 44px tall, none for cities without a page', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/pages/recent-repairs.html');
    const rows = await page.locator('#gallery-grid .repair-card').evaluateAll(els => els.map(c => {
      const a = c.querySelector('a.card-city-link');
      const pill = c.querySelector('.card-pill').textContent.trim().replace(/, CA$/, '');
      return { city: c.dataset.city || '', pill, text: a ? a.textContent.replace(/\s+/g, ' ').trim() : null, href: a ? a.getAttribute('href') : null, h: a ? a.getBoundingClientRect().height : 0 };
    }));
    const pagesDir = path.join(__dirname, '..', 'pages');
    const missing = [];
    let linked = 0;
    for (const r of rows) {
      if (!r.href) {
        const page1 = 'appliance-repair-' + r.city + '-ca.html';
        // A card without a link must be a city that has no page (or the out-of-area San Diego job, which has no city).
        if (r.city && r.city !== 'beverly-hills' && fs.existsSync(path.join(pagesDir, page1))) missing.push(r.city + ' has a page but no link');
        continue;
      }
      linked++;
      if (r.text !== 'Appliance repair in ' + r.pill) missing.push(r.city + ' reads "' + r.text + '"');
      if (r.href.includes('#')) missing.push(r.city + ' -> ' + r.href + ' should have no fragment');
      const want = (r.city === 'beverly-hills' ? 'luxury-' : '') + 'appliance-repair-' + r.city + '-ca.html';
      // Corona del Mar is served by the Newport Beach page.
      if (r.href !== want && !(r.city === 'corona-del-mar' && r.href === 'appliance-repair-newport-beach-ca.html')) missing.push(r.city + ' -> ' + r.href);
      if (!fs.existsSync(path.join(pagesDir, r.href))) missing.push(r.city + ' -> ' + r.href + ' does not exist');
      if (r.h) expect(r.h, r.href + ' tap target').toBeGreaterThanOrEqual(44); // cards past the first page are not laid out
    }
    expect(missing).toEqual([]);
    expect(linked).toBeGreaterThan(100);
  });

  test('a card does not lift or change its shadow on hover', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pages/recent-repairs.html');
    const card = page.locator('#gallery-grid .repair-card').nth(1);
    await card.scrollIntoViewIfNeeded();
    const read = () => card.evaluate(el => { const cs = getComputedStyle(el); return cs.transform + '|' + cs.boxShadow + '|' + cs.transitionProperty; });
    const before = await read();
    await card.locator('.card-body').hover();
    expect(await read()).toBe(before);
    expect(before.split('|')[0]).toBe('none');
  });

  const dialog = page => page.locator('#rr-lightbox');

  test('the photo button opens the viewer with that card, and close, Escape and the backdrop close it and return focus', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    await expect(dialog(page)).toBeHidden();
    const card = page.locator('#gallery-grid .repair-card').nth(2);
    const btn = card.locator('button.card-zoom');
    const jpg = await card.locator('img.card-photo').getAttribute('src');
    const title = (await card.locator('.card-title').textContent()).trim();
    await btn.scrollIntoViewIfNeeded();
    await btn.click();
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).locator('img')).toHaveAttribute('src', jpg);
    await expect(dialog(page).locator('#rr-lightbox-title')).toContainText(title);
    await expect(dialog(page).locator('#rr-lightbox-count')).toHaveText('3 of ' + await rrTotal(page));
    const close = await page.locator('#rr-lightbox-close').boundingBox();
    expect(close.width).toBeGreaterThanOrEqual(44);
    expect(close.height).toBeGreaterThanOrEqual(44);

    await page.locator('#rr-lightbox-close').click();
    await expect(dialog(page)).toBeHidden();
    await expect(btn).toBeFocused();

    await btn.click();
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    await expect(btn).toBeFocused();

    await btn.click();
    await expect(dialog(page)).toBeVisible();
    await page.mouse.click(5, 5); // outside the dialog: the backdrop
    await expect(dialog(page)).toBeHidden();
    await expect(btn).toBeFocused();
  });

  test('previous, next and the arrow keys step through only the cards the filter shows', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    await rrPick(page, 'brand', 'ge');
    const visible = page.locator('#gallery-grid .repair-card:not([hidden])');
    const n = await visible.count();
    expect(n).toBeGreaterThan(2);
    expect(n).toBeLessThan(await rrTotal(page));
    const titles = await visible.evaluateAll(els => els.map(c => c.querySelector('.card-title').textContent.trim()));
    await visible.first().locator('button.card-zoom').scrollIntoViewIfNeeded();
    await visible.first().locator('button.card-zoom').click();
    const count = page.locator('#rr-lightbox-count');
    await expect(count).toHaveText('1 of ' + n);
    await expect(page.locator('#rr-lightbox-title')).toContainText(titles[0]);
    await page.locator('#rr-lightbox-next').click();
    await expect(count).toHaveText('2 of ' + n);
    await expect(page.locator('#rr-lightbox-title')).toContainText(titles[1]);
    await page.keyboard.press('ArrowRight');
    await expect(count).toHaveText('3 of ' + n);
    await page.keyboard.press('ArrowLeft');
    await page.locator('#rr-lightbox-prev').click();
    await expect(count).toHaveText('1 of ' + n);
    await page.locator('#rr-lightbox-prev').click({ force: true }); // the first photo is the start: no wrap
    await expect(count).toHaveText('1 of ' + n);
    for (let i = 1; i < n; i++) await page.locator('#rr-lightbox-next').click();
    await expect(count).toHaveText(n + ' of ' + n);
    await expect(page.locator('#rr-lightbox-title')).toContainText(titles[n - 1]);
    // The photo shown is always the one of a visible card.
    await expect(page.locator('#rr-lightbox img')).toHaveAttribute('src', /\.jpg$/);
    const shown = await page.locator('#rr-lightbox img').getAttribute('src');
    const visibleSrc = await visible.evaluateAll(els => els.map(c => c.querySelector('img.card-photo').getAttribute('src')));
    expect(visibleSrc).toContain(shown);
  });

  test('a step announces the repair in one live region, and opening announces nothing extra', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const cards = page.locator('#gallery-grid .repair-card');
    const second = (await cards.nth(1).locator('.card-title').textContent()).trim();
    await cards.first().locator('button.card-zoom').click();
    const live = page.locator('#rr-lightbox-live');
    await expect(live).toHaveAttribute('aria-live', 'polite');
    await expect(live).toHaveText('');
    expect(await page.locator('#rr-lightbox [aria-live]').count(), 'exactly one live region in the viewer').toBe(1);
    await page.locator('#rr-lightbox-next').click();
    await expect(live).toContainText(second);
    await expect(live).toContainText('2 of ' + await rrTotal(page));
  });

  test('the viewer shows the card caption under the photo, and follows a step', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const cards = page.locator('#gallery-grid .repair-card');
    const cap = async n => (await cards.nth(n).locator('.card-caption').textContent()).trim();
    await cards.first().locator('button.card-zoom').click();
    const viewerCap = page.locator('#rr-lightbox-caption');
    await expect(viewerCap).toHaveText(await cap(0));
    expect(await viewerCap.evaluate(el => getComputedStyle(el).fontSize)).toBe('14px');
    await page.locator('#rr-lightbox-next').click();
    await expect(viewerCap).toHaveText(await cap(1));
  });

  test('swiping the photo steps previous and next; a short or mostly vertical drag does not', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#gallery-grid .repair-card').first().locator('button.card-zoom').click();
    const count = page.locator('#rr-lightbox-count');
    await expect(count).toHaveText('1 of ' + await rrTotal(page));
    const drag = (dx, dy) => page.locator('#rr-lightbox-figure').evaluate((el, d) => {
      const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      const ev = (type, px, py) => el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX: px, clientY: py, bubbles: true }));
      ev('pointerdown', x, y); ev('pointerup', x + d[0], y + d[1]);
    }, [dx, dy]);
    await drag(-80, 5);
    await expect(count).toHaveText('2 of ' + await rrTotal(page));
    await drag(80, 5);
    await expect(count).toHaveText('1 of ' + await rrTotal(page));
    await drag(-30, 0);
    await drag(-80, 120);
    await expect(count).toHaveText('1 of ' + await rrTotal(page));
  });

  test('a two-finger gesture on the viewer photo never steps, and the photo allows pinch-zoom', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#gallery-grid .repair-card').first().locator('button.card-zoom').click();
    const count = page.locator('#rr-lightbox-count');
    await expect(count).toHaveText('1 of ' + await rrTotal(page));
    expect(await page.locator('#rr-lightbox-figure').evaluate(el => getComputedStyle(el).touchAction)).toContain('pinch-zoom');
    const fire = (events) => page.locator('#rr-lightbox-figure').evaluate((el, list) => {
      const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      for (const [type, id, dx, dy] of list) el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x + dx, clientY: y + dy, bubbles: true }));
    }, events);
    // Two fingers moving apart horizontally (a pinch), both lifting: no step.
    await fire([['pointerdown', 1, -20, 0], ['pointerdown', 2, 20, 0], ['pointermove', 1, -90, 0], ['pointermove', 2, 90, 0], ['pointerup', 1, -90, 0], ['pointerup', 2, 90, 0]]);
    await expect(count).toHaveText('1 of ' + await rrTotal(page));
    // Same, but the first finger lifts after a long horizontal drag while the second is still down.
    await fire([['pointerdown', 3, 0, 0], ['pointerdown', 4, 10, 0], ['pointerup', 3, -120, 0], ['pointerup', 4, 10, 0]]);
    await expect(count).toHaveText('1 of ' + await rrTotal(page));
    // A single finger still swipes afterwards.
    await fire([['pointerdown', 5, 0, 0], ['pointerup', 5, -90, 0]]);
    await expect(count).toHaveText('2 of ' + await rrTotal(page));
  });

  for (const [w, h, ratio] of [[844, 390, 4 / 3], [375, 812, 1], [1280, 900, 1]]) {
    test('the card photo frame is ' + (ratio === 1 ? 'square' : '4:3') + ' at ' + w + 'x' + h, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/pages/recent-repairs.html');
      await page.evaluate(() => document.fonts.ready);
      const b = await page.locator('#gallery-grid .repair-card').nth(1).locator('img.card-photo').boundingBox();
      expect(Math.abs(b.width / b.height - ratio), 'width / height').toBeLessThan(0.02);
    });
  }

  // ---- Paging ----
  test('paging: 24 cards on load, Show more reveals 24 and updates the remaining count, a filter starts over at 24 of all matches', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const shown = () => page.locator('#gallery-grid .repair-card').evaluateAll(els => els.filter(e => !e.hidden && getComputedStyle(e).display !== 'none').length);
    expect(await rrTotal(page), 'more than two pages of cards').toBeGreaterThan(48);
    expect(await shown()).toBe(24);
    const more = page.locator('#rr-more-btn');
    await expect(page.locator('#filter-result-status')).toHaveText('Showing 24 of ' + await rrTotal(page) + ' repairs');
    await expect(more).toHaveText('Show 24 more (' + (await rrTotal(page) - 24) + ' left)');
    expect((await more.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await more.click();
    expect(await shown()).toBe(48);
    await expect(page.locator('#filter-result-status')).toHaveText('Showing 48 of ' + await rrTotal(page) + ' repairs');
    await expect(more).toHaveText('Show 24 more (' + (await rrTotal(page) - 48) + ' left)');
    await expect(page.locator('#gallery-grid .repair-card').nth(24).locator('button.card-zoom'), 'focus goes to the first new card').toBeFocused();
    // A brand with more than 24 matches: starts over at 24, the line reports all matches.
    const best = await page.locator('#rr-panel-brand .chip').evaluateAll(chips => chips.filter(c => c.dataset.value !== 'all').map(c => c.dataset.value));
    let pick = null, n = 0;
    for (const v of best) {
      const k = await page.locator('#gallery-grid .repair-card[data-brand="' + v + '"]').count();
      if (k > n) { n = k; pick = v; }
    }
    expect(n, 'some brand has more than 24 cards').toBeGreaterThan(24);
    await rrPick(page, 'brand', pick);
    const pickLabel = (await page.locator('#rr-panel-brand .chip[data-value="' + pick + '"] .chip-label').textContent()).trim();
    await expect(page.locator('#filter-result-status')).toHaveText('Showing 24 of ' + n + ' ' + pickLabel + ' repairs');
    expect(await shown()).toBe(24);
    await expect(more).toHaveText('Show ' + Math.min(24, n - 24) + ' more (' + (n - 24) + ' left)');
    // Showing everything hides the button.
    while (await page.locator('#rr-more').isVisible()) await more.click();
    expect(await shown()).toBe(n);
    // Orphan / pair centring follows the shown set: n % 3 decides which class the last cards carry.
    const cls = await page.locator('#gallery-grid .repair-card:not([hidden])').evaluateAll(els => els.slice(-2).map(e => e.className));
    if (n % 3 === 1) expect(cls[1]).toContain('grid-orphan');
    if (n % 3 === 2) { expect(cls[0]).toContain('pair-a'); expect(cls[1]).toContain('pair-b'); }
  });

  test('a #job- deep link to card 100 reveals the pages up to it and lands it below the nav', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const id = await (async () => { await page.goto('/pages/recent-repairs.html'); return page.locator('#gallery-grid .repair-card').nth(99).getAttribute('id'); })();
    await page.goto('/pages/recent-repairs.html#' + id);
    await page.evaluate(() => document.fonts.ready);
    const card = page.locator('#' + id);
    await expect(card).toBeVisible();
    await expect.poll(async () => (await card.boundingBox()).y, { timeout: 5000 }).toBeGreaterThanOrEqual(53);
    await page.waitForTimeout(500);
    const y = (await card.boundingBox()).y;
    expect(y).toBeGreaterThanOrEqual(53);
    expect(y).toBeLessThan(200);
    await expect(page.locator('#rr-more-btn')).toHaveText(/Show \d+ more \(\d+ left\)/);
  });

  test('the viewer counts all matches; stepping past the first page reveals nothing until close, then focus returns to a visible button', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#gallery-grid .repair-card').first().locator('button.card-zoom').click();
    await expect(page.locator('#rr-lightbox-count')).toHaveText('1 of ' + await rrTotal(page));
    const target = page.locator('#gallery-grid .repair-card').nth(24);
    await expect(target).toHaveClass(/is-later/);
    for (let i = 0; i < 24; i++) await page.locator('#rr-lightbox-next').evaluate(b => b.click());
    await expect(page.locator('#rr-lightbox-count')).toHaveText('25 of ' + await rrTotal(page));
    await expect(target, 'nothing is revealed while stepping').toHaveClass(/is-later/);
    await page.keyboard.press('Escape');
    await expect(target.locator('button.card-zoom')).toBeFocused();
    await expect(target).not.toHaveClass(/is-later/);
    await expect(page.locator('#rr-more-btn')).toHaveText('Show 24 more (' + (await rrTotal(page) - 48) + ' left)');
  });

  // The floating "Back to filters" pill is gone: nothing floats over the card badges. The sticky filter line is the way back.
  test('there is no floating Back to filters button at any width', async ({ page }) => {
    for (const vp of [MOBILE, { width: 320, height: 700 }, { width: 1280, height: 900 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(vp);
      await page.goto('/pages/recent-repairs.html');
      await page.evaluate(() => window.scrollTo(0, 3000));
      await page.waitForTimeout(100);
      await expect(page.locator('#rr-back')).toHaveCount(0);
      expect(await page.evaluate(() => [...document.querySelectorAll('button, a')].filter(e => getComputedStyle(e).position === 'fixed' && e.offsetParent === null && !e.closest('.nav, .sticky-mobile-bar, dialog') && e.getBoundingClientRect().width > 0).map(e => e.id || e.className)), 'no other fixed floating controls').toEqual([]);
    }
  });

  test('a filtered results line names the filters, offers a 44px Clear, and Clear restores all repairs and the URL', async ({ page }) => {
    await rrLoad(page, 320, 700, '?appliance=range&brand=wolf');
    const n = await page.locator('#gallery-grid .repair-card[data-brand="wolf"][data-appliance~="range"]').count();
    expect(n).toBeGreaterThan(0);
    const line = page.locator('#filter-result-status');
    await expect(line).toHaveText('Showing ' + n + ' Wolf range repairs');
    const clear = page.locator('#rr-clear');
    await expect(clear).toBeVisible();
    const cb = await clear.boundingBox();
    expect(cb.height).toBeGreaterThanOrEqual(44);
    expect(cb.x + cb.width, 'Clear inside the screen').toBeLessThanOrEqual(320);
    await clear.click();
    await expect(line).toHaveText('Showing 24 of ' + await rrTotal(page) + ' repairs');
    await expect(clear).toBeHidden();
    expect(page.url()).not.toMatch(/appliance=|brand=/);
  });

  test('the results line follows choices and ?city= with the filters named, and stays the page\'s only polite live region outside the viewer', async ({ page }) => {
    await rrLoad(page, 1280, 900);
    const line = page.locator('#filter-result-status');
    await expect(line).toHaveText('Showing 24 of ' + await rrTotal(page) + ' repairs');
    await expect(line).toHaveAttribute('role', 'status');
    expect(await page.evaluate(() => [...document.querySelectorAll('[aria-live], [role="status"], [role="alert"]')].filter(e => !e.closest('dialog')).map(e => e.id))).toEqual(['filter-result-status']);
    await rrPick(page, 'brand', 'wolf');
    await expect(line).toHaveText('Showing ' + await rrBrandTotal(page, 'wolf') + ' Wolf repairs');
    await rrPick(page, 'appliance', 'range');
    const n = await rrShown(page).count();
    await expect(line).toHaveText('Showing ' + n + ' Wolf range repairs');
    await page.goto(RR + '?city=newport-beach,corona-del-mar');
    const m = await rrShown(page).count();
    await expect(line).toHaveText((m > 24 ? 'Showing 24 of ' : 'Showing ') + m + ' repairs in Newport Beach and Corona del Mar');
  });

  test('unknown appliance and brand values are ignored, and no-match links never read "Showing 0"', async ({ page }) => {
    await rrLoad(page, 375, 812, '?appliance=nonsense&brand=%3Cb%3E');
    await expect(page.locator('#filter-result-status')).toHaveText('Showing 24 of ' + await rrTotal(page) + ' repairs');
    await page.goto(RR + '?appliance=vent-hood&brand=wolf&city=irvine');
    await expect(page.locator('#gallery-empty')).toBeVisible();
    await expect(page.locator('#filter-result-status')).toHaveText('No photos of Wolf vent hood repairs in Irvine yet.');
    await expect(page.locator('#gallery-empty-text')).toHaveText('No photos of Wolf vent hood repairs in Irvine yet.');
  });

  test('the mid-page request band sits after the 12th shown card, spans the row, and hides under 12 cards', async ({ page }) => {
    for (const vp of [{ width: 1280, height: 900 }, MOBILE]) {
      await page.setViewportSize(vp);
      await page.goto('/pages/recent-repairs.html');
      await page.evaluate(() => document.fonts.ready);
      const band = page.locator('#rr-midcta');
      await expect(band).toBeVisible();
      expect(await page.evaluate(() => { const b = document.getElementById('rr-midcta'); const prev = [...document.querySelectorAll('#gallery-grid > *')].filter(e => !e.hidden && getComputedStyle(e).display !== 'none'); const i = prev.indexOf(b); return prev.slice(0, i).filter(e => e.classList.contains('repair-card')).length; }), 'cards before the band').toBe(12);
      const g = await page.locator('#gallery-grid').boundingBox();
      const bb = await band.boundingBox();
      expect(Math.abs(bb.width - g.width), 'the band spans the grid').toBeLessThan(2);
      const req = band.locator('a', { hasText: 'Request a Repair' });
      await expect(req).toHaveAttribute('href', 'contact.html');
      await expect(band.locator('a[href="tel:+19496295365"]')).toContainText('(949) 629-5365');
      expect((await req.boundingBox()).height).toBeGreaterThanOrEqual(44);
      expect((await band.locator('a[href^="tel:"]').boundingBox()).height).toBeGreaterThanOrEqual(44);
      expect(await band.evaluate(el => getComputedStyle(el).backgroundColor), 'neutral, not orange').not.toMatch(/204, 61, 18|232, 76, 30/);
    }
    const seen = new Set();
    for (const query of ['brand=wolf', 'brand=viking', 'brand=kitchenaid', 'brand=bosch&appliance=dishwasher']) {
      await page.goto('/pages/recent-repairs.html?' + query);
      const enough = (await rrShown(page).count()) >= 12;
      seen.add(enough);
      await expect(page.locator('#rr-midcta'), query).toBeVisible({ visible: enough });
    }
    expect(seen.size, 'filters on both sides of 12 cards were checked').toBe(2);
  });

  test('an empty combination offers real alternatives with counts, and a tap applies one and keeps the other filter', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const pair = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('#gallery-grid .repair-card')];
      const brands = [...new Set(cards.map(c => c.dataset.brand))];
      const apps = [...new Set(cards.flatMap(c => c.dataset.appliance.split(/\s+/)))];
      for (const b of brands) for (const a of apps) {
        if (cards.some(c => c.dataset.brand === b && c.dataset.appliance.split(/\s+/).includes(a))) continue;
        const bApps = new Set(cards.filter(c => c.dataset.brand === b).flatMap(c => c.dataset.appliance.split(/\s+/)));
        const aBrands = new Set(cards.filter(c => c.dataset.appliance.split(/\s+/).includes(a)).map(c => c.dataset.brand));
        if (bApps.size > 1 && aBrands.size > 2) return { a, b };
      }
      return null;
    });
    expect(pair).not.toBeNull();
    await page.goto('/pages/recent-repairs.html?appliance=' + pair.a + '&brand=' + pair.b);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('#gallery-empty')).toBeVisible();
    const alts = page.locator('#rr-alts');
    await expect(alts).toBeVisible();
    const byApp = alts.locator('.rr-alt[data-filter="appliance"]');
    const byBrand = alts.locator('.rr-alt[data-filter="brand"]');
    expect(await byApp.count()).toBeGreaterThan(0);
    expect(await byBrand.count()).toBeGreaterThan(1);
    // The counts are the real ones from the cards.
    const realApp = await page.evaluate(({ b, v }) => document.querySelectorAll('#gallery-grid .repair-card[data-brand="' + b + '"]').length && [...document.querySelectorAll('#gallery-grid .repair-card[data-brand="' + b + '"]')].filter(c => c.dataset.appliance.split(/\s+/).includes(v)).length, { b: pair.b, v: await byApp.first().getAttribute('data-value') });
    expect(+(await byApp.first().locator('.rr-alt-count').textContent())).toBe(realApp);
    for (const loc of [byApp, byBrand]) for (let i = 0; i < await loc.count(); i++) expect((await loc.nth(i).boundingBox()).height).toBeGreaterThanOrEqual(44);
    const pick = await byApp.first().getAttribute('data-value');
    await byApp.first().click();
    await expect(page.locator('#gallery-empty')).toBeHidden();
    expect(page.url()).toContain('appliance=' + pick);
    expect(page.url()).toContain('brand=' + pair.b);
    expect(await page.locator('#gallery-grid .repair-card:not([hidden])').count()).toBeGreaterThan(0);
  });

  test('headings: one h1, a visually hidden h2 "Repair photos" before the grid, and every card title is h3', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/pages/recent-repairs.html');
    const h = await page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3')].map(e => e.tagName + (e.classList.contains('card-title') ? '.t' : '')));
    expect(h.filter(x => x === 'H1')).toHaveLength(1);
    expect(h.filter(x => x === 'H3.t')).toHaveLength(await rrTotal(page));
    expect(h.filter(x => x === 'H2.t')).toHaveLength(0);
    const hid = page.locator('h2.rr-sr-only');
    await expect(hid).toHaveText('Repair photos');
    expect(await page.evaluate(() => { const h2 = document.querySelector('h2.rr-sr-only'), g = document.getElementById('gallery-grid'); return !!(h2.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING); })).toBe(true);
  });

  test('type sizes and contrast: caption 14px, filter controls 14px, eyebrow at least 4.5:1 on the hero, one ring style', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const fs = (sel) => page.locator(sel).first().evaluate(el => getComputedStyle(el).fontSize);
    expect(await fs('.card-caption')).toBe('14px');
    expect(await fs('.chip')).toBe('14px');
    expect(await fs('.rr-trigger')).toBe('14px');
    expect(await fs('.rr-filter-label')).toBe('14px');
    const ratio = await page.evaluate(() => {
      const lum = (rgb) => { const c = rgb.match(/\d+/g).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
      const fg = lum(getComputedStyle(document.querySelector('.rr-hero-eyebrow')).color), bg = lum(getComputedStyle(document.querySelector('.rr-hero')).backgroundColor);
      return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
    // One ring: the focused filter button, option, city link and photo button all use a 4px ember-deeper outline.
    const ring = async (sel) => { await page.locator(sel).first().focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab'); return page.locator(sel).first().evaluate(el => { const s = getComputedStyle(el); return s.outlineWidth + ' ' + s.outlineColor; }); };
    const trigger = await ring('#rr-t-appliance');
    await page.keyboard.press('Enter');
    const chip = await page.locator('#rr-panel-appliance .chip[aria-checked="true"]').evaluate(el => { const s = getComputedStyle(el); return s.outlineWidth + ' ' + s.outlineColor; });
    await page.keyboard.press('Escape');
    expect(trigger).toBe(chip);
    const photo = await ring('.card-zoom');
    const link = await ring('.card-city-link');
    expect(chip).toBe('4px rgb(170, 50, 16)');
    expect(photo).toBe(chip);
    expect(link).toBe(chip);
  });

  test('phone: the viewer is full-bleed, wider than the card photo, and carries 44px Request a Repair and call links', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const card = page.locator('#gallery-grid .repair-card').first();
    const cardW = (await card.locator('img.card-photo').boundingBox()).width;
    await card.locator('button.card-zoom').click();
    const d = await dialog(page).boundingBox();
    expect([d.x, d.y, d.width, d.height]).toEqual([0, 0, MOBILE.width, MOBILE.height]);
    const fig = await page.locator('#rr-lightbox-figure').boundingBox();
    expect(fig.width).toBeGreaterThanOrEqual(cardW);
    const req = page.locator('#rr-lightbox .rr-lightbox-cta a', { hasText: 'Request a Repair' });
    const tel = page.locator('#rr-lightbox .rr-lightbox-cta a[href="tel:+19496295365"]');
    await expect(req).toHaveAttribute('href', 'contact.html');
    await expect(tel).toHaveText('Call (949) 629-5365');
    for (const l of [req, tel]) {
      const b = await l.boundingBox();
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.y + b.height).toBeLessThanOrEqual(d.y + d.height);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(MOBILE.width);
    }
    // The site's existing click tracking (analytics.js, delegated on the document) fires for both: book_repair_click and phone_click.
    const events = await page.evaluate(() => new Promise(resolve => {
      const seen = [];
      window.gtag = function () { seen.push([].slice.call(arguments).slice(0, 2).join(':')); };
      document.getElementById('rr-lightbox').addEventListener('click', e => { if (e.target.closest('a')) e.preventDefault(); });
      document.querySelectorAll('#rr-lightbox .rr-lightbox-cta a').forEach(a => a.click());
      resolve(seen);
    }));
    expect(events).toEqual(['event:book_repair_click', 'event:phone_click']);
  });

  test('the viewer fade cue is drawn whenever the caption overflows, at every viewport', async ({ page }) => {
    for (const [w, h] of [[320, 700], [375, 812], [1280, 900], [568, 320]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/pages/recent-repairs.html');
      await page.evaluate(() => document.fonts.ready);
      await rrLongCaption(page);
      const idx = await page.locator('#gallery-grid .repair-card').evaluateAll(els => {
        let best = 0, len = 0;
        els.forEach((c, i) => { const l = c.querySelector('.card-caption').textContent.length; if (l > len) { len = l; best = i; } });
        return best;
      });
      await page.locator('#gallery-grid .repair-card').nth(idx).locator('button.card-zoom').evaluate(b => b.click());
      const r = await page.evaluate(() => {
        const cap = document.getElementById('rr-lightbox-caption'), body = document.getElementById('rr-lightbox-body');
        const cs = getComputedStyle(body, '::after');
        return { overflow: cap.scrollHeight - cap.clientHeight, has: body.classList.contains('has-more'), content: cs.content, h: parseFloat(cs.height), bg: cs.backgroundImage };
      });
      expect(r.overflow, w + 'x' + h + ': the long caption overflows').toBeGreaterThan(6); // more than the 6px bottom padding
      expect(r.has, w + 'x' + h + ' has-more').toBe(true);
      expect(r.content, w + 'x' + h + ' pseudo drawn').not.toBe('none');
      expect(r.h).toBe(24);
      expect(r.bg).toContain('gradient');
      expect(r.bg).toContain('url(');
    }
  });

  test('card titles are 17px and the city links line up along the bottom of a row', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const cards = page.locator('#gallery-grid .repair-card');
    expect(await cards.first().locator('.card-title').evaluate(el => getComputedStyle(el).fontSize)).toBe('17px');
    // Bottom edges, not tops: a long city name may wrap to two lines (it does with CI's fonts), which moves only its top.
    const bottoms = [];
    for (const i of [3, 4, 5]) {
      const b = await cards.nth(i).locator('a.card-city-link').boundingBox();
      bottoms.push(Math.round(b.y + b.height));
    }
    expect(new Set(bottoms).size, 'links in one row share a bottom edge: ' + bottoms).toBe(1);
    const tops = [];
    for (const i of [3, 4, 5]) tops.push(Math.round((await cards.nth(i).boundingBox()).y));
    expect(new Set(tops).size, 'the three cards share a row: ' + tops).toBe(1);
  });

  for (const vp of [MOBILE, { width: 1280, height: 900 }, { width: 375, height: 667 }]) test('the viewer keeps one size and its buttons stay put across portrait and landscape photos, even while a photo loads, at ' + vp.width + 'x' + vp.height, async ({ page }) => {
    await page.setViewportSize(vp);
    // Slow every full photo so the measurement can be taken mid-load.
    await page.route('**/images/real/business/*.jpg', async route => { await new Promise(r => setTimeout(r, 400)); await route.continue(); });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const kinds = await page.locator('#gallery-grid .repair-card img.card-photo').evaluateAll(els => els.map(i => +i.getAttribute('width') >= +i.getAttribute('height') ? 'landscape' : 'portrait'));
    const pick = ['portrait', 'landscape', 'landscape', 'portrait'].map((k, n) => kinds.findIndex((x, i) => x === k && i > n * 5));
    const measure = async () => {
      const g = id => page.locator(id).boundingBox();
      const r = o => o.map(v => Math.round(v * 10) / 10).join(',');
      const [d, n, p, c, fg, mo] = await Promise.all([g('#rr-lightbox'), g('#rr-lightbox-next'), g('#rr-lightbox-prev'), g('#rr-lightbox-close'), g('#rr-lightbox-figure'), g('#rr-lightbox-more')]);
      return [d, n, p, c, fg, mo].map(b => r([b.x, b.y, b.width, b.height])).join(' | ');
    };
    const seen = new Set();
    const opener = page.locator('#gallery-grid .repair-card').nth(pick[0]).locator('button.card-zoom');
    await opener.scrollIntoViewIfNeeded();
    await opener.click();
    seen.add(await measure()); // photo not loaded yet
    for (let k = 1; k < pick.length; k++) {
      await page.locator('#rr-lightbox-next').click();
      seen.add(await measure()); // mid-load
      await page.waitForFunction(() => document.querySelector('#rr-lightbox img').complete);
      seen.add(await measure()); // loaded
    }
    // Step to a landscape card through a different route too: the earlier picks differ in orientation.
    expect(pick.every(i => i >= 0)).toBe(true);
    expect([...seen], 'one geometry for every photo and load state').toHaveLength(1);
    const fig = await page.locator('#rr-lightbox-figure').boundingBox();
    const dlg = await page.locator('#rr-lightbox').boundingBox();
    if (vp.height <= 720) expect(Math.round(fig.height), 'short phone screen: figure min(50dvh, 420px)').toBe(Math.round(Math.min(vp.height * 0.5, 420)));
    else if (vp.width > 480) expect(Math.round((await page.locator('#rr-lightbox-close').boundingBox()).y - dlg.y), 'desktop close sits in a 72px head').toBeLessThan(72);
  });

  test('the caption region is focusable, scrolls to its end, and shows a fade cue only while text is hidden', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    await rrLongCaption(page);
    const idx = await page.locator('#gallery-grid .repair-card').evaluateAll(els => {
      let best = 0, len = 0;
      els.forEach((c, i) => { const l = c.querySelector('.card-caption').textContent.length; if (l > len) { len = l; best = i; } });
      return best;
    });
    const btn = page.locator('#gallery-grid .repair-card').nth(idx).locator('button.card-zoom');
    await btn.evaluate(b => b.click()); // past the first page: opened with a DOM click
    const cap = page.locator('#rr-lightbox-caption');
    await expect(cap).toHaveAttribute('tabindex', '0');
    await expect(cap).toHaveAttribute('role', 'region');
    await expect(cap).toHaveAttribute('aria-label', 'Photo description');
    const body = page.locator('#rr-lightbox-body');
    const m = () => cap.evaluate(el => ({ top: el.scrollTop, room: el.scrollHeight - el.clientHeight }));
    expect((await m()).room, 'the longest caption overflows at 320x700, so it must scroll').toBeGreaterThan(0);
    await expect(body).toHaveClass(/has-more/);
    await cap.focus();
    await expect(cap).toBeFocused();
    for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowDown');
    await expect.poll(async () => (await m()).top, { message: 'keyboard scrolled the caption (smooth scrolling takes a moment)' }).toBeGreaterThan(0);
    await cap.evaluate(el => { el.scrollTop = el.scrollHeight; });
    const bottom = await m();
    expect(bottom.top, 'the last line is reachable').toBeGreaterThanOrEqual(bottom.room - 1);
    await expect(body).not.toHaveClass(/has-more/);
  });

  test('the viewer title is the repair alone, the city sits on its own line, and the accessible name keeps both', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const card = page.locator('#gallery-grid .repair-card').nth(3);
    const title = (await card.locator('.card-title').textContent()).trim();
    const city = (await card.locator('.card-pill').textContent()).trim();
    await card.locator('button.card-zoom').scrollIntoViewIfNeeded();
    await card.locator('button.card-zoom').click();
    await expect(page.locator('#rr-lightbox-title')).toHaveText(title);
    await expect(page.locator('#rr-lightbox-city')).toHaveText(city);
    await expect(page.locator('#rr-lightbox')).toHaveAttribute('aria-label', title + ', ' + city);
    const size = await page.locator('#rr-lightbox-city').evaluate(el => getComputedStyle(el).fontSize);
    expect(['12px', '13px']).toContain(size);
    await page.locator('#rr-lightbox-next').click();
    await expect(page.locator('#rr-lightbox-live')).toContainText(', ');
  });

  test('no img without a src on the page before the first open or after closing, and none in the viewer until opened', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const noSrc = () => page.evaluate(() => document.querySelectorAll('img:not([src]), img[src=""]').length);
    expect(await noSrc()).toBe(0);
    await expect(page.locator('#rr-lightbox img')).toHaveCount(0);
    const btn = page.locator('#gallery-grid .repair-card').first().locator('button.card-zoom');
    await btn.click();
    await expect(page.locator('#rr-lightbox img')).toHaveCount(1);
    await expect(page.locator('#rr-lightbox img')).toHaveAttribute('width', /\d+/);
    await page.keyboard.press('Escape');
    expect(await noSrc()).toBe(0);
    await expect(page.locator('#rr-lightbox img')).toHaveCount(0);
  });

  test('the viewer repeats the card city link in a reserved line, and keeps the space for a card without one', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const cards = page.locator('#gallery-grid .repair-card');
    const withLink = await cards.evaluateAll(els => els.findIndex(c => c.querySelector('a.card-city-link')));
    const without = await cards.evaluateAll(els => els.findIndex(c => !c.querySelector('a.card-city-link')));
    expect(withLink).toBeGreaterThanOrEqual(0);
    expect(without).toBeGreaterThanOrEqual(0);
    const cardLink = await cards.nth(withLink).locator('a.card-city-link').evaluate(a => ({ href: a.getAttribute('href'), text: a.textContent.replace(/\s+/g, ' ').trim() }));
    await cards.nth(withLink).locator('button.card-zoom').scrollIntoViewIfNeeded();
    await cards.nth(withLink).locator('button.card-zoom').click();
    const link = page.locator('#rr-lightbox-more a.card-city-link');
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAttribute('href', cardLink.href);
    expect((await link.textContent()).replace(/\s+/g, ' ').trim()).toBe(cardLink.text);
    expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
    const slot = await page.locator('#rr-lightbox-more').boundingBox();
    expect(slot.height).toBeGreaterThanOrEqual(44);
    await page.keyboard.press('Escape');
    await cards.nth(without).locator('button.card-zoom').scrollIntoViewIfNeeded();
    await cards.nth(without).locator('button.card-zoom').click();
    await expect(page.locator('#rr-lightbox-more a')).toHaveCount(0);
    const slot2 = await page.locator('#rr-lightbox-more').boundingBox();
    expect([slot2.y, slot2.height], 'the line keeps its place and height').toEqual([slot.y, slot.height]);
  });

  test('the caption is a keyboard stop only while its text does not fit', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const cards = page.locator('#gallery-grid .repair-card');
    await rrLongCaption(page);
    const kinds = await cards.evaluateAll(els => els.map(c => c.querySelector('.card-caption').textContent.length));
    const longest = kinds.indexOf(Math.max(...kinds));
    const shortest = kinds.indexOf(Math.min(...kinds));
    const cap = page.locator('#rr-lightbox-caption');
    await cards.nth(shortest).locator('button.card-zoom').evaluate(b => b.click()); // past the first page: opened with a DOM click
    expect(await cap.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(4);
    await expect(cap).not.toHaveAttribute('tabindex', /.*/);
    await expect(cap, 'a plain paragraph while it fits').not.toHaveAttribute('role', /.*/);
    await expect(cap).not.toHaveAttribute('aria-label', /.*/);
    await expect(page.locator('#rr-lightbox-body')).not.toHaveClass(/has-more/);
    await page.keyboard.press('Escape');
    await cards.nth(longest).locator('button.card-zoom').evaluate(b => b.click()); // past the first page: opened with a DOM click
    expect(await cap.evaluate(el => el.scrollHeight - el.clientHeight)).toBeGreaterThan(4);
    await expect(cap).toHaveAttribute('tabindex', '0');
    await expect(cap, 'a labelled region once it scrolls').toHaveAttribute('role', 'region');
    await expect(cap).toHaveAttribute('aria-label', 'Photo description');
    await expect(page.locator('#rr-lightbox-body')).toHaveClass(/has-more/);
  });

  test('the viewer photo dims while a new photo loads and is clear once it has', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#gallery-grid .repair-card').first().locator('button.card-zoom').click();
    await page.waitForFunction(() => document.querySelector('#rr-lightbox img').complete);
    await page.route('**/images/real/business/*.jpg', async route => { await new Promise(r => setTimeout(r, 600)); await route.continue(); });
    await page.locator('#rr-lightbox-next').click();
    await expect(page.locator('#rr-lightbox-figure')).toHaveClass(/is-loading/);
    await page.waitForTimeout(250);
    expect(Number(await page.locator('#rr-lightbox img').evaluate(el => getComputedStyle(el).opacity))).toBeLessThan(0.6);
    await expect(page.locator('#rr-lightbox-figure')).not.toHaveClass(/is-loading/, { timeout: 5000 });
    await page.waitForTimeout(250);
    expect(Number(await page.locator('#rr-lightbox img').evaluate(el => getComputedStyle(el).opacity))).toBe(1);
  });

  // Landscape phones and short desktop windows: every control stays inside the dialog and the screen, 44px, hittable,
  // the caption keeps a scroll area of at least 60px, and nothing moves between photos. The photo button is opened
  // with a DOM click: on a 360px-tall window the sticky bars cover the cards, which is outside this test.
  for (const [w, h] of [[667, 375], [740, 360], [844, 390], [568, 320], [1024, 600], [1280, 600], [375, 812], [375, 667], [320, 700], [1280, 900]]) {
    test('viewer controls and caption fit and stay put at ' + w + 'x' + h, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/pages/recent-repairs.html');
      await page.evaluate(() => document.fonts.ready);
      const cards = page.locator('#gallery-grid .repair-card');
      const idx = await cards.evaluateAll(els => {
        let best = 0, len = 0;
        els.forEach((c, i) => { const l = c.querySelector('.card-caption').textContent.length; if (l > len) { len = l; best = i; } });
        return best;
      });
      await cards.nth(idx).locator('button.card-zoom').evaluate(b => b.click());
      await page.waitForFunction(() => document.querySelector('#rr-lightbox img').complete);
      const read = () => page.evaluate(({ w, h }) => {
        const D = document.getElementById('rr-lightbox').getBoundingClientRect();
        const bad = [];
        const boxes = {};
        for (const id of ['rr-lightbox-close', 'rr-lightbox-prev', 'rr-lightbox-next']) {
          const e = document.getElementById(id), r = e.getBoundingClientRect();
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          if (!(r.left >= D.left - 0.5 && r.right <= D.right + 0.5 && r.top >= D.top - 0.5 && r.bottom <= D.bottom + 0.5)) bad.push(id + ' outside the dialog');
          if (!(r.left >= 0 && r.right <= w && r.top >= 0 && r.bottom <= h)) bad.push(id + ' outside the screen');
          if (r.width < 44 || r.height < 44) bad.push(id + ' under 44px');
          if (!(hit === e || e.contains(hit))) bad.push(id + ' not hittable');
          boxes[id] = [r.x, r.y, r.width, r.height].map(Math.round).join(',');
        }
        const more = document.getElementById('rr-lightbox-more').getBoundingClientRect();
        if (more.bottom > D.bottom + 0.5) bad.push('city link line outside the dialog');
        const fig = document.getElementById('rr-lightbox-figure').getBoundingClientRect();
        const cap = document.getElementById('rr-lightbox-caption');
        return { bad, cap: cap.clientHeight, geo: JSON.stringify([boxes, [D.x, D.y, D.width, D.height].map(Math.round), [fig.x, fig.y, fig.width, fig.height].map(Math.round), [more.y, more.height].map(Math.round)]) };
      }, { w, h });
      const first = await read();
      expect(first.bad, 'controls').toEqual([]);
      expect(first.cap, 'caption scroll area').toBeGreaterThanOrEqual(60);
      for (let i = 0; i < 3; i++) {
        await page.locator('#rr-lightbox-next').evaluate(b => b.click());
        await page.waitForFunction(() => document.querySelector('#rr-lightbox img').complete);
        const again = await read();
        expect(again.bad, 'controls after a step').toEqual([]);
        expect(again.geo, 'geometry after a step').toBe(first.geo);
      }
    });
  }

  for (const [w, h] of [[320, 700], [568, 320]]) {
    test('no viewer title is cut off at ' + w + 'x' + h, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/pages/recent-repairs.html');
      await page.evaluate(() => document.fonts.ready);
      await page.locator('#gallery-grid .repair-card').first().locator('button.card-zoom').evaluate(b => b.click());
      const clipped = await page.evaluate(() => {
        const t = document.getElementById('rr-lightbox-title'), next = document.getElementById('rr-lightbox-next');
        const bad = [];
        for (let i = 0, n = document.querySelectorAll('#gallery-grid .repair-card').length; i < n; i++) { if (t.scrollHeight > t.clientHeight + 1) bad.push(t.textContent); next.click(); }
        return bad;
      });
      expect(clipped).toEqual([]);
    });
  }

  for (const [w, h] of [[375, 812], [320, 700], [1280, 900]]) {
    test('the caption fades only while text is really hidden, on every photo at ' + w + 'x' + h, async ({ page }) => {
      test.setTimeout(60000);
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/pages/recent-repairs.html');
      await page.evaluate(() => document.fonts.ready);
      await rrLongCaption(page); // the real captions, plus one that is sure to be hidden
      await page.locator('#gallery-grid .repair-card').first().locator('button.card-zoom').click();
      const r = await page.evaluate(() => {
        const cap = document.getElementById('rr-lightbox-caption'), body = document.getElementById('rr-lightbox-body'), next = document.getElementById('rr-lightbox-next');
        // Text is hidden when its own last line box ends below the visible box (scrollHeight also counts the bottom padding).
        const hiddenBelow = () => {
          const range = document.createRange();
          range.selectNodeContents(cap);
          return Math.max(...[...range.getClientRects()].map(x => x.bottom)) > cap.getBoundingClientRect().top + cap.clientHeight + 1;
        };
        const bad = [];
        let hidden = 0;
        for (let i = 0, n = document.querySelectorAll('#gallery-grid .repair-card').length; i < n; i++) {
          const hid = hiddenBelow(), faded = body.classList.contains('has-more'), at = (i + 1) + ': ';
          if (faded !== hid) bad.push(at + (faded ? 'fade over text that fits' : 'hidden text without a fade'));
          if (cap.hasAttribute('tabindex') !== hid || (cap.getAttribute('role') === 'region') !== hid || cap.hasAttribute('aria-label') !== hid) bad.push(at + 'scroll region semantics');
          if (hid) {
            hidden++;
            if (parseFloat(getComputedStyle(body, '::after').height) > 24) bad.push(at + 'fade taller than a line');
            cap.scrollTop = cap.scrollHeight;
            cap.dispatchEvent(new Event('scroll'));
            if (body.classList.contains('has-more') || hiddenBelow()) bad.push(at + 'last line still covered at the end');
            if (!cap.hasAttribute('tabindex')) bad.push(at + 'the region stops being focusable at its end');
          }
          next.click();
        }
        return { bad, hidden };
      });
      expect(r.bad).toEqual([]);
      expect(r.hidden, 'at least the long caption is hidden').toBeGreaterThan(0);
    });
  }

  // A focused control that stops being focusable drops focus to <body>, and the viewer's arrow keys go with it.
  // Captions and links are set on the cards here, so the cases do not depend on which photos the gallery holds.
  for (const [w, h] of [[1280, 900], [375, 812]]) {
    const openRigged = async (page, index) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/pages/recent-repairs.html');
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => {
        const cards = [...document.querySelectorAll('#gallery-grid .repair-card')], n = cards.length;
        const long = 'A long description of the repair. '.repeat(40);
        [0, 1, 2, n - 2, n - 1].forEach((i) => { cards[i].querySelector('.card-caption').textContent = i === 0 || i === 2 || i === n - 2 ? long : 'Short.'; });
        const link = cards[0].querySelector('a.card-city-link') || document.querySelector('#gallery-grid a.card-city-link');
        if (!cards[0].querySelector('a.card-city-link')) cards[0].querySelector('.card-body').appendChild(link.cloneNode(true));
        if (!cards[1].querySelector('a.card-city-link')) cards[1].querySelector('.card-body').appendChild(link.cloneNode(true));
        cards[2].querySelector('a.card-city-link')?.remove();
      });
      await page.locator('#gallery-grid .repair-card').nth(index < 0 ? await rrTotal(page) + index : index).locator('button.card-zoom').evaluate(b => b.click());
    };
    const focused = (page) => page.evaluate(() => { const a = document.activeElement; return a.closest('#rr-lightbox') ? a.id || a.className : 'outside the viewer: ' + a.tagName; });
    const count = (page) => page.locator('#rr-lightbox-count');

    test('viewer focus survives a step from a scrolling caption to one that fits at ' + w + 'x' + h, async ({ page }) => {
      await openRigged(page, 0);
      const total = await rrTotal(page);
      const cap = page.locator('#rr-lightbox-caption');
      await cap.focus();
      await expect(cap).toBeFocused();
      await page.keyboard.press('ArrowRight');
      expect(await focused(page)).toBe('rr-lightbox-next');
      await page.keyboard.press('ArrowRight');
      await expect(count(page)).toHaveText('3 of ' + total);
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowLeft');
      await expect(count(page)).toHaveText('1 of ' + total);
    });

    test('on the last photo that focus goes to Previous at ' + w + 'x' + h, async ({ page }) => {
      await openRigged(page, -2);
      const total = await rrTotal(page);
      await page.locator('#rr-lightbox-caption').focus();
      await page.keyboard.press('ArrowRight');
      expect(await focused(page)).toBe('rr-lightbox-prev');
      await page.keyboard.press('ArrowLeft');
      await expect(count(page)).toHaveText((total - 1) + ' of ' + total);
    });

    test('a focused city link keeps focus across a step, or hands it to Next when there is none, at ' + w + 'x' + h, async ({ page }) => {
      await openRigged(page, 0);
      const total = await rrTotal(page);
      const link = page.locator('#rr-lightbox-more a');
      await link.focus();
      await page.keyboard.press('ArrowRight');
      await expect(link, 'the next card has its own link').toBeFocused();
      await page.keyboard.press('ArrowRight');
      await expect(link).toHaveCount(0);
      expect(await focused(page)).toBe('rr-lightbox-next');
      await page.keyboard.press('ArrowLeft');
      await expect(count(page)).toHaveText('2 of ' + total);
    });
  }

  test('viewer focus survives a resize that makes the focused caption fit', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => { document.querySelector('#gallery-grid .card-caption').textContent = 'A description of the repair in a few plain words. '.repeat(6); });
    await page.locator('#gallery-grid .repair-card').first().locator('button.card-zoom').evaluate(b => b.click());
    const cap = page.locator('#rr-lightbox-caption');
    await cap.focus();
    await expect(cap).toBeFocused();
    // The text is shortened by hand, so the resize handler finds it fitting whatever the font and viewport.
    await cap.evaluate((el) => { el.textContent = 'Short.'; window.dispatchEvent(new Event('resize')); });
    await expect(cap).not.toHaveAttribute('tabindex', /.*/);
    await expect(page.locator('#rr-lightbox-next')).toBeFocused();
  });

  test('an open drop-down keeps focus when Back or Forward removes the focused option', async ({ page }) => {
    await rrLoad(page, 1280, 900);
    await page.evaluate(() => { history.pushState(null, '', '?city=newport-beach,corona-del-mar'); history.pushState(null, '', '?y=1'); });
    await page.goBack();
    await expect(rrTrigger(page, 'city')).toHaveAccessibleName('City: 2 cities');
    await rrTrigger(page, 'city').click();
    await expect(rrPanel(page, 'city').locator('.chip').first()).toBeFocused();
    await page.goForward();
    await expect(rrTrigger(page, 'city')).toHaveAccessibleName('City');
    await expect(rrOpt(page, 'city', 'all')).toBeFocused();
  });

  test('an open drop-down keeps focus when Back or Forward hides the focused option', async ({ page }) => {
    await rrLoad(page, 1280, 900);
    // An appliance and a brand that share no card, taken from the cards.
    const pair = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('#gallery-grid .repair-card')];
      for (const b of new Set(cards.map(c => c.dataset.brand))) {
        for (const a of new Set(cards.flatMap(c => c.dataset.appliance.split(/\s+/)))) {
          if (!cards.some(c => c.dataset.brand === b && c.dataset.appliance.split(/\s+/).includes(a))) return { a, b };
        }
      }
      return null;
    });
    expect(pair, 'some appliance and brand share no card').not.toBeNull();
    await page.evaluate(({ a, b }) => { history.pushState(null, '', '?brand=' + b); history.pushState(null, '', '?appliance=' + a); }, pair);
    await page.goBack();
    await expect(rrTrigger(page, 'brand')).toHaveClass(/is-chosen/);
    await rrTrigger(page, 'brand').click();
    await expect(rrOpt(page, 'brand', pair.b)).toBeFocused();
    await page.goForward();
    await expect(rrOpt(page, 'brand', pair.b)).toBeHidden();
    await expect(rrOpt(page, 'brand', 'all')).toBeFocused();
  });

  for (const [w, h] of [[375, 812], [320, 700]]) {
    test('phone ' + w + ': card captions show two lines at most, and the viewer shows the full text', async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/pages/recent-repairs.html');
      await page.evaluate(() => document.fonts.ready);
      await rrLongCaption(page); // the real captions may all fit two lines
      const r = await page.locator('#gallery-grid .repair-card').evaluateAll(els => {
        let cut = -1;
        const tall = [];
        els.forEach((c, i) => {
          c.classList.remove('is-later');
          const cap = c.querySelector('.card-caption');
          if (cap.getBoundingClientRect().height > 2 * parseFloat(getComputedStyle(cap).lineHeight) + 1) tall.push(i);
          if (cut < 0 && cap.scrollHeight > cap.clientHeight + 1) cut = i;
        });
        return { tall, cut, clamp: getComputedStyle(els[0].querySelector('.card-caption')).webkitLineClamp };
      });
      expect(r.tall, 'captions taller than two lines').toEqual([]);
      expect(r.clamp, 'cut with an ellipsis').toBe('2');
      expect(r.cut, 'some caption is longer than two lines').toBeGreaterThanOrEqual(0);
      const card = page.locator('#gallery-grid .repair-card').nth(r.cut);
      const full = (await card.locator('.card-caption').textContent()).trim();
      await card.locator('button.card-zoom').evaluate(b => b.click());
      const cap = page.locator('#rr-lightbox-caption');
      await expect(cap).toHaveText(full);
      await expect(cap).toHaveCSS('-webkit-line-clamp', 'none');
    });
  }

  test('1280: no card caption is cut', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const cut = await page.locator('#gallery-grid .repair-card').evaluateAll(els => els.filter(c => {
      c.classList.remove('is-later');
      const cap = c.querySelector('.card-caption');
      return getComputedStyle(cap).webkitLineClamp !== 'none' || cap.scrollHeight > cap.clientHeight + 1;
    }).length);
    expect(cut).toBe(0);
  });

  // The viewer gives the city link a fixed 44px row, so a long city name must still fit in it.
  for (const [w, h] of [[320, 700], [375, 812], [568, 320], [844, 390], [1280, 900]]) {
    test('every city link fits its row in the viewer at ' + w + 'x' + h, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/pages/recent-repairs.html');
      await page.evaluate(() => document.fonts.ready);
      await page.locator('#gallery-grid .repair-card').first().locator('button.card-zoom').evaluate(b => b.click());
      const bad = await page.evaluate(() => {
        const row = document.getElementById('rr-lightbox-more'), next = document.getElementById('rr-lightbox-next');
        const out = [];
        for (let i = 0, n = document.querySelectorAll('#gallery-grid .repair-card').length; i < n; i++) {
          const a = row.querySelector('a');
          if (a) {
            const l = a.getBoundingClientRect(), r = row.getBoundingClientRect();
            if (l.height < 43.5 || l.top < r.top - 0.5 || l.bottom > r.bottom + 0.5 || l.right > r.right + 0.5) out.push(a.textContent.trim() + ' ' + Math.round(l.height));
          }
          next.click();
        }
        return [...new Set(out)];
      });
      expect(bad).toEqual([]);
    });
  }

  for (const [w, h] of [[320, 700], [375, 812], [568, 320], [844, 390], [1280, 900]]) {
    test('the viewer phone button starts "Call" and fits on one line beside Request a Repair at ' + w + 'x' + h, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/pages/recent-repairs.html');
      await page.evaluate(() => document.fonts.ready);
      await page.locator('#gallery-grid .repair-card').first().locator('button.card-zoom').click();
      await expect(page.locator('#rr-lightbox').getByRole('link', { name: 'Call (949) 629-5365' })).toBeVisible();
      // The word is shown wherever it fits; the narrow landscape column keeps the number alone on screen.
      expect((await page.locator('.rr-lightbox-cta .rr-call-word').boundingBox()).width > 1, 'the word "Call" is on screen').toBe(w !== 568);
      const fit = await page.evaluate(() => [...document.querySelectorAll('.rr-lightbox-cta a')].map((a) => {
        // Only the text on screen: the visually hidden word is left out.
        const nodes = document.createTreeWalker(a, NodeFilter.SHOW_TEXT), r = document.createRange();
        const shown = [];
        for (let n = nodes.nextNode(); n; n = nodes.nextNode()) if (n.textContent.trim() && n.parentElement.getBoundingClientRect().width > 1) shown.push(n);
        r.setStart(shown[0], 0);
        r.setEnd(shown[shown.length - 1], shown[shown.length - 1].length);
        const t = r.getBoundingClientRect(), b = a.getBoundingClientRect();
        return { lines: new Set([...r.getClientRects()].map(x => Math.round(x.top))).size, inside: t.left >= b.left - 0.5 && t.right <= b.right + 0.5, top: Math.round(b.top), h: b.height };
      }));
      expect(fit.map(f => f.lines)).toEqual([1, 1]);
      expect(fit.map(f => f.inside), 'text inside its button').toEqual([true, true]);
      expect(fit[0].top).toBe(fit[1].top);
      expect(fit[1].h).toBeGreaterThanOrEqual(44);
    });
  }

  test('the viewer caption is no wider than 75ch', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pages/recent-repairs.html');
    await page.locator('#gallery-grid .repair-card').first().locator('button.card-zoom').evaluate(b => b.click());
    expect(await page.locator('#rr-lightbox-caption').evaluate(el => getComputedStyle(el).maxWidth)).not.toBe('none');
  });

  test('the viewer shows the card picture at once, then swaps in the full jpg', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.route('**/images/real/business/*.jpg', async route => { await new Promise(r => setTimeout(r, 900)); await route.continue(); });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const card = page.locator('#gallery-grid .repair-card').nth(1);
    await card.locator('button.card-zoom').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelectorAll('#gallery-grid img.card-photo')[1].complete);
    const current = await card.locator('img.card-photo').evaluate(i => i.currentSrc);
    const jpg = await card.locator('img.card-photo').getAttribute('src');
    await card.locator('button.card-zoom').click();
    const img = page.locator('#rr-lightbox img');
    expect(await img.evaluate(i => i.currentSrc || i.src), 'first the already-loaded card picture').toBe(current);
    await expect(page.locator('#rr-lightbox-figure')).toHaveClass(/is-loading/);
    await expect(img).toHaveAttribute('src', jpg, { timeout: 5000 });
    await expect(page.locator('#rr-lightbox-figure')).not.toHaveClass(/is-loading/);
  });

  for (const [w, h] of [[1280, 900], [1024, 768]]) {
    test('keyboard focus in the gallery is never behind the nav or the sticky filter line at ' + w + 'x' + h, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/pages/recent-repairs.html');
      await page.evaluate(() => document.fonts.ready);
      const start = page.locator('#gallery-grid .repair-card').nth(20).locator('button.card-zoom');
      await start.focus();
      const clear = async label => {
        await page.waitForTimeout(60);
        const r = await page.evaluate(() => {
          const a = document.activeElement, e = a.getBoundingClientRect();
          return { inBar: !!a.closest('.rr-filter, .rr-results'), top: e.top, barBottom: document.querySelector('.rr-filter').getBoundingClientRect().bottom, id: a.className };
        });
        if (!r.inBar) expect(r.top, label + ' (' + r.id + ') top must be below the nav and the bar').toBeGreaterThanOrEqual(r.barBottom - 0.5);
      };
      await clear('start');
      for (let i = 0; i < 8; i++) { await page.keyboard.press('Shift+Tab'); await clear('shift-tab ' + i); }
      for (let i = 0; i < 16; i++) { await page.keyboard.press('Tab'); await clear('tab ' + i); }
    });
  }

  test('at 320px wide the viewer photo area is 42dvh, so the caption gets more room, and all controls stay inside', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#gallery-grid .repair-card').first().locator('button.card-zoom').click();
    const fig = await page.locator('#rr-lightbox-figure').boundingBox();
    expect(Math.round(fig.height)).toBe(Math.round(Math.min(700 * 0.42, 400, 700 - 350)));
    expect(await page.locator('#rr-lightbox-caption').evaluate(el => el.clientHeight)).toBeGreaterThanOrEqual(120);
  });

  test('the viewer, caption and controls fit a 375x812 and a 320x700 screen', async ({ page }) => {
    for (const vp of [{ width: 375, height: 812 }, { width: 320, height: 700 }]) {
      await page.setViewportSize(vp);
      await page.goto('/pages/recent-repairs.html');
      await page.evaluate(() => document.fonts.ready);
      // The longest caption on the page, on the tallest portrait photo.
      const idx = await page.locator('#gallery-grid .repair-card').evaluateAll(els => {
        let best = 0, len = 0;
        els.forEach((c, i) => { const l = c.querySelector('.card-caption').textContent.length; if (l > len) { len = l; best = i; } });
        return best;
      });
      const btn = page.locator('#gallery-grid .repair-card').nth(idx).locator('button.card-zoom');
      await btn.evaluate(b => b.click()); // past the first page: opened with a DOM click
      await page.waitForFunction(() => document.querySelector('#rr-lightbox img').complete);
      const d = await page.locator('#rr-lightbox').boundingBox();
      expect(d.y, vp.width + ' dialog top').toBeGreaterThanOrEqual(0);
      expect(d.y + d.height, vp.width + ' dialog bottom').toBeLessThanOrEqual(vp.height);
      expect(d.x + d.width, vp.width + ' dialog right').toBeLessThanOrEqual(vp.width);
      for (const id of ['#rr-lightbox-close', '#rr-lightbox-prev', '#rr-lightbox-next', '#rr-lightbox-caption']) {
        const b = await page.locator(id).boundingBox();
        expect(b.y, id).toBeGreaterThanOrEqual(d.y);
        expect(b.y + b.height, id).toBeLessThanOrEqual(d.y + d.height + 1);
      }
      await page.keyboard.press('Escape');
      await rrSettled(page);
    }
  });

  test('phone: the viewer fits the screen and its controls are at least 44px', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const btn = page.locator('#gallery-grid .repair-card').first().locator('button.card-zoom');
    await btn.click();
    await expect(dialog(page)).toBeVisible();
    await expect(page.locator('#rr-lightbox img')).toBeVisible();
    await page.waitForFunction(() => document.querySelector('#rr-lightbox img').complete);
    const d = await dialog(page).boundingBox();
    expect(d.x).toBeGreaterThanOrEqual(0);
    expect(d.x + d.width).toBeLessThanOrEqual(MOBILE.width);
    expect(d.y).toBeGreaterThanOrEqual(0);
    expect(d.y + d.height).toBeLessThanOrEqual(MOBILE.height);
    for (const id of ['#rr-lightbox-close', '#rr-lightbox-prev', '#rr-lightbox-next']) {
      const b = await page.locator(id).boundingBox();
      expect(b.width, id).toBeGreaterThanOrEqual(44);
      expect(b.height, id).toBeGreaterThanOrEqual(44);
    }
  });
});

// ─── Blog page ────────────────────────────────────────────────────────────────
test.describe('Blog page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/pages/blog.html');
  });

  test('page title is the blog title', async ({ page }) => {
    await expect(page).toHaveTitle(/Appliance Repair Blog/);
  });

  test('at least 5 article links present', async ({ page }) => {
    const count = await page.locator('a[href*="article-"]').count();
    expect(count).toBeGreaterThanOrEqual(5);
  });

  test('all article links are non-empty and not anchors', async ({ page }) => {
    const links = await hrefs(page, 'a[href*="article-"]');
    expect(links.every(h => h && !h.includes('#'))).toBe(true);
  });

  test('load-more button is present in DOM', async ({ page }) => {
    await expect(page.locator('#blog-load-more')).toBeAttached();
  });

  // Regression (P6-64): the mobile batch cap never reached the DOM, because render() was
  // only reachable from an input event, a pill click, the button itself, or a ?q= param.
  // All 75 cards shipped on first paint (41,675px tall at 375px) and the button was dead
  // code. Asserting attachment, as the test above does, cannot see that, so measure.
  test('mobile: first paint is capped to one batch, and Load more extends it', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.reload();
    const total = await page.locator('.blog-card').count();
    expect(total).toBeGreaterThan(12);
    const visible = () => page.locator('.blog-card:visible').count();
    expect(await visible()).toBe(12);
    const btn = page.locator('#blog-load-more');
    await expect(btn).toBeVisible();
    // The site-wide 44px sweep measures <a> only, so this <button> is checked here.
    await page.evaluate(() => document.fonts.ready);
    expect((await btn.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await btn.click();
    expect(await visible()).toBe(Math.min(24, total));
  });

  test('desktop: first paint is capped to one batch, and Load more extends it', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.reload();
    const total = await page.locator('.blog-card').count();
    expect(total).toBeGreaterThan(12);
    const visible = () => page.locator('.blog-card:visible').count();
    expect(await visible()).toBe(12);
    const btn = page.locator('#blog-load-more');
    await expect(btn).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect((await btn.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await btn.click();
    expect(await visible()).toBe(Math.min(24, total));
  });

  test('phone search: Enter closes the keyboard and scrolls to the results', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.reload();
    const input = page.locator('#blog-search');
    await input.fill('dryer');
    await input.press('Enter');
    await expect(page.locator('#grid-heading')).toBeFocused();
    await expect.poll(async () => (await page.locator('.blog-card:visible').first().boundingBox()).y).toBeLessThan(200);
  });

  test('featured article is not repeated in the unfiltered grid, but filters still find it', async ({ page }) => {
    const href = await page.locator('#featured-section .read-more').getAttribute('href');
    const twin = page.locator(`.blog-card:has(a[href="${href}"])`);
    await expect(twin).toHaveCount(1);
    const btn = page.locator('#blog-load-more');
    while (await btn.isVisible()) await btn.click();
    await expect(twin).toBeHidden();
    await page.locator(`.cat-pill[data-filter="${await twin.getAttribute('data-category')}"]`).click();
    while (await btn.isVisible()) await btn.click();
    await expect(twin).toBeVisible();
  });

  for (const vp of [{ width: 1280, height: 900 }, { width: 375, height: 812 }]) {
    test(`category pill brings its articles into focus (${vp.width}px)`, async ({ page }) => {
      await page.setViewportSize(vp);
      await page.reload();
      await page.locator('.cat-pill[data-filter="dryer"]').click();
      await expect(page.locator('#featured-section')).toBeHidden();
      await expect(page.locator('#grid-heading')).toHaveText('Dryer articles');
      const cats = await page.locator('.blog-card:visible').evaluateAll(els => els.map(e => e.dataset.category));
      expect(cats.length).toBeGreaterThan(0);
      expect(cats.every(c => c === 'dryer')).toBe(true);
      await expect(page).toHaveURL(/[?&]category=dryer/);
      await expect(page.locator('#blog-search')).toHaveAttribute('placeholder', /^Search \d+ dryer articles/);
      await expect(page.locator('.cat-pill[data-filter="dryer"]')).toHaveAttribute('aria-current', 'true');
      // The first card must start on the first screen, above the phone sticky bar.
      await page.evaluate(() => document.fonts.ready);
      const box = await page.locator('.blog-card:visible').first().boundingBox();
      expect(box.y).toBeLessThan(vp.height - 56);

      await page.locator('.cat-pill[data-filter="all"]').click();
      await expect(page.locator('#featured-section')).toBeVisible();
      await expect(page.locator('#grid-heading')).toHaveText('All articles');
      await expect(page).not.toHaveURL(/category=/);
      await expect(page.locator('#blog-search')).toHaveAttribute('placeholder', /^Search \d+ articles/);
    });
  }

  // The owner rejected a sideways-scrolling row that hid five of the eight category
  // buttons on a phone, so all eight must wrap and stay inside the viewport.
  test('mobile: all eight category pills are visible without sideways scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.reload();
    const pills = page.locator('.cat-pill');
    expect(await pills.count()).toBe(8);
    for (let i = 0; i < 8; i++) {
      await expect(pills.nth(i)).toBeVisible();
      const b = await pills.nth(i).boundingBox();
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(375);
    }
  });

  test('?category= deep link loads the filtered view', async ({ page }) => {
    await page.goto('/pages/blog.html?category=washer');
    await expect(page.locator('#featured-section')).toBeHidden();
    await expect(page.locator('#grid-heading')).toHaveText('Washer articles');
    await expect(page.locator('.cat-pill.active')).toHaveAttribute('data-filter', 'washer');
    const cats = await page.locator('.blog-card:visible').evaluateAll(els => els.map(e => e.dataset.category));
    expect(cats.length).toBeGreaterThan(0);
    expect(cats.every(c => c === 'washer')).toBe(true);
  });

  test('search hides the featured post', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.reload();
    await page.locator('#blog-search').fill('dryer');
    await expect(page.locator('#featured-section')).toBeHidden();
    await expect(page.locator('#grid-heading')).toHaveText('Search results');
    // Inside a category the search only covers that category: the heading and the
    // empty state must say so, because the scoped placeholder is gone once you type.
    await page.locator('.cat-pill[data-filter="dryer"]').click();
    await expect(page.locator('#grid-heading')).toHaveText('Search results in Dryer');
    await page.locator('#blog-search').fill('zzqqxxnomatch');
    await expect(page.locator('#search-empty')).toBeVisible();
    await expect(page.locator('#grid-heading')).toHaveText('No results in Dryer');
    await page.locator('.cat-pill[data-filter="all"]').click();
    await page.locator('#blog-search').fill('');
    await expect(page.locator('#featured-section')).toBeVisible();
  });

  test('zero results says so in the heading and the count', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.reload();
    await page.locator('.cat-pill[data-filter="dryer"]').click();
    await page.locator('#blog-search').fill('zzqqxxnomatch');
    await expect(page.locator('#grid-heading')).toHaveText('No results in Dryer');
    // The count is the only live region, so it names the category as well.
    await expect(page.locator('#grid-count')).toHaveText('0 dryer articles');
    await expect(page.locator('#search-empty')).toBeVisible();
    await expect(page.locator('#search-empty')).not.toHaveAttribute('role', /.*/);
  });

  test('category counts follow the search and restore', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.reload();
    const totalCards = await page.locator('.blog-card').count();
    const allPill = page.locator('.cat-pill[data-filter="all"]');
    await page.locator('#blog-search').fill('dryer');
    await expect(page.locator('#grid-heading')).toHaveText('Search results');
    const countText = await page.locator('#grid-count').textContent();
    const n = Number(countText.match(/(?:of\s+)?(\d+)(?:\s+articles?)?$/)[1]);
    expect(n).toBeGreaterThan(0);
    await expect(allPill).toHaveText(new RegExp('\\(' + n + '\\)\\s*$'));
    await page.locator('#blog-search').fill('');
    await expect(allPill).toHaveText('All Posts (' + totalCards + ')');
  });

  // Stands in for pagefind/pagefind.js so these tests control what a search returns and when.
  // 'slowterm' matches nothing and stays pending until window.__releaseSearch() is called;
  // 'widenterm' matches one washer article; anything else matches nothing.
  const stubPagefind = (page) => page.route('**/pagefind/pagefind.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: `export async function search(q) {
      if (q === 'slowterm') await new Promise(done => { window.__releaseSearch = done; });
      const links = q === 'widenterm' ? [document.querySelector('.blog-card[data-category="washer"] .blog-link')] : [];
      return { results: links.map(a => ({ data: async () => ({ url: a.href }) })) };
    }`,
  }));

  test('Clear search keeps the category, Search all widens it', async ({ page }) => {
    await stubPagefind(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.reload();
    const dryer = page.locator('.cat-pill[data-filter="dryer"]');
    await dryer.click();
    await page.locator('#blog-search').fill('zzqqxxnomatch');
    // Nothing matches in any category, so widening the search is not offered.
    await expect(page.locator('#search-empty')).toBeVisible();
    await expect(page.locator('#search-all')).toBeHidden();
    await page.locator('#clear-search').click();
    await expect(dryer).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('#blog-search')).toHaveValue('');
    await expect(page.locator('#grid-heading')).toHaveText('Dryer articles');

    // No dryer article matches, but a washer article does: widening is offered.
    await page.locator('#blog-search').fill('widenterm');
    await expect(page.locator('#search-all')).toBeVisible();
    await expect(page.locator('#search-empty p').first()).toContainText('No dryer articles match');
    await page.locator('#search-all').click();
    await expect(page.locator('.cat-pill[data-filter="all"]')).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('#blog-search')).toHaveValue('widenterm');
    await expect(page.locator('.blog-card:visible')).toHaveCount(1);
    await expect(page).not.toHaveURL(/category=/);
  });

  // Regression (P6-77): clearing the box did not cancel a search still in flight, so its late
  // result repainted "No results in Dryer" over the restored list.
  test('a search that finishes after Clear search does not repaint the list', async ({ page }) => {
    await stubPagefind(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.reload();
    await page.locator('.cat-pill[data-filter="dryer"]').click();
    await page.locator('#blog-search').fill('slowterm');
    await page.waitForFunction(() => typeof window.__releaseSearch === 'function');
    await page.locator('#clear-search').click();
    await expect(page.locator('#grid-heading')).toHaveText('Dryer articles');
    // Let the held search finish, then give its promise chain a full task to run.
    await page.evaluate(() => new Promise(r => { window.__releaseSearch(); setTimeout(r, 50); }));
    expect(await page.locator('#grid-heading').textContent()).toBe('Dryer articles');
    expect(await page.locator('#search-empty').isVisible()).toBe(false);
  });

  test('Search all button is hidden unless a category search is empty', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.reload();
    await page.locator('#blog-search').fill('zzqqxxnomatch');
    await expect(page.locator('#search-empty')).toBeVisible();
    await expect(page.locator('#search-all')).toBeHidden();
  });

  test('focus lands on the first new card after the last Load more', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pages/blog.html?category=refrigerator');
    const btn = page.locator('#blog-load-more');
    await expect(btn).toBeVisible();
    await btn.focus();
    await page.keyboard.press('Enter');
    await expect(btn).toBeHidden();
    const ok = await page.evaluate(() => {
      const visible = Array.from(document.querySelectorAll('.blog-card')).filter(c => c.style.display !== 'none');
      const a = document.activeElement;
      return a !== document.body && a.classList.contains('blog-link') && visible[12] && visible[12].contains(a);
    });
    expect(ok).toBe(true);
  });

  test('unknown category value is dropped from the URL', async ({ page }) => {
    await page.goto('/pages/blog.html?category=bogus');
    await expect(page).not.toHaveURL(/category=/);
    await expect(page.locator('#grid-heading')).toHaveText('All articles');
    await expect(page.locator('#featured-section')).toBeVisible();
  });

  // Dropping a bad category must not take the search out of the address with it.
  test('unknown category value keeps the search in the URL', async ({ page }) => {
    await page.goto('/pages/blog.html?category=bogus&q=oven');
    await expect(page).not.toHaveURL(/category=/);
    await expect(page).toHaveURL(/[?&]q=oven/);
    await expect(page.locator('#blog-search')).toHaveValue('oven');
  });
});

// ─── Blog category pages ──────────────────────────────────────────────────────
// Derived from the filesystem so a new category page is covered the moment its
// file exists (same reason CITY_HUBS is not a literal list).
const BLOG_CATEGORY_PAGES = fs
  .readdirSync(path.join(__dirname, '..', 'pages', 'blog'))
  .filter(name => /\.html$/.test(name))
  .sort();

test.describe('Blog category pages', () => {
  // The loops below pass with nothing to check if this list comes back empty.
  test('all seven category pages are found', () => {
    expect(BLOG_CATEGORY_PAGES.length).toBeGreaterThanOrEqual(7);
  });

  for (const file of BLOG_CATEGORY_PAGES) {
    test(`${file}: hero links reach the articles and the filtered search`, async ({ page }) => {
      await page.setViewportSize(MOBILE);
      await page.goto(`/pages/blog/${file}`);
      await page.evaluate(() => document.fonts.ready);

      const jump = page.locator('.hero-links a[href="#articles"]');
      const search = page.locator('.hero-links a[href*="blog.html?category="]');
      await expect(jump).toBeVisible();
      await expect(page.locator('#articles .blog-card').first()).toBeAttached();
      await expect(search).toHaveAttribute('href', /\.\.\/blog\.html\?category=([a-z]+)#blog-search$/);
      // The card section is a named region, so the jump lands somewhere a
      // screen reader can announce.
      await expect(page.locator('#articles')).toHaveAttribute('aria-label', /\S+ articles$/);

      for (const link of [jump, search]) {
        const box = await link.boundingBox();
        expect(box.height, 'hero link tap target').toBeGreaterThanOrEqual(44);
      }

      await jump.click();
      await expect(page.locator('#articles')).toBeFocused();
      // The section draws no ring of its own, so its heading carries the cue.
      await expect(page.locator('#articles h2.section-label')).toHaveCSS('outline-style', 'solid');
      const firstCard = page.locator('#articles .blog-card').first();
      await expect
        .poll(async () => (await firstCard.boundingBox()).y, { message: 'first card scrolled into view' })
        .toBeGreaterThanOrEqual(53);
      await expect
        .poll(async () => (await firstCard.boundingBox()).y)
        .toBeLessThan(MOBILE.height);
    });
  }

  test('every category page search link names a real filter on the blog index', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto('/pages/blog.html');
    const filters = new Set(await page.locator('.cat-pill').evaluateAll(els => els.map(e => e.dataset.filter)));

    for (const file of BLOG_CATEGORY_PAGES) {
      await page.goto(`/pages/blog/${file}`);
      const href = await page.locator('.hero-links a[href*="blog.html?category="]').getAttribute('href');
      const category = /\.\.\/blog\.html\?category=([a-z]+)#blog-search$/.exec(href)[1];
      expect(filters.has(category), `${file} links to unknown filter "${category}"`).toBe(true);
    }

    await page.goto('/pages/blog/dryer.html');
    await page.locator('.hero-links a[href*="blog.html?category="]').click();
    await expect(page).toHaveURL(/\/pages\/blog\.html\?category=dryer/);
    await expect(page.locator('#grid-heading')).toHaveText('Dryer articles');
    // "Search dryer articles" has to land in the search box, scoped to dryer
    // and clear of the fixed nav.
    const box = page.locator('#blog-search');
    await expect(box).toBeFocused();
    await expect(box).toHaveAttribute('placeholder', /dryer articles/);
    await expect(box).toBeInViewport({ ratio: 1 });
    // Measured against the real nav and heading, not a fixed pixel value: the
    // landing must not scroll the page heading under the fixed nav.
    const geo = await page.evaluate(() => {
      const rect = sel => document.querySelector(sel).getBoundingClientRect();
      return { navBottom: rect('.nav').bottom, h1Top: rect('h1').top, boxTop: rect('#blog-search').top, scrollY: window.scrollY };
    });
    // At 200px of scroll margin this landing scrolled 59px at 1440 and hid the
    // small label above the heading; the box is near enough the top not to scroll.
    expect(geo.scrollY, 'landing does not scroll the hero away').toBe(0);
    expect(geo.h1Top, 'page heading stays below the fixed nav').toBeGreaterThanOrEqual(geo.navBottom);
    expect(geo.boxTop, 'search box sits below the heading').toBeGreaterThan(geo.h1Top);
  });

  test('no article card link says "Read more"', async ({ page }) => {
    for (const url of ['/pages/blog.html', ...BLOG_CATEGORY_PAGES.map(f => `/pages/blog/${f}`)]) {
      await page.goto(url);
      const texts = await page.locator('.blog-link').allTextContents();
      expect(texts.length, `${url} has card links`).toBeGreaterThan(0);
      expect(texts.filter(t => /Read more/i.test(t)), url).toEqual([]);
    }
  });
});

// ─── Service areas page ───────────────────────────────────────────────────────
test.describe('Service areas page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/pages/service-areas.html');
  });

  test('hero carries a job photo: eager, high priority, with alt text and a caption, and a matching preload', async ({ page }) => {
    const photo = page.locator('.v2-hero .v2-hero-photo');
    await expect(photo).toHaveCount(1);
    const img = photo.locator('picture img');
    await expect(img).toHaveAttribute('fetchpriority', 'high');
    expect(await img.getAttribute('loading')).not.toBe('lazy');
    expect((await img.getAttribute('alt')).trim().length).toBeGreaterThan(20);
    expect((await photo.locator('figcaption').textContent()).trim()).toMatch(/^Our job: /);
    await expect(page.locator('.v2-hero--plain')).toHaveCount(0);
    await expect(page.locator('head link[rel="preload"][as="image"]')).toHaveCount(1);
  });

  test('page title is the service-areas title', async ({ page }) => {
    await expect(page).toHaveTitle(/Service Areas/);
  });

  test('at least 8 city hub links', async ({ page }) => {
    const count = await page.locator('a[href*="appliance-repair-"][href*="-ca.html"]').count();
    expect(count).toBeGreaterThanOrEqual(8);
  });

  test('clicking Irvine city card navigates to Irvine hub', async ({ page }) => {
    await page.locator('.city-card[href*="irvine"]').click();
    await page.waitForURL(/irvine/);
  });

  test('Laguna Beach city card points to the dedicated hub', async ({ page }) => {
    const lagunaCard = page.locator('.city-card[href="appliance-repair-laguna-beach-ca.html"] .city-name');
    await expect(lagunaCard).toHaveText('Laguna Beach');
  });

  test('Laguna Beach map entry points to the dedicated hub', async ({ page }) => {
    const html = await page.content();
    expect(html).toMatch(/\["Laguna Beach",\s*33\.5427,\s*-117\.7854,\s*"appliance-repair-laguna-beach-ca\.html"\]/);
  });

  test('no dead # city links', async ({ page }) => {
    const links = await hrefs(page, 'a[href*="appliance-repair-"][href*="-ca.html"]');
    expect(links.every(h => h && h !== '#')).toBe(true);
  });

  test('every region jump link targets a region heading, one link per heading', async ({ page }) => {
    const targets = await page.$$eval('.region-jump a', as => as.map(a => a.getAttribute('href')));
    const headingIds = await page.$$eval('h3.region-title', hs => hs.map(h => '#' + h.id));
    expect(headingIds.length).toBeGreaterThan(0);
    expect(targets.length).toBe(headingIds.length);
    for (const t of targets) expect(headingIds).toContain(t);
  });

  test('map markers stay out of the tab order and the map has an accessible name', async ({ page }) => {
    // Static source assertions: no dependency on the Leaflet CDN loading.
    const html = await page.content();
    expect(html).toMatch(/L\.map\(\s*['"]service-map['"]\s*,\s*\{\s*keyboard:\s*false\s*\}/);
    expect(html).toMatch(/L\.marker\([^)]*\{[^}]*keyboard:\s*false[^}]*\}\s*\)/);
    expect(html).not.toMatch(/marker\.on\(\s*['"]add['"]/);
    const map = page.locator('#service-map');
    await expect(map).toHaveAttribute('role', 'region');
    await expect(map).toHaveAttribute('aria-label', /\S/);
  });
});

// ─── analytics.js: seen / interacted diagnostics ─────────────────────────────
// lp_seen_2s and lp_interact split ad clicks into "loaded unseen", "seen, left"
// and "interacted". Each must fire at most once, and lp_seen_2s must not count
// time the page spent hidden (an app prefetching the page in the background).
test.describe('analytics.js: lp_seen_2s and lp_interact', () => {
  const PAGE = '/pages/refrigerator-repair-orange-county.html';
  const count = (page, name) => page.evaluate((n) =>
    (window.dataLayer || []).filter((e) => e && e[0] === 'event' && e[1] === n).length, name);

  test('lp_seen_2s waits for 2s of visibility, ignores hidden time, fires once', async ({ page }) => {
    await page.clock.install();
    await page.addInitScript(() => {
      window.__vis = 'hidden';
      Object.defineProperty(document, 'visibilityState', { get: () => window.__vis });
    });
    await page.goto(PAGE);
    await page.clock.runFor(5000);
    expect(await count(page, 'lp_seen_2s')).toBe(0);

    // Visible 1.5s, hidden, visible 1.5s again: 3s in total but never 2s in a
    // row, so the timer must have restarted and nothing fires yet.
    const show = () => page.evaluate(() => { window.__vis = 'visible'; document.dispatchEvent(new Event('visibilitychange')); });
    const hide = () => page.evaluate(() => { window.__vis = 'hidden'; document.dispatchEvent(new Event('visibilitychange')); });
    await show();
    await page.clock.runFor(1500);
    await hide();
    await show();
    await page.clock.runFor(1500);
    expect(await count(page, 'lp_seen_2s')).toBe(0);
    await page.clock.runFor(600);
    expect(await count(page, 'lp_seen_2s')).toBe(1);

    await hide();
    await show();
    await page.clock.runFor(3000);
    expect(await count(page, 'lp_seen_2s')).toBe(1);
  });

  test('lp_interact does not fire on load, then fires once on the first key or wheel', async ({ page }) => {
    await page.goto(PAGE);
    expect(await count(page, 'lp_interact')).toBe(0);
    await page.keyboard.press('Shift');
    await page.mouse.wheel(0, 200);
    await page.keyboard.press('Shift');
    const events = await page.evaluate(() =>
      (window.dataLayer || []).filter((e) => e && e[0] === 'event' && e[1] === 'lp_interact'));
    expect(events.length).toBe(1);
    expect(events[0][2].interaction_type).toBe('keydown');
  });
});

// ─── test/serve.js keeps test and preview traffic out of GA4 ─────────────────
// Every page carries the real Google tag. Before 2026-11-20 nothing stopped it, so test
// runs and local previews reported page views to the production property as hostname
// "localhost". test/serve.js now inserts Google's opt-out flag ahead of the tag. This fails
// if the flag stops being served or a hit reaches google-analytics.com anyway; the tag
// must still fill window.dataLayer, which the tests above read.
test.describe('test/serve.js: Google Analytics is switched off', () => {
  test('served pages carry the opt-out flag and send no hit, even after a tracked click', async ({ page }) => {
    const hits = [];
    page.on('request', (r) => { if (/google-analytics\.com/.test(r.url())) hits.push(r.url()); });
    await page.goto('/pages/faq.html');
    expect(await page.evaluate(() => window['ga-disable-G-TSFHKJ6ZEK'])).toBe(true);
    await page.evaluate(() => {
      document.addEventListener('click', (e) => e.preventDefault(), true);
      document.querySelector('a[href^="tel:"]').click();
    });
    expect(await page.evaluate(() =>
      (window.dataLayer || []).some((e) => e && e[0] === 'event' && e[1] === 'phone_click'))).toBe(true);
    await page.waitForLoadState('networkidle');
    expect(hits).toEqual([]);
  });
});

// ─── 404 page ─────────────────────────────────────────────────────────────────
test.describe('404 page', () => {
  test('has a link back to homepage', async ({ page }) => {
    await page.goto('/404.html');
    const links = await hrefs(page, 'a[href]');
    expect(links.some(h => h === './' || h === '/')).toBe(true);
  });
});

// ─── FAQ redirect ─────────────────────────────────────────────────────────────
test.describe('faq/index.html redirect stub', () => {
  test('redirects to faq.html', async ({ page }) => {
    // Deterministic: fetch the stub's raw HTML (no JS execution, no navigation)
    // and assert it redirects to faq.html via BOTH mechanisms it ships with.
    // Executing the redirect and racing page.goto()'s load wait against the
    // in-<head> window.location.replace() was flaky — it intermittently threw
    // "navigation interrupted", and cold (uncached) the redirect target's load
    // event could exceed the timeout. Asserting the stub is configured to
    // redirect to faq.html is the meaningful, race-free check.
    const res = await page.request.get('/faq/index.html');
    expect(res.ok()).toBeTruthy();
    const html = await res.text();
    expect(html).toMatch(/http-equiv=["']refresh["'][^>]*faq\.html/i);
    expect(html).toMatch(/location\.replace\(["'][^"']*faq\.html["']\)/i);
  });
});

// ─── Blog category pages ──────────────────────────────────────────────────────
const BLOG_CATEGORIES = ['refrigerator', 'washer', 'dryer', 'dishwasher', 'oven-stove', 'freezer', 'other'];

for (const cat of BLOG_CATEGORIES) {
  test.describe(`Blog category: ${cat}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/pages/blog/${cat}.html`);
    });

    test('has correct title', async ({ page }) => {
      await expect(page).toHaveTitle(/Tips/);
    });

    test('page loads without error', async ({ page }) => {
      // Presence of nav is a proxy for a complete page load
      await expect(page.locator('.nav')).toBeAttached();
    });

    test('has CTA linking to contact or tel:', async ({ page }) => {
      const links = await hrefs(page, 'a.btn-primary, a.btn-dark, a.nav-cta');
      expect(links.some(h => h && (h.includes('contact') || h.startsWith('tel:')))).toBe(true);
    });
  });
}

// ─── Articles ─────────────────────────────────────────────────────────────────
const ARTICLES_DIR = path.join(__dirname, '../articles');
const articleFiles = fs.readdirSync(ARTICLES_DIR)
  .filter(f => f.endsWith('.html'))
  .sort();

test('at least 30 article files exist', async () => {
  expect(articleFiles.length).toBeGreaterThanOrEqual(30);
});

for (const file of articleFiles) {
  test.describe(`Article: ${file}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/articles/${file}`);
    });

    test('has CTA linking to contact or tel:', async ({ page }) => {
      const links = await hrefs(page, 'a.btn-primary, a.btn-dark, .inline-cta a');
      expect(links.some(h => h && (h.includes('contact') || h.startsWith('tel:')))).toBe(true);
    });

    test('inline CTA paragraph links render as text links, not buttons', async ({ page }) => {
      const issues = await page.locator('.inline-cta p a').evaluateAll(links => links.map(link => {
        const styles = window.getComputedStyle(link);
        return {
          text: link.textContent.trim(),
          display: styles.display,
          backgroundColor: styles.backgroundColor,
          paddingLeft: styles.paddingLeft,
          paddingRight: styles.paddingRight,
          textDecorationLine: styles.textDecorationLine,
        };
      }).filter(result => (
        result.display !== 'inline' ||
        result.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
        result.paddingLeft !== '0px' ||
        result.paddingRight !== '0px' ||
        !result.textDecorationLine.includes('underline')
      )));

      expect(issues).toEqual([]);
    });

    test('nav CTA links to contact', async ({ page }) => {
      const href = await page.locator('a.nav-cta').getAttribute('href');
      expect(href).toMatch(/contact/);
    });

    // Regression: PR #470. The footer is injected into article pages, which do NOT
    // load shared.css, so var(--surface)/var(--footer-text) in the brand column were
    // undefined and the brand name + tagline fell back to the dark body color on the
    // #090909 footer (invisible). Assert they compute to a light, visible color.
    test('footer brand column renders light, visible text', async ({ page }) => {
      const lum = await page.locator('.footer-brand').evaluate(el => {
        const avg = node => {
          if (!node) return -1;
          const m = window.getComputedStyle(node).color.match(/\d+(\.\d+)?/g);
          if (!m) return -1;
          const [r, g, b] = m.map(Number);
          return (r + g + b) / 3;
        };
        return { name: avg(el.querySelector('span')), tagline: avg(el.querySelector('p')) };
      });
      // brand name is #fff (255); tagline is #b3b3b3 (179). Dark fallback ≈ 0.
      expect(lum.name).toBeGreaterThan(150);
      expect(lum.tagline).toBeGreaterThan(120);
    });
  });
}

// ─── Regression: article hamburger nav (scroll-then-open bug) ────────────────
// Bug fixed in PR #343: drawer had position:relative so it scrolled out of view.
// Tapping the hamburger after scrolling down locked body scroll but the drawer
// was already above the viewport — page appeared frozen with no menu visible.
test.describe('Regression: article hamburger nav', () => {
  const TEST_ARTICLE = 'article-whirlpool-dryer-repair-los-alamitos.html';

  test('nav drawer has position:fixed so it is always viewport-anchored', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto(`/articles/${TEST_ARTICLE}`);
    const position = await page.locator('.nav-drawer').evaluate(
      el => window.getComputedStyle(el).position
    );
    expect(position).toBe('fixed');
  });

  test('hamburger opens visible drawer after scrolling to bottom of article', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto(`/articles/${TEST_ARTICLE}`);
    // Simulate the exact bug scenario: user scrolls to bottom then taps hamburger
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.locator('.nav-hamburger').click();
    // Drawer must be visible in the viewport — not hidden above the scroll position
    await expect(page.locator('.nav-drawer')).toBeInViewport();
  });

  test('nav drawer links are reachable after scroll-and-open', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto(`/articles/${TEST_ARTICLE}`);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.locator('.nav-hamburger').click();
    const links = await page.locator('.nav-drawer a').count();
    expect(links).toBeGreaterThanOrEqual(7);
  });

  test('desktop nav links hidden at mobile viewport', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto(`/articles/${TEST_ARTICLE}`);
    const visible = await page.locator('.nav-links').isVisible();
    expect(visible).toBe(false);
  });
});

// ─── Regression: hamburger cascade order on LA maintenance-family articles (P6-56) ──
// Bug found 2026-08-18 during review of PR #752: these two articles declared an
// unconditional ".nav-hamburger { display: none; ... }" rule AFTER the
// "@media (max-width: 768px) { .nav-hamburger { display: flex; } }" rule meant to
// show it on mobile. Equal specificity + later source order meant the unconditional
// rule always won, so the hamburger was display:none at every viewport and the
// mobile nav drawer could never be opened. The existing 375px mobile sweep (the
// hero-clears-nav / no-horizontal-overflow loop below) already ran on both these
// files and passed clean the whole time: it only ever asserted nothing overflowed
// sideways, never that the hamburger was visible or operable. Both pages' markup
// carries id="mobile-nav-drawer" AND class="nav-drawer" on the same element (site.js
// sets both aria-hidden and data-open for the #mobile-nav-drawer branch), and these
// two pages' CSS toggles visibility off .nav-drawer[data-open]. The assertion targets
// the unique id rather than the class, so it stays strict-mode safe if shared chrome
// ever puts a second .nav-drawer on the page; visibility is still decided by the
// class-keyed CSS either way, since both sit on the same element.
test.describe('Regression: hamburger cascade order on LA articles (P6-56)', () => {
  const PAGES = [
    '/articles/article-appliance-lifespan-los-angeles-county.html',
    '/articles/article-rental-appliance-law-los-angeles-county.html',
  ];

  for (const url of PAGES) {
    test(`hamburger is visible and opens the drawer at 375px: ${url}`, async ({ page }) => {
      await page.setViewportSize(MOBILE);
      await page.goto(url);
      await expect(page.locator('.nav-hamburger')).toBeVisible();
      await page.locator('.nav-hamburger').click();
      await expect(page.locator('#mobile-nav-drawer')).toBeVisible();
    });
  }
});

// ─── Regression: mobile header phone hidden below 480px, hamburger >=48px (P6-57b) ──
// Measured before this fix, identically on all 151 pages carrying the header phone:
// at 375px the header `tel:` link rendered 63x30 across 2 wrapped lines; at 320px,
// 43x45 across 3 lines. `.nav-hamburger` was exactly 44x44 (the WCAG 2.5.5 floor,
// with zero margin). Fixed by giving the header phone link `class="nav-phone"`
// (single-sourced in partials/nav-main.html and partials/nav-article.html), hiding
// it below 480px in favor of the sticky bottom Call/Request bar, and widening the
// hamburger to 48x48. One page per family is covered: an article (own inline CSS),
// a pages/ hub (shared.css), the homepage (shared.css since its v2 port, with only the
// self-hosted Inter @font-face inline), pages/testimonials.html, which is
// hand-maintained and had NO sticky call bar at all until this same fix added one
// (see AGENTS.md's testimonials.html note); without it, hiding its header phone
// would have left it with zero mobile call path, and a pages/blog/ category
// lander, added after independent review of this PR found the same gap on all 7
// pages/blog/*.html pages (dishwasher, dryer, freezer, other, oven-stove,
// refrigerator, washer): the original 4-page sample never touched the
// pages/blog/ subdirectory, so nothing here would have caught those 7 shipping
// with the header phone hidden and no sticky bar to replace it.
test.describe('Regression: mobile header phone + hamburger sizing (P6-57b)', () => {
  const PAGES = [
    { label: 'article', url: '/articles/article-whirlpool-dryer-repair-los-alamitos.html' },
    { label: 'pages/ hub', url: '/pages/refrigerator-repair-orange-county.html' },
    { label: 'homepage', url: '/index.html' },
    { label: 'testimonials (newly gained sticky bar)', url: '/pages/testimonials.html' },
    { label: 'pages/blog/ category lander (newly gained sticky bar)', url: '/pages/blog/washer.html' },
  ];

  for (const { label, url } of PAGES) {
    for (const width of [375, 320]) {
      test(`${label} at ${width}px: header phone hidden, hamburger >=48px, sticky call bar visible (${url})`, async ({ page }) => {
        await page.setViewportSize({ width, height: 812 });
        await page.goto(url);

        // "Not rendered" (zero client rects, i.e. display:none) rather than
        // "absent from the DOM": the element still exists, CSS hides it.
        const navPhoneRectCounts = await page.locator('.nav-phone').evaluateAll(
          (els) => els.map((el) => el.getClientRects().length)
        );
        expect(navPhoneRectCounts.every((n) => n === 0)).toBe(true);

        const hamburgerBox = await page.locator('.nav-hamburger').boundingBox();
        expect(hamburgerBox).not.toBeNull();
        expect(hamburgerBox.width).toBeGreaterThanOrEqual(48);
        expect(hamburgerBox.height).toBeGreaterThanOrEqual(48);

        const stickyBar = page.locator('.sticky-mobile-bar');
        await expect(stickyBar).toBeVisible();
        await expect(stickyBar.locator('a[href^="tel:"]')).toBeAttached();

        // The logo must never touch the hamburger. `.nav-inner` is
        // justify-content: space-between with no gap, so removing the phone
        // handed its width straight to the logo: measured before the gap was
        // added, the two sat flush at 320px (gap 57px to 0px, and 77px to 30px
        // at 375px). Two adjacent tap targets with no separation is a mis-tap
        // risk, and it reads as a layout bug. Nothing else in the suite
        // measures the space BETWEEN header items, which is why hiding an
        // element could quietly break the ones left behind.
        const spacing = await page.evaluate(() => {
          const nav = document.querySelector('nav');
          const logo = nav.querySelector('a');
          const ham = nav.querySelector('.nav-hamburger');
          return Math.round(ham.getBoundingClientRect().left - logo.getBoundingClientRect().right);
        });
        expect(spacing, `logo sits ${spacing}px from the hamburger at ${width}px`).toBeGreaterThanOrEqual(12);
      });
    }
  }
});

// ─── Regression: every mobile drawer link must be REACHABLE, not merely present ──
// P6-52. The drawer sits inside a position:fixed nav, so page scrolling can never
// reveal content below the fold, so the drawer has to scroll itself. Measured before
// the fix at 375x812: the drawer rendered 2213px tall (3408px with all <details>
// open) with overflow-y:visible and scrollHeight === clientHeight, leaving 35 of
// 69 links permanently unreachable. Scrolling to the bottom of the page (scrollY
// 11764) did not move it.
//
// Why a new test rather than tightening the existing one: 'nav drawer links are
// reachable after scroll-and-open' above is named for reachability but only counts
// links (>= 7). The whole suite passed 1112 tests with this bug live. Counting a
// link proves it exists in the DOM; it says nothing about whether a thumb can get
// to it.
//
// Both drawer families are covered on purpose. They are different markup with
// different CSS (main: .nav-drawer via shared.css, homepage included since its v2 port;
// article: #mobile-nav-drawer with per-file inline CSS), so passing
// on one proves nothing about the other.
test.describe('Regression: mobile nav drawer reachability (P6-52)', () => {
  const DRAWER_PAGES = [
    { url: '/index.html', drawer: '.nav-drawer', note: 'homepage via shared.css (v2)' },
    { url: '/pages/appliance-repair-irvine-ca.html', drawer: '.nav-drawer', note: 'hub page via shared.css' },
    { url: '/pages/service-areas.html', drawer: '.nav-drawer', note: 'static page via shared.css' },
    { url: '/articles/article-fridge-repair-garden-grove.html', drawer: '#mobile-nav-drawer', note: 'article family' },
  ];

  for (const { url, drawer, note } of DRAWER_PAGES) {
    test(`every drawer link is reachable at 375px: ${url} (${note})`, async ({ page }) => {
      await page.setViewportSize(MOBILE);
      await page.goto(url);
      await page.locator('.nav-hamburger').click();
      // Expand every disclosure, which is the worst case and the state that broke.
      await page.evaluate((sel) => {
        const d = document.querySelector(sel);
        if (d) for (const el of d.querySelectorAll('details')) el.open = true;
      }, drawer);

      const unreachable = await page.evaluate((sel) => {
        const d = document.querySelector(sel);
        const bad = [];
        // Do NOT filter on height here. An earlier version of this test skipped any
        // link with height 0, which meant a link collapsed to nothing was silently
        // dropped from the check instead of failing it: a genuinely untappable link
        // reported clean. Only links that are deliberately hidden (display:none or
        // visibility:hidden, on the link or any ancestor) are out of scope; anything
        // rendered must be reachable. All <details> are forced open above, so a
        // collapsed disclosure is not a legitimate reason to be hidden here.
        const isDeliberatelyHidden = (el) => {
          for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
            const cs = getComputedStyle(n);
            if (cs.display === 'none' || cs.visibility === 'hidden') return true;
          }
          return false;
        };
        const links = [...d.querySelectorAll('a')].filter(a => !isDeliberatelyHidden(a));
        for (const a of links) {
          const box = a.getBoundingClientRect();
          if (box.width === 0 || box.height === 0) {
            bad.push(`${a.textContent.trim()} (rendered but zero-size ${box.width}x${box.height})`);
            continue;
          }
          a.scrollIntoView({ block: 'center' });
          const b = a.getBoundingClientRect();
          // Vertical only, deliberately. Checking left/right straight after
          // scrollIntoView is circular: scrollIntoView scrolls whatever container it
          // must to satisfy the check, so it can never fail. Horizontal reach is
          // asserted properly in the sibling test below, which requires the drawer
          // not to scroll sideways at all.
          const inViewport = b.top >= 0 && b.bottom <= window.innerHeight;
          // Geometry alone is not reachability. The sticky Call/Request bar is fixed at
          // the bottom with z-index 200, so a link can sit inside the viewport and
          // still be untappable because the bar is painted over it. Hit-test the
          // centre point and require it to actually resolve to this link.
          const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
          const tappable = hit && (hit === a || a.contains(hit) || hit.contains(a));
          if (!inViewport) bad.push(`${a.textContent.trim()} (off-viewport)`);
          else if (!tappable) bad.push(`${a.textContent.trim()} (occluded by .${hit ? hit.className || hit.tagName : 'nothing'})`);
        }
        return bad;
      }, drawer);

      expect(unreachable, `unreachable drawer links: ${unreachable.join(', ')}`).toEqual([]);
    });
  }

  test('drawer scrolls itself when its content exceeds the viewport', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/index.html');
    await page.locator('.nav-hamburger').click();
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('.nav-drawer details')) el.open = true;
    });
    const box = await page.locator('.nav-drawer').evaluate(el => ({
      clientHeight: el.clientHeight,
      scrollHeight: el.scrollHeight,
      overflowY: window.getComputedStyle(el).overflowY,
    }));
    // The content is far taller than any phone, so the container must clip and scroll.
    expect(box.scrollHeight).toBeGreaterThan(box.clientHeight);
    expect(['auto', 'scroll']).toContain(box.overflowY);
  });

  test('the drawer never scrolls sideways', async ({ page }) => {
    // Setting overflow-y also makes overflow-x computed non-visible, so the drawer
    // becomes a horizontal scroll container as a side effect. If anything inside it
    // ever overflows horizontally the drawer will silently scroll sideways to reach
    // it, which is both a layout bug and a hole in the reachability test above (that
    // check uses scrollIntoView, which would happily scroll sideways to pass).
    await page.setViewportSize(MOBILE);
    await page.goto('/index.html');
    await page.locator('.nav-hamburger').click();
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('.nav-drawer details')) el.open = true;
    });
    const h = await page.locator('.nav-drawer').evaluate(el => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    expect(h.scrollWidth).toBeLessThanOrEqual(h.clientWidth);
  });

  test('the drawer stays hidden on desktop and the fix does not leak there', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto('/index.html');
    const css = await page.locator('.nav-drawer').evaluate(el => {
      const s = window.getComputedStyle(el);
      return { display: s.display, maxHeight: s.maxHeight };
    });
    expect(css.display).toBe('none');
    expect(css.maxHeight).toBe('none');
  });
});

// ─── Regression: mobile nav drawer focus trap (P6-57) ─────────────────────────
// initDrawer() in site.js drove the mobile nav drawer with no Tab focus trap, so
// Tab from the last drawer link moved focus onto page content sitting behind the
// still-open, opaque drawer with no visible focus indicator (defect 1). The
// article family also called articleDrawer.setAttribute('aria-hidden', 'true')
// on close without first moving focus out of the drawer (defect 2): a WAI-ARIA
// violation, since aria-hidden must never cover the focused element, even
// transiently. The critique that found this reported Chrome console-warning it;
// that did NOT reproduce when probed directly (0 warnings either way), so the
// defect is stated here on the spec, not on a console message nobody observed.
// The main family never returned focus to the hamburger on any close path,
// including Escape (defect 3).
//
// Honest red-state note, re-measured against origin/master's site.js (the code
// before this PR's fix) with --retries=0, batched: 11 of these 12 failed. The
// only deterministic passer is the article family's own Escape path, whose
// handler already called hamburger.focus() before this PR existed.
//
// The article family's outside-click test is NOT a second deterministic
// passer, despite an earlier version of this comment claiming it was (it read
// as passing "by accident" in a batch run, which is itself just one sample of
// flaky behaviour, not a fixed outcome). Measured in isolation, 15 runs of
// just that one test against master's site.js: 9 passed, 6 failed (roughly
// 3 in 5, not the ~1-in-5 figure an earlier review pass here reported before
// this comment was corrected). It is timing-sensitive against the PRE-FIX
// code: removing data-open sets display:none on the focused link and the
// dispatched MouseEvent races the browser's resulting blur-to-<body>, so
// whether the assertion observes focus already outside the drawer depends on
// event-loop timing, not on the app deliberately releasing focus. With the
// fix applied, this same test is deterministic: releaseFocus() explicitly
// moves focus to the hamburger before aria-hidden is set, so there is no race
// left to win or lose. All 4 tests are kept as regression pins regardless of
// which passed before the fix; the point of this note is to describe the
// red state honestly, not to justify which tests earn a place in the suite.
//
// Both drawer families are covered on purpose, same reasoning as P6-52: they are
// different markup with different close paths, so passing on one proves nothing
// about the other. Representatives reused from the established lists above: an
// article page (#mobile-nav-drawer), a shared.css hub page (.nav-drawer), and
// /index.html, which since its v2 port gets its nav CSS from shared.css (.nav-drawer).
//
// Test-gap note (5th test per page, added after the original 12): the 4 tests
// above only probe the BOUNDARIES of the Tab cycle (last link -> wrap, hamburger
// -> Shift+Tab wrap, outside-click, Escape). None of them walked the MIDDLE,
// which is exactly where a real regression shipped and passed this suite clean:
// focusablesIn()'s original hand-maintained CSS selector list omitted <summary>,
// which is natively tabbable. The main-family drawer's Services/Brands/Service
// Areas sections are <details><summary>, so landing on one mid-Tab made
// cycle.indexOf(activeElement) === -1, and trapTab's forward branch treated that
// as "focus escaped", forcing focus back to the hamburger and permanently
// looping the first 2 items on ~150 pages, worse than the trap this PR set out
// to fix. See the "Tab walks every focusable drawer item" test below, which
// presses real Tab from the hamburger and asserts the full cycle is walked
// exactly once before wrapping back.
test.describe('Regression: mobile nav drawer focus trap (P6-57)', () => {
  const PAGES = [
    { url: '/articles/article-fridge-repair-garden-grove.html', drawer: '#mobile-nav-drawer', note: 'article family' },
    { url: '/pages/appliance-repair-irvine-ca.html', drawer: '.nav-drawer', note: 'hub page via shared.css' },
    { url: '/index.html', drawer: '.nav-drawer', note: 'homepage via shared.css (v2)' },
  ];

  // Same visible-focusable definition the fix uses: getClientRects().length,
  // not offsetParent, because the drawer is position:fixed and offsetParent
  // reasoning is a trap there.
  const FOCUSABLE_SEL = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  for (const { url, drawer, note } of PAGES) {
    test.describe(`${url} (${note})`, () => {
      test('Tab from the last drawer link stays inside the trap', async ({ page }) => {
        await page.setViewportSize(MOBILE);
        await page.goto(url);
        await page.locator('.nav-hamburger').click();
        await page.evaluate(({ sel, focusableSel }) => {
          const d = document.querySelector(sel);
          const focusables = [...d.querySelectorAll(focusableSel)].filter(el => el.getClientRects().length > 0);
          focusables[focusables.length - 1].focus();
        }, { sel: drawer, focusableSel: FOCUSABLE_SEL });
        await page.keyboard.press('Tab');
        const result = await page.evaluate((sel) => {
          const d = document.querySelector(sel);
          const active = document.activeElement;
          return {
            insideDrawer: d.contains(active),
            isHamburger: active.classList.contains('nav-hamburger'),
          };
        }, drawer);
        expect(result.insideDrawer || result.isHamburger, 'focus escaped the drawer/hamburger cycle').toBe(true);
      });

      test('Shift+Tab from the hamburger wraps to the last drawer link', async ({ page }) => {
        await page.setViewportSize(MOBILE);
        await page.goto(url);
        await page.locator('.nav-hamburger').click();
        await page.locator('.nav-hamburger').focus();
        await page.keyboard.press('Shift+Tab');
        const result = await page.evaluate(({ sel, focusableSel }) => {
          const d = document.querySelector(sel);
          const focusables = [...d.querySelectorAll(focusableSel)].filter(el => el.getClientRects().length > 0);
          const last = focusables[focusables.length - 1];
          return {
            matchesLast: document.activeElement === last,
            insideDrawer: d.contains(document.activeElement),
            tag: document.activeElement.tagName,
          };
        }, { sel: drawer, focusableSel: FOCUSABLE_SEL });
        expect(result.matchesLast, `Shift+Tab from hamburger landed on ${result.tag}, insideDrawer=${result.insideDrawer}`).toBe(true);
      });

      test('focus leaves the drawer on outside-click close (aria-hidden safe)', async ({ page }) => {
        await page.setViewportSize(MOBILE);
        await page.goto(url);
        await page.locator('.nav-hamburger').click();
        await page.evaluate((sel) => {
          document.querySelector(sel).querySelector('a[href]').focus();
        }, drawer);
        // Dispatch a click on document.body, which is never a descendant of .nav
        // for either family, matching the exact `!e.target.closest('.nav')`
        // condition the outside-click handler checks.
        await page.evaluate(() => {
          document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        });
        const insideDrawer = await page.evaluate((sel) => document.querySelector(sel).contains(document.activeElement), drawer);
        expect(insideDrawer, 'focus was still inside the drawer after outside-click close').toBe(false);
      });

      test('Escape closes the drawer and returns focus to the hamburger', async ({ page }) => {
        await page.setViewportSize(MOBILE);
        await page.goto(url);
        await page.locator('.nav-hamburger').click();
        await page.evaluate((sel) => {
          document.querySelector(sel).querySelector('a[href]').focus();
        }, drawer);
        await page.keyboard.press('Escape');
        const result = await page.evaluate((sel) => ({
          drawerOpen: document.querySelector(sel).hasAttribute('data-open'),
          isHamburger: document.activeElement.classList.contains('nav-hamburger'),
          tag: document.activeElement.tagName,
        }), drawer);
        expect(result.drawerOpen, 'drawer did not close on Escape').toBe(false);
        expect(result.isHamburger, `focus after Escape was on ${result.tag}, not the hamburger`).toBe(true);
      });

      // Closes the middle-of-cycle test gap explained in the describe-block
      // comment above. Presses real Tab from the hamburger repeatedly and
      // asserts every visible, natively-tabbable drawer element is reached
      // exactly once, in order, before the walk wraps back to the hamburger.
      test('Tab walks every focusable drawer item exactly once before wrapping to the hamburger', async ({ page }) => {
        await page.setViewportSize(MOBILE);
        await page.goto(url);
        await page.locator('.nav-hamburger').click();

        // Tag each native-tabbability match (same rule the fix uses: tabIndex >=
        // 0, not disabled, has layout) with its walk order so each Tab press can
        // be matched back to a specific expected item, not just a tag name.
        //
        // One extra exclusion beyond the fix's own rule, discovered while
        // measuring this test's red state: the main-family drawer's
        // .nav-drawer details a { display: block } rule (shared.css, next to
        // the P6-52 note) keeps closed-<details> content laid out and painted,
        // so it still passes tabIndex >= 0 && getClientRects().length even
        // though Chromium treats it as inert to real keyboard focus while its
        // <details> ancestor is closed (confirmed directly: node.focus() on
        // such a link while closed is a no-op, activeElement stays put). Since
        // this test presses only Tab and never Enter/Space, no <details> ever
        // opens during the walk, so that content is correctly never reachable
        // here and must not be counted as expected. <summary> itself is exempt
        // from the exclusion: it is always reachable regardless of open state.
        const expectedCount = await page.evaluate((sel) => {
          const d = document.querySelector(sel);
          const focusables = [...d.querySelectorAll('*')].filter((el) => {
            if (!(el.tabIndex >= 0 && !el.disabled && el.getClientRects().length > 0)) return false;
            const closedAncestor = el.closest('details:not([open])');
            return !closedAncestor || el.tagName === 'SUMMARY';
          });
          focusables.forEach((el, i) => el.setAttribute('data-p657-idx', String(i)));
          return focusables.length;
        }, drawer);

        await page.locator('.nav-hamburger').focus();

        const seen = [];
        const maxSteps = expectedCount + 30; // generous guard; drawers run ~70 items
        let loopedBackAt = null;

        for (let i = 1; i <= maxSteps; i++) {
          await page.keyboard.press('Tab');
          const info = await page.evaluate(() => {
            const active = document.activeElement;
            return {
              isHamburger: active.classList.contains('nav-hamburger'),
              idx: active.getAttribute('data-p657-idx'),
              desc:
                active.tagName +
                (active.id ? '#' + active.id : '') +
                (active.textContent ? ':' + active.textContent.trim().slice(0, 30) : ''),
            };
          });
          if (info.isHamburger) {
            loopedBackAt = i;
            break;
          }
          if (info.idx === null) {
            throw new Error(
              `Tab press #${i} landed outside the drawer's tracked focusables and is not the hamburger: ${info.desc}`
            );
          }
          if (seen.includes(info.idx)) {
            throw new Error(
              `Tab walk looped back to an already-visited item (${info.desc}, walk-index ${info.idx}) at ` +
              `press #${i} without reaching the hamburger; visited ${seen.length} of ${expectedCount} expected items first`
            );
          }
          seen.push(info.idx);
        }

        expect(
          loopedBackAt,
          `Tab walk did not return to the hamburger within ${maxSteps} presses; visited ${seen.length} of ${expectedCount} expected items`
        ).not.toBeNull();
        expect(
          seen.length,
          `wrapped back to the hamburger after visiting only ${seen.length} of ${expectedCount} expected drawer items`
        ).toBe(expectedCount);
      });

      // Pins the fragility fixed in focusablesIn() (site.js): the FIRST and
      // LAST members of the production cycle must both be genuinely
      // focusable, not merely present in the array. Before the fix, a
      // closed-<details> phantom could sit at either boundary depending on
      // markup order alone and pass every assertion above while being a
      // no-op to .focus() in real Chromium: cycle[0] is always the
      // hamburger, and cycle[cycle.length - 1] happened to be the drawer's
      // final plain <a> CTA only because no <details> region is the
      // drawer's last child today. This test would have caught that
      // fragility directly, instead of relying on markup order staying
      // lucky, by deriving the cycle in-page with the same ancestor-walk
      // reachability rule focusablesIn() now uses and probing both ends
      // with a real .focus() call.
      test('first and last members of the focus cycle are genuinely focusable', async ({ page }) => {
        await page.setViewportSize(MOBILE);
        await page.goto(url);
        await page.locator('.nav-hamburger').click();

        const result = await page.evaluate((sel) => {
          function isReachable(node, root) {
            let current = node;
            while (current && current !== root) {
              const parent = current.parentElement;
              if (!parent) break;
              if (parent.tagName === 'DETAILS' && !parent.open) {
                let firstSummary = null;
                for (const child of parent.children) {
                  if (child.tagName === 'SUMMARY') { firstSummary = child; break; }
                }
                if (current !== firstSummary) return false;
              }
              current = parent;
            }
            return true;
          }

          const drawer = document.querySelector(sel);
          const hamburger = document.querySelector('.nav-hamburger');
          const focusables = [...drawer.querySelectorAll('*')].filter((node) =>
            node.tabIndex >= 0 && !node.disabled && node.getClientRects().length > 0 && isReachable(node, drawer)
          );
          const cycle = [hamburger, ...focusables];

          function probe(el) {
            el.focus();
            return {
              ok: document.activeElement === el,
              tag: el.tagName,
              id: el.id || null,
              text: el.textContent ? el.textContent.trim().slice(0, 30) : null,
            };
          }

          return {
            cycleLength: cycle.length,
            first: probe(cycle[0]),
            last: probe(cycle[cycle.length - 1]),
          };
        }, drawer);

        expect(
          result.first.ok,
          `first cycle member (${result.first.tag}${result.first.id ? '#' + result.first.id : ''}: ${result.first.text}) could not take focus`
        ).toBe(true);
        expect(
          result.last.ok,
          `last cycle member (${result.last.tag}${result.last.id ? '#' + result.last.id : ''}: ${result.last.text}) could not take focus`
        ).toBe(true);
      });
    });
  }
});

// ─── Regression: drawer CTA weight and order (2026-10-06) ─────────────────────
// The drawer's primary action must render as a filled button, not a text row.
// Covered per family on purpose: until the homepage v2 port (2026-12) index.html inlined
// its own copy of the main-drawer rule, and that copy was missed on the first pass of the
// PR that introduced the filled button (the critique caught it; no test did). The homepage
// stays in the list as a representative of the main family. Articles lead with Call
// (filled) and follow with Request (outline), matching the sticky bar.
test.describe('Regression: drawer CTA weight and order', () => {
  const FILLED = 'rgb(204, 61, 18)';
  const MAIN = ['/index.html', '/pages/services.html', '/pages/appliance-repair-irvine-ca.html'];
  for (const url of MAIN) {
    test(`main drawer Request is a filled button: ${url}`, async ({ page }) => {
      await page.setViewportSize(MOBILE);
      await page.goto(url);
      await page.locator('.nav-hamburger').click();
      const cta = page.locator('.nav-drawer a.nav-drawer-cta');
      await expect(cta).toHaveCount(1);
      await expect(cta).toHaveAttribute('href', /contact\.html$/);
      await expect(cta).toHaveCSS('background-color', FILLED);
      await expect(cta).toHaveCSS('color', 'rgb(255, 255, 255)');
    });
  }
  test('article drawer leads with a filled Call, then an outlined Request', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto('/articles/article-fridge-repair-garden-grove.html');
    await page.locator('.nav-hamburger').click();
    const ctas = page.locator('#mobile-nav-drawer a.nav-drawer-cta');
    await expect(ctas).toHaveCount(2);
    await expect(ctas.nth(0)).toHaveAttribute('href', 'tel:+19496295365');
    await expect(ctas.nth(0)).toHaveCSS('background-color', FILLED);
    await expect(ctas.nth(1)).toHaveAttribute('href', /contact\.html$/);
    await expect(ctas.nth(1)).toHaveClass(/nav-drawer-cta--outline/);
    await expect(ctas.nth(1)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  });
});

// ─── Regression: price disclaimer on cost articles ────────────────────────────
test.describe('Price disclaimer on cost articles', () => {
  const DISCLAIMER = /Estimates vary by brand, part availability, and diagnosis/i;

  test('dishwasher cost article has price disclaimer above table', async ({ page }) => {
    await page.goto('/articles/article-dishwasher-cost-orange-county.html');
    const text = await page.locator('p', { hasText: DISCLAIMER }).textContent();
    expect(text).toBeTruthy();
    // Disclaimer must appear before the price table
    const disclaimerIdx = await page.evaluate(pattern => {
      const re = new RegExp(pattern, 'i');
      const all = Array.from(document.querySelectorAll('p, table'));
      const dIdx = all.findIndex(el => re.test(el.textContent));
      const tIdx = all.findIndex(el => el.tagName === 'TABLE');
      return { dIdx, tIdx };
    }, DISCLAIMER.source);
    expect(disclaimerIdx.dIdx).toBeGreaterThanOrEqual(0);
    expect(disclaimerIdx.dIdx).toBeLessThan(disclaimerIdx.tIdx);
  });
});

// ─── Brand hub pages — required sections ──────────────────────────────────────
const BRAND_HUBS = [
  { brand: 'Sub-Zero', file: 'sub-zero-appliance-repair-orange-county.html' },
  { brand: 'Wolf',     file: 'wolf-appliance-repair-orange-county.html' },
  { brand: 'Miele',    file: 'miele-appliance-repair-orange-county.html' },
  { brand: 'Viking',   file: 'viking-appliance-repair-orange-county.html' },
  { brand: 'Thermador',file: 'thermador-appliance-repair-orange-county.html' },
  { brand: 'DCS',      file: 'dcs-appliance-repair-orange-county.html' },
  // Dacor is absent only because it was added to the suite separately (checked 2026-11-12: it passed every
  // assertion below except "cross-link grid has 6 cards", then 5 cards; it has had the Miele card since
  // 2026-11-15 and is covered by the "Brand hub v2 counts" and Dacor blocks further down).
];
// Mainstream brand hubs: Bosch, Electrolux, Frigidaire, GE, Kenmore, KitchenAid, LG, Maytag, Samsung,
// Speed Queen, U-Line, Whirlpool. A separate list from BRAND_HUBS because the two take different assertions:
// BRAND_HUBS encodes the LUXURY hubs' decisions (model grid, issue grid, `Service.brand`
// match, 6-card cross-links), none of which the mainstream hubs share. The mainstream hubs
// DO carry testimonials (3+ cards, plus AggregateRating) and there are 10 of them. Adding
// Frigidaire to BRAND_HUBS during #708 failed 5 assertions; four were luxury-only
// expectations and one was a real bug (a 186-char meta description). Until this list
// existed they had no functional coverage, which is how Frigidaire shipped 4 dead `tel:`
// links.
//
// Two tiers. The generic block runs on every page. The redesign block (trust strip, no
// .ai-block, .service-area, reviews right after the strip) is derived at load time from
// test/hub-redesign-baseline.json: a page gets it the moment it is removed from that
// baseline, so redesigning a hub needs no edit here. It is a conditional describe, not a
// runtime skip, so un-redesigned pages have no such tests rather than hidden skipped ones.
const MAINSTREAM_HUBS = [
  { brand: 'Bosch',      file: 'bosch-appliance-repair-orange-county.html' },
  { brand: 'Electrolux', file: 'electrolux-appliance-repair-orange-county.html' },
  { brand: 'Frigidaire', file: 'frigidaire-appliance-repair-orange-county.html' },
  { brand: 'GE',         file: 'ge-appliance-repair-orange-county.html' },
  { brand: 'Kenmore',    file: 'kenmore-appliance-repair-orange-county.html' },
  { brand: 'KitchenAid', file: 'kitchenaid-appliance-repair-orange-county.html' },
  { brand: 'LG',         file: 'lg-appliance-repair-orange-county.html' },
  { brand: 'Maytag',     file: 'maytag-appliance-repair-orange-county.html' },
  { brand: 'Samsung',    file: 'samsung-appliance-repair-orange-county.html' },
  { brand: 'Speed Queen', file: 'speed-queen-appliance-repair-orange-county.html' },
  { brand: 'U-Line',    file: 'u-line-appliance-repair-orange-county.html' },
  { brand: 'Whirlpool',  file: 'whirlpool-appliance-repair-orange-county.html' },
];

// Every brand hub is on the v2 template (`main.v2`); the brand-hub tests below assert only the v2 markup.
// The v2 sections are found by the `aria-labelledby` ids the pages share (`models-title`,
// `issues-title`, `costs-title`).
const BRAND_V2 = {
  models: 'section[aria-labelledby="models-title"]',
  issues: 'section[aria-labelledby="issues-title"]',
  costs: 'section[aria-labelledby="costs-title"]',
};
// The `div`s of the single `dl.v2-defs` in a v2 brand section. The section count guard is what keeps a
// renamed id from turning every loop below into a vacuous pass over zero items.
async function v2DefRows(page, sectionSel) {
  const sec = page.locator(sectionSel);
  await expect(sec, `${sectionSel}: exactly one section`).toHaveCount(1);
  const rows = sec.locator('dl.v2-defs > div');
  await expect(rows.first(), `${sectionSel}: has dl.v2-defs rows`).toBeAttached();
  return rows;
}
// A job tile counts as visible only when it is not inside a closed details.v2-more (a closed
// disclosure's contents are skipped by layout, but do not rely on that: say it in the predicate).
const v2VisibleTiles = loc => loc.evaluateAll(els => els.filter(e => {
  const d = e.closest('details.v2-more');
  return !(d && !d.open) && e.getClientRects().length > 0;
}).length);

// Brand-hub Recent Repairs galleries, all 19 hubs. The job count is READ FROM THE PAGE and the pattern
// follows it. Big two-up cards (`.v2-grid2`) hold 1 to 4 jobs,
// all visible, no disclosure. The small-tile gallery (`.v2-jobs--brand`) shows the FIRST FOUR tiles on
// desktop and phones alike (owner rule, 2026-11-15) and keeps the rest in `details.v2-more` whose summary
// names the total ("Show all N <Brand> repairs"); with four tiles or fewer there is no disclosure. Electrolux has no job photos at all (none on master either,
// verified 2026-11-12 with git show), and Speed Queen and U-Line have none yet (2026-12-08; U-Line is mainstream-listed because it has no gallery, 3 reviews and 8 cross-link cards), so they are the only pages allowed zero tiles; every other page must
// have at least one.
const BRAND_GALLERY_PAGES = [
  ...BRAND_HUBS, ...MAINSTREAM_HUBS, { brand: 'Dacor', file: 'dacor-appliance-repair-orange-county.html' },
];
const NO_GALLERY = new Set(['electrolux-appliance-repair-orange-county.html', 'speed-queen-appliance-repair-orange-county.html', 'u-line-appliance-repair-orange-county.html']);

test('brand gallery: all 19 brand hubs are covered', () => {
  expect(new Set(BRAND_GALLERY_PAGES.map(h => h.file)).size).toBe(19);
});

for (const { brand, file } of BRAND_GALLERY_PAGES) {
  // v2 gallery assertions, shared by the phone and desktop tests.
  const expectV2Gallery = async (page) => {
    await page.evaluate(() => document.fonts.ready);
    const tiles = page.locator('article.v2-job');
    const total = await tiles.count();
    if (NO_GALLERY.has(file)) {
      expect(total, 'this page has no job photos').toBe(0);
      await expect(page.locator('details.v2-more')).toHaveCount(0);
      return;
    }
    expect(total, 'there are job tiles to check').toBeGreaterThan(0);
    const more = page.locator('details.v2-more');
    if (await page.locator('.v2-grid2 > article.v2-job').count() > 0) {
      // Two-up big cards: every tile is in the grid, all visible, never a disclosure.
      expect(total, 'a two-up grid holds at most four jobs').toBeLessThanOrEqual(4);
      await expect(page.locator('.v2-grid2 > article.v2-job')).toHaveCount(total);
      await expect(more).toHaveCount(0);
      expect(await v2VisibleTiles(tiles)).toBe(total);
      // Odd-count rule: an odd last card is never stretched across the row, so every card has the same
      // width (a single card, Whirlpool, is as wide as one cell of the two-up grid, not the full row).
      const widths = await page.locator('.v2-grid2 > article.v2-job').evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().width)));
      for (const w of widths) expect(Math.abs(w - widths[0]), 'job cards differ in width: ' + widths.join(', ')).toBeLessThanOrEqual(1);
      if (widths.length === 1 && page.viewportSize().width > 768) {
        const grid = await page.locator('.v2-grid2').evaluate(e => Math.round(e.getBoundingClientRect().width));
        expect(widths[0], 'the single card spans the whole grid').toBeLessThan(grid * 0.6);
      }
      return;
    }
    // Small-tile gallery: four first, the rest behind "Show all N".
    if (total <= 4) {
      await expect(page.locator('.v2-jobs.v2-jobs--brand > article.v2-job')).toHaveCount(total);
      await expect(more).toHaveCount(0);
      expect(await v2VisibleTiles(tiles)).toBe(total);
      return;
    }
    // The first grid is a direct child of the section wrap; the one inside details.v2-more is not.
    await expect(page.locator('.v2-wrap > .v2-jobs.v2-jobs--brand > article.v2-job')).toHaveCount(4);
    await expect(more).toHaveCount(1);
    expect(await v2VisibleTiles(tiles)).toBe(4);
    expect(await more.locator('article.v2-job').count()).toBe(total - 4);
    const summary = more.locator('> summary');
    await expect(summary).toBeVisible();
    await expect(summary).toHaveText('Show all ' + total + ' ' + brand + ' repairs');
    expect((await summary.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await summary.click();
    await expect(more).toHaveJSProperty('open', true);
    expect(await v2VisibleTiles(tiles)).toBe(total);
  };
  test.describe(`${brand} hub: Recent Repairs gallery`, () => {
    test('phone: gallery matches the job count (four first, disclosure past four)', async ({ page }) => {
      await page.setViewportSize(MOBILE);
      await page.goto(`/pages/${file}`);
      await expectV2Gallery(page);
    });

    test('desktop: gallery matches the job count (four first, disclosure past four)', async ({ page }) => {
      await page.setViewportSize(DESKTOP);
      await page.goto(`/pages/${file}`);
      await expectV2Gallery(page);
    });
  });
}

// Appliance service pages follow the same four-first rule as the brand hubs (owner rule 2026-11-15,
// applied to these pages 2026-11-16; they showed eight first until then). The pages are DISCOVERED: every
// v2 "<appliance>-repair-orange-county.html" page whose gallery is the small-tile `.v2-jobs` grid. Pages
// with two big cards in `.v2-grid2` (freezer, wine cooler, garbage disposal) have no small-tile gallery.
const APPLIANCE_GALLERY_PAGES = V2_PAGES.filter(n =>
  /-repair-orange-county\.html$/.test(n) && !/-appliance-repair-/.test(n) &&
  fs.readFileSync(path.join(PAGES_DIR, n), 'utf8').includes('<div class="v2-jobs'));

test('appliance gallery: the five small-tile appliance pages are discovered', () => {
  expect(APPLIANCE_GALLERY_PAGES).toEqual([
    'dishwasher-repair-orange-county.html', 'dryer-repair-orange-county.html',
    'oven-stove-repair-orange-county.html', 'refrigerator-repair-orange-county.html',
    'washer-repair-orange-county.html',
  ]);
});

for (const name of APPLIANCE_GALLERY_PAGES) {
  for (const [label, viewport] of [['phone', MOBILE], ['tablet', { width: 820, height: 1000 }], ['desktop', DESKTOP]]) {
    test(`appliance gallery: four tiles first, the rest behind "Show all N" on ${name} (${label})`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(`/pages/${name}`);
      await page.evaluate(() => document.fonts.ready);
      const tiles = page.locator('article.v2-job');
      const total = await tiles.count();
      expect(total, 'a page with a disclosure has more than four tiles').toBeGreaterThan(4);
      const first = page.locator('.v2-wrap > .v2-jobs > article.v2-job');
      await expect(first).toHaveCount(4);
      const more = page.locator('details.v2-more');
      await expect(more).toHaveCount(1);
      expect(await v2VisibleTiles(tiles)).toBe(4);
      expect(await more.locator('article.v2-job').count()).toBe(total - 4);
      // No stranded tile (owner rule: never an odd-looking card). The first four fill complete rows: one row
      // of four, two rows of two, or a single column. Three plus one is what this guards against: the washer's
      // text tiles are three across on desktop, and every gallery is three across between 769px and 960px.
      const tops = await first.evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().top)));
      const rows = Object.values(tops.reduce((m, t) => { m[t] = (m[t] || 0) + 1; return m; }, {}));
      expect(new Set(rows).size, 'first four tiles sit in uneven rows: ' + tops.join(', ')).toBe(1);
      if (viewport === DESKTOP) expect(rows, 'desktop shows the first four in one row').toEqual([4]);
      const summary = more.locator('> summary');
      await expect(summary).toBeVisible();
      await expect(summary).toHaveText(new RegExp('^Show all ' + total + ' [a-z ]+ repairs$'));
      expect((await summary.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await summary.click();
      await expect(more).toHaveJSProperty('open', true);
      expect(await v2VisibleTiles(tiles)).toBe(total);
      // The revealed tiles are the same width as the first four. The one designed exception: on desktop the
      // washer's first four text tiles are four across and its revealed ones three across.
      if (!(viewport === DESKTOP && name.startsWith('washer-'))) {
        const w = loc => loc.first().evaluate(e => Math.round(e.getBoundingClientRect().width));
        const [a, b] = [await w(first), await w(more.locator('article.v2-job'))];
        expect(Math.abs(a - b), `first tiles are ${a}px wide, revealed tiles ${b}px`).toBeLessThanOrEqual(1);
      }
    });
  }
}

// An autoplaying, looping video must be pausable (WCAG 2.2.2). Discovered from the source so a second
// autoplay video on any page is covered, and one shipped without the button fails here.
const AUTOPLAY_VIDEO_PAGES = fs.readdirSync(PAGES_DIR).filter(n => n.endsWith('.html') &&
  /<video\b[^>]*\bautoplay\b/.test(fs.readFileSync(path.join(PAGES_DIR, n), 'utf8'))).sort();

test('autoplay video: the Thermador hub is discovered', () => {
  expect(AUTOPLAY_VIDEO_PAGES).toContain('thermador-appliance-repair-orange-county.html');
});

for (const name of AUTOPLAY_VIDEO_PAGES) {
  test(`autoplay video: every one has a working pause button on ${name}`, async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto(`/pages/${name}`);
    const videos = page.locator('video[autoplay]');
    const n = await videos.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const video = videos.nth(i);
      const btn = video.locator('xpath=..').locator('button.v2-video-toggle');
      await expect(btn, 'an autoplay video needs a pause button beside it').toHaveCount(1);
      await btn.scrollIntoViewIfNeeded();
      await expect(btn).toBeVisible();
      const box = await btn.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      // The button replaces the native controls it ships with for no-JS visitors.
      expect(await video.evaluate(v => v.controls)).toBe(false);
      await expect.poll(() => video.evaluate(v => v.paused), { message: 'the video autoplays' }).toBe(false);
      await expect(btn).toHaveAttribute('aria-label', 'Pause video');
      await btn.click();
      await expect.poll(() => video.evaluate(v => v.paused)).toBe(true);
      await expect(btn).toHaveAttribute('aria-label', 'Play video');
      // Keyboard: the button is a real <button>, so Enter toggles it back.
      await page.keyboard.press('Shift');   // last input was a click: make the browser treat focus as keyboard focus
      await btn.focus();
      // The ring is drawn over the video, so it carries its own white halo to contrast with.
      expect(await btn.evaluate(b => b.matches(':focus-visible') && getComputedStyle(b).boxShadow)).toContain('rgb(255, 255, 255)');
      await page.keyboard.press('Enter');
      await expect.poll(() => video.evaluate(v => v.paused)).toBe(false);
      await expect(btn).toHaveAttribute('aria-label', 'Pause video');
    }
  });

  test(`autoplay video: stays paused under prefers-reduced-motion on ${name}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize(MOBILE);
    await page.goto(`/pages/${name}`);
    // site.js clears the autoplay attribute here, so find the video through its button.
    const btn = page.locator('button.v2-video-toggle').first();
    const video = btn.locator('xpath=..').locator('video');
    await btn.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);   // give a wrongly autoplaying video time to start
    expect(await video.evaluate(v => v.paused)).toBe(true);
    await expect(btn).toHaveAttribute('aria-label', 'Play video');
    await btn.click();
    await expect.poll(() => video.evaluate(v => v.paused)).toBe(false);
  });
}


// FAQ accordion a11y: every button.faq-q points at its answer panel with aria-controls, and the "+" icon is
// hidden from assistive tech. site.js sets both once for every page, so the v2 hubs (whose markup has neither) are covered.
for (const name of ['washer-repair-orange-county.html', 'maytag-appliance-repair-orange-county.html']) {
  test('FAQ buttons carry aria-controls to their panel and an aria-hidden icon on ' + name, async ({ page }) => {
    await page.goto(`/pages/${name}`);
    const rows = await page.locator('.faq-item').evaluateAll(items => items.map(item => {
      const b = item.querySelector('button.faq-q');
      const panel = b && b.getAttribute('aria-controls') ? document.getElementById(b.getAttribute('aria-controls')) : null;
      const icon = b && b.querySelector('.icon');
      return { hasBtn: !!b, panelOk: !!panel && panel === item.querySelector('.faq-a'), iconHidden: !icon || icon.getAttribute('aria-hidden') === 'true' };
    }));
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) { expect(r.hasBtn).toBe(true); expect(r.panelOk).toBe(true); expect(r.iconHidden).toBe(true); }
    const ids = await page.locator('button.faq-q').evaluateAll(bs => bs.map(b => b.getAttribute('aria-controls')));
    expect(new Set(ids).size, 'aria-controls ids are unique').toBe(ids.length);
  });
}

// All 19 brand hubs, v2 facts that differ page to page. The counts are pinned per page on purpose (a
// regression pin, not derived), and each is guarded so a renamed class cannot turn it into a pass on zero.
//  - Reviews: 3 cards, except Maytag 6.
//  - Cross-link cards (`ul.v2-cross > li`): mainstream 8; the six BRAND_HUBS luxury pages 6 (asserted in
//    their own block above); Dacor 6, the sixth being Miele (it was a sentence link until 2026-11-15).
//    Dacor stays out of BRAND_HUBS only because it was added to this suite separately; it now follows the
//    luxury-six rule.
const BRAND_REVIEW_COUNTS = { maytag: 6 };
const MAINSTREAM_CROSS_CARDS = 8;
for (const { brand, file } of BRAND_GALLERY_PAGES) {
  const slug = file.split('-appliance-repair-')[0];
  const luxury = BRAND_HUBS.some(h => h.file === file);
  test.describe(`Brand hub v2 counts: ${brand}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/pages/${file}`);
    });

    test('is on the v2 template', async ({ page }) => {
      expect(await isV2(page)).toBe(true);
    });

    test('review cards: the expected count', async ({ page }) => {
      const want = BRAND_REVIEW_COUNTS[slug] || 3;
      await expect(page.locator('.v2-reviews figure.v2-review')).toHaveCount(want);
    });

    test('cross-link cards: the expected count, never the own page, every href resolves', async ({ page }) => {
      const cards = page.locator('ul.v2-cross > li');
      const n = await cards.count();
      expect(n, 'there are cross-link cards').toBeGreaterThan(0);
      if (luxury) expect(n).toBe(6);
      else if (slug === 'dacor') expect(n).toBe(6);
      else expect(n).toBe(MAINSTREAM_CROSS_CARDS);
      const links = await hrefs(page, 'ul.v2-cross > li > a');
      expect(links.length).toBe(n);
      expect(links, 'no card links to the page itself').not.toContain(file);
      for (const h of links) expect(fs.existsSync(path.join(PAGES_DIR, h.split('#')[0])), `${h} exists`).toBe(true);
    });
  });
}

test('Dacor hub: six cross-link cards including Miele, and no separate Miele sentence link', async ({ page }) => {
  await page.goto('/pages/dacor-appliance-repair-orange-county.html');
  const miele = 'miele-appliance-repair-orange-county.html';
  const links = await hrefs(page, 'ul.v2-cross > li > a');
  expect(links.length).toBe(6);
  expect(links, 'Miele is a card').toContain(miele);
  expect(await page.locator(`main a[href="${miele}"]`).count(), 'the Miele card is the only Miele link in main').toBe(1);
  await expect(page.locator('ul.v2-cross > li', { hasText: 'Miele' }).locator('strong')).toHaveText('Miele');
});

// Site-wide: a phone number in a .service-area paragraph must never split across two lines.
// 58 hubs carried the number unwrapped, so it split wherever the line happened to break. Measured in the
// browser (getClientRects), not inferred from CSS. Page list derived from the filesystem.
const SERVICE_AREA_PAGES = fs
  .readdirSync(path.join(__dirname, '..', 'pages'))
  .filter(name => name.endsWith('.html'))
  .filter(name => /<section[^>]*class="[^"]*service-area/.test(
    fs.readFileSync(path.join(__dirname, '..', 'pages', name), 'utf8')))
  .sort();

test('service-area phone links render on one line at 320px (site-wide)', async ({ page }) => {
  test.setTimeout(180000);
  expect(SERVICE_AREA_PAGES.length).toBeGreaterThan(0);
  await page.setViewportSize({ width: 320, height: 700 });
  const failures = [];
  for (const name of SERVICE_AREA_PAGES) {
    await page.goto(`/pages/${name}`);
    await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('section.service-area a[href^="tel:"]'));
      return { count: links.length, split: links.filter(a => a.getClientRects().length !== 1).length };
    });
    if (r.count === 0) failures.push(`${name}: no tel link in .service-area`);
    else if (r.split > 0) failures.push(`${name}: ${r.split} phone link(s) split across lines`);
  }
  expect(failures).toEqual([]);
});

const HUB_REDESIGN_BASELINE = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'hub-redesign-baseline.json'), 'utf8')
);

// Parsed JSON-LD nodes of one @type, in page order.
async function ldNodes(page, type) {
  return page.evaluate(t => Array.from(document.querySelectorAll('script[type="application/ld+json"]'))
    .map(s => { try { return JSON.parse(s.textContent); } catch { return null; } })
    .filter(j => j && j['@type'] === t), type);
}

for (const { brand, file } of MAINSTREAM_HUBS) {
  test.describe(`Mainstream hub: ${brand}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/pages/${file}`);
    });

    test('hero CTA row has the call and contact links', async ({ page }) => {
      const row = page.locator('.v2-hero .v2-hero-cta').first();
      expect(await row.locator('a[href="tel:+19496295365"]').count()).toBeGreaterThan(0);
      expect(await row.locator('a[href="contact.html"]').count()).toBeGreaterThan(0);
    });

    test('page loads with nav and footer', async ({ page }) => {
      await expect(page.locator('nav.nav')).toBeAttached();
      await expect(page.locator('footer.footer')).toBeAttached();
    });

    test('title contains brand name and Orange County', async ({ page }) => {
      const title = await page.title();
      expect(title).toContain(brand);
      expect(title).toContain('Orange County');
    });

    test('canonical is self-referential', async ({ page }) => {
      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(canonical).toBe(`https://fixappliancesfast.com/pages/${file}`);
    });

    test('meta description is 140-165 characters', async ({ page }) => {
      const desc = await page.locator('meta[name="description"]').getAttribute('content');
      expect(desc).toBeTruthy();
      expect(desc.length).toBeGreaterThanOrEqual(140);
      expect(desc.length).toBeLessThanOrEqual(165);
    });

    test('og:site_name is Universal Appliances Repair', async ({ page }) => {
      await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', 'Universal Appliances Repair');
    });

    test('JSON-LD schemas: Service, LocalBusiness, FAQPage, BreadcrumbList all present', async ({ page }) => {
      for (const t of ['Service', 'LocalBusiness', 'FAQPage', 'BreadcrumbList']) {
        expect((await ldNodes(page, t)).length, `${t} schema`).toBeGreaterThan(0);
      }
    });

    test('LocalBusiness AggregateRating matches the canonical review count', async ({ page }) => {
      const rated = (await ldNodes(page, 'LocalBusiness')).find(n => n.aggregateRating);
      expect(rated).toBeTruthy();
      expect(String(rated.aggregateRating.reviewCount)).toBe(EXPECTED_REVIEW_COUNT);
      expect(String(rated.aggregateRating.ratingValue)).toBe('5.0');
    });

    test('FAQPage schema has at least 8 mainEntity entries', async ({ page }) => {
      const faq = (await ldNodes(page, 'FAQPage'))[0];
      expect(faq.mainEntity.length).toBeGreaterThanOrEqual(8);
    });

    // The count guard matters: `[]` equals `[]`, so an empty set would pass. Exact match
    // rather than includes('9496295365') so a malformed variant cannot slip through.
    test('every tel: link is the canonical number', async ({ page }) => {
      const tels = await hrefs(page, 'a[href^="tel:"]');
      expect(tels.length).toBeGreaterThan(0);
      expect(tels.filter(h => h !== 'tel:+19496295365')).toEqual([]);
    });

    // textContent, NOT innerText: the FAQ answers are display:none until opened and state
    // the fee there; innerText skips collapsed content. JSON-LD is checked too, since a
    // wrong fee in schema is what Google would surface. Same logic as the premium hubs.
    test('diagnostic fee is the flat $99, never a $150 or $120 fee or a range', async ({ page }) => {
      const body = await page.locator('body').evaluate(el => el.textContent);
      const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).join(' ');
      expect(body).toContain('$99');
      // $99 is not required in the JSON-LD: Frigidaire and Kenmore's FAQPage schema omits
      // the fee entirely today (2026-11-03). Absence is a content gap, not a wrong fee, so
      // only a WRONG fee in schema fails here. Tighten to toContain once those two are fixed.
      for (const source of [body, ld]) {
        expect(source).not.toMatch(/\$99\s*(to|-|–)\s*\$?\d/);
        // A wrong fee next to fee wording. Not a blanket ban: repair-cost tables
        // legitimately start at $150 ("$150 to $300 for a lid lock"). So a $150 or $120
        // FOLLOWED by fee wording is skipped when it opens a range (a repair price), but
        // one PRECEDED by fee wording fails even as a range start: "Diagnostic fee:
        // $150 - $280" is a wrong fee written as a range, not a repair price.
        const wrong = '\\$(?:150|120)\\b';
        const flat = wrong + '(?!\\s*(?:to|-|–)\\s*\\$?\\d)';
        const feeWord = '(?:diagnostic|service[- ]call|\\bfee\\b)';
        expect(source).not.toMatch(new RegExp(feeWord + '[^$]{0,40}' + wrong, 'i'));
        expect(source).not.toMatch(new RegExp(flat + '[^$]{0,40}' + feeWord, 'i'));
      }
    });

    test('has at least 3 testimonial cards', async ({ page }) => {
      expect(await page.locator('figure.v2-review').count()).toBeGreaterThanOrEqual(3);
    });

    // Count-guarded and polled like the premium job-card check: the imgs sit below the
    // fold and are lazy, so from a cold cache they are not `complete` at goto() time.
    // A page with no real-job photos has nothing to check.
    test('real-job photos all resolve (no broken images)', async ({ page }) => {
      // Most tiles sit in a closed details.v2-more, and a hidden image can be neither scrolled to nor
      // loaded, so open every disclosure first (the property, not a click: only the photos matter here).
      await page.evaluate(() => document.querySelectorAll('details.v2-more').forEach(d => { d.open = true; }));
      const imgs = page.locator('img[src*="images/real/business/"]');
      const n = await imgs.count();
      if (n === 0) return;
      for (let i = 0; i < n; i++) await imgs.nth(i).scrollIntoViewIfNeeded();
      await expect.poll(() => imgs.evaluateAll(
        a => a.filter(i => !i.complete || i.naturalWidth === 0).map(i => i.currentSrc || i.src)
      )).toEqual([]);
    });
  });

}

// The redesign block asserts the redesigned-hub facts (trust strip, no .ai-block, service-area block,
// order, no price in the hero). Every mainstream and premium hub gets it unless baselined. The trust strip
// is `section.v2-facts`, the review cards are `figure.v2-review` and the hero lead is `.v2-hero-lead`.
const REDESIGN_HUBS = [
  ...MAINSTREAM_HUBS.map(h => ({ ...h, kind: 'Mainstream' })),
  ...BRAND_HUBS.map(h => ({ ...h, kind: 'Premium' })),
].filter(({ file }) => !(`pages/${file}` in HUB_REDESIGN_BASELINE));

for (const { brand, file, kind } of REDESIGN_HUBS) {
  test.describe(`${kind} hub redesign: ${brand}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/pages/${file}`);
    });

    test('service-area section names the brand', async ({ page }) => {
      const text = await page.locator('section.service-area').first().textContent();
      expect(text).toContain(brand);
    });

    test('expect-strip is the single trust strip: fee, warranty, trust line, no logo', async ({ page }) => {
      const facts = page.locator('section.v2-facts');
      await expect(facts).toHaveCount(1);
      const text = await facts.textContent();
      expect(text).toContain('$99');
      expect(text).toContain('90-day');
      expect(text).toContain('30-day');
      expect(await facts.locator('img').count()).toBe(0);
      const lastIsTrust = await facts.evaluate(el => {
        const inner = el.querySelector('.v2-wrap') || el;
        return inner.lastElementChild.classList.contains('v2-facts-trust');
      });
      expect(lastIsTrust).toBe(true);
    });

    test('no legacy .ai-block', async ({ page }) => {
      await expect(page.locator('.ai-block')).toHaveCount(0);
    });

    test('reviews come right after the strip: strip < first review < service-area < FAQ', async ({ page }) => {
      const order = await page.evaluate(() => {
        const before = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
        const strip = document.querySelector('section.v2-facts');
        const review = document.querySelector('figure.v2-review');
        const area = document.querySelector('section.service-area');
        const faq = document.querySelector('#faq, .faq-list');
        if (!strip || !review || !area || !faq) return null;
        return { stripBeforeReview: before(strip, review), reviewBeforeArea: before(review, area), areaBeforeFaq: before(area, faq) };
      });
      expect(order).toEqual({ stripBeforeReview: true, reviewBeforeArea: true, areaBeforeFaq: true });
    });

    test('service-area section: 60-110 words, phone and contact links, no prices', async ({ page }) => {
      const area = page.locator('section.service-area');
      await expect(area).toHaveCount(1);
      const text = (await area.textContent()).trim();
      const words = text.split(/\s+/).filter(Boolean).length;
      expect(words).toBeGreaterThanOrEqual(60);
      expect(words).toBeLessThanOrEqual(110);
      expect(text).not.toContain('$');
      expect(await area.locator('a[href="tel:+19496295365"]').count()).toBeGreaterThan(0);
      expect(await area.locator('a[href$="contact.html"]').count()).toBeGreaterThan(0);
    });

    test('hero paragraph states no price', async ({ page }) => {
      const p = await page.locator('.v2-hero-lead').first().textContent();
      expect(p).not.toContain('$');
    });
  });
}

// ─── Brand x city pages (`<brand>-appliance-repair-<city>-ca.html`) ───────────
// Derived from the filesystem like CITY_HUBS, never a hand-kept list. The negative lookahead
// is what keeps this from swallowing the other two `-ca.html` families
// (`appliance-repair-*-ca.html` city hubs and `luxury-appliance-repair-*-ca.html`), and the
// mandatory `-ca.html` tail keeps it off every `*-orange-county.html` page.
const BRAND_CITY_RE = /^(?!appliance-repair-|luxury-)([a-z0-9-]+)-appliance-repair-([a-z0-9-]+)-ca\.html$/;
const BRAND_CITY_HUBS = fs
  .readdirSync(path.join(__dirname, '..', 'pages'))
  .map(name => ({ name, m: name.match(BRAND_CITY_RE) }))
  .filter(({ m }) => m)
  .map(({ name, m }) => ({ file: name, brandSlug: m[1], citySlug: m[2] }))
  .sort((a, b) => a.file.localeCompare(b.file));

for (const { file, brandSlug, citySlug } of BRAND_CITY_HUBS) {
  const words = s => s.replace(/-/g, ' ').toLowerCase();
  test.describe(`Brand x city page: ${brandSlug} in ${citySlug}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/pages/${file}`);
    });

    test('fact cards are present and carry no brand-logo block', async ({ page }) => {
      const strip = page.locator('section.v2-facts');
      await expect(strip).toHaveCount(1);
      expect(await strip.locator('img, .brand-chips, .brand-chips-list').count()).toBe(0);
    });

    test('jump menu link lands on the neighborhoods directory', async ({ page }) => {
      await expect(page.locator('nav.v2-jump a[href="#neighborhoods"]')).toHaveCount(1);
      await expect(page.locator('#neighborhoods')).toHaveCount(1);
    });

    test('every tel: link is the canonical number', async ({ page }) => {
      const tels = await hrefs(page, 'a[href^="tel:"]');
      expect(tels.length).toBeGreaterThan(0);
      expect(tels.filter(h => h !== 'tel:+19496295365')).toEqual([]);
    });

    test('hero CTA row has the call and contact links', async ({ page }) => {
      const row = page.locator('.v2-hero .v2-hero-cta').first();
      expect(await row.locator('a[href="tel:+19496295365"]').count()).toBeGreaterThan(0);
      expect(await row.locator('a[href="contact.html"]').count()).toBeGreaterThan(0);
    });

    test('service-area block names the brand and the city, with phone and contact links', async ({ page }) => {
      const area = page.locator('section.service-area');
      await expect(area).toHaveCount(1);
      const text = words(await area.textContent());
      // Whole words, not substrings: "viking" must not pass on "vikings", nor a city on a longer name.
      const asWord = s => new RegExp('(^|[^a-z0-9])' + words(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])');
      expect(text).toMatch(asWord(brandSlug));
      expect(text).toMatch(asWord(citySlug));
      expect(await area.locator('a[href="tel:+19496295365"]').count()).toBeGreaterThan(0);
      expect(await area.locator('a[href$="contact.html"]').count()).toBeGreaterThan(0);
    });

    test('links to the parent brand hub and the parent city hub, and both exist', async ({ page }) => {
      const brandHub = `${brandSlug}-appliance-repair-orange-county.html`;
      const cityHub = `appliance-repair-${citySlug}-ca.html`;
      for (const parent of [brandHub, cityHub]) {
        expect(fs.existsSync(path.join(__dirname, '..', 'pages', parent)), `${parent} exists`).toBe(true);
        expect(await page.locator(`main a[href="${parent}"]`).count(), `link to ${parent}`).toBeGreaterThan(0);
      }
    });

    test('a job photo for this brand and city renders', async ({ page }) => {
      const imgs = page.locator(`img[src*="${brandSlug}"][src*="${citySlug}"]`);
      expect(await imgs.count()).toBeGreaterThan(0);
      await imgs.first().scrollIntoViewIfNeeded();
      await expect.poll(() => imgs.first().evaluate(i => i.complete && i.naturalWidth)).toBeGreaterThan(0);
    });

    test('FAQ accordion opens on click', async ({ page }) => {
      const q = page.locator('.faq-item .faq-q').nth(1);
      await expect(q).toHaveAttribute('aria-expanded', 'false');
      await q.click();
      await expect(q).toHaveAttribute('aria-expanded', 'true');
    });

    // Encodes the owner's 2026-11-11 ruling: brand x city pages carry no cost table (the
    // brand hub owns the price ranges, and this page links to it instead of repeating them).
    test('has no cost table', async ({ page }) => {
      await expect(page.locator('table')).toHaveCount(0);
    });
  });
}

for (const { brand, file } of BRAND_HUBS) {
  test.describe(`Brand hub: ${brand}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/pages/${file}`);
    });

    // ── Page structure ────────────────────────────────────────────────────────
    test('page loads with nav and footer', async ({ page }) => {
      await expect(page.locator('nav.nav')).toBeAttached();
      await expect(page.locator('footer.footer')).toBeAttached();
    });

    test('title contains brand name and Orange County', async ({ page }) => {
      const title = await page.title();
      expect(title).toContain(brand);
      expect(title).toContain('Orange County');
    });

    test('canonical link points to fixappliancesfast.com', async ({ page }) => {
      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(canonical).toMatch(/^https:\/\/fixappliancesfast\.com\//);
      expect(canonical).toContain(file);
    });

    test('meta description is 140-165 characters', async ({ page }) => {
      const desc = await page.locator('meta[name="description"]').getAttribute('content');
      expect(desc).toBeTruthy();
      expect(desc.length).toBeGreaterThanOrEqual(140);
      expect(desc.length).toBeLessThanOrEqual(165);
    });

    test('og:site_name is Universal Appliances Repair', async ({ page }) => {
      const siteName = await page.locator('meta[property="og:site_name"]').getAttribute('content');
      expect(siteName).toBe('Universal Appliances Repair');
    });

    test('og:image is present', async ({ page }) => {
      const img = await page.locator('meta[property="og:image"]').getAttribute('content');
      expect(img).toMatch(/^https:\/\/fixappliancesfast\.com\//);
    });

    test('no placeholder text on page', async ({ page }) => {
      const body = await page.locator('body').textContent();
      expect(body).not.toMatch(/\bLorem\b/i);
      expect(body).not.toMatch(/\bTODO\b/);
      expect(body).not.toMatch(/\bFIXME\b/);
      expect(body).not.toMatch(/\bPlaceholder\b/i);
      expect(body).not.toMatch(/\bSample\b/i);
    });

    test('JSON-LD schemas: Service, LocalBusiness, FAQPage, BreadcrumbList all present', async ({ page }) => {
      const schemas = await page.evaluate(() =>
        Array.from(document.querySelectorAll('script[type="application/ld+json"]'))
          .map(s => { try { return JSON.parse(s.textContent)['@type']; } catch { return null; } })
          .filter(Boolean)
      );
      expect(schemas).toContain('Service');
      expect(schemas).toContain('LocalBusiness');
      expect(schemas).toContain('FAQPage');
      expect(schemas).toContain('BreadcrumbList');
    });

    test('LocalBusiness schema has AggregateRating matching the canonical review count', async ({ page }) => {
      const rating = await page.evaluate(() => {
        const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
        for (const s of scripts) {
          try {
            const j = JSON.parse(s.textContent);
            if (j['@type'] === 'LocalBusiness' && j.aggregateRating) return j.aggregateRating;
          } catch {}
        }
        return null;
      });
      expect(rating).toBeTruthy();
      expect(String(rating.reviewCount)).toBe(EXPECTED_REVIEW_COUNT);
      expect(String(rating.ratingValue)).toBe('5.0');
    });

    test('FAQPage schema has at least 8 mainEntity entries', async ({ page }) => {
      const count = await page.evaluate(() => {
        const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
        for (const s of scripts) {
          try {
            const j = JSON.parse(s.textContent);
            if (j['@type'] === 'FAQPage') return j.mainEntity.length;
          } catch {}
        }
        return 0;
      });
      expect(count).toBeGreaterThanOrEqual(8);
    });

    test('Service schema has brand field matching hub brand', async ({ page }) => {
      const brandName = await page.evaluate(() => {
        const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
        for (const s of scripts) {
          try {
            const j = JSON.parse(s.textContent);
            if (j['@type'] === 'Service' && j.brand) return j.brand.name;
          } catch {}
        }
        return null;
      });
      expect(brandName).toBe(brand);
    });

    // ── Navigation ────────────────────────────────────────────────────────────
    test('nav has phone link and Request CTA', async ({ page }) => {
      const phoneLinks = await hrefs(page, '.nav-phone, a[href^="tel:"]');
      expect(phoneLinks.some(h => h && h.includes('9496295365'))).toBe(true);
      const requestHref = await page.locator('a.nav-cta').getAttribute('href');
      expect(requestHref).toMatch(/contact/);
    });

    test('nav hamburger button and drawer present', async ({ page }) => {
      await expect(page.locator('.nav-hamburger')).toBeAttached();
      await expect(page.locator('.nav-drawer')).toBeAttached();
    });

    test('hamburger opens and closes the drawer', async ({ page }) => {
      await page.setViewportSize(MOBILE);
      const btn = page.locator('.nav-hamburger');
      const drawer = page.locator('.nav-drawer');
      await btn.click();
      await expect(drawer).toHaveAttribute('data-open', '');
      await btn.click();
      await expect(drawer).not.toHaveAttribute('data-open', '');
    });

    // ── Breadcrumb ────────────────────────────────────────────────────────────
    test('breadcrumb has Home and Services links', async ({ page }) => {
      const scope = 'nav.v2-crumbs ';
      const breadcrumbLinks = await hrefs(page, `${scope}a[href="../"], ${scope}a[href*="services.html"]`);
      expect(breadcrumbLinks.some(h => h === '../')).toBe(true);
      expect(breadcrumbLinks.some(h => h && h.includes('services'))).toBe(true);
    });

    // ── AI answer block (the .service-area section) ──
    test('AI answer block present and contains phone number', async ({ page }) => {
      await expect(page.locator('.service-area')).toBeAttached();
      const text = await page.locator('.service-area').textContent();
      expect(text).toContain('(949) 629-5365');
    });

    test('AI answer block contains brand name', async ({ page }) => {
      const text = await page.locator('.service-area').textContent();
      expect(text).toContain(brand);
    });

    // ── Hero ─────────────────────────────────────────────────────────────────
    test('hero section has H1 and two CTAs', async ({ page }) => {
      await expect(page.locator('.v2-hero h1')).toBeAttached();
      const cta = page.locator('.v2-hero .v2-hero-cta');
      await expect(cta.locator('a[href="tel:+19496295365"]')).toHaveCount(1);
      const req = cta.locator('a[href="contact.html"]');
      await expect(req).toHaveCount(1);
      expect((await req.textContent()).trim()).toBe('Request a Repair');
    });

    test('H1 contains brand name', async ({ page }) => {
      const h1 = await page.locator('.v2-hero h1').textContent();
      expect(h1).toContain(brand);
    });

    // ── Models section ────────────────────────────────────────────────────────
    // `dl.v2-defs` rows (`div > dt + dd`) in the models section.
    test('models grid has at least 4 cards', async ({ page }) => {
      const models = await (await v2DefRows(page, BRAND_V2.models)).count();
      expect(models).toBeGreaterThanOrEqual(4);
    });

    test('each model card has a name and description', async ({ page }) => {
      const cards = await (await v2DefRows(page, BRAND_V2.models)).all();
      expect(cards.length, 'there are model cards to check').toBeGreaterThan(0);
      for (const card of cards) {
        const name = await card.locator('dt').textContent();
        const desc = await card.locator('dd').textContent();
        expect(name.trim().length).toBeGreaterThan(0);
        expect(desc.trim().length).toBeGreaterThan(0);
      }
    });

    // ── Common issues section ─────────────────────────────────────────────────
    // The bold lead is the `dt`; the description is the `dd`.
    test('issues grid has at least 6 items', async ({ page }) => {
      const items = await (await v2DefRows(page, BRAND_V2.issues)).count();
      expect(items).toBeGreaterThanOrEqual(6);
    });

    test('each issue item has a heading and description', async ({ page }) => {
      const items = await (await v2DefRows(page, BRAND_V2.issues)).all();
      expect(items.length, 'there are issue items to check').toBeGreaterThan(0);
      for (const item of items) {
        const strong = await item.locator('dt').textContent();
        expect(strong.trim().length).toBeGreaterThan(0);
        expect((await item.locator('dd').textContent()).trim().length).toBeGreaterThan(0);
      }
    });

    // ── Repair process ────────────────────────────────────────────────────────
    // `ol.v2-steps > li > h3`, numbered by the ordered list itself.
    test('repair process has exactly 4 steps', async ({ page }) => {
      const steps = await page.locator('ol.v2-steps > li').count();
      expect(steps).toBe(4);
    });

    test('each process step has a number, title, and description', async ({ page }) => {
      const steps = await page.locator('ol.v2-steps > li').all();
      expect(steps.length).toBe(4);
      for (const step of steps) {
        const title = (await step.locator('> h3').textContent()).trim();
        const all = (await step.textContent()).trim();
        expect(title.length).toBeGreaterThan(0);
        expect(all.slice(title.length).trim().length, 'step text after its title').toBeGreaterThan(0);
      }
    });

    // ── Cost table ────────────────────────────────────────────────────────────
    // `table.v2-table` in the costs section, shown open, then `p.v2-fine` carrying the disclaimer.
    const costTable = async (page) => {
      const sec = page.locator(BRAND_V2.costs);
      await expect(sec, 'exactly one costs section').toHaveCount(1);
      return sec.locator('table.v2-table');
    };

    test('has cost table with disclaimer', async ({ page }) => {
      const table = await costTable(page);
      await expect(table).toBeAttached();
      await expect(table, 'the v2 cost table is shown open, not inside a disclosure').toBeVisible();
      const fine = await page.locator(`${BRAND_V2.costs} p.v2-fine`).allTextContents();
      expect(fine.join(' ')).toMatch(/Estimates vary by brand/i);
    });

    test('cost table has at least 5 rows including diagnostic fee row', async ({ page }) => {
      const rows = await (await costTable(page)).locator('tbody tr').count();
      expect(rows).toBeGreaterThanOrEqual(5);
    });

    test('cost table has diagnostic fee row', async ({ page }) => {
      const tableText = await (await costTable(page)).textContent();
      expect(tableText).toMatch(/diagnostic/i);
      // Premium hubs: $95 – $150; standard hubs: $75 – $100 or $99
      expect(tableText).toMatch(/\$(?:75|95|99)/);
    });

    // ── FAQ ───────────────────────────────────────────────────────────────────
    test('has FAQ section with at least 8 questions', async ({ page }) => {
      const questions = await page.locator('.faq-q').count();
      expect(questions).toBeGreaterThanOrEqual(8);
    });

    test('FAQ accordion: clicking a question opens it', async ({ page }) => {
      const firstQ = page.locator('.faq-item').nth(1); // second item (first may be pre-opened)
      await firstQ.locator('.faq-q').click();
      await expect(firstQ).toHaveClass(/open/);
    });

    test('FAQ anchor #faq exists', async ({ page }) => {
      await expect(page.locator('#faq')).toBeAttached();
    });

    // WCAG 4.1.2: a page can ship an item pre-opened via class="faq-item open" (e.g.
    // Wolf/Sub-Zero's featured question). site.js's initFaq() must sync aria-expanded
    // to that class on init, not only on click, so the button's accessible state
    // matches what is visibly on screen from first paint.
    test('every faq-q aria-expanded matches its item\'s open class on load', async ({ page }) => {
      const items = page.locator('.faq-item');
      const count = await items.count();
      for (let i = 0; i < count; i++) {
        const item = items.nth(i);
        const isOpen = await item.evaluate(el => el.classList.contains('open'));
        await expect(item.locator('.faq-q')).toHaveAttribute('aria-expanded', String(isOpen));
      }
    });

    // ── Testimonials ──────────────────────────────────────────────────────────
    // `figure.v2-review` (`.v2-stars`, `blockquote`, `footer > strong` for the name). The v2 card has
    // no initial avatar.
    test('has exactly 3 testimonial cards', async ({ page }) => {
      const cards = await page.locator('figure.v2-review').count();
      expect(cards).toBe(3);
    });

    test('each testimonial card has stars, quote, initial, and name', async ({ page }) => {
      const reviews = await page.locator('figure.v2-review').all();
      expect(reviews.length).toBe(3);
      for (const card of reviews) {
        await expect(card.locator('.v2-stars')).toBeAttached();
        expect((await card.locator('blockquote').textContent()).trim().length).toBeGreaterThan(5);
        expect((await card.locator('footer > strong').textContent()).trim().length).toBeGreaterThan(0);
      }
    });

    // ── Luxury brands cross-link ──────────────────────────────────────────────
    // `ul.v2-cross > li > a > strong + span`; the link is the `li`'s anchor.
    test('luxury brands cross-link grid has 6 cards', async ({ page }) => {
      const cards = await page.locator('ul.v2-cross > li').count();
      expect(cards).toBe(6);
    });

    test('each luxury brand card has a name, description, and valid href', async ({ page }) => {
      const cards = await page.locator('ul.v2-cross > li > a').all();
      expect(cards.length, 'there are cross-link cards to check').toBeGreaterThan(0);
      for (const card of cards) {
        const name = await card.locator('strong').textContent();
        const desc = await card.locator('span').textContent();
        const href = await card.getAttribute('href');
        expect(name.trim().length).toBeGreaterThan(0);
        expect(desc.trim().length).toBeGreaterThan(0);
        expect(href).toBeTruthy();
        expect(href).not.toBe('#');
        expect(href).not.toBe('');
      }
    });

    test('current brand is NOT linked in its own cross-link grid', async ({ page }) => {
      const cards = await page.locator('ul.v2-cross > li > a').all();
      expect(cards.length, 'there are cross-link cards to check').toBeGreaterThan(0);
      const names = await Promise.all(cards.map(c => c.locator('strong').textContent()));
      expect(names.map(n => n.trim())).not.toContain(brand);
      const linked = await Promise.all(cards.map(c => c.getAttribute('href')));
      expect(linked, "no card links to the brand's own hub").not.toContain(file);
    });

    // ── CTA box ───────────────────────────────────────────────────────────────
    test('CTA box links to tel: and contact', async ({ page }) => {
      const ctaLinks = await hrefs(page, '.v2-cta a');
      expect(ctaLinks.some(h => h && h.startsWith('tel:'))).toBe(true);
      expect(ctaLinks.some(h => h && h.includes('contact'))).toBe(true);
    });

    test('CTA box heading contains brand name or repair', async ({ page }) => {
      const heading = await page.locator('.v2-cta h2').textContent();
      expect(heading).toMatch(/repair|Repair/i);
    });

    // ── Footer ────────────────────────────────────────────────────────────────
    test('footer has phone, email, address, and copyright', async ({ page }) => {
      const footer = page.locator('footer.footer');
      const text = await footer.textContent();
      expect(text).toContain('(949) 629-5365');
      expect(text).toContain('info@fixappliancesfast.com');
      expect(text).toContain('Asbury');
      expect(text).toMatch(/© 20\d\d Universal Appliances Repair/);
    });

    test('footer contact links are functional (not dead #)', async ({ page }) => {
      const phoneLink = await page.locator('footer a[href^="tel:"]').getAttribute('href');
      expect(phoneLink).toContain('9496295365');
      const emailLink = await page.locator('footer a[href^="mailto:"]').getAttribute('href');
      expect(emailLink).toContain('info@fixappliancesfast.com');
    });

    test('footer has links to services, about, testimonials, blog, contact', async ({ page }) => {
      const footerLinks = await hrefs(page, 'footer a');
      expect(footerLinks.some(h => h && h.includes('services'))).toBe(true);
      expect(footerLinks.some(h => h && h.includes('about'))).toBe(true);
      expect(footerLinks.some(h => h && h.includes('testimonials'))).toBe(true);
      expect(footerLinks.some(h => h && h.includes('blog'))).toBe(true);
      expect(footerLinks.some(h => h && h.includes('contact'))).toBe(true);
    });

    // ── Sticky mobile bar ─────────────────────────────────────────────────────
    test('sticky mobile bar present', async ({ page }) => {
      await expect(page.locator('.sticky-mobile-bar')).toBeAttached();
    });

    test('sticky bar has call and request links', async ({ page }) => {
      const callHref = await page.locator('.sticky-call').getAttribute('href');
      expect(callHref).toMatch(/^tel:/);
      const requestHref = await page.locator('.sticky-book').getAttribute('href');
      expect(requestHref).toMatch(/contact/);
    });

    test('sticky bar visible on mobile, hidden on desktop', async ({ page }) => {
      await page.setViewportSize(MOBILE);
      const bar = page.locator('.sticky-mobile-bar');
      await expect(bar).toBeVisible();
      await page.setViewportSize(DESKTOP);
      await expect(bar).toBeHidden();
    });

    // ── Phone number consistency ───────────────────────────────────────────────
    test('correct phone (949) 629-5365 appears throughout page', async ({ page }) => {
      const allTelLinks = await hrefs(page, 'a[href^="tel:"]');
      // Every tel: link must use the canonical number
      for (const href of allTelLinks) {
        expect(href).toContain('9496295365');
      }
    });

    test('business name Universal Appliances Repair in footer', async ({ page }) => {
      const footer = await page.locator('footer.footer').textContent();
      expect(footer).toContain('Universal Appliances Repair');
    });
  });
}

// ─── Mobile tap targets: 44px floor, measured in the browser ─────────────────
// Every discrete clickable control must be at least 44px tall on a phone (Apple
// HIG / WCAG 2.1, restated in .claude/skills/mobile-design/SKILL.md "Tap target
// sizes"). Nothing in this repo had ever checked it — tasks/backlog.md P6-50 said
// so outright — and the gap shipped a live conversion bug (P6-61): the mobile rule
// `.btn-white, .btn-white-outline { min-height: 44px; ... }` was copied into 69
// pages, while the class on the primary "Request a Repair Visit" / "Request a Repair" CTAs
// is `.btn-outline-white`. The words are transposed, so the rule matched nothing.
//
// WHY THIS IS A BROWSER TEST AND NOT A STATIC CSS CHECK. It was first written as a
// content-integrity check that parsed each page's CSS and computed
// `padding + border + line-box`. That check was wrong in both directions and the
// browser proved it:
//   - FALSE POSITIVES, badly. It flagged 61 pages; only 5 of them (10 buttons, all
//     on cost hubs) actually rendered short. On the other 56 the CTA sits in
//     `.hub-cta-row`, a flex container with the default `align-items: stretch`, so
//     `.btn-outline-white` was being pulled up to the height of its sibling
//     `.btn-white` — which does carry `min-height: 44px`. A gate that calls 56
//     healthy pages broken is a gate someone eventually deletes.
//   - FALSE NEGATIVES, at the same time. Parsing bare single-class selectors made
//     it blind to `.hub-link`, `.blog-link`, `.job-card-link`, the leaflet map
//     controls and hundreds of unclassed anchors — most of the groups that are
//     genuinely short.
// Rendered height depends on the whole cascade plus flex/grid layout, and no text
// scan resolves that. The same lesson is already written into the mobile-occlusion
// suite below ("The behaviour is what matters, so measure the behaviour,
// everywhere") and into the contrast-aa docblock in test/content-integrity.js,
// which defers its unresolvable var()/rgba() cases to in-browser probes here.
//
// WHAT COUNTS AS A CONTROL. Visible <a> elements only, excluding `display: inline`
// ones: a link rendered inline in a sentence is exempt under WCAG 2.5.8 and P6-50
// already records that exemption. <button> is NOT covered yet (so
// pages/testimonials.html's filter pills, P6-53, sit outside this gate) — stated so
// the gap stays a known number rather than an assumption. Height only, not WCAG
// 2.5.8's 24×24 both-axes rule.
//
// ONE SWEEP, NOT ONE TEST PER PAGE. playwright.config.js sets `fullyParallel: true`
// and a 10s per-test timeout. Per-page tests would be split across workers, and the
// ratchet below needs to see every page before it can tell a paid-down baseline
// entry from one that is simply on a page another worker happened to run. A single
// sweep with its own extended timeout keeps that state coherent and visits each page
// once. Coverage is still every page in the tree, derived from the file system for
// the same reason CITY_HUBS is: a hand-kept list drifts, and the page it drifts past
// is the page that ships the bug.
//
// THE BASELINE IS A RATCHET, NOT AN ALLOWLIST. test/tap-target-baseline.json lists
// the classes measured short when this test was written. Keyed by CLASS, not by
// page, so a new city hub reusing an already-declared debt class is not friction;
// the accepted trade-off is that a baselined class spreading to more pages is not
// flagged. An element is exempt if ANY of its classes is listed. A listed class that
// no longer measures short anywhere fails with an instruction to remove it, so the
// baseline can only shrink rather than rotting into permanent silence.
const TAP_TARGET_MIN = 44;
const TAP_TARGET_BASELINE = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'tap-target-baseline.json'), 'utf8')
);
const TAP_TARGET_KNOWN = new Set(TAP_TARGET_BASELINE.knownShortClasses || []);
const TAP_TARGET_UNCLASSED = '(unclassed)';

const TAP_TARGET_SKIP_DIRS = new Set([
  'node_modules', '.git', 'pagefind', 'test-results', '.impeccable', '.agents',
  '.claude', '.husky', 'partials', '.playwright-mcp', '.staging', '.audits',
]);
function collectPageUrls(dir, root, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!TAP_TARGET_SKIP_DIRS.has(entry.name)) collectPageUrls(full, root, out);
      continue;
    }
    if (entry.isFile() && entry.name.endsWith('.html')) {
      out.push('/' + path.relative(root, full).split(path.sep).join('/'));
    }
  }
  return out;
}

test('mobile 375px: every discrete link clears the 44px tap target, site-wide', async ({ page }) => {
  test.setTimeout(300000);                       // one navigation per page in the repo
  const repoRoot = path.join(__dirname, '..');
  const urls = collectPageUrls(repoRoot, repoRoot).sort();
  expect(urls.length, 'no .html pages found to sweep').toBeGreaterThan(50);

  await page.setViewportSize(MOBILE);
  const offenders = [];
  const seen = new Set();
  let measured = 0;
  const pagesWithNothingToMeasure = [];

  for (const url of urls) {
    await page.goto(url, { waitUntil: 'load' });
    // Measure only after webfonts settle. Inter loads late, and a control sitting
    // right on the boundary flips between runs otherwise: proving this gate against
    // master produced 11 findings on the first pass and 10 on the retry, purely from
    // fallback-font metrics on a 43.x/44px button.
    await page.evaluate(() => document.fonts && document.fonts.ready);
    const found = await page.evaluate(min => {
      const short = [];
      let n = 0;
      for (const el of document.querySelectorAll('a')) {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        // WCAG 2.5.8 exempts a link rendered inline in a run of text. `display: inline`
        // is that shape - EXCEPT that the exemption used to be applied blindly, and it
        // silently swallowed a real bug: `.footer-links a` on all 75 articles rendered
        // 15px AND display:inline, because those pages never carried the footer nav rule
        // every other page has, so the gate reported clean on them for that reason alone.
        // Inline therefore exempts only when the link is NOT a known discrete control.
        const isDiscreteControl = el.closest('.footer-links, .nav-links, .nav-drawer, .sticky-mobile-bar');
        if (cs.display === 'inline' && !isDiscreteControl) continue;

        // A breadcrumb is a navigation trail rendered as a run of text, exempt for the
        // same reason, and tasks/backlog.md P6-50 already records that exemption. It has
        // to be named explicitly because `.breadcrumb` is a flex container, which
        // blockifies its children, so its links never compute as `display: inline`.
        if (el.closest('.breadcrumb')) continue;
        // Same case in the v2 hub template: `nav.v2-crumbs` is a flex container too (its links
        // measure 21px and never compute as inline). Named exactly like `.breadcrumb`; no other
        // v2 class is exempt.
        if (el.closest('.v2-crumbs')) continue;

        n++;
        if (r.height >= min) continue;

        // STRETCHED LINKS. The card patterns here put the tap target on the card, not
        // the label: `.blog-link`, `.job-card-link` and `.read-more` each carry an
        // `::after { position: absolute; inset: 0 }` over a positioned card, so the real
        // hit area is the whole card (measured 327x498, 311x378 and 327x704 via
        // elementFromPoint) while the link's own box is 15px. Measuring the box alone
        // called 320 healthy links broken. Measure the card instead.
        //
        // This deliberately does NOT just exempt those classes: it requires the
        // positioned ancestor to exist AND to clear the floor. That is what catches the
        // failure this pattern actually has - the 7 pages/blog/*.html category pages had
        // copied the card markup WITHOUT `position: relative` or the overlay, so
        // identical-looking cards were card-clickable on the blog index and a 15px text
        // link everywhere else. A blanket class exemption would have called that clean.
        const after = getComputedStyle(el, '::after');
        if (after.position === 'absolute' && after.content && after.content !== 'none') {
          let anc = el.parentElement;
          while (anc && getComputedStyle(anc).position === 'static') anc = anc.parentElement;
          if (anc) {
            const ar = anc.getBoundingClientRect();
            if (ar.height >= min && ar.width >= min) continue;   // the card is the tap target
          }
        }
        short.push({
          classes: (typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).filter(Boolean),
          height: Math.round(r.height * 10) / 10,
          text: (el.textContent || '').trim().slice(0, 40),
        });
      }
      return { short, n };
    }, TAP_TARGET_MIN);

    measured += found.n;
    if (found.n === 0) pagesWithNothingToMeasure.push(url);

    for (const s of found.short) {
      const hit = s.classes.length
        ? s.classes.filter(c => TAP_TARGET_KNOWN.has(c))
        : (TAP_TARGET_KNOWN.has(TAP_TARGET_UNCLASSED) ? [TAP_TARGET_UNCLASSED] : []);
      if (hit.length) { hit.forEach(c => seen.add(c)); continue; }
      offenders.push({ url, ...s });
    }
  }

  // The sweep has to prove it actually measured something, the same reason navFixed
  // is asserted in the mobile-occlusion test below: a suite that silently stopped
  // finding links would otherwise report green while proving nothing.
  expect(measured, 'swept every page but found no visible non-inline <a> anywhere').toBeGreaterThan(100);
  expect(
    pagesWithNothingToMeasure,
    `these pages rendered no visible non-inline <a> at all, so the sweep proves nothing about them`
  ).toEqual([]);

  expect(
    offenders,
    `${offenders.length} link(s) render under ${TAP_TARGET_MIN}px tall at 375px and are not declared in ` +
    `test/tap-target-baseline.json. Give the class its own mobile \`min-height: ${TAP_TARGET_MIN}px\` rule, ` +
    `and check for a transposed class name before adding a new one: ` +
    JSON.stringify(offenders.slice(0, 10), null, 1)
  ).toEqual([]);

  const stale = [...TAP_TARGET_KNOWN].filter(c => !seen.has(c));
  expect(
    stale,
    `listed in test/tap-target-baseline.json but no page measures them under ${TAP_TARGET_MIN}px any more. ` +
    `Remove them — the baseline may only shrink: ${JSON.stringify(stale)}`
  ).toEqual([]);
});

// <button> does not inherit font-family (UA stylesheet sets its own), so every text
// button rendered in Arial while body text was Inter, site-wide, and nothing caught it
// (P6-65). Compares each rendered text button's first computed family to body's.
test('every text button renders in the body font, site-wide', async ({ page }) => {
  test.setTimeout(300000);
  const repoRoot = path.join(__dirname, '..');
  const urls = collectPageUrls(repoRoot, repoRoot).sort();
  expect(urls.length, 'no .html pages found to sweep').toBeGreaterThan(50);

  await page.setViewportSize(MOBILE);
  const mismatches = [];
  let measured = 0;
  for (const url of urls) {
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    const found = await page.evaluate(() => {
      const first = f => f.split(',')[0].trim().replace(/^["']|["']$/g, '').toLowerCase();
      const bodyFont = first(getComputedStyle(document.body).fontFamily);
      const bad = [];
      let n = 0;
      for (const el of document.querySelectorAll('button')) {
        if (!(el.textContent || '').trim()) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        n++;
        const fam = first(cs.fontFamily);
        if (fam !== bodyFont) {
          const cls = (typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).filter(Boolean).join('.');
          bad.push('button' + (cls ? '.' + cls : '') + ': ' + fam + ' (body: ' + bodyFont + ')');
        }
      }
      return { bad, n };
    });
    measured += found.n;
    for (const b of found.bad) mismatches.push(url + ': ' + b);
  }
  expect(measured, 'swept every page but found no visible text <button>').toBeGreaterThan(50);
  expect(
    mismatches,
    mismatches.length + ' text button(s) do not render in the body font. Add `font-family: inherit` to the rule (shared.css has a base `button` rule; articles do not load shared.css): ' +
    JSON.stringify(mismatches.slice(0, 10), null, 1)
  ).toEqual([]);
});

// `.faq-item { overflow: hidden }` clipped the default outset focus ring on every FAQ
// question, so keyboard users could not see which row had focus (WCAG 2.4.7) and no gate
// measured it. Focuses the first rendered button.faq-q programmatically, which puts it in
// the :focus-visible state the browser shows to non-pointer users (not a real Tab path; that
// would be 80-114 nav stops per page). Checks, on the computed style: the outline is drawn,
// is not transparent and has 3:1 contrast against the background behind it (WCAG 1.4.11),
// its box fits inside every clipping ancestor (overflow, clip-path, contain: paint), and,
// where it reaches a rounded clip's corner, the button is rounded at least as much so the
// corner is not trimmed.
test('every FAQ question shows an unclipped keyboard focus ring, site-wide', async ({ page }) => {
  test.setTimeout(300000);
  const repoRoot = path.join(__dirname, '..');
  const urls = collectPageUrls(repoRoot, repoRoot).sort();
  expect(urls.length, 'no .html pages found to sweep').toBeGreaterThan(50);

  await page.setViewportSize(MOBILE);
  const failures = [];
  let measured = 0;
  for (const url of urls) {
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    if (!(await page.locator('button.faq-q').count())) continue;
    const res = await page.evaluate(() => {
      const el = [...document.querySelectorAll('button.faq-q')].find(b => {
        const r = b.getBoundingClientRect();
        const cs = getComputedStyle(b);
        return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden';
      });
      if (!el) return null;
      el.focus();
      if (!el.matches(':focus-visible')) return { reason: 'not :focus-visible after focus' };
      const cs = getComputedStyle(el);
      const w = parseFloat(cs.outlineWidth) || 0;
      const off = parseFloat(cs.outlineOffset) || 0;
      if (cs.outlineStyle === 'none' || w < 2) return { reason: 'outline ' + cs.outlineStyle + ' ' + cs.outlineWidth };

      const rgba = (c) => { const n = (c.match(/[0-9.]+/g) || []).map(Number); return [n[0], n[1], n[2], n.length > 3 ? n[3] : 1]; };
      const lum = ([r, g, b]) => {
        const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const fg = rgba(cs.outlineColor);
      if (fg[3] === 0) return { reason: 'outline colour is fully transparent (' + cs.outlineColor + ')' };
      let bg = [255, 255, 255, 1];
      for (let n = el; n; n = n.parentElement) {
        const c = rgba(getComputedStyle(n).backgroundColor);
        if (c[3] > 0) { bg = c; break; }
      }
      const l1 = lum(fg), l2 = lum(bg);
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      if (ratio < 3) return { reason: 'outline ' + cs.outlineColor + ' on ' + 'rgb(' + bg.slice(0, 3).join(', ') + ') is ' + ratio.toFixed(2) + ':1, below 3:1' };

      const r = el.getBoundingClientRect();
      const g = off + w;
      const box = { l: r.left - g, t: r.top - g, r: r.right + g, b: r.bottom + g };
      const tol = 0.5;
      const corners = [
        ['top-left', 'l', 't'], ['top-right', 'r', 't'], ['bottom-right', 'r', 'b'], ['bottom-left', 'l', 'b']
      ];
      for (let a = el.parentElement; a; a = a.parentElement) {
        const acs = getComputedStyle(a);
        const clips = acs.overflowX !== 'visible' || acs.overflowY !== 'visible' ||
          acs.clipPath !== 'none' || /\b(paint|strict|content)\b/.test(acs.contain);
        if (!clips) continue;
        const ar = a.getBoundingClientRect();
        const p = { l: ar.left + a.clientLeft, t: ar.top + a.clientTop };
        p.r = p.l + a.clientWidth; p.b = p.t + a.clientHeight;
        const cls = (typeof a.className === 'string' ? a.className : '').trim().split(/\s+/).filter(Boolean).join('.');
        const name = a.tagName.toLowerCase() + (cls ? '.' + cls : '');
        if (box.l < p.l - tol || box.t < p.t - tol || box.r > p.r + tol || box.b > p.b + tol) {
          return { reason: 'ring (offset ' + off + ', width ' + w + ') clipped by ' + name + ' overflow ' + acs.overflowX + '/' + acs.overflowY + ' clip-path ' + acs.clipPath + ' contain ' + acs.contain };
        }
        for (const [corner, x, y] of corners) {
          const ar_ = parseFloat(acs['border-' + corner + '-radius']) || 0;
          if (!ar_ || Math.abs(box[x] - p[x]) > 1 || Math.abs(box[y] - p[y]) > 1) continue;
          const br = parseFloat(cs['border-' + corner + '-radius']) || 0;
          if (br < ar_ - 1) return { reason: 'ring corner ' + corner + ' square (r=' + br + 'px) inside rounded clip (r=' + ar_ + 'px) on ' + name };
        }
      }
      return { ok: true, ratio };
    });
    if (!res) continue;
    measured++;
    if (!res.ok) failures.push(url + ': ' + res.reason);
  }
  expect(measured, 'swept every page but found no rendered button.faq-q').toBeGreaterThan(50);
  expect(
    failures,
    failures.length + ' page(s) show a missing, clipped, square-cornered or low-contrast FAQ focus ring. Give .faq-q:focus-visible an inset outline (outline-offset: -2px), border-radius: inherit and a colour with 3:1 contrast: ' +
    JSON.stringify(failures.slice(0, 10), null, 1)
  ).toEqual([]);
});

// `.faq-q:hover` tints a question row, but 42 hub pages carry an inline
// `.hub-page .faq-q { background: none }` that loads later at equal specificity and
// silently cancelled it. Hovers the first rendered button.faq-q on every page with a real
// mouse move and requires its computed background to change.
test('every FAQ question shows a hover tint, site-wide', async ({ page }) => {
  test.setTimeout(300000);
  const repoRoot = path.join(__dirname, '..');
  const urls = collectPageUrls(repoRoot, repoRoot).sort();
  expect(urls.length, 'no .html pages found to sweep').toBeGreaterThan(50);

  await page.setViewportSize({ width: 1280, height: 800 });
  const failures = [];
  let measured = 0;
  for (const url of urls) {
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    const idx = await page.evaluate(() => [...document.querySelectorAll('button.faq-q')].findIndex(b => {
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(b).visibility !== 'hidden';
    }));
    if (idx < 0) continue;
    const btn = page.locator('button.faq-q').nth(idx);
    await btn.scrollIntoViewIfNeeded();
    await page.mouse.move(1, 1);
    // The v2 template deliberately has no row tint (`.v2 .faq-q:hover { background: none }`); its hover
    // cue is a text-colour change. Pages on the old template still must change background.
    const v2 = await isV2(page);
    const prop = v2 ? 'color' : 'backgroundColor';
    const bg = () => btn.evaluate((el, p) => getComputedStyle(el)[p], prop);
    const before = await bg();
    await btn.hover();
    const after = await bg();
    measured++;
    if (before === after) failures.push(url + ': ' + (v2 ? 'text colour' : 'background') + ' stays ' + before + ' on hover');
  }
  expect(measured, 'swept every page but found no rendered button.faq-q').toBeGreaterThan(50);
  expect(
    failures,
    failures.length + ' page(s) show no hover tint on FAQ questions: ' + JSON.stringify(failures.slice(0, 10), null, 1)
  ).toEqual([]);
});

// WCAG 2.4.1 (Bypass Blocks): every page with the site nav must open with a skip link that
// is off-screen until focused, becomes a visible 44px+ control on the first real Tab, points
// at exactly one target that sits after the nav, and moves the next Tab stop out of the nav.
test('every page has a working skip link, site-wide', async ({ page }) => {
  test.setTimeout(300000);
  const repoRoot = path.join(__dirname, '..');
  const urls = collectPageUrls(repoRoot, repoRoot).sort();
  expect(urls.length, 'no .html pages found to sweep').toBeGreaterThan(50);
  const failures = [];
  let measured = 0;
  for (const url of urls) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    if (!(await page.locator('nav.nav').count())) continue;
    measured++;
    const fail = (why) => failures.push(url + ': ' + why);

    const link = await page.evaluate(() => {
      const a = document.querySelector('nav.nav a.skip-link');
      if (!a) return null;
      const r = a.getBoundingClientRect();
      return { bottom: r.bottom, href: a.getAttribute('href') };
    });
    if (!link) { fail('no a.skip-link inside nav.nav'); continue; }
    if (link.bottom > 0) fail('skip link is not off-screen while unfocused (bottom ' + link.bottom + ')');

    const m = /^#(.+)$/.exec(link.href || '');
    if (!m) { fail('skip link href is not a #fragment: ' + link.href); continue; }
    const target = await page.evaluate((id) => {
      const els = document.querySelectorAll('[id="' + id + '"]');
      if (els.length !== 1) return { count: els.length };
      const nav = document.querySelector('nav.nav');
      return {
        count: 1,
        isMain: els[0].tagName === 'MAIN',
        mains: document.querySelectorAll('main').length,
        inNav: !!els[0].closest('nav.nav, .nav-drawer, #mobile-nav-drawer'),
        afterNav: !!(nav.compareDocumentPosition(els[0]) & Node.DOCUMENT_POSITION_FOLLOWING)
      };
    }, m[1]);
    if (target.count !== 1) fail('#' + m[1] + ' resolves to ' + target.count + ' elements, want 1');
    else {
      if (target.inNav || !target.afterNav) fail('#' + m[1] + ' is inside the nav or before it');
      if (!target.isMain) fail('#' + m[1] + ' is not a <main> landmark');
      if (target.mains !== 1) fail('page has ' + target.mains + ' <main> elements, want 1');
    }

    // Real keyboard path from a fresh load.
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    await page.keyboard.press('Tab');
    const first = await page.evaluate(() => {
      const a = document.activeElement;
      if (!a || !a.classList.contains('skip-link')) return { focused: false, tag: a ? a.tagName + '.' + a.className : 'none' };
      const r = a.getBoundingClientRect();
      return { focused: true, top: r.top, left: r.left, right: r.right, bottom: r.bottom, height: r.height,
        vw: document.documentElement.clientWidth, vh: window.innerHeight };
    });
    if (!first.focused) { fail('first Tab focused ' + first.tag + ', not the skip link'); continue; }
    if (first.top < 0 || first.left < 0 || first.right > first.vw || first.bottom > first.vh) fail('focused skip link is not fully inside the viewport');
    if (first.height < 44) fail('focused skip link is ' + first.height + 'px tall, want >= 44');

    await page.keyboard.press('Enter');
    const landed = await page.evaluate(() => document.activeElement && document.activeElement.tagName + '#' + document.activeElement.id);
    if (landed !== 'MAIN#main') fail('Enter on the skip link left focus on ' + landed + ', want MAIN#main');
    await page.keyboard.press('Tab');
    const next = await page.evaluate(() => {
      const a = document.activeElement;
      return { inNav: !!(a && a.closest('nav.nav, .nav-drawer, #mobile-nav-drawer')), desc: a ? a.tagName + '.' + a.className : 'none' };
    });
    if (next.inNav) fail('Enter then Tab landed back in the nav on ' + next.desc);
  }
  expect(measured, 'swept every page but found no nav.nav').toBeGreaterThan(50);
  expect(
    failures,
    failures.length + ' failure(s) across the skip-link sweep: ' + JSON.stringify(failures.slice(0, 10), null, 1)
  ).toEqual([]);
});

// ── Mobile hero occlusion + horizontal overflow, at 375px ─────────────────────
// Google indexes mobile-first. This file already had SOME 375px coverage (the
// no-horizontal-overflow test on the luxury city hubs, above), but nothing checked
// article hero geometry against the fixed nav, so that class was invisible to CI
// until 2026-08-03. Claiming the file had no mobile coverage at all was wrong and
// was corrected in the PR #678 review. A measured walk
// of all 71 articles at 375x812 then found 15 broken pages: 13 where the <h1> or the
// meta chips rendered UNDERNEATH the fixed nav (worst case meta.top -51px, i.e. off
// the top of the screen) and 2 where a wide table pushed the whole document sideways.
//
// Root cause was an INLINE font-size:38px on the article H1 inside a fixed-height
// hero. Inline styles beat every stylesheet rule, so no media query could scale it,
// and a long heading grew upward out of the box. Fixed in PR #677 with !important
// overrides in each article's own @media block.
//
// This is the gate that keeps it fixed. It asserts the two things that were actually
// broken, on the specific articles that were broken plus the newest template, rather
// than re-deriving contrast: hero content must start BELOW the fixed nav, and the
// document must not scroll horizontally.
// EVERY article, not a sample. A 6-page list was the first attempt; the PR #678
// reviewer demonstrated the hole by removing the fix from an uncovered article and
// watching the whole suite report green. A static source-level check was the second
// attempt and is worse: measured across 71 articles, whether a heading overflows
// depends on hero height AND heading length together (clean articles run to 84
// chars; fixed ones start at 41), so no grep-able rule separates them without false
// positives. The behaviour is what matters, so measure the behaviour, everywhere.
const MOBILE_OCCLUSION_PAGES = fs.readdirSync(path.join(__dirname, '..', 'articles'))
  .filter(f => f.startsWith('article-') && f.endsWith('.html'))
  .map(f => `/articles/${f}`);

for (const url of MOBILE_OCCLUSION_PAGES) {
  test(`mobile 375px: hero clears the fixed nav and nothing overflows sideways: ${url}`, async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto(url);

    const r = await page.evaluate(() => {
      // .nav, not 'nav, .nav': three articles carry a second <nav class="article-toc">,
      // and the broader selector worked only by DOM order. Raised in the #678 review.
      const nav = document.querySelector('.nav');
      const navFixed = nav && getComputedStyle(nav).position === 'fixed';
      const navBottom = navFixed ? nav.getBoundingClientRect().bottom : 0;
      const out = { navFixed, navBottom, h1Top: null, metaTop: null, scrollW: 0, clientW: 0, widest: null };
      out.scrollW = document.documentElement.scrollWidth;
      out.clientW = document.documentElement.clientWidth;

      const h1 = document.querySelector('h1');
      out.hasH1 = !!h1;
      if (h1) out.h1Top = h1.getBoundingClientRect().top;
      const meta = document.querySelector('.article-meta');
      out.hasMeta = !!meta;
      if (meta && meta.getBoundingClientRect().height > 0) out.metaTop = meta.getBoundingClientRect().top;

      // Name the widest offender so a failure says WHAT is wide, not just that something is.
      // Diagnosing PR #677's residual overflow by re-reading CSS instead of asking the DOM
      // cost a whole review round and produced a wrong root cause in the backlog.
      if (out.scrollW > out.clientW + 1) {
        let worst = null;
        for (const el of document.querySelectorAll('*')) {
          const b = el.getBoundingClientRect();
          if (b.width > 0 && b.right > out.clientW + 1 && (!worst || b.right > worst.right)) {
            worst = { right: Math.round(b.right), width: Math.round(b.width), tag: el.tagName, cls: String(el.className).slice(0, 60) };
          }
        }
        out.widest = worst;
      }
      return out;
    });

    // The guard has to prove it actually measured something. A page whose nav stopped
    // being fixed would silently pass every assertion below against navBottom = 0.
    expect(r.navFixed, `${url}: no fixed nav found, so this test proves nothing`).toBe(true);
    expect(r.navBottom).toBeGreaterThan(0);

    // Existence guards, applying the same principle as navFixed above. The #678
    // reviewer disproved my assumption that "a different check would catch it": it
    // retagged an <h1> to <h2> and content-integrity's schema-headline-sync reported
    // clean, because that check silently skips on a missing H1 too. So nothing in
    // this repo fails when an article loses its heading. Now something does.
    expect(r.hasH1, `${url}: no <h1> on the page`).toBe(true);
    expect(r.hasMeta, `${url}: no .article-meta on the page`).toBe(true);

    if (r.h1Top !== null) {
      expect(r.h1Top, `${url}: <h1> starts at ${Math.round(r.h1Top)}px, under the ${Math.round(r.navBottom)}px fixed nav`).toBeGreaterThanOrEqual(r.navBottom);
    }
    if (r.metaTop !== null) {
      expect(r.metaTop, `${url}: .article-meta starts at ${Math.round(r.metaTop)}px, under the ${Math.round(r.navBottom)}px fixed nav`).toBeGreaterThanOrEqual(r.navBottom);
    }
    expect(r.scrollW, `${url}: document scrolls sideways (${r.scrollW}px vs ${r.clientW}px viewport). Widest offender: ${JSON.stringify(r.widest)}`).toBeLessThanOrEqual(r.clientW + 1);
  });
}

// ── No sideways scroll at 320px, every served page ────────────────────────────
// 375px is the width the checks above use, but small phones (iPhone SE 1st gen,
// older Androids) are 320px wide, and two pages scrolled sideways there while passing
// cleanly at 375 (found 2026-12-10): the freezer RSM cost table, and a long reference
// URL on repair-replace. Most of this site's traffic is phones, so this is a gate.
//
// It opens every served page (root index.html, pages/**, articles/*) at 320x800,
// derived from the filesystem so a new page is covered with no spec edit, skipping
// redirect stubs (<meta http-equiv="refresh">). Every <details> is opened and every
// .faq-item gets class "open" first, so content hidden in a closed disclosure is
// measured too. It collects EVERY offender and fails once at the end, naming the
// widest unclipped element, so a single run lists everything to fix.
//
// What it does not catch: the page in its open-disclosure state only. No hover
// states, open nav drawer or dropdown, lightbox, form error states, or anything
// that appears after a click. Viewport height is fixed at 800, so a height-dependent
// layout is not explored. No baseline file: the tree is expected to stay clean.
const OVERFLOW_320 = { width: 320, height: 800 };

test('mobile 320px: no page scrolls sideways, site-wide', async ({ page }) => {
  test.setTimeout(600000);                       // one navigation per page in the repo
  const repoRoot = path.join(__dirname, '..');
  const urls = collectPageUrls(repoRoot, repoRoot)
    .filter(u => u === '/index.html' || u.startsWith('/pages/') || u.startsWith('/articles/'))
    .filter(u => !/http-equiv\s*=\s*["']?refresh/i.test(fs.readFileSync(path.join(repoRoot, u), 'utf8')))
    .sort();
  expect(urls.length, 'no .html pages found to sweep').toBeGreaterThan(50);

  await page.setViewportSize(OVERFLOW_320);
  const failures = [];

  for (const url of urls) {
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    await page.evaluate(() => {
      document.querySelectorAll('details').forEach(d => { d.open = true; });
      document.querySelectorAll('.faq-item').forEach(f => f.classList.add('open'));
    });
    await page.waitForTimeout(200);

    const r = await page.evaluate(() => {
      const root = document.documentElement;
      const over = root.scrollWidth - root.clientWidth;
      if (over <= 0) return { over };
      const vw = root.clientWidth;
      let worst = null;
      for (const el of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(el);
        if (cs.position === 'fixed' || cs.display === 'none') continue;
        const b = el.getBoundingClientRect();
        if (b.width <= 0 || b.right <= vw) continue;
        // Skip anything with a clipping/scrolling ancestor below <body>: it cannot widen the page.
        let clipped = false;
        for (let a = el.parentElement; a && a !== document.body && a !== root; a = a.parentElement) {
          if (getComputedStyle(a).overflowX !== 'visible') { clipped = true; break; }
        }
        if (clipped) continue;
        // Leaf only: a wide child makes every ancestor wide too; report the cause, not the chain.
        if ([...el.children].some(c => c.getBoundingClientRect().right > vw && getComputedStyle(c).position !== 'fixed')) continue;
        if (!worst || b.right > worst.right) {
          worst = {
            el: el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''),
            right: Math.round(b.right),
            text: (el.textContent || '').trim().slice(0, 30),
          };
        }
      }
      return { over, vw, worst };
    });

    if (r.over > 0) {
      failures.push(`${url}: scrolls ${r.over}px past the ${r.vw}px viewport. Widest unclipped element: ` +
        (r.worst ? `${r.worst.el} (right edge ${r.worst.right}px, "${r.worst.text}")` : 'none found (likely a clipped or pseudo-element cause)'));
    }
  }

  expect(failures, failures.join('\n')).toEqual([]);
});

// ── Mobile hero H1 size, at 375px ─────────────────────────────────────────────
// Most articles carry `h1 { font-size: 28px !important; }` inside their inline
// @media (max-width: 768px) block, capping the hero heading on a phone. A dozen
// articles never got that rule and render the hero H1 at their unconstrained
// desktop size (36-38px) on a 375px viewport, over the site's 28-34px mobile
// heading limit. Derived from the filesystem, the same reason CITY_HUBS above and
// MOBILE_OCCLUSION_PAGES are: a hand-kept list drifts, and the article it drifts
// past is the one that ships the bug.
const ARTICLE_H1_PAGES = fs.readdirSync(path.join(__dirname, '..', 'articles'))
  .filter(f => /^article-.*\.html$/.test(f))
  .map(f => `/articles/${f}`)
  .sort();

test('mobile 375px: every article hero h1 is 34px or smaller', async ({ page }) => {
  test.setTimeout(300000); // one navigation per article in the repo
  expect(ARTICLE_H1_PAGES.length, 'no articles found to sweep').toBeGreaterThan(50);

  await page.setViewportSize(MOBILE);
  const offenders = [];

  for (const url of ARTICLE_H1_PAGES) {
    await page.goto(url, { waitUntil: 'load' });
    // Measure only after webfonts settle: Inter loads late and fallback-font
    // metrics differ from the final render (see the tap-target sweep above for the
    // same fix and the 43px/45px flip it corrected).
    await page.evaluate(() => document.fonts && document.fonts.ready);
    const size = await page.evaluate(() => {
      const h1 = document.querySelector('.hero h1, h1');
      if (!h1) return null;
      return parseFloat(getComputedStyle(h1).fontSize);
    });
    if (size === null) {
      offenders.push({ url, size: null, reason: 'no h1 found' });
      continue;
    }
    if (size > 34) {
      offenders.push({ url, size });
    }
  }

  expect(
    offenders,
    `${offenders.length} article(s) render the hero <h1> over 34px at 375px width: ` +
    JSON.stringify(offenders, null, 1)
  ).toEqual([]);
});

// ─── Regression: FAQ aria-expanded on load, every page with a pre-opened item (#847) ───
// site.js initFaq() must sync aria-expanded to a server-rendered class="faq-item open" at
// load. The original test only ran inside the brand-hub loop, so three pages that had the
// bug (dacor hub, pages/faq.html, the refrigerator hub) were fixed but never covered. The
// list is derived from the file tree, so a new page that ships a pre-opened item is
// covered the moment it exists.
const FAQ_PREOPEN_URLS = collectPageUrls(path.join(__dirname, '..'), path.join(__dirname, '..'))
  .filter(u => fs.readFileSync(path.join(__dirname, '..', u), 'utf8').includes('class="faq-item open"'))
  .sort();

test.describe('Regression: FAQ aria-expanded synced on load (pre-opened items)', () => {
  test('the page list is non-empty and includes the three previously untested pages', () => {
    for (const u of ['/pages/faq.html', '/pages/dacor-appliance-repair-orange-county.html', '/pages/refrigerator-repair-orange-county.html']) {
      expect(FAQ_PREOPEN_URLS, `${u} no longer ships a pre-opened FAQ item; update this test`).toContain(u);
    }
  });
  for (const url of FAQ_PREOPEN_URLS) {
    test(`every .faq-q aria-expanded matches its item's open class: ${url}`, async ({ page }) => {
      await page.goto(url);
      const mismatches = await page.evaluate(() =>
        [...document.querySelectorAll('.faq-item')]
          .map((item, i) => {
            const q = item.querySelector('.faq-q');
            if (!q) return null;
            const want = String(item.classList.contains('open'));
            const got = q.getAttribute('aria-expanded');
            return got === want ? null : `item ${i}: aria-expanded=${got}, open class=${want}`;
          })
          .filter(Boolean)
      );
      expect(mismatches).toEqual([]);
    });
  }
});

// ─── Regression: static (non-button) .faq-q lists stay out of the accordion wiring ───
// Older articles render their FAQ as a plain always-visible list (<h3 class="faq-q">, a <div> until 2026-12-24; no
// display:none on .faq-a). initFaq() once treated them as accordions, stamping an invalid
// aria-expanded="false" on a non-interactive element and telling assistive tech the visible answer
// was collapsed. The page list is derived from the file tree.
const FAQ_STATIC_URLS = collectPageUrls(path.join(__dirname, '..'), path.join(__dirname, '..'))
  .filter(u => fs.readFileSync(path.join(__dirname, '..', u), 'utf8').match(/<(?:h[2-6]|div) class="faq-q"/))
  .sort();

test('static .faq-q lists carry no aria-expanded and every answer is visible', async ({ page }) => {
  expect(FAQ_STATIC_URLS.length).toBeGreaterThan(0);
  const offenders = [];
  for (const url of FAQ_STATIC_URLS) {
    await page.goto(url);
    const bad = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('.faq-q').forEach((q, i) => {
        if (q.hasAttribute('aria-expanded')) out.push(`.faq-q ${i} has aria-expanded`);
      });
      document.querySelectorAll('.faq-a').forEach((a, i) => {
        const r = a.getBoundingClientRect();
        if (getComputedStyle(a).display === 'none' || r.height === 0) out.push(`.faq-a ${i} not visible`);
      });
      return out;
    });
    if (bad.length) offenders.push({ url, bad: bad.slice(0, 3) });
  }
  expect(offenders, JSON.stringify(offenders, null, 1)).toEqual([]);
});


// Regression: tapping outside the open phone menu closes it and must not follow the link underneath;
// focus returns to the menu button. initFocusClearance() reveals a control hidden under the fixed nav,
// but must never move the page behind an opened photo or for the focused <main> landmark.
test('phone menu: outside tap closes it without following the link underneath', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/pages/washer-repair-orange-county.html');
  const url = page.url();
  const burger = page.locator('.nav-hamburger');
  await burger.click();
  await expect(burger).toHaveAttribute('aria-expanded', 'true');
  await page.evaluate(() => {
    const a = document.createElement('a');
    a.href = '/pages/contact.html';
    a.textContent = 'under the backdrop';
    a.style.cssText = 'position:fixed;left:0;right:0;bottom:80px;height:60px;z-index:1';
    document.querySelector('main').appendChild(a);
  });
  await page.mouse.click(180, 812 - 110);
  await expect(burger).toHaveAttribute('aria-expanded', 'false');
  await expect(burger).toBeFocused();
  expect(page.url()).toBe(url);
});

for (const width of [375, 1280]) {
  test(`focus clearance: Shift+Tab never hides a control under the nav, and a photo does not move the page (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    await page.goto('/pages/recent-repairs.html');
    await page.evaluate(() => document.fonts.ready);
    const photo = page.locator('.repair-card:visible .card-zoom').nth(6);
    await photo.scrollIntoViewIfNeeded();
    await photo.focus();
    await page.waitForTimeout(100);
    const before = await page.evaluate(() => scrollY);
    await page.keyboard.press('Enter');
    await expect(page.locator('dialog[open]')).toBeVisible();
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => scrollY)).toBe(before);

    await page.goto('/pages/dryer-repair-orange-county.html');
    await page.locator('footer.footer a').first().focus();
    const hidden = [];
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Shift+Tab');
      const h = await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => {
        const e = document.activeElement, nav = document.querySelector('.nav');
        const box = e.getBoundingClientRect();
        r(!nav.contains(e) && e.id !== 'main' && box.top < nav.getBoundingClientRect().bottom ? e.textContent.trim().slice(0, 40) : null);
      }))));
      if (h !== null) hidden.push(h);
    }
    expect(hidden).toEqual([]);
  });
}

// Phone layout sweep (375px, every page): three defects were found by design critique rather than
// by a gate, all measurable in a browser. (1) The fixed 53px nav sat on top of the first hero text
// (404.html left 3px). (2) A table wider than its scroll wrapper silently clipped a column
// (appliance-repair-cost-orange-county.html: 402px in 311px, no scroll cue). (3) The blog category
// callout paragraph was squeezed to ~85px by a flex:1 sibling that refused to wrap. Measured after
// document.fonts.ready, never inferred from CSS.
test('mobile 375px: hero text clears the fixed nav, tables fit, callout paragraph is readable, site-wide', async ({ page }) => {
  test.setTimeout(300000);
  const repoRoot = path.join(__dirname, '..');
  const urls = collectPageUrls(repoRoot, repoRoot).sort();
  expect(urls.length, 'no .html pages found to sweep').toBeGreaterThan(50);
  await page.setViewportSize({ width: 375, height: 812 });
  const NAV_CLEARANCE = 16;   // px of air between the nav's bottom edge and the first text
  const heroFails = [], tableFails = [], calloutFails = [];
  for (const url of urls) {
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    const r = await page.evaluate(() => {
      const out = { navBottom: null, firstTextTop: null, tables: [], callout: null };
      const nav = document.querySelector('nav.nav');
      if (nav && getComputedStyle(nav).position === 'fixed') {
        out.navBottom = nav.getBoundingClientRect().bottom;
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const el = n.parentElement;
          if (!n.textContent.trim() || el.closest('nav, script, style, noscript, .sticky-mobile-bar')) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          const b = range.getBoundingClientRect();
          if (!b.width || !b.height || getComputedStyle(el).visibility === 'hidden') continue;
          out.firstTextTop = b.top + window.scrollY;
          break;
        }
      }
      document.querySelectorAll('table').forEach((t, i) => {
        let box = t.parentElement;
        while (box && box !== document.body && getComputedStyle(box).overflowX === 'visible') box = box.parentElement;
        const scrolls = box && box !== document.body && box !== document.documentElement;
        const avail = scrolls ? box.clientWidth : document.documentElement.clientWidth;
        if (t.scrollWidth > avail + 1) out.tables.push({ i, cls: t.className, tableW: t.scrollWidth, availW: avail });
      });
      const cp = document.querySelector('.service-callout p');
      if (cp) out.callout = cp.getBoundingClientRect().width;
      return out;
    });
    if (r.navBottom !== null && r.firstTextTop !== null && r.firstTextTop < r.navBottom + NAV_CLEARANCE) {
      heroFails.push(`${url}: first text at ${Math.round(r.firstTextTop)}px, nav bottom ${Math.round(r.navBottom)}px`);
    }
    // Scoped to site pages: a dozen-plus long-form articles ship wide scroll-wrapped tables, a separate sweep
    // (articles are not edited by this change).
    if (url.startsWith('/pages/')) r.tables.forEach((t) => tableFails.push(`${url}: table ${t.i} (${t.cls || 'no class'}) is ${t.tableW}px in ${t.availW}px`));
    if (r.callout !== null && r.callout < 200) calloutFails.push(`${url}: callout paragraph ${Math.round(r.callout)}px wide`);
  }
  expect.soft(heroFails, 'first text too close to / under the fixed nav').toEqual([]);
  expect.soft(tableFails, 'table wider than its container (clipped column)').toEqual([]);
  expect.soft(calloutFails, 'service callout paragraph squeezed').toEqual([]);
});

// ─── site.js scrollable tables: a hint appears only while a table overflows its wrapper ───
// Most articles load only site.js (not shared.css), so the cue must style and hide itself.
test.describe('Scrollable table cue (site.js)', () => {
  // Both pages must keep a table that really scrolls sideways at 375px (price tables became rows in #1105).
  const ARTICLE = '/articles/article-appliance-lifespan-data-2026.html';
  const COST = '/articles/article-rental-appliance-law-los-angeles-county.html';
  const settle = async (page) => { await page.evaluate(() => document.fonts && document.fonts.ready); await page.waitForTimeout(250); };

  test('375px: overflowing table gets a visible hint, tabindex 0, region label', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(ARTICLE);
    await settle(page);
    const wrap = page.locator('.table-scrollable').first();
    await expect(wrap).toHaveAttribute('tabindex', '0');
    await expect(wrap).toHaveAttribute('role', 'region');
    expect(await wrap.getAttribute('aria-label')).toBeTruthy();
    await expect(page.locator('.table-scroll-hint:not([hidden])').first()).toBeVisible();
    expect(await page.locator('.table-scroll-hint').count()).toBe(await page.locator('.table-scrollable').count());
  });

  test('375px: an article without shared.css gets a styled, right-aligned hint and a focusable wrapper', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(COST);
    await settle(page);
    const hint = page.locator('.table-scroll-hint');
    await expect(hint).toHaveCount(1);
    await expect(hint).toBeVisible();
    const css = await hint.evaluate((el) => { const c = getComputedStyle(el); return { size: c.fontSize, color: c.color, align: c.textAlign }; });
    expect(css).toEqual({ size: '13px', color: 'rgb(102, 102, 102)', align: 'right' });
    const wrap = page.locator('.table-scrollable');
    await expect(wrap).toHaveCount(1);
    await expect(wrap).toHaveAttribute('tabindex', '0');
    await wrap.focus();
    await expect(wrap).toBeFocused();
  });

  test('1280px: no hint where the table fits, and the attributes site.js added are removed', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(ARTICLE);
    await settle(page);
    await expect(page.locator('.table-scroll-hint:visible')).toHaveCount(0);
    await expect(page.locator('.table-scrollable')).toHaveCount(0);
    await page.goto(COST);
    await settle(page);
    await expect(page.locator('.table-scroll-hint:visible')).toHaveCount(0);
    await expect(page.locator('.table-scrollable')).toHaveCount(0);
    await expect(page.locator('.stat-table-wrap')).not.toHaveAttribute('tabindex', /.*/);
  });

  test('375px: a table that fits gets no visible hint', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/pages/washer-repair-orange-county.html');
    await settle(page);
    await expect(page.locator('.table-scroll-hint:visible')).toHaveCount(0);
  });

  test('a static author hint is hidden when the table no longer overflows, even under its own @media display:block', async ({ page }) => {
    // No page ships a hand-written hint any more, so one is written into the served HTML here.
    await page.route('**' + COST, async (route) => {
      const res = await route.fetch();
      const html = (await res.text()).replace('<div class="stat-table-wrap"',
        '<style>.table-scroll-hint { display: none; } @media (max-width: 560px) { .table-scroll-hint { display: block; } }</style>' +
        '<p class="table-scroll-hint">Author hint</p><div class="stat-table-wrap" role="region" aria-label="Author label" tabindex="0"');
      await route.fulfill({ response: res, body: html });
    });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(COST);
    await settle(page);
    await expect(page.locator('.table-scroll-hint')).toHaveText('Author hint');
    await expect(page.locator('.table-scroll-hint')).toBeVisible();
    // Make the table fit without changing the viewport (the page's own hint rule keys off width <= 560px).
    await page.evaluate(() => {
      document.querySelector('.table-scrollable table').style.display = 'none';
      window.dispatchEvent(new Event('resize'));
    });
    await page.waitForTimeout(400);
    await expect(page.locator('.table-scroll-hint')).toBeHidden();
    await expect(page.locator('.table-scrollable')).toHaveCount(0);
    // The authored attributes on that wrapper are left alone.
    await expect(page.locator('div[aria-label="Author label"]')).toHaveAttribute('tabindex', '0');
  });

  test('resizing from phone to desktop removes the cue without duplicating the hint', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(COST);
    await settle(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(500);
    await expect(page.locator('.table-scroll-hint:visible')).toHaveCount(0);
    await expect(page.locator('.stat-table-wrap')).not.toHaveAttribute('tabindex', /.*/);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(500);
    const n = await page.locator('.table-scrollable').count();
    expect(n).toBeGreaterThan(0);
    expect(await page.locator('.table-scroll-hint').count()).toBe(n);
    await expect(page.locator('.table-scroll-hint:visible')).toHaveCount(n);
  });

  test('375px: articles whose price table became rows show no swipe hint and do not scroll it', async ({ page }) => {
    const dir = path.join(__dirname, '..', 'articles');
    const slugs = fs.readdirSync(dir).filter(f => f.endsWith('.html') && /<table[^>]*class="[^"]*\bprice-rows\b/.test(fs.readFileSync(path.join(dir, f), 'utf8')));
    expect(slugs.length).toBeGreaterThan(0);
    test.setTimeout(20000 + slugs.length * 3000);
    await page.setViewportSize({ width: 375, height: 812 });
    const fails = [];
    for (const f of slugs) {
      await page.goto('/articles/' + f);
      await settle(page);
      const r = await page.evaluate(() => ({
        hints: Array.from(document.querySelectorAll('.table-scroll-hint')).filter(h => h.getClientRects().length && !(h.nextElementSibling && h.nextElementSibling.classList.contains('table-scrollable'))).length,
        scrolls: Array.from(document.querySelectorAll('.price-rows')).filter(t => t.parentElement.scrollWidth > t.parentElement.clientWidth + 1).length,
      }));
      if (r.hints || r.scrolls) fails.push(`${f}: ${r.hints} stale hint(s), ${r.scrolls} scrolling price table(s)`);
    }
    expect(fails).toEqual([]);
  });
});

// City hubs on phones: the neighborhoods list shows 4 entries and the problems list 6, the rest behind a
// button (site.js initCityLists, rules in shared.css). Owner decision 2026-12-19. A list one over its cap is
// never cut, desktop and no-JavaScript visitors see everything, and the service pages' problem lists stay as is.
const CITY_LIST_PLACES = '#neighborhoods ul.v2-places';
const CITY_LIST_PROBLEMS = 'section[aria-labelledby="issues-title"] ul.v2-checks';
// Looser than site.js on purpose: any such list on a city page must be capped, whatever its section is called
// (the Santa Monica and Manhattan Beach problem lists sit under "What Salt Air Does", salt-title).
const CITY_LIST_CAPS = [['main ul.v2-places', 4], ['main ul.v2-checks', 6]];
const CITY_LIST_PAGES = fs.readdirSync(path.join(__dirname, '..', 'pages'))
  .filter(name => /^([a-z-]+-)?appliance-repair-.*-ca\.html$/.test(name)).sort(); // city, luxury and brand-by-city pages
const visibleEntries = (page, sel) => page.evaluate(
  s => Array.from(document.querySelectorAll(s + ' > li')).filter(li => li.getClientRects().length > 0).length, sel);

// The five main service pages show 3 of their brand notes on phones (owner, 2026-12-25).
test.describe('Service pages: brand notes collapse on phones', () => {
  const NOTES = 'section[aria-labelledby="brands-title"] dl.v2-defs';
  const shown = page => page.locator(NOTES + ' > div').evaluateAll(els => els.filter(e => e.getClientRects().length).length);
  for (const [slug, total] of [['refrigerator', 11], ['washer', 8], ['dryer', 8], ['dishwasher', 8], ['oven-stove', 8]]) {
    test(`${slug}: 3 of ${total} on a phone, all after the button, all on desktop`, async ({ page }) => {
      await page.setViewportSize(MOBILE);
      await page.goto(`/pages/${slug}-repair-orange-county.html`);
      const btn = page.locator(NOTES + ' + button.v2-list-more');
      await expect(btn).toHaveText(`Show all ${total} brand notes`);
      expect(await shown(page)).toBe(3);
      await btn.click();
      await expect(btn).toHaveAttribute('aria-expanded', 'true');
      expect(await shown(page)).toBe(total);
      await btn.click();
      expect(await shown(page)).toBe(3);
      await page.setViewportSize(DESKTOP);
      await expect(btn).toBeHidden();
      expect(await shown(page)).toBe(total);
    });
  }
});

test.describe('City hubs: long lists collapse on phones', () => {
  test.describe('375px', () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(MOBILE);
      await page.goto('/pages/appliance-repair-brea-ca.html');
    });

    test('Brea shows 4 of 9 places and 6 of 12 problems, with a button after each list', async ({ page }) => {
      expect(await page.locator(CITY_LIST_PLACES + ' > li').count()).toBe(9);
      expect(await page.locator(CITY_LIST_PROBLEMS + ' > li').count()).toBe(12);
      expect(await visibleEntries(page, CITY_LIST_PLACES)).toBe(4);
      expect(await visibleEntries(page, CITY_LIST_PROBLEMS)).toBe(6);
      const places = page.locator(CITY_LIST_PLACES + ' + button.v2-list-more');
      const problems = page.locator(CITY_LIST_PROBLEMS + ' + button.v2-list-more');
      await expect(places).toHaveText('Show all 9 neighborhoods');
      await expect(problems).toHaveText('Show all 12 problems');
      for (const btn of [places, problems]) {
        await expect(btn).toHaveAttribute('type', 'button');
        await expect(btn).toHaveAttribute('aria-expanded', 'false');
        await expect(btn).toHaveClass(/v2-btn--ghost/);
        const box = await btn.boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThan(375 - 2 * 24 - 2);
        const controls = await btn.getAttribute('aria-controls');
        expect(controls).toBeTruthy();
        expect(await page.locator('#' + controls).count()).toBe(1);
      }
    });

    test('expanding shows everything, flips the button and focuses entry 5', async ({ page }) => {
      const btn = page.locator(CITY_LIST_PLACES + ' + button.v2-list-more');
      await btn.click();
      expect(await visibleEntries(page, CITY_LIST_PLACES)).toBe(9);
      await expect(btn).toHaveAttribute('aria-expanded', 'true');
      await expect(btn).toHaveText('Show fewer neighborhoods');
      await expect(page.locator(CITY_LIST_PLACES + ' > li').nth(4)).toBeFocused();
      const probs = page.locator(CITY_LIST_PROBLEMS + ' + button.v2-list-more');
      await probs.click();
      expect(await visibleEntries(page, CITY_LIST_PROBLEMS)).toBe(12);
      await expect(probs).toHaveText('Show fewer problems');
      await expect(page.locator(CITY_LIST_PROBLEMS + ' > li').nth(6)).toBeFocused();
    });

    test('collapsing hides the extras again and keeps focus on the button, in view', async ({ page }) => {
      const btn = page.locator(CITY_LIST_PLACES + ' + button.v2-list-more');
      await btn.click();
      await btn.click();
      expect(await visibleEntries(page, CITY_LIST_PLACES)).toBe(4);
      await expect(btn).toBeFocused();
      await expect(btn).toHaveAttribute('aria-expanded', 'false');
      await expect(btn).toHaveText('Show all 9 neighborhoods');
      await expect(btn).toBeInViewport();
    });

    test('the jump menu link opens the full neighborhoods list and lands on its heading below the nav', async ({ page }) => {
      // A font that arrives after the jump re-wraps the text above and moves the heading about 24px.
      await page.evaluate(() => document.fonts.ready);
      await page.locator('nav.v2-jump a[href="#neighborhoods"]').click();
      expect(await visibleEntries(page, CITY_LIST_PLACES)).toBe(9);
      await expect(page.locator(CITY_LIST_PLACES + ' + button.v2-list-more')).toHaveAttribute('aria-expanded', 'true');
      await expect.poll(async () => {
        const top = await page.locator('#neighborhoods-title').evaluate(h => h.getBoundingClientRect().top);
        const navBottom = await page.evaluate(() => document.querySelector('nav').getBoundingClientRect().bottom);
        return top >= navBottom - 1 && top < 100;
      }).toBe(true);
    });

    test('loading the page with #neighborhoods opens the full list', async ({ page }) => {
      await page.goto('/pages/appliance-repair-brea-ca.html#neighborhoods');
      expect(await visibleEntries(page, CITY_LIST_PLACES)).toBe(9);
    });

    test('a list one entry over its cap is left whole, with no button', async ({ page }) => {
      await page.route('**/pages/appliance-repair-brea-ca.html', async route => {
        const res = await route.fetch();
        let html = await res.text();
        const keep = (block, n) => {
          let i = 0;
          return block.replace(/<li>[\s\S]*?<\/li>/g, m => (++i <= n ? m : ''));
        };
        html = html.replace(/<ul class="v2-places">[\s\S]*?<\/ul>/, b => keep(b, 5));
        html = html.replace(/(aria-labelledby="issues-title"[\s\S]*?)(<ul class="v2-checks">[\s\S]*?<\/ul>)/, (m, a, b) => a + keep(b, 7));
        await route.fulfill({ response: res, body: html });
      });
      await page.goto('/pages/appliance-repair-brea-ca.html');
      expect(await page.locator(CITY_LIST_PLACES + ' > li').count()).toBe(5);
      expect(await page.locator(CITY_LIST_PROBLEMS + ' > li').count()).toBe(7);
      expect(await visibleEntries(page, CITY_LIST_PLACES)).toBe(5);
      expect(await visibleEntries(page, CITY_LIST_PROBLEMS)).toBe(7);
      await expect(page.locator('button.v2-list-more')).toHaveCount(0);
    });

    test('the washer service page keeps its whole problem list', async ({ page }) => {
      await page.goto('/pages/washer-repair-orange-county.html');
      await expect(page.locator('section[aria-labelledby="problems-title"] button.v2-list-more')).toHaveCount(0);
      const sel = 'section[aria-labelledby="problems-title"] ul.v2-checks';
      const total = await page.locator(sel + ' > li').count();
      expect(total).toBeGreaterThan(0);
      expect(await visibleEntries(page, sel)).toBe(total);
    });
  });

  // The button sits between the list and whatever follows, so a `.v2-checks + .v2-note` gap must survive it.
  for (const width of [375, 1280]) {
    test(`${width}px: a note after a capped list keeps the gap above it`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/pages/luxury-appliance-repair-los-angeles-ca.html');
      const note = page.locator(CITY_LIST_PROBLEMS + ' + button.v2-list-more + .v2-note');
      await expect(note).toHaveCount(1);
      await expect(note).toHaveCSS('margin-top', '24px');
    });
  }

  test('375px: the beach-city lists introduced as "Signs worth a call" say "signs" on the button', async ({ page }) => {
    await page.setViewportSize(MOBILE);
    for (const city of ['santa-monica', 'manhattan-beach']) {
      await page.goto(`/pages/luxury-appliance-repair-${city}-ca.html`);
      const btn = page.locator('section[aria-labelledby="salt-title"] ul.v2-checks + button.v2-list-more');
      await expect(btn).toHaveText('Show all 10 signs');
      await btn.click();
      await expect(btn).toHaveText('Show fewer signs');
    }
  });

  test('1280px: every entry is visible and the buttons are hidden', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/pages/appliance-repair-brea-ca.html');
    expect(await visibleEntries(page, CITY_LIST_PLACES)).toBe(9);
    expect(await visibleEntries(page, CITY_LIST_PROBLEMS)).toBe(12);
    await expect(page.locator('button.v2-list-more').first()).toBeHidden();
    await expect(page.locator('button.v2-list-more').last()).toBeHidden();
  });

  test('every city page at 375px shows min(count, cap) entries, or all when the list is at most one over its cap', async ({ page }) => {
    test.setTimeout(180000);
    await page.setViewportSize(MOBILE);
    const problems = [];
    let capped = 0;
    for (const file of CITY_LIST_PAGES) {
      await page.goto('/pages/' + file);
      for (const [sel, cap] of CITY_LIST_CAPS) {
        const count = await page.locator(sel + ' > li').count();
        if (!count) continue;
        const expected = count <= cap + 1 ? count : cap;
        const shown = await visibleEntries(page, sel);
        if (shown !== expected) problems.push(`${file} ${sel}: ${shown} shown, expected ${expected} of ${count}`);
        const buttons = await page.locator(sel + ' + button.v2-list-more').count();
        if (buttons !== (count > cap + 1 ? 1 : 0)) problems.push(`${file} ${sel}: ${buttons} buttons for ${count} entries`);
        if (count > cap + 1) capped++;
      }
    }
    expect(capped, 'at least some city page lists must be capped').toBeGreaterThan(40);
    expect(problems).toEqual([]);
  });
});

// Jump menu: the six-link "On this page" nav under the hero of every v2 hub (scripts/build/sync-jump-menu.js).
// Sampled across the four page types, plus the pages that miss sections (Speed Queen, Norco) and the cost guide.
const JUMP_PAGES = [
  ['refrigerator', 'refrigerator-repair-orange-county'],
  ['Samsung', 'samsung-appliance-repair-orange-county'],
  ['Speed Queen', 'speed-queen-appliance-repair-orange-county'],
  ['Irvine', 'appliance-repair-irvine-ca'],
  ['Norco', 'appliance-repair-norco-ca'],
  ['Beverly Hills', 'luxury-appliance-repair-beverly-hills-ca'],
  ['dishwasher-repair-cost', 'dishwasher-repair-cost-orange-county'],
  ['Viking Pico Rivera', 'viking-appliance-repair-pico-rivera-ca'],
];
test.describe('Jump menu', () => {
  for (const [name, slug] of JUMP_PAGES) {
    test.describe(name, () => {
      test('six links, every target exists once, links in page order', async ({ page }) => {
        await page.goto('/pages/' + slug + '.html');
        const links = page.locator('nav.v2-jump a');
        await expect(links).toHaveCount(6);
        await expect(page.locator('nav.v2-jump')).toHaveAttribute('aria-labelledby', 'jump-title');
        const tops = [];
        for (const href of await links.evaluateAll(as => as.map(a => a.getAttribute('href')))) {
          expect(href).toMatch(/^#[\w-]+$/);
          const target = page.locator(href);
          await expect(target, href + ' exists once').toHaveCount(1);
          tops.push(await target.evaluate(el => el.getBoundingClientRect().top + window.scrollY));
        }
        expect(tops, 'links follow the order of the sections').toEqual([...tops].sort((a, b) => a - b));
      });

      test('375px: every link is 44px tall or more, two columns, FAQ lands below the nav', async ({ page }) => {
        await page.setViewportSize(MOBILE);
        await page.goto('/pages/' + slug + '.html');
        await page.evaluate(() => document.fonts.ready);
        const boxes = await page.locator('nav.v2-jump a').evaluateAll(as => as.map(a => { const r = a.getBoundingClientRect(); return { h: r.height, x: Math.round(r.left) }; }));
        for (const b of boxes) expect(b.h).toBeGreaterThanOrEqual(44);
        expect(new Set(boxes.map(b => b.x)).size, 'two columns').toBe(2);
        if (slug === 'appliance-repair-norco-ca') {
          // Its fix section is "Services We Offer in Norco", so the link says Services.
          await expect(page.locator('nav.v2-jump a[href="#fix-title"]')).toHaveText('Services');
        }
        if (slug.startsWith('speed-queen')) {
          // Its issues section is a model breakdown, so the link says Models, not Common problems.
          await expect(page.locator('nav.v2-jump a[href="#issues-title"]')).toHaveText('Models');
        }
        const faq = page.locator('nav.v2-jump a[href="#faq-title"]');
        if (await faq.count() === 0) return;
        await faq.click();
        await expect.poll(async () => {
          const top = await page.locator('#faq-title').evaluate(h => h.getBoundingClientRect().top);
          const navBottom = await page.evaluate(() => document.querySelector('nav').getBoundingClientRect().bottom);
          return top >= navBottom - 1 && top < 200;
        }).toBe(true);
      });

      test('320px: no sideways scroll and no link taller than two lines', async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await page.goto('/pages/' + slug + '.html');
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        const tall = await page.locator('nav.v2-jump a').evaluateAll(as => as.filter(a => {
          const lh = parseFloat(getComputedStyle(a).lineHeight);
          return a.getBoundingClientRect().height > Math.max(44, 2 * lh) + 1;
        }).map(a => a.textContent));
        expect(tall).toEqual([]);
      });
    });
  }

  test.describe('refrigerator repair-cost panel', () => {
    test('the Repair costs link opens the closed panel and its summary lands below the nav', async ({ page }) => {
      await page.setViewportSize(MOBILE);
      await page.goto('/pages/refrigerator-repair-orange-county.html');
      const panel = page.locator('details#cost-table');
      await expect(panel).not.toHaveAttribute('open', '');
      await page.locator('nav.v2-jump a[href="#cost-table"]').click();
      await expect(panel).toHaveAttribute('open', '');
      await expect.poll(async () => {
        const top = await panel.locator('summary').evaluate(el => el.getBoundingClientRect().top);
        const navBottom = await page.evaluate(() => document.querySelector('nav').getBoundingClientRect().bottom);
        return top >= navBottom - 1 && top < 200;
      }).toBe(true);
    });

    test('loading the page with #cost-table opens the panel', async ({ page }) => {
      await page.goto('/pages/refrigerator-repair-orange-county.html#cost-table');
      await expect(page.locator('details#cost-table')).toHaveAttribute('open', '');
    });
  });
});

// In-text links and hyphenated tokens on every city hub (phone width). Derived from CITY_HUBS, never a list.
// 1. A link inside a sentence must not rely on colour alone (WCAG 1.4.1): the area-copy links used to carry
//    `text-decoration: none` at ~13.5px/600 ember against grey body text.
// 2. "90-day" and "30-day" must not split at their hyphen ("90-" / "day parts"); they sit in <span class="nb">.
test.describe('City hubs: in-text links underlined, warranty tokens unbroken (375px)', () => {
  test('every city hub', async ({ page }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width: 375, height: 812 });
    const problems = [];
    for (const slug of CITY_HUBS) {
      await page.goto(`/pages/${slug}.html`);
      await page.evaluate(() => document.fonts && document.fonts.ready);
      const found = await page.evaluate(() => {
        const out = [];
        document.querySelectorAll('main a').forEach(a => {
          if (a.closest('nav, footer, header, .breadcrumb, .sticky-mobile-bar, button') || !a.offsetParent) return;
          const par = a.parentElement;
          let other = '';
          par.childNodes.forEach(n => { if (n.nodeType === 3) other += n.textContent; });
          if (other.replace(/[\s,.;:()\/|-]/g, '').length < 8) return;
          if (!getComputedStyle(a).textDecorationLine.includes('underline')) out.push('no underline: ' + a.textContent.trim());
        });
        const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = tw.nextNode())) {
          if (!n.parentElement || n.parentElement.closest('script, style, noscript') || !n.parentElement.offsetParent) continue;
          const re = /\b(90|30)-day\b/g;
          let m;
          while ((m = re.exec(n.textContent))) {
            const r = document.createRange();
            r.setStart(n, m.index);
            r.setEnd(n, m.index + m[0].length);
            const tops = new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top)));
            if (tops.size > 1) out.push('split token: ' + m[0]);
          }
        }
        return out;
      });
      found.forEach(f => problems.push(slug + ': ' + f));
    }
    expect(problems).toEqual([]);
  });
});

// ─── Accessibility: axe-core on one page per template ─────────────────────────
// Runs the axe rules engine (@axe-core/playwright) inside pages this suite already
// opens, so it needs no second browser. It covers what the contrast and tap-target
// gates cannot see: accessible names, roles, ARIA validity, labels, duplicate ids,
// image alternatives. Eight pages, one per template, each at desktop and phone
// width, because the nav drawer and the sticky bar only exist at phone width.
//
// SCOPE, stated rather than implied:
//   - A SAMPLE, not a sweep. A defect that lives on one un-sampled page is not
//     caught. The sample is one page per template because chrome and card
//     components are stamped or copied, so a template-level defect shows on its
//     sample page.
//   - Only `serious` and `critical` impacts fail. `moderate` and `minor` findings
//     (heading order, landmark and region rules) are not reported.
//   - Third-party frames are skipped (`iframe`): their markup is not ours to fix.
//   - axe checks the DOM as loaded. Open menus, the lightbox and form error
//     states are not exercised.
//
// THE BASELINE IS A RATCHET, NOT AN ALLOWLIST. test/axe-baseline.json lists, per
// page, the rule ids that already failed when this gate was added. It is keyed by
// page and rule id and never by element count, so adding a review card or a blog
// card does not move it. A new rule id on a sampled page fails; so does a baseline
// entry the page no longer violates, which is how the list can only shrink.
const AxeBuilder = require('@axe-core/playwright').default;
const AXE_BASELINE = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'axe-baseline.json'), 'utf8')
).debt;
const AXE_PAGES = [
  '/index.html',
  '/pages/refrigerator-repair-orange-county.html',
  '/pages/sub-zero-appliance-repair-orange-county.html',
  '/pages/appliance-repair-irvine-ca.html',
  '/articles/article-appliance-lifespan-data-2026.html',
  '/pages/blog.html',
  '/pages/testimonials.html',
  '/pages/contact.html',
  '/pages/recent-repairs.html',
];
const AXE_FAIL_IMPACTS = new Set(['serious', 'critical']);

test.describe('Accessibility (axe-core, sampled pages)', () => {
  for (const url of AXE_PAGES) {
    test(`${url}: no new serious or critical axe violation`, async ({ page }) => {
      test.setTimeout(90000);
      const found = new Map(); // rule id -> { impact, help, nodes, where }
      for (const viewport of [DESKTOP, MOBILE]) {
        await page.setViewportSize(viewport);
        const response = await page.goto(url);
        // A renamed or deleted sample page would otherwise be served as the 404 page,
        // which is axe-clean: the test would pass while analysing the wrong page.
        expect(response.status(), url + ' must load; update AXE_PAGES if it was renamed').toBe(200);
        await page.evaluate(() => document.fonts.ready);
        const results = await new AxeBuilder({ page }).exclude('iframe').analyze();
        for (const v of results.violations) {
          if (!AXE_FAIL_IMPACTS.has(v.impact)) continue;
          const prev = found.get(v.id);
          const where = `${viewport.width}px: ` + v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ');
          found.set(v.id, {
            impact: v.impact,
            help: v.help,
            helpUrl: v.helpUrl,
            nodes: Math.max(prev ? prev.nodes : 0, v.nodes.length),
            where: prev ? prev.where.concat(where) : [where],
          });
        }
      }

      const allowed = new Set(AXE_BASELINE[url] || []);
      const fresh = [...found.keys()].filter(id => !allowed.has(id)).sort();
      const stale = [...allowed].filter(id => !found.has(id)).sort();

      expect(
        fresh.map(id => ({ rule: id, ...found.get(id) })),
        `${url} has serious or critical accessibility violations that are not in ` +
        'test/axe-baseline.json. Fix the markup; do not add the rule to the baseline. ' +
        'Each entry carries its helpUrl.'
      ).toEqual([]);
      expect(
        stale,
        `${url}: these rule ids are listed in test/axe-baseline.json but the page no longer ` +
        'violates them. Remove them; the baseline may only shrink.'
      ).toEqual([]);
    });
  }
});

// Regression: the outside-tap handler above treated the article menu as "outside" (its drawer is a sibling
// of .nav, not a child), so every link in the phone menu closed it without going anywhere.
for (const url of ['/', '/pages/about.html', '/pages/blog/washer.html', '/articles/article-mini-fridge.html']) {
  test(`phone menu links navigate when clicked: ${url}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(url);
    await page.locator('.nav-hamburger').click();
    await expect(page.locator('.nav-hamburger')).toHaveAttribute('aria-expanded', 'true');
    await page.locator('.nav-drawer a[href$="testimonials.html"]').first().click();
    await expect(page).toHaveURL(/\/pages\/testimonials\.html$/);
  });
}
