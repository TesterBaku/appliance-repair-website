// Shorts manifest helpers: load, time and validate the problem-group Shorts in
// social/shorts/manifest.json. Spec: tasks/youtube-channel-plan-2026-12-15.md.
// Pure functions only: no ffmpeg or browser needed, so `make-short.js --check` runs in CI.
const fs = require('node:fs');
const path = require('node:path');

const TIMING = { title: 2, photo: 3.5, end: 3 };
const LIMITS = { minJobs: 3, maxCaption: 48, maxTitle: 70, maxSeconds: 35, maxGroupsPerPhoto: 2 };

// Out-of-area jobs must never appear: they would imply coverage we do not offer.
const OUT_OF_AREA = [/san-diego/];
const BANNED = [
  [/\bAC\b/, 'mentions AC'],
  [/HVAC/i, 'mentions HVAC'],
  [/air[- ]condition/i, 'mentions air conditioning'],
  [/fix appliances fast/i, 'uses the URL as a brand name'],
  [/—/, 'contains an em dash'],
];

// Orange County cities and communities. A title may say "Orange County" only when every
// caption's city (the text after its last comma) is on this list; an unknown city fails closed.
const ORANGE_COUNTY = new Set([
  'Aliso Viejo', 'Anaheim', 'Brea', 'Buena Park', 'Corona del Mar', 'Costa Mesa', 'Cypress', 'Dana Point',
  'Foothill Ranch', 'Fountain Valley', 'Fullerton', 'Garden Grove', 'Huntington Beach', 'Irvine', 'La Habra',
  'La Palma', 'Ladera Ranch', 'Laguna Beach', 'Laguna Hills', 'Laguna Niguel', 'Laguna Woods', 'Lake Forest',
  'Los Alamitos', 'Mission Viejo', 'Newport Beach', 'Orange', 'Placentia', 'Rancho Santa Margarita',
  'San Clemente', 'San Juan Capistrano', 'Santa Ana', 'Seal Beach', 'Silverado', 'Stanton',
  'Trabuco Canyon', 'Tustin', 'Villa Park', 'Westminster', 'Yorba Linda',
]);
const PLAIN_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function captionCity(caption) {
  return caption.slice(caption.lastIndexOf(',') + 1).trim();
}

function loadManifest(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function durationOf(group) {
  return TIMING.title + group.photos.length * TIMING.photo + TIMING.end;
}

function validateManifest(manifest, { photoDir }) {
  const errors = [];
  const seenIds = new Set();
  const groupsPerPhoto = new Map();

  for (const group of manifest.groups) {
    const at = `group "${group.id}"`;
    if (seenIds.has(group.id)) errors.push(`${at}: duplicate group id`);
    if (!PLAIN_NAME.test(String(group.id))) errors.push(`${at}: id must be lowercase letters, digits and hyphens`);
    seenIds.add(group.id);

    if (group.title.length > LIMITS.maxTitle) {
      errors.push(`${at}: title is ${group.title.length} characters (max ${LIMITS.maxTitle})`);
    }
    for (const photo of group.photos) {
      if (typeof photo.job !== 'string' || !photo.job.trim()) errors.push(`${at}: ${photo.file} has no job key`);
    }
    const jobs = new Set(group.photos.map((p) => p.job).filter(Boolean));
    if (jobs.size < LIMITS.minJobs) {
      errors.push(`${at}: has ${jobs.size} jobs, needs at least ${LIMITS.minJobs} distinct jobs`);
    }
    const claimed = group.title.match(/\b(\d+)\s+(?:[a-z]+\s+)?(?:repairs|jobs)\b/i);
    if (claimed && Number(claimed[1]) !== jobs.size) {
      errors.push(`${at}: title says ${claimed[1]} but the group has ${jobs.size} distinct jobs`);
    }
    if (/orange county/i.test(group.title)) {
      for (const photo of group.photos) {
        const city = captionCity(photo.caption);
        if (!ORANGE_COUNTY.has(city)) {
          errors.push(`${at}: title says Orange County but ${photo.file} is in ${city || 'no city'}`);
        }
      }
    }
    const seconds = durationOf(group);
    if (seconds > LIMITS.maxSeconds) {
      errors.push(`${at}: runs ${seconds} s (max ${LIMITS.maxSeconds} s)`);
    }

    const texts = [['title', group.title], ['hook', group.hook]];
    for (const photo of group.photos) {
      texts.push([`caption of ${photo.file}`, photo.caption]);
      if (photo.caption.length > LIMITS.maxCaption) {
        errors.push(`${at}: caption of ${photo.file} is ${photo.caption.length} characters (max ${LIMITS.maxCaption})`);
      }
      if (!PLAIN_NAME.test(String(photo.file))) {
        errors.push(`${at}: ${photo.file} must be a plain file name from images/real/business`);
      }
      if (OUT_OF_AREA.some((re) => re.test(photo.file))) {
        errors.push(`${at}: ${photo.file} is out of area and must not be used`);
      }
      if (!fs.existsSync(path.join(photoDir, `${photo.file}.jpg`))) {
        errors.push(`${at}: photo not found: ${photo.file}.jpg`);
      }
      const owners = groupsPerPhoto.get(photo.file) || new Set();
      owners.add(group.id);
      groupsPerPhoto.set(photo.file, owners);
    }
    for (const [label, text] of texts) {
      for (const [re, why] of BANNED) {
        if (re.test(text)) errors.push(`${at}: ${label} ${why}`);
      }
    }
  }

  for (const [file, owners] of groupsPerPhoto) {
    if (owners.size > LIMITS.maxGroupsPerPhoto) {
      errors.push(`${file} is used in ${owners.size} groups (no photo in more than two Shorts)`);
    }
  }
  return errors;
}

const FPS = 30;
const ZOOM_END = 1.04;

// Build the ffmpeg argument list for one Short. Every file goes in as its own `-i` argument and
// the filter graph refers to inputs by index only: the user folder holds an apostrophe
// (C:\Users\Rufat's\...), which breaks paths written inside a filter string.
function ffmpegArgs({ group, photoDir, overlays, width: W, height: H, music, out }) {
  const total = durationOf(group);
  const args = ['-y', '-hide_banner', '-loglevel', 'error'];
  const still = (file, seconds) => args.push('-loop', '1', '-framerate', String(FPS), '-t', String(seconds), '-i', file);

  still(overlays.title, TIMING.title); // input 0
  group.photos.forEach((photo, i) => {
    args.push('-i', path.join(photoDir, `${photo.file}.jpg`)); // single frame, zoompan makes the motion
    still(overlays.captions[i], TIMING.photo);
  });
  still(overlays.end, TIMING.end);
  const endIndex = 1 + group.photos.length * 2;
  if (music) args.push('-stream_loop', '-1', '-i', music); // loop a short track to fill the Short
  else args.push('-f', 'lavfi', '-t', String(total), '-i', `anullsrc=r=44100:cl=stereo`);
  const audioIndex = endIndex + 1;

  const frames = Math.round(TIMING.photo * FPS);
  // Fit the photo inside the frame shrunk by the end zoom, so zooming never crops the photo itself.
  const fitW = Math.floor(W / ZOOM_END);
  const fitH = Math.floor(H / ZOOM_END);
  const card = (index, label) => `[${index}:v]scale=${W}:${H},setsar=1,format=yuv420p[${label}]`;
  const parts = [card(0, 'title')];
  const segments = ['[title]'];
  group.photos.forEach((_, i) => {
    const p = 1 + i * 2;
    parts.push(
      `[${p}:v]split=2[bg${i}][fg${i}]`,
      `[bg${i}]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=24:2[bgb${i}]`,
      `[fg${i}]scale=${fitW}:${fitH}:force_original_aspect_ratio=decrease:flags=lanczos[fgs${i}]`,
      `[bgb${i}][fgs${i}]overlay=(W-w)/2:(H-h)/2,` +
        `zoompan=z='1+${(ZOOM_END - 1).toFixed(2)}*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'` +
        `:d=${frames}:s=${W}x${H}:fps=${FPS}[z${i}]`,
      `[z${i}][${p + 1}:v]overlay=0:0:shortest=1,setsar=1,format=yuv420p[v${i}]`,
    );
    segments.push(`[v${i}]`);
  });
  parts.push(card(endIndex, 'end'));
  segments.push('[end]');
  parts.push(`${segments.join('')}concat=n=${segments.length}:v=1:a=0[vout]`);
  if (music) {
    parts.push(`[${audioIndex}:a]atrim=0:${total},afade=t=out:st=${total - 1}:d=1,volume=-18dB[aout]`);
  }

  args.push('-filter_complex', parts.join(';'), '-map', '[vout]', '-map', music ? '[aout]' : `${audioIndex}:a`);
  args.push('-r', String(FPS), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-c:a', 'aac', '-b:a', '160k');
  args.push('-t', String(total), '-movflags', '+faststart', out);
  return args;
}

// Rendered MP4s must never land in the repo (repo-hygiene fails files over 5 MB).
function resolveOutDir(dir, repoRoot) {
  const resolved = dir ? path.resolve(dir) : path.resolve(repoRoot, '..', 'social-video');
  const rel = path.relative(path.resolve(repoRoot), resolved);
  const outside = rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel);
  if (!outside) {
    throw new Error(`output folder ${resolved} is inside the repo; choose a folder outside it`);
  }
  return resolved;
}

// Where one render writes: overlays per group and size (so two sizes never share PNGs), and a
// partial file that replaces the final MP4 only after ffmpeg succeeds.
function renderTargets(outDir, id, { music, width, height }) {
  const out = path.join(outDir, `${id}${music ? '' : '-silent'}.mp4`);
  return {
    out,
    partial: out.replace(/\.mp4$/, '.partial.mp4'),
    overlayDir: path.join(outDir, '.overlays', `${id}-${width}x${height}`),
  };
}

function findFfmpeg(env = process.env) {
  const { spawnSync } = require('node:child_process');
  const probe = spawnSync('ffmpeg', ['-version'], { env, encoding: 'utf8' });
  if (probe.error || probe.status !== 0) throw new Error('ffmpeg not found on PATH (install it, e.g. winget install Gyan.FFmpeg)');
  return 'ffmpeg';
}

module.exports = {
  TIMING, LIMITS, loadManifest, durationOf, validateManifest, ffmpegArgs, resolveOutDir, renderTargets, findFfmpeg,
};
