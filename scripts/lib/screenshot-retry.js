// Chromium on CI sometimes fails one capture with "page.screenshot: Protocol error
// (Page.captureScreenshot): Unable to capture screenshot". Seen in runs 49965070483, 50504987901,
// 50506853093 and 50565664761, all on runner image ubuntu-26.04 20261214.36.1. The cause inside
// Chromium is not known, so we retry once on the same page and rethrow everything else.
async function screenshotWithRetry(page, options, label) {
  try {
    return await page.screenshot(options);
  } catch (err) {
    if (!/Unable to capture screenshot/.test(String(err && err.message))) throw err;
    console.warn(`RETRY: screenshot capture failed once: ${label}`);
    return page.screenshot(options);
  }
}

module.exports = { screenshotWithRetry };
