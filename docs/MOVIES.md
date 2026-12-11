<!--
SPDX-FileCopyrightText: 2026 Conduction B.V.
SPDX-License-Identifier: EUPL-1.2
-->
# Movies

Every demo can have a movie: a real run through the demo, recorded in the browser, with a caption card per step. The Conduction opening goes in front and the Built on Nextcloud closing goes behind. A movie is a script, so when the demo changes you record it again with one command.

## The movies

| Movie | Setup | What happens |
|---|---|---|
| `zuiddrecht` | municipality | Lars turns the alderman's mail into a case, writes the advice, and the college decides |
| `baarn` | municipality, in the Baarn house style | The Zuiddrecht movie in Baarn's house style |
| `kvk` | public-body | Sanne registers Fenna's bakery from her mail, and Fenna reports the bakery's move in Mijn KVK |
| `ministry` | ministry | Wouter puts a note, a task and a Deck card on a mail, writes the policy note and sends it along an approval route |
| `frankendesk` | frankendesk | Inês does the same in La Suite's design language, in English |
| `woo-portal` | woo | Ilse builds the Woo portal's home page from an empty page in PortalIQ's editor and publishes it; a resident searches it, filters on a Woo category and opens a decision with its PDF |
| `op-connect` | ministry | Wouter links Lieke's mail to its OpenProject work package and makes a Deck card from it; Jesse sees both in OpenProject and moves the card |

The `woo-portal` movie needs a portal, and adding one is for an administrator in PortalIQ. Its `prep.sh` adds "Woo-publicaties Zuiddrecht" off camera, with an empty home page and the `/publicatie` page every portal needs. Ilse, a web editor, builds the home page on camera.

## Remake a movie

```bash
./demo movie kvk                 # reset the demo, prepare it, record, cut
./demo movie kvk --lang en       # the same run with the English captions and closing
./demo movie kvk --no-reset      # record on the demo that is already running
./demo movie kvk --cut-only      # cut the last recording again
./demo movie kvk --no-tighten    # keep every still stretch in the cut
```

The command:

1. installs Playwright and ffmpeg into `movies/node_modules` on the first run (`npm ci`, kept out of git);
2. resets the demo the movie runs on, as `movie.json` says (the KVK movie runs `./demo reset public-body --with office --lang nl --wait`);
3. runs the movie's `prep.sh`, which readies the demo and prints the ids the scenes need (`CASE_ID=...`);
4. runs `movie.js`, which records one clip per actor in `out/movies/<name>/clips` and writes `out/movies/<name>/marks.json`;
5. cuts `out/movies/<name>.mp4` and its poster `out/movies/<name>.png` with `movies/lib/cut.js`.

A movie in another language than its own goes to `out/movies/<name>.<lang>.mp4`. On a GitHub runner the Image workflow records it with `-f movie=<name> -f movie_lang=<lang>` (for example `-f movie=op-connect -f movie_lang=nl`); its pull request then carries `docs/movies/<name>-movie.<lang>.mp4`. The KVK run takes about fifteen minutes, most of it the reset and Euro-Office warming up.

When a recording stops, `out/movies/<name>/record.log` says at which step, and `stopped-<actor>.png` and `failed-<step>.png` show the screen at that moment.

### When an app changes its screens

A film clicks through the real apps. So when an app changes a screen, the film breaks at that step. That is not a product bug: the film follows the app, never the other way round.

The woo-portal film is the example. On 8 December 2026 portaliq aab08581 replaced its side palette with the shared `CnWidgetPicker` dialog (portaliq#3999) and its side inspector with a settings dialog (#3996). Both takes stopped at the `build` step, because `movie.js` still dragged from the palette. [#268](https://github.com/ConductionNL/workspace-demo/pull/268) rewrote the film through the picker and the settings dialog.

See it early:

- After you move an app pin in `demos/<demo>/apps.env`, record one take before you publish anything. On a runner, use `-f push=false -f review_branch=true`.
- Read `record.log` first. `FAILED <step> <message>` names the step, and the first line of the error says which element it waited for.
- Open `failed-<step>.png`. It shows the screen as the app draws it now, next to what `movie.js` expected.
- Look for the jump lines too: `opened by url`, `not listed`, `no visible way`, `did not take`. The story did not break, but the viewer saw a jump.

Then change the film's `movie.js` (and its captions, if a label changed) to the new screen. Record again and review the take before the old one comes down. The published film stays online until the new one passes.

## What a movie is made of

```
movies/
  package.json, package-lock.json   playwright and ffmpeg-static, pinned
  lib/record.js                     the recorder: a window per actor, marks, cards, waits, login
  lib/cut.js                        joins the marks between the opening and the closing
  lib/tighten.js                    finds the still stretches and plans what the cut drops
  lib/still.js                      reports the still stretches of a finished movie
  lib/card.js                       the caption card (until it is there, a plain caption bar)
  assets/                           opening.mp4, closing-<app>.<lang>.mp4, click.wav, render.sh
  kvk/
    movie.json                      setup, reset options, address, language, actors
    movie.js                        the scenes, nothing else
    captions.nl.json                every caption, keyed per scene
    captions.en.json                the same keys in English
    prep.sh                         readies a fresh demo, prints KEY=value for the scenes
    warm-office.js                  opens Euro-Office once, off camera
```

The cut:

- the opening (5.6 s), every mark in recording order, the closing (13.1 s) with the movie's `app` as its lead cell, in the movie's language. A closing that is not in `movies/assets/` yet is rendered first, from the design-system checkout in `DESIGN_SYSTEM` (default `~/ds-film`);
- a movie can name its own pieces instead: `"opening": "opening-connect"` takes `movies/assets/opening-connect.mp4`, `"closing": "closing-connect"` takes `movies/assets/closing-connect.<lang>.mp4` (`movies/lib/pieces.js`; `movies/assets/render.sh <checkout> --connect` renders the Connect ones). A movie that names neither is cut exactly as before;
- 1600 x 900 at 25 fps; a clip of another size is fitted and framed in the Conduction blue;
- every still stretch of a second or more (nothing moves) cut down to a quarter of a second, except while a card is being read or the script asked the viewer to look; the cut prints how many seconds it removed, and `--no-tighten` keeps them;
- a click under every caption card, at the moment the card appears;
- the sound normalised to -14 LUFS with the true peak at -1.5 dBTP;
- H.264 and AAC in an MP4, at CRF 28; above 16 MB it is encoded again in two passes at the bit rate that fits.

## Add a movie

1. Make `movies/<name>/` with a `movie.json` like the KVK one: `setup` and `reset` (what `./demo reset` gets), `demo` (the folder in `demos/`), `url`, `language`, and the `actors` with their user names.
2. Write `movie.js` with the recorder:

   ```js
   const { Movie } = require('../lib/record');
   const movie = new Movie(__dirname);

   (async () => {
     const pieter = await movie.actor('pieter');           // a window and a clip
     await movie.shot('pieter', async () => {              // one stretch of the movie
       await movie.step('login', pieter, async () => {     // a named step, with a screenshot on failure
         await movie.visit(pieter, movie.base + '/login');  // loads off camera
         await movie.card(pieter, 'login.start');          // the caption, held for its reading time, with a click
         await movie.login(pieter, 'pieter', 'Zuiddrecht-demo-2026!');
         await movie.ready(pieter);                        // until the page is ready, off camera
       });
     });
     await movie.finish();                                 // writes marks.json
   })();
   ```

   Wait for what the viewer has to see (`movie.appears(locator)`, `locator.waitFor()`), not for a fixed time. Call `movie.poster(page)` at the frame that should be the poster. `movie.uncard(page)` takes a card away before a button it would cover.

   Pacing, so a movie has no idle seconds:

   - A card stays for its reading time: 1 s plus 0.35 s per word, at least 2 s, after its entrance (the film bible's rule). A shorter hold, `movie.card(page, key, 1500)`, lets the scene go on while the card stays; the next card or `uncard` waits until it has been read. A longer number is cut back to the reading time. `{ hold: ms }` holds longer on purpose, only for an action on screen the viewer has to see; say why in a comment.
   - Loading happens off camera. `movie.visit(page, url, { until })` and `movie.ready(page, { go, until })` run the navigation or click, wait until `until` shows, the network is quiet and no skeleton or spinner is in view, and cut that wait out of the shot. Do not use them for what the story is about, such as a notification arriving.
   - `movie.look(page, ms)` is a pause the cut keeps whole, for a result the viewer has to see. A plain `movie.pause()` in a still screen is cut down to a quarter of a second.
   - Every story click is visible. Headless Chrome draws no mouse, so the recorder draws a pointer: before every `click()`, `fill()` and `pressSequentially()` on a locator it glides there in 0.6 to 0.9 s, rests, and presses with a pulse. The cut after a `ready()` click starts once the press has been seen. An action starts at 60 % of the card's reading time; the card stays up, and no cut eats into its reading time. Clicks that must stay unseen go through `page.mouse` or `page.evaluate`.
3. Put every caption in `captions.<lang>.json` under the key the scene uses. A caption is a string, or `{ "text": ..., "icon": ..., "target": ... }` for the card. Every card sits bottom left; with a `target` (a selector) an elbow line points at it. `movie.introduce(page)` shows the actor's name and role from `movie.json` as a lower third. The card's icon comes from `icons` in `movie.json`, by scene (the part of the key before the dot): an app id such as `dossiq` or `portaliq`, `mail`, or `conduction`. Captions follow the house style: sentence case, no full stop at the end, no em-dashes.
4. When the demo needs work before the movie, add an executable `prep.sh` that prints `KEY=value` lines; the scenes read them from `process.env`. Give it absolute paths: `./demo` runs it from the repository root.
5. `./demo movie <name>`.

Lessons from the KVK movie, built into it:

- Wait for elements, never for a fixed time after a navigation. A slow demo then makes a slower movie, not a broken one.
- Euro-Office starts cold after a reset and can take two minutes. `prep.sh` opens a document once, off camera.
- After an edit, Dossiq can leave the case locked to the editor. The register step clicks **Unlock** when it is offered.
- The move intake becomes a case in a background job. The movie runs `cron.php` once and then waits off camera; a failed cron run is harmless (a race with the demo's own cron in Nextcloud 34).

## Measure the pace

```bash
node movies/lib/still.js docs/movies/*.mp4 --list   # still stretches of the published movies
node movies/lib/tighten.test.js                     # the tightening on a synthetic clip
node movies/lib/music.test.js                       # the music bed, and the cut without it unchanged
```

The movies before tightening (December 2026, freezedetect at noise 0.003): ministry 7:27 with 147 still stretches over 1 s (354 s), KVK 5:16 with 116 (238 s), Zuiddrecht 6:47 with 136 (333 s), Baarn 6:51 with 119 (343 s). Card reading time counts as still too.

## The opening and the closing

`movies/assets/` holds the Conduction opening and the closing, rendered by the Conduction film engine in [ConductionNL/design-system](https://github.com/ConductionNL/design-system). `movies/assets/README.md` records the commit and the command that made them; `movies/assets/render.sh` makes them again.

### Films about Nextcloud and OpenProject: the Connect intro

A film about Nextcloud and OpenProject together has no Conduction app to lead the closing. It gets the Connect pieces instead. Put both lines in its `movie.json`, as `op-connect` does:

```json
"opening": "opening-connect",
"closing": "closing-connect"
```

- `opening-connect.mp4` is the Connect intro: the current runs from the Conduction cell to Nextcloud and OpenProject, and both power on (5.6 s).
- `closing-connect.<lang>.mp4` holds the bridge, one line ("Mail, Deck and OpenProject in one thread") and conduction.nl (7.5 s). It replaces Built on Nextcloud and the install board.
- The pages are [`preview/films/opening-connect`](https://github.com/ConductionNL/design-system/tree/main/preview/films/opening-connect) and [`preview/films/closing-connect`](https://github.com/ConductionNL/design-system/tree/main/preview/films/closing-connect) in design-system. Render them with `movies/assets/render.sh ~/ds-film --connect`.
- Leave `app` empty (`null`) in such a film. The closing does not use it.

## A music bed under the body

By default the body of a movie is the clicks over silence; only the opening and the closing have music. A movie can ask for a calm bed under its body in `movie.json`:

```json
"music": "connect-calm"
```

or a block of its own, on a preset or from scratch: `{ "preset": "connect-calm", "level": -32 }`, `{ "bpm": 128, "chords": [[55, 59, 62, 66], ...], "bass": [43, ...], "tonic": [...], "tonicBass": 43 }`. The fields are in `movies/lib/music.js`.

- `connect-calm` is the Connect intro's tempo and key: 128 BPM in G (the intro's hum and impact sit on G). A pad and a soft bass, no drums: Gmaj7, Em7, Cmaj7, D, ending on G in the last bar so it resolves into the closing.
- The bed is synthesised by design-system `scripts/films/score.mjs` (no licensed music, per the film bible). `cut.js` finds the checkout at `--design-system`, `$DESIGN_SYSTEM`, `./design-system` (where the Image workflow checks it out) or `~/ds-film`.
- It plays at `level` LUFS (-30) in the finished movie, fades in over two bars after the opening and out over one bar into the closing, and dips by up to `duckDb` (9 dB) under every click.
- The loudness pass runs on the movie without the bed, exactly as before; the bed goes in after it. So the opening, the clicks and the closing are as loud as in a movie without music, and the bed is not lifted to their level.
- The demo movies have no voice track. `voiceDb` (15) is kept for when one is added: the bed then goes that far down under the voice, per the film bible.
- `node movies/lib/cut.js ... --no-music` cuts without the bed; `--music <preset>` tries one.
- A movie without `music` is cut byte for byte as before: `node movies/lib/music.test.js` checks that against the cut.js from before the bed.

No published film has a bed. Ruben took the music off op-connect on 8 December 2026, and none of the other films ever had it. The option stays: add `music` to a film that asks for a bed, and leave it out everywhere else.

## Review a take

Every take passes a review before anyone publishes it, a small fix too. `movies/lib/review.js` makes the material, and you look at it.

```bash
cd movies && npm ci
node lib/review.js ../out/movies/kvk.mp4 ../out/movies/kvk/record.log --out ~/review-kvk --zoom 118
```

It needs no Docker: ffmpeg comes from `ffmpeg-static`. It writes:

- `sheet.png`, a contact sheet of 48 frames over the whole film;
- `strip-<s>s.png`, 2 frames a second for every 30 seconds, so every hand-over between two screens shows up;
- with `--zoom <s>`, a 10 fps crop of the lower right for 3 seconds from second `s`. Give it 1 second before a Euro-Office editor opens; find that moment on the sheet. That corner is where a load notice or a tip appears. Films without Euro-Office (woo-portal, op-connect) need no zoom;
- a JSON summary on standard output: the length, the images, `fails` (log lines that fail the take) and `notes` (log lines to read, such as a 403).

It exits 1 when `record.log` has a failing line: `FAILED`, `stopped`, `opened by url`, `not listed`, `no visible way` or `did not take`.

Open every image. The take passes only when all of these hold:

- no blank white page, skeleton, spinner or "Loading" between screens for more than one 2 fps frame;
- Euro-Office shows its ribbon with tabs and buttons, and the zoom shows no "Document wordt geladen" notice and no "Nieuw" or "New" tip;
- `fails` is empty;
- the captions and the closing are in the take's language;
- for KVK: Fenna's last page reads "Afgerond" with "Behandeld door".

One failed check is enough. Hold the take, write down why, fix the film and record again.

## Publish a movie

A film is published in Dutch and in English, both. Each language is a take of its own, with its own `captions.nl.json` or `captions.en.json`, and each take passes the review on its own.

1. **workspace-demo.** Branch from main and copy the cut to `docs/movies/<name>-movie.mp4`, its poster to `docs/movies/<name>-movie.png`. That is the film in its own language (`language` in `movie.json`). A take in the other language goes to `docs/movies/<name>-movie.<lang>.mp4`. The Movie column of the setups table in the README links them. Open a pull request and merge it.
2. **design-system** (served on [identity.conduction.nl/movies](https://identity.conduction.nl/movies/)). Branch from main and copy both takes to `preview/movies/media/demo-<name>.nl.mp4` and `preview/movies/media/demo-<name>.en.mp4`, under 25 MiB each (the deploy drops larger files). The poster is `demo-<name>.png`.
3. **The card.** In `preview/movies/index.html`, update the film's card:
   - the `<dt>` line per language: length (m:ss), the time of the take, the run id and the workspace-demo commit the take was recorded from;
   - the **Remake it** link: `https://github.com/ConductionNL/workspace-demo/blob/<sha8>/docs/MOVIES.md`, pinned to that same commit. Someone who remakes the film then gets the scripts that made it.
4. **Merge and deploy.** Merge the design-system pull request into main. The push runs `identity-worker.yml`, which stages the site and deploys the identity.conduction.nl Worker. A subject with `[skip ci]` skips that run; then start it yourself:

   ```bash
   gh workflow run identity-worker.yml -R ConductionNL/design-system --ref main
   ```

   Never run a plain `wrangler deploy`. It publishes your checkout instead of main, and it touches the zone route the workflow deliberately leaves alone.
5. **Check what is served.** Each file on identity must be byte-identical to design-system main:

   ```bash
   for f in demo-<name>.nl.mp4 demo-<name>.en.mp4; do
     want=$(gh api "repos/ConductionNL/design-system/contents/preview/movies/media/$f?ref=main" -H "Accept: application/vnd.github.raw" | sha256sum | cut -d' ' -f1)
     got=$(curl -s "https://identity.conduction.nl/movies/media/$f?r=$RANDOM" | sha256sum | cut -d' ' -f1)
     [ "$want" = "$got" ] && echo "ok   $f" || echo "DIFF $f"
   done
   ```

   The workflow runs the same check by size in its step "Check every movie is served as deployed". On a `DIFF`, dispatch the workflow once more and check again.

## The daily chain in the cloud

A routine keeps the films going while the laptop is off. It runs every day at 03:37 UTC, as Claude Code lane MOV. Its rules are in [`LANE-MOV.md`](https://github.com/ConductionNL/openregister/blob/kvk-demo/state/LANE-MOV.md) on the `kvk-demo/state` branch of ConductionNL/openregister, and every run writes one line to [`log/MOV.md`](https://github.com/ConductionNL/openregister/blob/kvk-demo/state/log/MOV.md) on that branch.

- **The trigger.** The coordinator writes a line `FOR workspace-demo: <movie> [<lang>]` on that branch. A line without a language means both.
- **The recording.** The routine starts the Image workflow on main, one run per language:

  ```bash
  gh workflow run image.yml -R ConductionNL/workspace-demo --ref main \
    -f demo=<demo> -f movie=<name> -f movie_lang=<lang> -f push=false -f review_branch=true
  ```

  It writes `DISPATCHED <movie> run <id>` to the log and waits for the run.
- **The review.** It downloads the artifact `movies-<demo>`, runs `review.js` on each take and checks the list above.
- **The result.** When every check passes, it publishes as described above and logs `PUBLISHED <movie> <lang> run <id> ws#<n> ds#<n> served=ok`. Otherwise it logs `HELD <movie> <lang> run <id>: <why>` and the old film stays online.
- **The watch.** On a day without new work it compares every `demo-*.{nl,en}.mp4` on identity with design-system main, and redeploys through `identity-worker.yml` on a mismatch.

A `HELD` line is your next task: fix the film in `movies/`, then ask for a new take with a new `FOR workspace-demo:` line.
