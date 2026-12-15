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
    seenIds.add(group.id);

    if (group.title.length > LIMITS.maxTitle) {
      errors.push(`${at}: title is ${group.title.length} characters (max ${LIMITS.maxTitle})`);
    }
    const jobs = new Set(group.photos.map((p) => p.job));
    if (jobs.size < LIMITS.minJobs) {
      errors.push(`${at}: has ${jobs.size} jobs, needs at least ${LIMITS.minJobs} distinct jobs`);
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

module.exports = { TIMING, LIMITS, loadManifest, durationOf, validateManifest };
