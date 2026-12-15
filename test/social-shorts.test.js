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
  g.photos.push({ file: 'a-job3-detail', job: 'j3', caption: 'Whirlpool dryer, new element' });
  assert.deepEqual(check([g]), []);
});

test('fewer than 3 distinct jobs fails', () => {
  const g = group();
  g.photos[2].job = 'j2';
  g.photos.push({ file: 'a-job3-detail', job: 'j1', caption: 'detail' });
  const errors = check([g]);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /3 distinct jobs/);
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
