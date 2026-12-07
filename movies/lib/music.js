// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// An optional music bed under a movie's body: the stretch between the
// opening and the closing that is otherwise the clicks over silence. A
// movie.json switches it on with a preset name or a block of its own:
//
//   "music": "connect-calm"
//   "music": { "preset": "connect-calm", "level": -30 }
//   "music": { "bpm": 128, "chords": [[55, 59, 62, 66], ...], "bass": [43, ...] }
//
// The bed is synthesised by design-system scripts/films/score.mjs (no
// licensed music, per the film bible): a pad stem and a bass stem, each
// scored at -14 LUFS, then mixed here so the bed plays at `level` LUFS (on
// its own) in the finished movie, after its loudness pass, with the bass `bassDb` under the pad, a slow fade in after the
// opening and a fade into the closing. The last bar is the `tonic` chord, so
// the bed resolves into the closing. cut.js ducks it under every click.
// A movie without "music" is cut exactly as before.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

// connect-calm: the Connect intro's key and tempo. The intro has no chords of
// its own; its hum, impact and power-ons sit on G (49 Hz), at 128 BPM. So: G
// major, a pad and a soft bass, no drums. Gmaj7, Em7, Cmaj7, D; ends on G.
const PRESETS = {
  'connect-calm': {
    bpm: 128,
    chords: [[55, 59, 62, 66], [52, 55, 59, 62], [48, 52, 55, 59], [50, 54, 57, 62]],
    bass: [43, 40, 36, 38],
    tonic: [55, 59, 62, 67],
    tonicBass: 43,
    level: -30,
    bassDb: -8,
    bassCutoff: 320,
    fadeIn: 3.75,
    fadeOut: 1.875,
    duckDb: 9,
    voiceDb: 15,
  },
};

// resolve(music) -> the full spec, or null for no bed. A string names a
// preset; an object may name one with "preset" and override its fields.
function resolve(music) {
  if (music === undefined || music === null || music === false || music === 'none') return null;
  if (typeof music === 'string') {
    if (!PRESETS[music]) throw new Error(`movie.json music "${music}" is not a preset (${Object.keys(PRESETS).join(', ')})`);
    return { ...PRESETS[music] };
  }
  if (typeof music !== 'object') throw new Error('movie.json music is a preset name or an object');
  const base = music.preset ? resolve(music.preset) : { ...PRESETS['connect-calm'] };
  const spec = { ...base, ...music };
  delete spec.preset;
  if (!Array.isArray(spec.chords) || !spec.chords.length) throw new Error('movie.json music has no chords');
  if (!Array.isArray(spec.bass) || !spec.bass.length) throw new Error('movie.json music has no bass');
  if (!(spec.bpm > 0)) throw new Error('movie.json music bpm must be above 0');
  return spec;
}

// plan(spec, body) -> { bars, bar, pad, bass }: the two cue lists score.mjs
// takes, for a body of `body` seconds. Bars start with the body; the bar the
// body ends in holds the tonic.
function plan(spec, body) {
  const bar = (4 * 60) / spec.bpm;
  const bars = Math.max(1, Math.ceil(body / bar - 1e-9));
  const chords = [];
  const bass = [];
  for (let b = 0; b < bars; b++) {
    const last = b === bars - 1;
    chords.push(last && spec.tonic ? spec.tonic : spec.chords[b % spec.chords.length]);
    bass.push(last && spec.tonicBass !== undefined ? spec.tonicBass : spec.bass[b % spec.bass.length]);
  }
  const doc = (part) => ({ duration: body, bpm: spec.bpm, cues: [], music: { bars, chords, bass, parts: { [part]: [[0, bars]] } } });
  return { bars, bar, pad: doc('pad'), bass: doc('bass') };
}

// The design-system checkout with the film engine: --design-system, then
// $DESIGN_SYSTEM, then ./design-system next to this repo (where the Image
// workflow checks it out), then ~/ds-film (render.sh's default).
function designSystem(given) {
  const tries = [given, process.env.DESIGN_SYSTEM, path.join(__dirname, '..', '..', 'design-system'), path.join(os.homedir(), 'ds-film')].filter(Boolean);
  for (const d of tries) if (fs.existsSync(path.join(d, 'scripts', 'films', 'score.mjs'))) return path.resolve(d);
  throw new Error(`movie.json asks for music, but no design-system checkout with scripts/films/score.mjs in: ${tries.join(', ')} (--design-system <checkout>)`);
}

// render({ spec, body, tmp, ffmpeg, ds }) -> the bed as a WAV of `body`
// seconds at `level` LUFS, faded in and out. Not yet ducked (underGraph).
function render({ spec, body, tmp, ffmpeg, ds }) {
  const tools = path.join(tmp, 'score');
  fs.mkdirSync(tools, { recursive: true });
  // The engine's scripts next to this repo's ffmpeg-static, as render.sh does.
  fs.copyFileSync(path.join(ds, 'scripts', 'films', 'score.mjs'), path.join(tools, 'score.mjs'));
  fs.cpSync(path.join(ds, 'scripts', 'films', 'lib'), path.join(tools, 'lib'), { recursive: true });
  fs.symlinkSync(path.join(__dirname, '..', 'node_modules'), path.join(tools, 'node_modules'));
  const p = plan(spec, body);
  const stems = {};
  for (const part of ['pad', 'bass']) {
    const cues = path.join(tools, `${part}.cues.json`);
    fs.writeFileSync(cues, JSON.stringify(p[part]));
    stems[part] = path.join(tools, `${part}.wav`);
    execFileSync(process.execPath, ['score.mjs', '--cues', cues, '--out', stems[part], '--lufs', '-14', '--tp', '-1.5'], { cwd: tools, stdio: ['ignore', 'pipe', 'pipe'] });
  }
  const bed = path.join(tmp, 'bed.wav');
  const gain = (spec.level + 14).toFixed(2);
  const fadeOut = Math.min(spec.fadeOut, body / 2);
  const fadeIn = Math.min(spec.fadeIn, body / 2);
  execFileSync(ffmpeg, ['-hide_banner', '-y', '-i', stems.pad, '-i', stems.bass, '-filter_complex', [
    '[0:a]aresample=48000,aformat=channel_layouts=stereo[p]',
    `[1:a]aresample=48000,aformat=channel_layouts=stereo,lowpass=f=${spec.bassCutoff},volume=${spec.bassDb}dB[b]`,
    `[p][b]amix=inputs=2:duration=first:normalize=0,volume=${gain}dB,apad,atrim=end=${body},afade=t=in:st=0:d=${fadeIn},afade=t=out:st=${(body - fadeOut).toFixed(3)}:d=${fadeOut.toFixed(3)}[m]`,
  ].join(';'), '-map', '[m]', '-c:a', 'pcm_s24le', bed], { stdio: ['ignore', 'pipe', 'pipe'] });
  return bed;
}

// underGraph({ norm, start, total, spec }) -> the ffmpeg graph that
// normalises the movie's sound (input 0) with `norm`, the loudnorm filter
// cut.js uses without music, and lays the bed (input 1) under it from `start`
// on. The bed ducks under whatever sounds in the body, which is the clicks: a
// click is a few milliseconds loud, so the bed dips by up to duckDb at once
// and comes back over a quarter of a second. Output: [a].
function underGraph({ norm, start, total, spec }) {
  const ms = Math.round(start * 1000);
  const ratio = Math.max(2, Math.round(10 ** (spec.duckDb / 20) * 2));
  return [
    `[0:a]${norm}[n]`,
    '[n]asplit=2[m][sc]',
    `[1:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${ms}|${ms},apad,atrim=end=${total},asetpts=N/SR/TB[bed]`,
    `[bed][sc]sidechaincompress=threshold=0.003:ratio=${ratio}:attack=1:release=250:knee=2[bd]`,
    `[m][bd]amix=inputs=2:duration=first:normalize=0,atrim=end=${total},asetpts=N/SR/TB[a]`,
  ].join(';');
}

module.exports = { PRESETS, resolve, plan, designSystem, render, underGraph };
