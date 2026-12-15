#!/usr/bin/env node
// Build YouTube Shorts from job photos. Spec: tasks/youtube-channel-plan-2026-12-15.md.
//
//   node scripts/social/make-short.js --check
//       Validate social/shorts/manifest.json (runs in npm test; needs no ffmpeg or browser).
//
//   node scripts/social/make-short.js <group-id> [--music <file>] [--no-music] [--size 720x1280] [--out <dir>]
//       Render one Short to <out>/<group-id>.mp4 (or <group-id>-silent.mp4 without music).
//       Default <out> is ../social-video next to the repo; a folder inside the repo is refused.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { loadManifest, validateManifest, ffmpegArgs, resolveOutDir, findFfmpeg } = require('./shorts-lib.js');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const MANIFEST = path.join(REPO_ROOT, 'social', 'shorts', 'manifest.json');
const PHOTO_DIR = path.join(REPO_ROOT, 'images', 'real', 'business');

function check() {
  const manifest = loadManifest(MANIFEST);
  const errors = validateManifest(manifest, { photoDir: PHOTO_DIR });
  if (errors.length) {
    for (const e of errors) console.error(`shorts: ${e}`);
    console.error(`shorts: ${errors.length} problem(s) in social/shorts/manifest.json`);
    return 1;
  }
  console.log(`shorts: ${manifest.groups.length} groups valid`);
  return 0;
}

const USAGE = 'usage: node scripts/social/make-short.js --check | <group-id> [--music <file>] [--no-music] [--size WxH] [--out <dir>]';

function option(argv, name) {
  const i = argv.indexOf(name);
  return i === -1 ? undefined : argv[i + 1];
}

async function render(argv) {
  const id = argv.find((a, i) => !a.startsWith('--') && !['--music', '--size', '--out'].includes(argv[i - 1]));
  if (!id) throw new Error(USAGE);
  if (check() !== 0) return 1;
  const group = loadManifest(MANIFEST).groups.find((g) => g.id === id);
  if (!group) throw new Error(`no group "${id}" in social/shorts/manifest.json`);

  const music = argv.includes('--no-music') ? undefined : option(argv, '--music');
  if (music && !fs.existsSync(music)) throw new Error(`music file not found: ${music}`);
  const [width, height] = (option(argv, '--size') || '1080x1920').split('x').map(Number);
  const ffmpeg = findFfmpeg();
  const outDir = resolveOutDir(option(argv, '--out'), REPO_ROOT);
  const { renderOverlays } = require('./render-overlays.js');
  const overlays = await renderOverlays(group, { width, height, outDir: path.join(outDir, '.overlays', id) });
  const out = path.join(outDir, `${id}${music ? '' : '-silent'}.mp4`);

  const run = spawnSync(ffmpeg, ffmpegArgs({ group, photoDir: PHOTO_DIR, overlays, width, height, music, out }), { stdio: 'inherit' });
  if (run.status !== 0) throw new Error(`ffmpeg exited with ${run.status}`);
  console.log(`shorts: wrote ${out}`);
  return 0;
}

async function main(argv) {
  if (argv.includes('--check')) return check();
  try {
    return await render(argv);
  } catch (err) {
    console.error(`shorts: ${err.message}`);
    return err.message === USAGE ? 2 : 1;
  }
}

if (require.main === module) main(process.argv.slice(2)).then((code) => { process.exitCode = code; });

module.exports = { REPO_ROOT, MANIFEST, PHOTO_DIR };
