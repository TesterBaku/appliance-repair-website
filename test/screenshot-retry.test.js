const assert = require('node:assert/strict');
const { test } = require('node:test');

const { screenshotWithRetry, RETRY_DELAYS_MS } = require('../scripts/lib/screenshot-retry.js');

const CAPTURE_FAIL = 'page.screenshot: Protocol error (Page.captureScreenshot): Unable to capture screenshot';
const FAST = [1, 1, 1, 1];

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

const fail = () => new Error(CAPTURE_FAIL);

test('retries once after a capture failure and returns the second result', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const page = fakePage([fail(), 'second-result']);
  const options = { path: 'a.png', fullPage: true };
  const result = await screenshotWithRetry(page, options, 'pages/x.html', FAST);
  assert.equal(result, 'second-result');
  assert.deepEqual(page.calls, [options, options]);
  assert.equal(warn.mock.callCount(), 1);
  assert.match(String(warn.mock.calls[0].arguments[0]), /^RETRY: .* pages\/x\.html$/);
});

test('recovers after three capture failures', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const page = fakePage([fail(), fail(), fail(), 'ok']);
  assert.equal(await screenshotWithRetry(page, {}, 'x', FAST), 'ok');
  assert.equal(page.calls.length, 4);
  assert.equal(warn.mock.callCount(), 3);
});

test('rejects with the last error when every attempt fails', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const last = fail();
  const page = fakePage([fail(), fail(), fail(), fail(), last]);
  await assert.rejects(screenshotWithRetry(page, {}, 'x', FAST), (e) => e === last);
  assert.equal(page.calls.length, FAST.length + 1);
});

test('does not retry a different error', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const page = fakePage([new Error('Timeout 30000ms exceeded')]);
  await assert.rejects(screenshotWithRetry(page, {}, 'x', FAST), /Timeout 30000ms exceeded/);
  assert.equal(page.calls.length, 1);
  assert.equal(warn.mock.callCount(), 0);
});

test('rethrows a different error that follows a capture failure', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const other = new Error('Target closed');
  const page = fakePage([fail(), other]);
  await assert.rejects(screenshotWithRetry(page, {}, 'x', FAST), (e) => e === other);
  assert.equal(page.calls.length, 2);
});

test('default delays wait at least 500 ms before the first retry', () => {
  assert.ok(RETRY_DELAYS_MS[0] >= 500);
});

test('waits the first delay before the first retry and the second before the second', async (t) => {
  t.mock.method(console, 'warn', () => {});
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  const page = fakePage([fail(), fail(), 'ok']);
  const done = screenshotWithRetry(page, {}, 'x', [30, 40]);
  await flush();
  assert.equal(page.calls.length, 1);
  t.mock.timers.tick(29);
  await flush();
  assert.equal(page.calls.length, 1);
  t.mock.timers.tick(1);
  await flush();
  assert.equal(page.calls.length, 2);
  t.mock.timers.tick(39);
  await flush();
  assert.equal(page.calls.length, 2);
  t.mock.timers.tick(1);
  assert.equal(await done, 'ok');
  assert.equal(page.calls.length, 3);
});
