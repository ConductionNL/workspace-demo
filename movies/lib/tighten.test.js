// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Tests the tightening: the pure planning on a made-up mark, then cut.js on a
// synthetic clip with still stretches, a card and a keep. No demo needed.
//
//   node movies/lib/tighten.test.js [--quick]
//
// --quick  skips the cut.js run (the pure checks only)
const assert = require('assert');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ffmpeg = require('ffmpeg-static');
const t = require('./tighten');

const FPS = 25;
let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log('ok', name); };

// 1. Pure planning.
check('parseFreezes reads freezedetect, and a freeze to the end ends at the end', () => {
  const log = [
    '[freezedetect @ 0x1] lavfi.freezedetect.freeze_start: 2.04',
    '[freezedetect @ 0x1] lavfi.freezedetect.freeze_duration: 2.96',
    '[freezedetect @ 0x1] lavfi.freezedetect.freeze_end: 5',
    '[freezedetect @ 0x1] lavfi.freezedetect.freeze_start: 16.2',
  ].join('\n');
  assert.deepStrictEqual(t.parseFreezes(log, 18), [[2.04, 5], [16.2, 18]]);
});

check('subtract leaves what the windows do not cover', () => {
  assert.deepStrictEqual(t.subtract([0, 10], [[2, 3], [5, 12]]), [[0, 2], [3, 5]]);
  assert.deepStrictEqual(t.subtract([0, 10], [[-1, 11]]), []);
});

const mark = { from: 10, n: 20 * FPS };
const freezes = [[11, 14], [12.2, 12.9], [15, 19], [29, 35]];
const card = { t: 16, hold: 2.4 };
const windows = [[card.t - 0.1, card.t + card.hold]];
const drops = t.plan(mark, freezes, windows, { fps: FPS });

check('a still stretch outside a card keeps a quarter second', () => {
  // [11, 14]: kept 11.00-11.25 (frames 0-31 of the stretch, rounded so at
  // least the quarter stays), dropped from frame 32 to 14.00.
  assert.deepStrictEqual(drops[0], [32, 100]);
});

check('a still stretch under a card keeps the reading window whole', () => {
  // [15, 19] around the card's [15.9, 18.4]: only the edges outside it go.
  assert.deepStrictEqual(drops[1], [132, 147]);
  assert.deepStrictEqual(drops[2], [217, 225]);
  const [w0, w1] = windows[0].map((s) => (s - mark.from) * FPS);
  for (const [a, b] of drops) assert.ok(b <= w0 || a >= w1, `drop ${a}-${b} overlaps the card window ${w0}-${w1}`);
});

check('a still stretch is clipped to the mark, and one under a second is left alone', () => {
  assert.deepStrictEqual(drops[3], [482, 500]);
  assert.strictEqual(drops.length, 4);
  assert.deepStrictEqual(t.plan(mark, [[12, 12.9]], [], { fps: FPS }), []);
});

check('the click moves back by exactly the frames dropped before the card', () => {
  const f = (card.t - mark.from) * FPS;
  const before = (100 - 32) + (147 - 132);
  assert.strictEqual(t.mapFrame(f, drops), f - before);
  assert.strictEqual(t.dropped(drops), 68 + 15 + 8 + 18);
  // A frame after every drop moves by all of them; one inside a drop lands where it began.
  assert.strictEqual(t.mapFrame(500, drops), 500 - t.dropped(drops));
  assert.strictEqual(t.mapFrame(50, drops), 32);
});

check('the select expression names every dropped frame range', () => {
  assert.strictEqual(t.selectExpr([[3, 10], [20, 21]]), 'select=not(between(n\\,3\\,9)+between(n\\,20\\,20)),setpts=N/FRAME_RATE/TB');
  assert.strictEqual(t.selectExpr([]), '');
});

// 2. Card holds in record.js, on a stand-in page (no browser).
const { Movie, readingMs } = require('./record');

check('the reading time is 1 s plus 0.35 s a word, at least 2 s', () => {
  assert.strictEqual(readingMs(''), 2000);
  assert.strictEqual(readingMs('Drie korte woorden'), 2050);
  assert.strictEqual(readingMs('een twee drie vier vijf zes zeven acht negen tien'), 4500);
});

async function holds() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tighten-movie-'));
  try {
    fs.writeFileSync(path.join(dir, 'movie.json'), JSON.stringify({ language: 'nl', url: 'http://demo', actors: { a: { name: 'A', role: 'B' } } }));
    fs.writeFileSync(path.join(dir, 'captions.nl.json'), JSON.stringify({ s: { three: 'Drie korte woorden' } }));
    process.env.MOVIE_OUT = dir;
    const movie = new Movie(dir);
    const shown = [];
    const page = { movieWho: 'a', evaluate: async (fn, arg) => { shown.push(arg ? 'show' : 'hide'); }, waitForTimeout: (ms) => new Promise((r) => setTimeout(r, ms)) };
    movie.actors.a = { started: performance.now() };
    const timed = async (fn) => { const t0 = performance.now(); await fn(); return performance.now() - t0; };
    const near = (ms, want, what) => assert.ok(Math.abs(ms - want) < 150, `${what}: ${ms} ms, expected ${want}`);

    near(await timed(() => movie.card(page, 's.three', 5000)), 2050, 'a longer plain hold is cut back to the reading time');
    near(await timed(() => movie.card(page, 's.three', 500)), 500, 'a shorter hold lets the scene go on');
    near(await timed(() => movie.uncard(page)), 1550, 'uncard waits for the rest of the reading time');
    near(await timed(() => movie.card(page, 's.three', { hold: 3000 })), 3000, 'an explicit { hold } is kept');
    const [first, , third] = movie.cards;
    near(first.hold * 1000, 2050, 'the logged hold of a card');
    near(third.hold * 1000, 3000, 'the logged hold of an explicit hold');
    near(await timed(() => movie.look(page, 400)), 400, 'look pauses');
    assert.strictEqual(movie.keeps.length, 1);
    assert.deepStrictEqual(shown, ['show', 'show', 'hide', 'show']);
    // ready() inside a shot: a wait of a second becomes a cut between two marks.
    Object.assign(page, { waitForLoadState: async () => {}, waitForFunction: async () => {} });
    await movie.read(page);
    await movie.shot('a', async () => {
      await page.waitForTimeout(1000);
      await movie.ready(page, { go: () => page.waitForTimeout(1200) });
      await page.waitForTimeout(300);
    });
    assert.strictEqual(movie.marks.length, 2, JSON.stringify(movie.marks));
    const [m1, m2] = movie.marks;
    near((m2.from - m1.to) * 1000, 1200, 'the waiting cut out of the shot');
    // A shot that starts by loading starts on the loaded page.
    const t0 = movie.clock('a');
    await movie.shot('a', async () => {
      await movie.ready(page, { go: () => page.waitForTimeout(1200) });
      await page.waitForTimeout(300);
    });
    assert.strictEqual(movie.marks.length, 3, JSON.stringify(movie.marks));
    near((movie.marks[2].from - t0) * 1000, 1400, 'the start of a shot that loads first');
    console.log('ok card holds follow the reading rule, and ready() cuts the wait out of the shot');
    passed++;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

(async () => {
  await holds();
  if (process.argv.includes('--quick')) {
    console.log(`${passed} passed`);
    process.exit(0);
  }

  // 2. cut.js on a synthetic clip: moving 0-2, red still 2-5, moving 5-7, blue
  // still 7-11 with a card at 7.5 (read for 2 s), moving 11-13, green still
  // 13-16 kept by the script, moving 16-18.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tighten-test-'));
  try {
    const clip = path.join(tmp, 'clip.mp4');
    const size = 's=1600x900:r=25';
    const parts = [['testsrc2', 2], ['color=c=red', 3], ['testsrc2', 2], ['color=c=blue', 4], ['testsrc2', 2], ['color=c=green', 3], ['testsrc2', 2]];
    execFileSync(ffmpeg, ['-hide_banner', '-y',
      ...parts.flatMap(([src, d]) => ['-f', 'lavfi', '-i', `${src}${src.includes('=') ? ':' : '='}${size}:d=${d}`]),
      '-filter_complex', `${parts.map((_, i) => `[${i}:v]`).join('')}concat=n=${parts.length}:v=1:a=0,format=yuv420p[v]`,
      '-map', '[v]', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '18', clip], { stdio: 'ignore' });

    const found = t.stills(ffmpeg, clip);
    check('stills finds the three still stretches of the synthetic clip', () => {
      assert.strictEqual(found.length, 3, JSON.stringify(found));
      for (const [[a, b], [x, y]] of found.map((f, i) => [f, [[2, 5], [7, 11], [13, 16]][i]])) {
        assert.ok(Math.abs(a - x) < 0.1 && Math.abs(b - y) < 0.1, `${a}-${b} is not ${x}-${y}`);
      }
    });

    const marks = path.join(tmp, 'marks.json');
    fs.writeFileSync(marks, JSON.stringify({
      movie: 'test', app: 'dossiq', lang: 'nl', clips: { a: clip },
      marks: [{ who: 'a', from: 0, to: 18 }],
      cards: [{ who: 'a', t: 7.5, key: 'test.card', hold: 2.0 }],
      keeps: [{ who: 'a', from: 13, to: 16 }],
    }));
    const out = path.join(tmp, 'out.mp4');
    const run = spawnSync(process.execPath, [path.join(__dirname, 'cut.js'), marks, out], { encoding: 'utf8' });
    if (run.status !== 0) throw new Error(run.stderr);
    const report = JSON.parse(run.stdout.trim().split('\n').pop());
    console.log('   cut.js:', run.stderr.trim().split('\n').find((l) => l.startsWith('tightened')));

    // Expected: red 2.25-5 (2.75 s), blue 7.25-7.4 before the card window
    // (0.15 s) and 9.75-11 after it (1.25 s) go; green stays whole. On whole
    // frames, from the stretches freezedetect found: about 4.1 s.
    const plan = t.plan({ from: 0, n: 18 * FPS }, found, [[7.4, 9.5], [13, 16]], { fps: FPS });
    const body = (f) => t.mapFrame(f * FPS, plan) / FPS;
    check('cut.js removes the still screen outside the card and the keep', () => {
      assert.strictEqual(report.untightened_body, 18);
      assert.strictEqual(report.removed, +(t.dropped(plan) / FPS).toFixed(2));
      assert.ok(report.removed > 4.0 && report.removed < 4.2, `removed ${report.removed} s`);
      assert.strictEqual(plan.length, 3);
    });

    // The average colour of the movie's frame at s seconds into the body.
    const colourAt = (s, file = out) => {
      const raw = execFileSync(ffmpeg, ['-hide_banner', '-ss', (report.opening + s).toFixed(3), '-i', file, '-frames:v', '1',
        '-vf', 'scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { stdio: ['ignore', 'pipe', 'ignore'] });
      const [r, g, b] = raw;
      if (r > 180 && g < 80 && b < 80) return 'red';
      if (b > 180 && r < 80 && g < 80) return 'blue';
      if (g > 90 && r < 80 && b < 80) return 'green';
      return 'moving';
    };
    check('a quarter second of the red still is left, then the clip moves on', () => {
      assert.strictEqual(colourAt(2.1), 'red');
      assert.strictEqual(colourAt(2.4), 'moving');
    });
    check('the card plays over its own frame: blue, with its reading time whole', () => {
      // Body time of the card: 7.5 less what was dropped before it (about 2.9 s).
      const at = body(7.5);
      assert.strictEqual(colourAt(at), 'blue');
      assert.strictEqual(colourAt(at + 1.9), 'blue');
      assert.strictEqual(colourAt(body(11) + 0.1), 'moving');
      assert.ok(body(11) - at < 2.0 + 0.25 + 0.05, 'the blue after the card window was not cut');
    });
    check('the keep stays whole: three seconds of green', () => {
      const green = body(13);
      assert.strictEqual(colourAt(green + 0.1), 'green');
      assert.strictEqual(colourAt(green + 2.9), 'green');
      assert.strictEqual(colourAt(green + 3.1), 'moving');
    });
    check('the click sounds at the card, in the tightened body', () => {
      // The body is silent but for the clicks, so the first sound after the
      // opening is the card's click.
      const log = spawnSync(ffmpeg, ['-hide_banner', '-nostats', '-ss', String(report.opening), '-i', out, '-vn',
        '-af', 'silencedetect=n=-50dB:d=0.05', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
      const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
      const expected = body(7.5);
      assert.ok(ends.length, 'no click heard');
      assert.ok(Math.abs(ends[0] - expected) < 0.06, `click at ${ends[0]}, expected ${expected}`);
    });
    check('--no-tighten keeps the body as recorded', () => {
      const r = spawnSync(process.execPath, [path.join(__dirname, 'cut.js'), marks, path.join(tmp, 'loose.mp4'), '--no-tighten'], { encoding: 'utf8' });
      if (r.status !== 0) throw new Error(r.stderr);
      const loose = JSON.parse(r.stdout.trim().split('\n').pop());
      assert.strictEqual(loose.body, 18);
      assert.strictEqual(loose.removed, 0);
      // The control for the colour checks: untightened, the red still is still there at 2.4 s.
      assert.strictEqual(colourAt(2.4, path.join(tmp, 'loose.mp4')), 'red');
      assert.strictEqual(colourAt(1.0, path.join(tmp, 'loose.mp4')), 'moving');
    });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log(`${passed} passed`);
})().catch((e) => { console.error(e); process.exit(1); });
