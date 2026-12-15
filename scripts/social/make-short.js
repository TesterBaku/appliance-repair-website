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
const { parseArgs } = require('node:util');
const { loadManifest, validateManifest, ffmpegArgs, resolveOutDir, renderTargets, findFfmpeg } = require('./shorts-lib.js');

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

// Parse the whole command line before doing anything; unknown or incomplete options throw.
function parseCli(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    strict: true,
    options: {
      check: { type: 'boolean' },
      music: { type: 'string' },
      'no-music': { type: 'boolean' },
      size: { type: 'string' },
      out: { type: 'string' },
    },
  });
  if (values.check) {
    if (positionals.length || Object.keys(values).length > 1) throw new Error('--check takes no other arguments');
    return { check: true };
  }
  if (positionals.length !== 1) throw new Error(USAGE);
  const size = values.size || '1080x1920';
  const dims = size.match(/^(\d+)x(\d+)$/);
  if (!dims || Number(dims[1]) % 2 || Number(dims[2]) % 2) throw new Error(`--size must be WIDTHxHEIGHT in even pixels, got "${size}"`);
  if (values.music && values['no-music']) throw new Error('use --music or --no-music, not both');
  return {
    check: false,
    id: positionals[0],
    music: values['no-music'] ? undefined : values.music,
    width: Number(dims[1]),
    height: Number(dims[2]),
    out: values.out,
  };
}

async function render({ id, music, width, height, out: outOption }) {
  if (check() !== 0) return 1;
  const group = loadManifest(MANIFEST).groups.find((g) => g.id === id);
  if (!group) throw new Error(`no group "${id}" in social/shorts/manifest.json`);
  if (music && !fs.existsSync(music)) throw new Error(`music file not found: ${music}`);
  const ffmpeg = findFfmpeg();
  const outDir = resolveOutDir(outOption, REPO_ROOT);
  const { out, partial, overlayDir } = renderTargets(outDir, id, { music, width, height });
  const { renderOverlays } = require('./render-overlays.js');
  const count = new Set(group.photos.map((p) => p.job)).size;
  const overlays = await renderOverlays(group, { width, height, outDir: overlayDir, count });

  // Encode to a partial file and replace the final MP4 only on success, so a failed run never
  // destroys the last good render.
  const run = spawnSync(ffmpeg, ffmpegArgs({ group, photoDir: PHOTO_DIR, overlays, width, height, music, out: partial }), { stdio: 'inherit' });
  if (run.status !== 0) {
    fs.rmSync(partial, { force: true });
    throw new Error(`ffmpeg exited with ${run.status}`);
  }
  fs.renameSync(partial, out);
  console.log(`shorts: wrote ${out}`);
  return 0;
}

async function main(argv) {
  try {
    const opts = parseCli(argv);
    return opts.check ? check() : await render(opts);
  } catch (err) {
    console.error(`shorts: ${err.message}`);
    return err.message === USAGE ? 2 : 1;
  }
}

if (require.main === module) main(process.argv.slice(2)).then((code) => { process.exitCode = code; });

module.exports = { REPO_ROOT, MANIFEST, PHOTO_DIR, parseCli };
