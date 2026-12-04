// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Reports the still stretches of finished movies: every stretch of a second or
// more in which nothing moves, measured with ffmpeg's freezedetect. Card
// reading time is still too, so read the long ones, not the count.
//
//   node movies/lib/still.js docs/movies/*.mp4 [--noise 0.003] [--min 1.0] [--long 2.5] [--list]
//
// --noise  freezedetect's noise tolerance (default 0.003; the cut uses 0.001)
// --min    the shortest still stretch counted, in seconds (default 1.0)
// --long   the length from which a stretch counts as long (default 2.5)
// --list   also prints every long stretch with its time in the movie
const path = require('path');
const { spawnSync } = require('child_process');
const ffmpeg = require('ffmpeg-static');
const { stills, durationOf, BREATH } = require('./tighten');

const argv = process.argv.slice(2);
const opts = { noise: 0.003, min: 1.0, long: 2.5, list: false };
const files = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--list') opts.list = true;
  else if (argv[i].startsWith('--')) opts[argv[i].slice(2)] = +argv[++i];
  else files.push(argv[i]);
}
if (!files.length) {
  console.error('usage: node movies/lib/still.js <movie.mp4>... [--noise 0.003] [--min 1.0] [--long 2.5] [--list]');
  process.exit(2);
}

const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
for (const file of files) {
  const length = durationOf(spawnSync(ffmpeg, ['-hide_banner', '-i', file], { encoding: 'utf8' }).stderr);
  const all = stills(ffmpeg, file, { noise: opts.noise, min: opts.min });
  const long = all.filter(([a, b]) => b - a >= opts.long);
  const sum = (list) => list.reduce((s, [a, b]) => s + b - a, 0);
  console.log(`${path.basename(file)}: ${clock(length)}, ${all.length} still stretches over ${opts.min} s (${sum(all).toFixed(0)} s), `
    + `${long.length} over ${opts.long} s (${sum(long).toFixed(0)} s); at ${BREATH} s each the stills would leave ${clock(length - sum(all) + BREATH * all.length)}`);
  if (opts.list) for (const [a, b] of long) console.log(`  ${clock(a)}  ${(b - a).toFixed(1)} s`);
}
