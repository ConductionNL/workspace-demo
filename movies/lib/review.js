// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Makes the review material for a recorded movie, the same a reviewer looks at
// before a take is published: a contact sheet of the whole movie, strips at
// 2 frames a second over every 30 s window, and the lines of record.log that
// mean the story jumped or stopped. Uses ffmpeg-static, so it runs anywhere
// `npm ci` ran in movies/ (no Docker needed).
//
//   node movies/lib/review.js <movie.mp4> [record.log] [--out <dir>] [--zoom <s>]...
//
// --zoom <s>  also a 10 fps crop of the lower right from second s for 3 s:
//             where a notice or a tip shows when an editor opens.
//
// Prints a JSON summary: the length, the image files to look at, and the log
// lines that fail the review (empty when none). Exits 1 when the log fails.
'use strict';

const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ffmpeg = require('ffmpeg-static');

// Log lines that mean the viewer saw a jump, or the recording stopped.
const FAILS = /opened by url|not listed|no visible way|did not take|apps menu has no|FAILED|stopped /;
// Log lines worth reading, not failing: loading that ready() could not wait out.
const NOTES = /still loading after|request failed 403|request failed 5\d\d/;

const args = process.argv.slice(2);
const outAt = args.indexOf('--out');
const out = outAt >= 0 ? args.splice(outAt, 2)[1] : null;
const zooms = [];
for (let i = args.indexOf('--zoom'); i >= 0; i = args.indexOf('--zoom')) zooms.push(+args.splice(i, 2)[1]);
const [movie, log] = args;
if (!movie || !fs.existsSync(movie)) {
  console.error('usage: node movies/lib/review.js <movie.mp4> [record.log] [--out <dir>] [--zoom <s>]...');
  process.exit(2);
}
const dir = out || path.join(path.dirname(movie), path.basename(movie, '.mp4') + '-review');
fs.mkdirSync(dir, { recursive: true });

const probe = spawnSync(ffmpeg, ['-hide_banner', '-i', movie], { encoding: 'utf8' }).stderr;
const m = probe.match(/Duration: (\d+):(\d+):([\d.]+)/);
if (!m) throw new Error(`no duration for ${movie}`);
const seconds = +m[1] * 3600 + +m[2] * 60 + +m[3];
const run = (a) => execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...a], { stdio: 'ignore' });

const images = [];
const sheet = path.join(dir, 'sheet.png');
run(['-i', movie, '-vf', `fps=48/${seconds.toFixed(2)},scale=320:-1,tile=8x6`, '-frames:v', '1', sheet]);
images.push(sheet);
// 2 fps strips: every hand-over between screens lasts long enough to show in one.
for (let t = 0; t < seconds; t += 30) {
  const f = path.join(dir, `strip-${String(Math.round(t)).padStart(4, '0')}s.png`);
  run(['-ss', String(t), '-t', '30', '-i', movie, '-vf', 'fps=2,scale=240:-1,tile=10x6', '-frames:v', '1', f]);
  images.push(f);
}

for (const z of zooms) {
  const f = path.join(dir, `zoom-${String(Math.round(z * 10)).padStart(5, '0')}.png`);
  run(['-ss', String(z), '-t', '3', '-i', movie, '-vf', 'fps=10,crop=iw*0.55:ih*0.45:iw*0.45:ih*0.55,scale=320:-1,tile=6x5', '-frames:v', '1', f]);
  images.push(f);
}

const lines = log && fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n') : [];
const fails = lines.filter((l) => FAILS.test(l));
const notes = lines.filter((l) => NOTES.test(l)).slice(0, 20);
console.log(JSON.stringify({ movie: path.resolve(movie), seconds: +seconds.toFixed(2), images, fails, notes }, null, 1));
process.exit(fails.length ? 1 : 0);
