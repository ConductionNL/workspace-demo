// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Cuts a movie from what record.js recorded: the Conduction opening, then
// every mark in marks.json (a stretch of one actor's clip) in order, then the
// closing in the movie's language. A click lies under every card, the sound
// is normalised to -14 LUFS with the true peak at -1.5 dBTP, and the picture
// is 1600 x 900 at 25 fps. Writes <out>.mp4 (H.264 + AAC, under 16 MB where
// possible) and <out>.png, the poster.
//
//   node movies/lib/cut.js <marks.json> <out.mp4> [--lang nl] [--app dossiq] [--opening <name>] [--closing <name>] [--poster <s>] [--no-tighten]
//                          [--music <preset> | --no-music] [--design-system <checkout>]
//
// --lang     the closing's language; default: the language marks.json was
//            recorded in
// --app      the closing's lead cell, movies/assets/closing-<app>.<lang>.mp4
//            (movies/assets/render.sh <checkout> <app> makes it); default:
//            the app in marks.json, from movie.json
// --opening  another opening, movies/assets/<name>.mp4; default: "opening"
//            in marks.json or movie.json, else the house opening.mp4
// --closing  another closing, movies/assets/<name>.<lang>.mp4, in place of
//            the app's; default: "closing" in marks.json or movie.json
//            (pieces.js). A movie that names neither is cut as before.
// --poster   the poster frame, in seconds from the start of the movie;
//            default: the moment movie.js marked with movie.poster(), or
//            three seconds after the opening
// --no-tighten  keeps every still stretch; by default each stretch of a
//            second or more in which nothing moves is cut down to a quarter
//            of a second, except while a card is read or the script asked
//            the viewer to look (tighten.js)
// --music    a music preset in place of movie.json's "music" (music.js)
// --no-music  cuts without the bed a movie.json "music" asks for
// --design-system  the checkout whose scripts/films/score.mjs renders the
//            bed; default: $DESIGN_SYSTEM, ./design-system, ~/ds-film
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ffmpeg = require('ffmpeg-static');
const tighten = require('./tighten');
const { pieces } = require('./pieces');
const music = require('./music');

const W = 1600;
const H = 900;
const FPS = 25;
const LUFS = -14;
const TP = -1.5;
const LIMIT = 16e6;
// The ground of the opening and closing, around a clip of another size.
const PAD = '0x21468B';
const ASSETS = path.join(__dirname, '..', 'assets');

const argv = process.argv.slice(2);
const opts = {};
const files = [];
const FLAGS = ['no-tighten', 'no-music'];
for (let i = 0; i < argv.length; i++) {
  if (FLAGS.includes(argv[i].slice(2))) opts[argv[i].slice(2)] = true;
  else if (argv[i].startsWith('--')) opts[argv[i].slice(2)] = argv[++i];
  else files.push(argv[i]);
}
const [marksFile, out] = files;
if (!marksFile || !out) {
  console.error('usage: node movies/lib/cut.js <marks.json> <out.mp4> [--lang nl] [--app dossiq] [--opening <name>] [--closing <name>] [--poster <s>] [--no-tighten] [--music <preset> | --no-music] [--design-system <checkout>]');
  process.exit(2);
}

const run = (args) => execFileSync(ffmpeg, ['-hide_banner', '-y', ...args], { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 });
// ffmpeg prints what it measures on stderr; returns that text.
const stderrOf = (args) => {
  const r = spawnSync(ffmpeg, ['-hide_banner', ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0 && !/Duration/.test(r.stderr)) throw new Error(r.stderr.slice(-2000));
  return r.stderr;
};
const duration = (file) => {
  const m = stderrOf(['-i', file]).match(/Duration: (\d+):(\d+):([\d.]+)/);
  if (!m) throw new Error(`no duration for ${file}`);
  return +m[1] * 3600 + +m[2] * 60 + +m[3];
};
const frames = (s) => Math.round(s * FPS);
const jsonOf = (text) => JSON.parse(text.slice(text.lastIndexOf('{'), text.lastIndexOf('}') + 1));

const recording = JSON.parse(fs.readFileSync(marksFile, 'utf8'));
const lang = opts.lang || recording.lang || 'nl';
const app = opts.app || recording.app || 'openregister';
// The movie's own opening and closing, when its movie.json names them (a
// recording from before record.js wrote them into marks.json reads movie.json).
let config = {};
const movieJson = recording.movie && /^[a-z0-9-]+$/.test(recording.movie) ? path.join(__dirname, '..', recording.movie, 'movie.json') : null;
if (movieJson && fs.existsSync(movieJson)) config = JSON.parse(fs.readFileSync(movieJson, 'utf8'));
const { opening, closing } = pieces({
  assets: ASSETS, lang, app,
  opening: opts.opening || recording.opening || config.opening,
  closing: opts.closing || recording.closing || config.closing,
});
// The music bed under the body, when movie.json asks for one (music.js).
const bedSpec = opts['no-music'] ? null : music.resolve(opts.music !== undefined ? opts.music : config.music);
const click = path.join(ASSETS, 'click.wav');
for (const f of [opening, closing, click]) {
  if (!fs.existsSync(f)) throw new Error(`missing ${f}; movies/assets/render.sh <design-system checkout> [${app} | --connect] renders it`);
}
const clips = Object.entries(recording.clips).filter(([, f]) => f);
for (const [, f] of clips) if (!fs.existsSync(f)) throw new Error(`missing clip ${f}`);

// Each mark on whole frames.
const laid = recording.marks.map((m) => ({ ...m, from: frames(m.from) / FPS, n: frames(m.to) - frames(m.from) }));

// Tightening: per mark the frames of its still stretches to drop. A card
// stays whole for its reading time (hold; 2.5 s in a recording from before
// holds were logged), from a tenth before it is asked; keeps stay whole.
const windows = {};
for (const c of recording.cards || []) (windows[c.who] = windows[c.who] || []).push([c.t - 0.1, c.t + (c.hold || 2.5)]);
for (const k of recording.keeps || []) (windows[k.who] = windows[k.who] || []).push([k.from, k.to]);
const freezes = {};
const plans = laid.map((k) => {
  if (opts['no-tighten']) return [];
  if (!freezes[k.who]) freezes[k.who] = tighten.stills(ffmpeg, recording.clips[k.who]);
  return tighten.plan(k, freezes[k.who], windows[k.who] || []);
});

// Where each mark starts in the body, after tightening.
let at = 0;
const marks = laid.map((k, i) => {
  const mark = { ...k, drops: plans[i], kept: k.n - tighten.dropped(plans[i]), at };
  at += mark.kept / FPS;
  return mark;
});
const body = at;
const before = laid.reduce((s, k) => s + k.n, 0) / FPS;
console.error(opts['no-tighten']
  ? `body ${before.toFixed(1)} s, not tightened`
  : `tightened: body ${before.toFixed(1)} s -> ${body.toFixed(1)} s, ${(before - body).toFixed(1)} s of still screen removed in ${marks.reduce((s, k) => s + k.drops.length, 0)} cuts`);
// Seconds into the body of clip time t in mark k: the frames dropped before it are gone.
const bodyTime = (k, t) => k.at + tighten.mapFrame((t - k.from) * FPS, k.drops) / FPS;
const nOpening = frames(duration(opening));
const nClosing = frames(duration(closing));
const start = nOpening / FPS;
const total = start + body + nClosing / FPS;

// A card plays where its clip time falls in the first mark that holds it.
const cards = [];
for (const c of recording.cards || []) {
  const m = marks.find((k) => k.who === c.who && c.t >= k.from && c.t < k.from + k.n / FPS);
  if (m) cards.push({ ...c, at: start + bodyTime(m, c.t) });
  else console.error(`card ${c.key} (${c.who} at ${c.t} s) is outside every mark; no click`);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'movie-cut-'));
try {
  // 1. The sound: opening, the clicks over silence, closing; then two-pass loudness.
  const audioGraph = [
    `[0:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=end=${start},asetpts=N/SR/TB[ao]`,
    `[1:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=end=${nClosing / FPS},asetpts=N/SR/TB[ac]`,
  ];
  if (cards.length) {
    audioGraph.push(`[2:a]aresample=48000,aformat=channel_layouts=stereo,asplit=${cards.length}${cards.map((_, i) => `[c${i}]`).join('')}`);
    cards.forEach((c, i) => {
      const ms = Math.round((c.at - start) * 1000);
      audioGraph.push(`[c${i}]adelay=${ms}|${ms}[d${i}]`);
    });
    audioGraph.push(`anullsrc=r=48000:cl=stereo,atrim=end=${body}[sil]`);
    audioGraph.push(`[sil]${cards.map((_, i) => `[d${i}]`).join('')}amix=inputs=${cards.length + 1}:duration=first:normalize=0,atrim=end=${body},asetpts=N/SR/TB[ab]`);
  } else {
    audioGraph.push(`anullsrc=r=48000:cl=stereo,atrim=end=${body}[ab]`);
  }
  audioGraph.push('[ao][ab][ac]concat=n=3:v=0:a=1[a]');
  const raw = path.join(tmp, 'raw.wav');
  run(['-i', opening, '-i', closing, '-i', click, '-filter_complex', audioGraph.join(';'), '-map', '[a]', '-c:a', 'pcm_s24le', raw]);
  const m = jsonOf(stderrOf(['-i', raw, '-af', `loudnorm=I=${LUFS}:TP=${TP}:LRA=11:print_format=json`, '-f', 'null', '-']));
  const mixed = path.join(tmp, 'mix.m4a');
  const peakOf = (file) => +stderrOf(['-nostats', '-i', file, '-filter_complex', 'ebur128=peak=true', '-f', 'null', '-'])
    .split('Summary').pop().match(/Peak:\s*(-?[\d.]+|-inf)/)[1];
  // The bed (music.js) goes in after the loudness pass, at its own level: the
  // opening, the clicks and the closing are normalised exactly as without it,
  // and a quiet bed is not lifted by loudnorm. It ducks under every click.
  const bed = bedSpec ? music.render({ spec: bedSpec, body, tmp, ffmpeg, ds: music.designSystem(opts['design-system']) }) : null;
  if (bed) console.error(`music: ${Math.ceil(body / (240 / bedSpec.bpm))} bars at ${bedSpec.bpm} BPM, the bed at ${bedSpec.level} LUFS, ducked under the clicks`);
  // The AAC encoder can overshoot the true peak; then the target goes down by the overshoot.
  let tp = TP;
  for (let attempt = 0; attempt < 3; attempt++) {
    const norm = `loudnorm=I=${LUFS}:TP=${tp}:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000`;
    const sound = bed
      ? ['-i', raw, '-i', bed, '-filter_complex', music.underGraph({ norm, start, total, spec: bedSpec }), '-map', '[a]']
      : ['-i', raw, '-af', norm];
    run([...sound, '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2', '-t', String(total), mixed]);
    const peak = peakOf(mixed);
    if (!(peak > TP)) break;
    tp = +(tp - (peak - TP) - 0.1).toFixed(2);
  }

  // 2. The picture: every piece on whole frames at 1600 x 900, 25 fps.
  const fit = `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=${PAD},setsar=1,format=yuv420p`;
  const exact = (n) => `tpad=stop_mode=clone:stop=${FPS},trim=end_frame=${n},setpts=PTS-STARTPTS`;
  const clipIndex = Object.fromEntries(clips.map(([who], i) => [who, i + 2]));
  const videoGraph = [
    `[0:v]fps=${FPS},${fit},${exact(nOpening)}[vo]`,
    ...marks.map((k, i) => `[${clipIndex[k.who]}:v]trim=start=${k.from.toFixed(3)}:end=${(k.from + k.n / FPS + 0.5).toFixed(3)},setpts=PTS-STARTPTS,fps=${FPS},${k.drops.length ? `trim=end_frame=${k.n},${tighten.selectExpr(k.drops)},` : ''}${fit},${exact(k.kept)}[v${i}]`),
    `[1:v]fps=${FPS},${fit},${exact(nClosing)}[vc]`,
    `[vo]${marks.map((_, i) => `[v${i}]`).join('')}[vc]concat=n=${marks.length + 2}:v=1:a=0[v]`,
  ];
  const inputs = ['-i', opening, '-i', closing, ...clips.flatMap(([, f]) => ['-i', f]), '-i', mixed];
  const audioIn = String(clips.length + 2);
  const common = ['-filter_complex', videoGraph.join(';'), '-map', '[v]', '-map', `${audioIn}:a`];
  const x264 = ['-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-g', String(FPS * 4),
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];
  const audio = ['-c:a', 'copy'];
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  run([...inputs, ...common, ...x264, '-crf', '28', ...audio, '-t', String(total), '-movflags', '+faststart', out]);
  let size = fs.statSync(out).size;
  if (size > LIMIT) {
    // Too big at that quality: two passes at the bit rate that fits 15.5 MB.
    const kbps = Math.max(150, Math.floor((15.5e6 * 8 / total - 132e3) / 1000));
    const log = path.join(tmp, 'x264');
    run([...inputs, ...common, ...x264, '-b:v', `${kbps}k`, '-pass', '1', '-passlogfile', log, '-an', '-t', String(total), '-f', 'mp4', '/dev/null']);
    run([...inputs, ...common, ...x264, '-b:v', `${kbps}k`, '-pass', '2', '-passlogfile', log, ...audio, '-t', String(total), '-movflags', '+faststart', out]);
    size = fs.statSync(out).size;
    console.error(`over ${LIMIT / 1e6} MB at CRF 28; re-encoded at ${kbps} kbit/s`);
  }

  // 3. The poster.
  let posterAt = opts.poster !== undefined ? +opts.poster : start + 3;
  if (opts.poster === undefined && recording.poster) {
    const p = recording.poster;
    const k = marks.find((x) => x.who === p.who && p.t >= x.from && p.t < x.from + x.n / FPS);
    if (k) posterAt = start + bodyTime(k, p.t);
  }
  const poster = out.replace(/\.mp4$/, '') + '.png';
  run(['-ss', posterAt.toFixed(3), '-i', out, '-frames:v', '1', '-update', '1', poster]);

  const loud = jsonOf(stderrOf(['-i', out, '-af', 'loudnorm=print_format=json', '-f', 'null', '-']));
  const truePeak = peakOf(out);
  console.log(JSON.stringify({
    out: path.resolve(out), poster: path.resolve(poster), lang, closing: path.basename(closing),
    seconds: +total.toFixed(2), opening: start, body: +body.toFixed(2), untightened_body: +before.toFixed(2), removed: +(before - body).toFixed(2), shots: marks.length, clicks: cards.length,
    mb: +(size / 1e6).toFixed(2), integrated_lufs: +loud.input_i, true_peak_db: truePeak,
  }));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
