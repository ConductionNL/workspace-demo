<!--
SPDX-FileCopyrightText: 2026 Conduction B.V.
SPDX-License-Identifier: EUPL-1.2
-->
# Movies

Every demo can have a movie: a real run through the demo, recorded in the browser, with a caption card per step. The Conduction opening goes in front and the Built on Nextcloud closing goes behind. A movie is a script, so when the demo changes you record it again with one command.

## Remake a movie

```bash
./demo movie kvk                 # reset the demo, prepare it, record, cut
./demo movie kvk --lang en       # the same run with the English captions and closing
./demo movie kvk --no-reset      # record on the demo that is already running
./demo movie kvk --cut-only      # cut the last recording again
```

The command:

1. installs Playwright and ffmpeg into `movies/node_modules` on the first run (`npm ci`, kept out of git);
2. resets the demo the movie runs on, as `movie.json` says (the KVK movie runs `./demo reset public-body --with office --lang nl --wait`);
3. runs the movie's `prep.sh`, which readies the demo and prints the ids the scenes need (`CASE_ID=...`);
4. runs `movie.js`, which records one clip per actor in `out/movies/<name>/clips` and writes `out/movies/<name>/marks.json`;
5. cuts `out/movies/<name>.mp4` and its poster `out/movies/<name>.png` with `movies/lib/cut.js`.

A movie in another language than its own goes to `out/movies/<name>.<lang>.mp4`. The KVK run takes about fifteen minutes, most of it the reset and Euro-Office warming up.

When a recording stops, `out/movies/<name>/record.log` says at which step, and `stopped-<actor>.png` and `failed-<step>.png` show the screen at that moment.

## What a movie is made of

```
movies/
  package.json, package-lock.json   playwright and ffmpeg-static, pinned
  lib/record.js                     the recorder: a window per actor, marks, cards, waits, login
  lib/cut.js                        joins the marks between the opening and the closing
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
- 1600 x 900 at 25 fps; a clip of another size is fitted and framed in the Conduction blue;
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
         await pieter.goto(movie.base + '/login');
         await movie.card(pieter, 'login.start', 3000);    // the caption, held 3 s, with a click
         await movie.login(pieter, 'pieter', 'Zuiddrecht-demo-2026!');
         await movie.settle(pieter);                       // until the page is quiet
       });
     });
     await movie.finish();                                 // writes marks.json
   })();
   ```

   Wait for what the viewer has to see (`movie.appears(locator)`, `locator.waitFor()`), not for a fixed time. Use `movie.pause()` only for the viewer's sake. Call `movie.poster(page)` at the frame that should be the poster. `movie.uncard(page)` takes a card away before a button it would cover.
3. Put every caption in `captions.<lang>.json` under the key the scene uses. A caption is a string, or `{ "text": ..., "icon": ..., "target": ... }` for the card. Every card sits bottom left; with a `target` (a selector) an elbow line points at it. `movie.introduce(page)` shows the actor's name and role from `movie.json` as a lower third. The card's icon comes from `icons` in `movie.json`, by scene (the part of the key before the dot): an app id such as `dossiq` or `portaliq`, `mail`, or `conduction`. Captions follow the house style: sentence case, no full stop at the end, no em-dashes.
4. When the demo needs work before the movie, add an executable `prep.sh` that prints `KEY=value` lines; the scenes read them from `process.env`. Give it absolute paths: `./demo` runs it from the repository root.
5. `./demo movie <name>`.

Lessons from the KVK movie, built into it:

- Wait for elements, never for a fixed time after a navigation. A slow demo then makes a slower movie, not a broken one.
- Euro-Office starts cold after a reset and can take two minutes. `prep.sh` opens a document once, off camera.
- After an edit, Dossiq can leave the case locked to the editor. The register step clicks **Unlock** when it is offered.
- The move intake becomes a case in a background job. The movie runs `cron.php` once and then waits off camera; a failed cron run is harmless (a race with the demo's own cron in Nextcloud 34).

## The opening and the closing

`movies/assets/` holds the Conduction opening and the closing, rendered by the Conduction film engine in [ConductionNL/design-system](https://github.com/ConductionNL/design-system). `movies/assets/README.md` records the commit and the command that made them; `movies/assets/render.sh` makes them again.

## Publish a movie

- In this repository: copy the cut to `docs/movies/<name>-movie.mp4` and its poster to `docs/movies/<name>-movie.png`. The Movie column of the setups table in the README links them.
- On [identity.conduction.nl/movies](https://identity.conduction.nl/movies/): add a web copy to the design-system repository, as its film skill describes (`preview/movies/media/`, under 25 MiB).
