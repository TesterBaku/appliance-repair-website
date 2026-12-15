#!/usr/bin/env node
// Build YouTube Shorts from job photos. Spec: tasks/youtube-channel-plan-2026-12-15.md.
//
//   node scripts/social/make-short.js --check
//       Validate social/shorts/manifest.json (runs in npm test; needs no ffmpeg or browser).
const path = require('node:path');
const { loadManifest, validateManifest } = require('./shorts-lib.js');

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

function main(argv) {
  if (argv.includes('--check')) return check();
  console.error('usage: node scripts/social/make-short.js --check');
  return 2;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { REPO_ROOT, MANIFEST, PHOTO_DIR };
