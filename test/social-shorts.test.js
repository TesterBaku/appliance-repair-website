const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { after, before, test } = require('node:test');

const lib = require('../scripts/social/shorts-lib.js');

let photoDir;

before(() => {
  photoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shorts-photos-'));
  for (const name of [
    'a-job1', 'a-job2', 'a-job3', 'a-job3-detail', 'b-job4', 'b-job5', 'b-job6', 'b-job7',
    'completed-repair-refrigerator-sub-zero-evaporator-coil-compressor-replacement-san-diego',
  ]) {
    fs.writeFileSync(path.join(photoDir, `${name}.jpg`), '');
  }
});

after(() => fs.rmSync(photoDir, { recursive: true, force: true }));

function group(overrides = {}) {
  return {
    id: 'dryer-not-heating',
    title: 'Dryer Not Heating? 3 Real Repairs in Orange County',
    hook: 'Dryer not heating?',
    photos: [
      { file: 'a-job1', job: 'j1', caption: 'LG dryer, heating repair, Anaheim' },
      { file: 'a-job2', job: 'j2', caption: 'LG dryer, heating repair, Santa Ana' },
      { file: 'a-job3', job: 'j3', caption: 'Whirlpool dryer, heating repair, Irvine' },
    ],
    ...overrides,
  };
}

const check = (groups) => lib.validateManifest({ groups }, { photoDir });

test('valid group passes', () => {
  const g = group();
  g.photos.push({ file: 'a-job3-detail', job: 'j3', caption: 'Whirlpool dryer, new element, Irvine' });
  assert.deepEqual(check([g]), []);
});

test('fewer than 3 distinct jobs fails', () => {
  const g = group();
  g.photos[2].job = 'j2';
  g.photos.push({ file: 'a-job3-detail', job: 'j1', caption: 'detail, Irvine' });
  assert.ok(check([g]).some((e) => /3 distinct jobs/.test(e)));
});

test('missing photo file fails', () => {
  const g = group();
  g.photos[0].file = 'no-such-photo';
  assert.ok(check([g]).some((e) => e.includes('no-such-photo')));
});

test('san-diego photo is refused', () => {
  const g = group();
  g.photos[0].file = 'completed-repair-refrigerator-sub-zero-evaporator-coil-compressor-replacement-san-diego';
  assert.ok(check([g]).some((e) => /out of area/.test(e)));
});

test('photo in three groups fails', () => {
  const groups = ['g1', 'g2', 'g3'].map((id) => group({ id }));
  assert.ok(check(groups).some((e) => /more than two/.test(e)));
});

test('photo in two groups passes', () => {
  assert.deepEqual(check([group({ id: 'g1' }), group({ id: 'g2' })]), []);
});

test('caption over 48 characters fails', () => {
  const g = group();
  g.photos[0].caption = 'x'.repeat(49);
  assert.ok(check([g]).some((e) => /48/.test(e)));
});

test('title over 70 characters fails', () => {
  assert.ok(check([group({ title: 't'.repeat(71) })]).some((e) => /70/.test(e)));
});

test('duplicate group id fails', () => {
  const g2 = group();
  g2.photos = [
    { file: 'b-job4', job: 'j4', caption: 'a' },
    { file: 'b-job5', job: 'j5', caption: 'b' },
    { file: 'b-job6', job: 'j6', caption: 'c' },
  ];
  assert.ok(check([group(), g2]).some((e) => /duplicate/i.test(e)));
});

test('banned words fail', () => {
  const ac = group();
  ac.photos[0].caption = 'AC repair, Anaheim';
  assert.ok(check([ac]).length > 0, 'AC caption');
  assert.ok(check([group({ title: 'HVAC and dryer fixes' })]).length > 0, 'HVAC title');
  assert.ok(check([group({ hook: 'Air conditioning down?' })]).length > 0, 'air conditioning hook');
  assert.ok(check([group({ hook: 'Fix Appliances Fast to the rescue' })]).length > 0, 'URL as brand');
  assert.ok(check([group({ title: 'Dryer — not heating' })]).length > 0, 'em dash');
});

test('words containing AC letters pass', () => {
  const g = group({ title: 'Dryer Element Replacements: 3 Real Repairs' });
  g.photos[0].caption = 'GE dryer, element replaced, Costa Mesa';
  assert.deepEqual(check([g]), []);
});

test('duration bounds', () => {
  assert.equal(lib.durationOf(group()), 15.5);
  const long = group();
  for (const [i, f] of ['b-job4', 'b-job5', 'b-job6', 'b-job7', 'a-job3-detail'].entries()) {
    long.photos.push({ file: f, job: `k${i}`, caption: 'x' });
  }
  assert.equal(lib.durationOf(long), 33);
  long.photos.push({ file: 'a-job1', job: 'k9', caption: 'x' });
  assert.ok(check([long]).some((e) => /35/.test(e)));
});

test('loadManifest reads groups from disk', () => {
  const file = path.join(photoDir, 'manifest.json');
  fs.writeFileSync(file, JSON.stringify({ groups: [group()] }));
  assert.equal(lib.loadManifest(file).groups[0].id, 'dryer-not-heating');
});

// ---- Task 3: rendering helpers ----
const { escapeHtml } = require('../scripts/social/render-overlays.js');

function renderInput(overrides = {}) {
  const photoDir = "C:\\Users\\Rufat's\\x";
  return {
    group: group(),
    photoDir,
    overlays: {
      title: "C:\\Users\\Rufat's\\o\\title.png",
      captions: [0, 1, 2].map((i) => `C:\\Users\\Rufat's\\o\\cap-${i}.png`),
      end: "C:\\Users\\Rufat's\\o\\end.png",
    },
    width: 1080,
    height: 1920,
    out: "C:\\Users\\Rufat's\\out\\dryer.mp4",
    ...overrides,
  };
}

test('escapeHtml escapes & < > \' "', () => {
  assert.equal(escapeHtml(`Tom & Jerry's <b>"x"</b>`), 'Tom &amp; Jerry&#39;s &lt;b&gt;&quot;x&quot;&lt;/b&gt;');
});

test('ffmpegArgs keeps paths out of the filter graph', () => {
  const args = lib.ffmpegArgs(renderInput());
  const graph = args[args.indexOf('-filter_complex') + 1];
  assert.ok(!graph.includes("Rufat's") && !graph.includes('.jpg') && !graph.includes('.png'), graph);
  const files = args.filter((a) => /\.(jpg|png)$/.test(a));
  assert.equal(files.length, 1 + 3 + 3 + 1, 'title + 3 photos + 3 captions + end');
  for (const f of files) assert.equal(args[args.indexOf(f) - 1], '-i', `${f} is not an -i argument`);
});

test('ffmpegArgs fits photos whole', () => {
  const args = lib.ffmpegArgs(renderInput());
  const graph = args[args.indexOf('-filter_complex') + 1];
  assert.equal(graph.split('force_original_aspect_ratio=decrease').length - 1, 3);
  assert.ok(graph.includes('1080:1920'));
  const small = lib.ffmpegArgs(renderInput({ width: 720, height: 1280 }));
  assert.ok(small[small.indexOf('-filter_complex') + 1].includes('720:1280'));
});

test('ffmpegArgs without music adds anullsrc', () => {
  const args = lib.ffmpegArgs(renderInput());
  assert.ok(args.some((a) => a.startsWith('anullsrc')));
  assert.equal(args[args.length - 1], "C:\\Users\\Rufat's\\out\\dryer.mp4");
  for (const opt of ['libx264', 'yuv420p', 'aac', '+faststart']) assert.ok(args.includes(opt), opt);
});

test('ffmpegArgs with music has no anullsrc and one extra -i', () => {
  const plain = lib.ffmpegArgs(renderInput());
  const music = lib.ffmpegArgs(renderInput({ music: "C:\\Users\\Rufat's\\m\\track.mp3" }));
  assert.ok(!music.some((a) => a.startsWith('anullsrc')));
  const inputs = (a) => a.filter((x) => x === '-i').length;
  assert.equal(inputs(music), inputs(plain));
  assert.equal(music[music.indexOf("C:\\Users\\Rufat's\\m\\track.mp3") - 1], '-i');
});

test('resolveOutDir refuses repo paths', () => {
  const repoRoot = path.resolve(__dirname, '..');
  assert.throws(() => lib.resolveOutDir('.', repoRoot), /inside the repo/);
  assert.throws(() => lib.resolveOutDir(path.join(repoRoot, 'social'), repoRoot), /inside the repo/);
  assert.match(lib.resolveOutDir(undefined, repoRoot), /social-video$/);
  assert.equal(lib.resolveOutDir(os.tmpdir(), repoRoot), path.resolve(os.tmpdir()));
});

test('findFfmpeg error message', () => {
  assert.throws(() => lib.findFfmpeg({ PATH: '', Path: '' }), /ffmpeg not found on PATH/);
});

const { chromium } = require('@playwright/test');
const chromiumReady = (() => { try { return fs.existsSync(chromium.executablePath()); } catch { return false; } })();

test('longest caption stays out of the right 15% of the frame', { skip: !chromiumReady && 'Playwright Chromium not installed' }, async () => {
  const sharp = require('sharp');
  const { renderOverlays } = require('../scripts/social/render-overlays.js');
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shorts-overlays-'));
  try {
    const caption = 'Whirlpool dishwasher, drain pump, Newport Beach'.padEnd(48, 'W');
    const { captions } = await renderOverlays(
      { hook: 'x', photos: [{ caption }] }, { width: 1080, height: 1920, outDir },
    );
    const { data, info } = await sharp(captions[0]).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const limit = Math.floor(info.width * 0.85);
    let stray = 0;
    for (let y = 0; y < info.height; y++) {
      for (let x = limit; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 0) stray++;
    }
    assert.equal(stray, 0, `${stray} caption pixels in the right 15%`);
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

test('a city name is never split across two lines', () => {
  const { captionHtml } = require('../scripts/social/render-overlays.js');
  const html = captionHtml('Samsung dryer, new board, San Juan Capistrano', 1080, 1920);
  assert.ok(html.includes('Samsung dryer, new board, San\u00a0Juan\u00a0Capistrano'));
});

test('a caption that cannot fit on one line is refused, not clipped', { skip: !chromiumReady && 'Playwright Chromium not installed' }, async () => {
  const { renderOverlays } = require('../scripts/social/render-overlays.js');
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shorts-overlays-'));
  try {
    await assert.rejects(
      renderOverlays({ hook: 'x', photos: [{ caption: 'W'.repeat(120) }] }, { width: 1080, height: 1920, outDir }),
      /does not fit/,
    );
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

// ---- Fix pass: Codex review findings (2026-12-15) ----

test('output folder whose name starts with two dots is still inside the repo', () => {
  const repoRoot = path.resolve(__dirname, '..');
  assert.throws(() => lib.resolveOutDir(path.join(repoRoot, '..drafts'), repoRoot), /inside the repo/);
});

test('group id and photo file must be plain names', () => {
  assert.ok(check([group({ id: '../escape' })]).some((e) => /id/.test(e)));
  const g = group();
  g.photos[0].file = '../a-job1';
  assert.ok(check([g]).some((e) => /plain file name/.test(e)));
});

test('every photo needs a job key', () => {
  const g = group();
  delete g.photos[0].job;
  g.photos.push({ file: 'a-job3-detail', job: 'j4', caption: 'x, Irvine' });
  assert.ok(check([g]).some((e) => /job key/.test(e)));
});

test('the number in a title must equal the distinct jobs', () => {
  assert.ok(check([group({ title: 'Dryer Not Heating? 8 Real Repairs in Orange County' })]).some((e) => /says 8/.test(e)));
});

test('Orange County in a title needs every caption city in Orange County', () => {
  const g = group();
  g.photos[1].caption = 'LG dryer, no-heat repair, Long Beach';
  assert.ok(check([g]).some((e) => /Long Beach/.test(e) && /Orange County/.test(e)));
  const ok = group({ title: 'Dryer Not Heating? 3 Real Repairs in Southern California' });
  ok.photos[1].caption = 'LG dryer, no-heat repair, Long Beach';
  assert.deepEqual(check([ok]), []);
});

test('photos are zoom-safe: fitted inside the frame divided by the end zoom', () => {
  const args = lib.ffmpegArgs(renderInput());
  const graph = args[args.indexOf('-filter_complex') + 1];
  assert.equal(graph.split('scale=1038:1846:force_original_aspect_ratio=decrease').length - 1, 3, graph);
});

test('music is looped, faded and mapped', () => {
  const music = "C:\\Users\\Rufat's\\m\\track.mp3";
  const args = lib.ffmpegArgs(renderInput({ music }));
  const i = args.indexOf(music);
  assert.deepEqual(args.slice(i - 3, i), ['-stream_loop', '-1', '-i']);
  const graph = args[args.indexOf('-filter_complex') + 1];
  assert.match(graph, /afade=t=out/);
  assert.equal(args[args.indexOf('[vout]') + 2], '[aout]');
});

test('render targets: per-size overlay folder and a partial file renamed on success', () => {
  const t = lib.renderTargets('/out', 'dryer-not-heating', { music: undefined, width: 720, height: 1280 });
  assert.equal(path.basename(t.out), 'dryer-not-heating-silent.mp4');
  assert.notEqual(t.partial, t.out);
  assert.match(t.overlayDir, /dryer-not-heating-720x1280$/);
  assert.equal(path.basename(lib.renderTargets('/out', 'x', { music: 'm.mp3', width: 1080, height: 1920 }).out), 'x.mp4');
});

const { parseCli } = require('../scripts/social/make-short.js');

test('CLI refuses incomplete or unknown arguments', () => {
  assert.throws(() => parseCli(['dryer-not-heating', '--music']));
  assert.throws(() => parseCli(['dryer-not-heating', '--out']));
  assert.throws(() => parseCli(['dryer-not-heating', '--size', 'big']), /size/);
  assert.throws(() => parseCli(['dryer-not-heating', '--check', '--bogus']));
  assert.throws(() => parseCli(['dryer-not-heating', '--check']), /--check/);
  assert.deepEqual(parseCli(['--check']), { check: true });
  assert.deepEqual(parseCli(['x', '--size', '720x1280', '--no-music']),
    { check: false, id: 'x', music: undefined, width: 720, height: 1280, out: undefined });
});

test('title card shows the job count; title and end cards keep text out of the right 15%', { skip: !chromiumReady && 'Playwright Chromium not installed' }, async () => {
  const sharp = require('sharp');
  const { renderOverlays } = require('../scripts/social/render-overlays.js');
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shorts-overlays-'));
  try {
    const g = group({ hook: 'Burners clicking nonstop?' });
    const o = await renderOverlays(g, { width: 1080, height: 1920, outDir, count: 3 });
    for (const file of [o.title, o.end]) {
      const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const at = (x, y) => data.slice((y * info.width + x) * 3, (y * info.width + x) * 3 + 3).join(',');
      const bg = at(info.width - 1, 0);
      let stray = 0;
      for (let y = 0; y < info.height; y += 2) {
        for (let x = Math.floor(info.width * 0.85); x < info.width; x++) if (at(x, y) !== bg) stray++;
      }
      assert.equal(stray, 0, `${path.basename(file)}: ${stray} text pixels in the right 15%`);
    }
    const cap = await sharp(o.captions[0]).ensureAlpha().raw().toBuffer();
    let opaque = 0;
    for (let i = 3; i < cap.length; i += 4) if (cap[i] > 0) opaque++;
    assert.ok(opaque > 1000, 'caption overlay is not empty');
    assert.ok(o.html.title.includes('3 real repairs'), 'title card shows the job count');
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});
