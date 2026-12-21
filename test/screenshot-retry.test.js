const assert = require('node:assert/strict');
const { test } = require('node:test');

const { screenshotWithRetry } = require('../scripts/lib/screenshot-retry.js');

const CAPTURE_FAIL = 'page.screenshot: Protocol error (Page.captureScreenshot): Unable to capture screenshot';

function fakePage(outcomes) {
  const calls = [];
  return {
    calls,
    screenshot(options) {
      calls.push(options);
      const next = outcomes[calls.length - 1];
      return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
    },
  };
}

test('retries once after a capture failure and returns the second result', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const page = fakePage([new Error(CAPTURE_FAIL), 'second-result']);
  const options = { path: 'a.png', fullPage: true };
  const result = await screenshotWithRetry(page, options, 'pages/x.html');
  assert.equal(result, 'second-result');
  assert.equal(page.calls.length, 2);
  assert.deepEqual(page.calls, [options, options]);
  assert.equal(warn.mock.callCount(), 1);
  assert.match(String(warn.mock.calls[0].arguments[0]), /pages\/x\.html/);
});

test('rejects when the capture fails twice', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const err = new Error(CAPTURE_FAIL);
  const page = fakePage([new Error(CAPTURE_FAIL), err]);
  await assert.rejects(screenshotWithRetry(page, {}, 'x'), (e) => e === err);
  assert.equal(page.calls.length, 2);
});

test('does not retry a different error', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const page = fakePage([new Error('Timeout 30000ms exceeded')]);
  await assert.rejects(screenshotWithRetry(page, {}, 'x'), /Timeout 30000ms exceeded/);
  assert.equal(page.calls.length, 1);
  assert.equal(warn.mock.callCount(), 0);
});
