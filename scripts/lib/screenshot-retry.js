// Chromium on CI sometimes fails a capture with "page.screenshot: Protocol error
// (Page.captureScreenshot): Unable to capture screenshot". Seen in runs 49965070483, 50504987901,
// 50506853093 and 50565664761, all on runner image ubuntu-26.04 20261214.36.1. Reproduced on CI:
// an immediate retry failed again in 29 of 58 cases. In two later probes all 5 failures
// recovered on the same page within 500 ms, 4 of them only after the wait; with these waits,
// 51 of 51 recovered on the first one. So we wait between retries. The cause inside Chromium
// is not known.
const RETRY_DELAYS_MS = [500, 1000, 2000, 4000];

async function screenshotWithRetry(page, options, label, delays = RETRY_DELAYS_MS) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await page.screenshot(options);
    } catch (err) {
      if (attempt >= delays.length || !/Unable to capture screenshot/.test(String(err && err.message))) throw err;
      console.warn(`RETRY: screenshot capture failed, trying again in ${delays[attempt]} ms: ${label}`);
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    }
  }
}

module.exports = { screenshotWithRetry, RETRY_DELAYS_MS };
