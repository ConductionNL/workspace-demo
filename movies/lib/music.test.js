// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Tests the music bed (music.js): the pure planning, then cut.js on a
// synthetic clip, without music and with it. No demo needed.
//
//   node movies/lib/music.test.js [--quick]
//
// --quick  skips the cut.js runs (the pure checks only)
//
// Without music a movie must cut byte for byte as before the bed existed: the
// test cuts the same recording with cut.js as it was at BASE (default: the
// commit before music.js, 489eee9f) and with today's, and compares the files.
// The bed needs a design-system checkout for score.mjs ($DESIGN_SYSTEM,
// ./design-system or ~/ds-film); without one that check is skipped.
const assert = require('assert');
const { execFileSync, spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ffmpeg = require('ffmpeg-static');
const music = require('./music');

const BASE = process.env.BASE || '489eee9fe7d9e2cf5e99d2563b1ee74800d6a558';
let passed = 0;
let skipped = 0;
const check = (name, fn) => { fn(); passed++; console.log('ok', name); };
const skip = (name, why) => { skipped++; console.log('skip', name, `(${why})`); };

// 1. Pure.
check('no music, none, null and false mean no bed', () => {
  for (const v of [undefined, null, false, 'none']) assert.strictEqual(music.resolve(v), null);
});
check('a preset name resolves to a copy of the preset', () => {
  const s = music.resolve('connect-calm');
  assert.strictEqual(s.bpm, 128);
  s.level = 0;
  assert.notStrictEqual(music.PRESETS['connect-calm'].level, 0);
});
check('an object overrides a preset, and an unknown preset is refused', () => {
  const s = music.resolve({ preset: 'connect-calm', level: -32 });
  assert.strictEqual(s.level, -32);
  assert.strictEqual(s.preset, undefined);
  assert.throws(() => music.resolve('disco'), /not a preset/);
  assert.throws(() => music.resolve({ chords: [], bass: [40] }), /no chords/);
});
check('connect-calm has a pad and a bass, no drums', () => {
  const p = music.plan(music.resolve('connect-calm'), 30);
  for (const doc of [p.pad, p.bass]) {
    assert.deepStrictEqual(Object.keys(doc.music.parts).filter((k) => ['kick', 'hat', 'clap'].includes(k)), []);
    assert.deepStrictEqual(doc.cues, []);
  }
  assert.deepStrictEqual(Object.keys(p.pad.music.parts), ['pad']);
  assert.deepStrictEqual(Object.keys(p.bass.music.parts), ['bass']);
});
check('the bars cover the body and the last bar is the tonic', () => {
  const spec = music.resolve('connect-calm');
  const p = music.plan(spec, 110.6); // 110.6 s at 1.875 s a bar: 59 bars
  assert.strictEqual(p.bars, 59);
  assert.strictEqual(p.pad.music.chords.length, 59);
  assert.deepStrictEqual(p.pad.music.chords[0], spec.chords[0]);
  assert.deepStrictEqual(p.pad.music.chords[5], spec.chords[1]);
  assert.deepStrictEqual(p.pad.music.chords[58], spec.tonic);
  assert.strictEqual(p.bass.music.bass[58], spec.tonicBass);
  assert.strictEqual(music.plan(spec, 3.75).bars, 2);
});
check('the bed lies under the normalised sound from the body on, ducked by it', () => {
  const g = music.underGraph({ norm: 'loudnorm=I=-14', start: 5.64, total: 123.76, spec: music.resolve('connect-calm') });
  assert.match(g, /^\[0:a\]loudnorm=I=-14\[n\]/);
  assert.match(g, /adelay=5640\|5640/);
  assert.match(g, /\[bed\]\[sc\]sidechaincompress=/);
  assert.match(g, /\[a\]$/);
});

const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const loudness = (file, from, dur) => {
  const r = spawnSync(ffmpeg, ['-hide_banner', '-nostats', '-ss', String(from), '-t', String(dur), '-i', file, '-filter_complex', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' });
  const m = r.stderr.split('Summary').pop().match(/I:\s*(-?[\d.]+|-inf)/);
  return m[1] === '-inf' ? -Infinity : +m[1];
};

if (process.argv.includes('--quick')) {
  console.log(`${passed} passed`);
  process.exit(0);
}

// 2. cut.js on a synthetic clip with two cards (two clicks).
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'music-test-'));
const base = path.join(__dirname, `.cut-base-${process.pid}.js`);
try {
  const clip = path.join(tmp, 'clip.mp4');
  execFileSync(ffmpeg, ['-hide_banner', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=1600x900:r=25:d=12', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', clip], { stdio: 'ignore' });
  const marks = path.join(tmp, 'marks.json');
  fs.writeFileSync(marks, JSON.stringify({
    movie: 'test', app: 'dossiq', lang: 'nl', clips: { a: clip },
    marks: [{ who: 'a', from: 0, to: 12 }],
    cards: [{ who: 'a', t: 2, key: 'test.one', hold: 2 }, { who: 'a', t: 7, key: 'test.two', hold: 2 }],
  }));
  const cut = (script, out, ...extra) => {
    const r = spawnSync(process.execPath, [script, marks, out, ...extra], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  const now = path.join(tmp, 'now.mp4');
  const report = cut(path.join(__dirname, 'cut.js'), now);

  const old = spawnSync('git', ['show', `${BASE}:movies/lib/cut.js`], { cwd: __dirname, encoding: 'utf8' });
  if (old.status === 0) {
    fs.writeFileSync(base, old.stdout);
    const before = path.join(tmp, 'before.mp4');
    cut(base, before);
    check(`without music the movie is byte for byte the cut of ${BASE.slice(0, 8)}`, () => {
      assert.strictEqual(sha(now), sha(before));
      assert.strictEqual(sha(now.replace(/\.mp4$/, '.png')), sha(before.replace(/\.mp4$/, '.png')));
    });
  } else skip('without music the movie is byte for byte as before', `no ${BASE.slice(0, 8)} in this clone: git fetch --unshallow`);

  let ds = null;
  try { ds = music.designSystem(); } catch (e) { /* skipped below */ }
  if (ds) {
    const bed = path.join(tmp, 'bed.mp4');
    const r = cut(path.join(__dirname, 'cut.js'), bed, '--music', 'connect-calm', '--design-system', ds);
    const end = r.opening + r.body;
    // Within 0.6 LU: loudnorm's true-peak stepping (the AAC loop in cut.js)
    // can land a step apart on a short clip; on op-connect they were equal.
    check('with music the opening and the closing play as loud as without', () => {
      const [a, b] = [loudness(bed, 0, r.opening), loudness(now, 0, report.opening)];
      assert.ok(Math.abs(a - b) <= 0.6, `opening ${a} vs ${b} LUFS`);
      const [c, d] = [loudness(bed, end, r.seconds - end), loudness(now, end, report.seconds - end)];
      assert.ok(Math.abs(c - d) <= 0.6, `closing ${c} vs ${d} LUFS`);
    });
    check('the bed sounds in the body, well under the opening, and the true peak holds', () => {
      // Between the two clicks, past the fade in: only the bed.
      const between = loudness(bed, r.opening + 4.2, 1.5);
      assert.ok(between > -34 && between < -26, `bed at ${between} LUFS`);
      assert.ok(loudness(now, report.opening + 4.2, 1.5) === -Infinity || loudness(now, report.opening + 4.2, 1.5) < -60);
      assert.ok(r.true_peak_db <= Math.max(-1.5, report.true_peak_db));
    });
  } else skip('the bed under the body', 'no design-system checkout with scripts/films/score.mjs');
} finally {
  fs.rmSync(base, { force: true });
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`${passed} passed${skipped ? `, ${skipped} skipped` : ''}`);
