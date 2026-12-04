// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Tightening: the still stretches of a recording (nothing moves for a second
// or more) are cut down to a short breath, except where a card is being read
// or the script asked the viewer to look (marks.json's keeps). cut.js uses it
// on every mark; still.js reports the still stretches of a finished movie.
//
//   const { stills, plan, mapFrame } = require('./tighten');
//   const freezes = stills(ffmpeg, clip);                    // [[from, to], ...] in seconds
//   const drops = plan(mark, freezes, windows, { fps: 25 }); // [[f0, f1), ...] frames to drop
//   mapFrame(f, drops);                                      // where frame f of the mark lands
const { spawnSync } = require('child_process');

// What counts as still: freezedetect's noise (mean difference per pixel from
// the stretch's first frame) and the shortest stretch it reports, in seconds.
// 0.001 (ffmpeg's default) is strict: a few typed characters already end a
// still stretch, so typing is never cut. still.js reports with the looser
// 0.003 the movies were first measured with.
const NOISE = 0.001;
const MIN_STILL = 1.0;
// What is left of a still stretch after the cut, in seconds.
const BREATH = 0.25;

// The still stretches of a video as [[from, to], ...] in seconds of its own
// time line, from ffmpeg's freezedetect at full size (a smaller copy blurs
// thin text away and finds longer stretches).
function stills(ffmpeg, file, { noise = NOISE, min = MIN_STILL, from, to } = {}) {
  const range = [];
  if (from !== undefined) range.push('-ss', String(from));
  if (to !== undefined) range.push('-to', String(to));
  const r = spawnSync(ffmpeg, ['-hide_banner', '-nostats', ...range, '-i', file, '-an',
    '-vf', `freezedetect=n=${noise}:d=${min}`, '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`freezedetect failed on ${file}: ${String(r.stderr).slice(-800)}`);
  return parseFreezes(r.stderr, durationOf(r.stderr));
}

// The length of the input from ffmpeg's banner, or Infinity when unknown.
function durationOf(text) {
  const m = String(text).match(/Duration: (\d+):(\d+):([\d.]+)/);
  return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : Infinity;
}

// freezedetect's log lines as [[from, to], ...]; a freeze that runs to the
// end of the input has no freeze_end and ends at end.
function parseFreezes(text, end = Infinity) {
  const out = [];
  let open = null;
  for (const line of String(text).split('\n')) {
    let m = line.match(/freeze_start: ([\d.]+)/);
    if (m) { open = +m[1]; continue; }
    m = line.match(/freeze_end: ([\d.]+)/);
    if (m && open !== null) { out.push([open, +m[1]]); open = null; }
  }
  if (open !== null && Number.isFinite(end)) out.push([open, end]);
  return out;
}

// Subtracts the windows from [a, b); returns what is left.
function subtract([a, b], windows) {
  let parts = [[a, b]];
  for (const [w0, w1] of windows) {
    const next = [];
    for (const [p0, p1] of parts) {
      if (w1 <= p0 || w0 >= p1) { next.push([p0, p1]); continue; }
      if (w0 > p0) next.push([p0, w0]);
      if (w1 < p1) next.push([w1, p1]);
    }
    parts = next;
  }
  return parts;
}

// The frames of one mark to drop, as sorted [first, end) pairs counted from
// the mark's first frame. mark: { from (s, on a frame), n (frames) }.
// freezes: still stretches of the mark's clip, in clip seconds. windows: the
// stretches of that clip that stay whole (cards being read, keeps).
// Every still stretch outside the windows keeps its first breath seconds.
function plan(mark, freezes, windows, { fps = 25, breath = BREATH, min = MIN_STILL } = {}) {
  const start = mark.from;
  const end = mark.from + mark.n / fps;
  const drops = [];
  for (const [f0, f1] of freezes) {
    const a = Math.max(f0, start);
    const b = Math.min(f1, end);
    if (b - a < min) continue;
    for (const [p0, p1] of subtract([a, b], windows)) {
      // Rounded inwards, so a drop never takes a frame of a window.
      const first = Math.ceil((p0 + breath - start) * fps - 1e-6);
      const last = Math.floor((p1 - start) * fps + 1e-6);
      if (last - first >= 1 && p1 - p0 >= breath + 1 / fps) drops.push([first, last]);
    }
  }
  drops.sort((x, y) => x[0] - y[0]);
  // Merge what touches, so a frame is never dropped twice.
  const merged = [];
  for (const d of drops) {
    const prev = merged[merged.length - 1];
    if (prev && d[0] <= prev[1]) prev[1] = Math.max(prev[1], d[1]);
    else merged.push([...d]);
  }
  return merged;
}

// Where frame f of a mark (a fraction is fine) lands after drops: f less the
// dropped frames before it. A frame inside a drop lands where the drop was.
function mapFrame(f, drops) {
  let gone = 0;
  for (const [a, b] of drops) {
    if (f >= b) gone += b - a;
    else if (f > a) gone += f - a;
  }
  return f - gone;
}

// The number of frames drops removes.
const dropped = (drops) => drops.reduce((s, [a, b]) => s + b - a, 0);

// The select expression that drops these frames, for after fps= in a filter.
function selectExpr(drops) {
  if (!drops.length) return '';
  return `select=not(${drops.map(([a, b]) => `between(n\\,${a}\\,${b - 1})`).join('+')}),setpts=N/FRAME_RATE/TB`;
}

module.exports = { stills, parseFreezes, durationOf, subtract, plan, mapFrame, dropped, selectExpr, NOISE, MIN_STILL, BREATH };
