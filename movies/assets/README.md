<!--
SPDX-FileCopyrightText: 2026 Conduction B.V.
SPDX-License-Identifier: EUPL-1.2
-->
# Movie assets

The pieces every demo movie shares, rendered by the Conduction film engine in [ConductionNL/design-system](https://github.com/ConductionNL/design-system) (`preview/films/`, `scripts/films/`). Never edit them by hand; render them again.

| File | What it is | Length | Sound |
|---|---|---|---|
| `opening.mp4` | The Conduction opening: the current runs through the honeycomb to the apps, turns them over and powers on the name. Never voiced. Rendered with its handover, so its last frame is the plain field and the cut to the demo is clean. | 5.64 s | electricity: crackle, arcs, hum, power-on, a click to end |
| `closing-dossiq.nl.mp4` | Built on Nextcloud with Dossiq as the lead cell, then the install board, in Dutch ("Gebouwd op Nextcloud", "Installeer het, Gebruik het, Bezit het", "De code blijft open source, de data blijft van jou") | 13.12 s | pad and bass resolving on D, clicks and plucks on the cells |
| `closing-dossiq.en.mp4` | The same in English | 13.12 s | the same |
| `closing-portaliq.nl.mp4`, `closing-portaliq.en.mp4` | The same closing with PortalIQ as the lead cell, for the woo-portal movie | 13.12 s | the same |
| `opening-connect.mp4` | The Connect intro (concept C1): the current runs from the Conduction cell to Nextcloud and OpenProject, they power on, the name under the cell; with its handover. For films about Nextcloud and OpenProject, picked by `"opening": "opening-connect"` in `movie.json`. Never voiced. | 5.64 s | electricity: crackle, arcs, hum, power-on |
| `closing-connect.en.mp4` | The Connect closing: the bridge held, "Mail, Deck and OpenProject in one thread" and conduction.nl. Picked by `"closing": "closing-connect"`; it replaces Built on Nextcloud and the install board, since such a film has no Conduction app for a lead cell. | 7.52 s | the intro's electricity settling into the hum, a dry click on the url, the hum fading |
| `closing-connect.nl.mp4` | The same in Dutch: "Mail, Deck en OpenProject in één draad" (`?nl`) | 7.52 s | the same |
| `click.wav` | The house click (dry, 2.6 kHz, as on the install board), laid under every caption card | 0.25 s | unnormalised; `cut.js` normalises the whole movie |

All at 1600 x 900, 25 fps, H.264 High and AAC 48 kHz, with a 4-sample motion blur.

## One closing per app

The closing's lead cell, the one orange hex, is the movie's app: `app` in its `movie.json`. Under "Gebouwd op Nextcloud" one line rolls through the Nextcloud apps that app works with, one name per cell as it lands (Mail, Contacts, Files, Deck, Polls), and stops on the last: "Werkt met Peilingen", "Works with Polls". That is the bible's design (round 28j), not the app's name. `render.sh <checkout> <app>` renders the two closings of another app; `./demo movie` does that by itself when one is missing.

## Why this closing

The film bible (`preview/films/BIBLE.md`) has every product film close on two shared pieces: Built on Nextcloud and the install board (rounds 4, 10, 21, 22 and 32). A demo movie shows the apps at work, so it gets the same two, as one 7-bar piece with the designed hand-off between them (the `closing-concepts` page with `?handoff`, the "current" install concept). The lead cell is Dossiq, the app the KVK movie spends most of its time in. Round 30 keeps the opening and the closing unvoiced; round 5 makes the closing sound a click, never a bell.

## Made from

- design-system commit `bb913a058a884a4753340b98f9685f517ee232db` (main, 2026-12-03)
- pages: `preview/films/opening/index.html?handover`, `preview/films/closing-concepts/index.html?handoff&nl&app=<app>` and `?handoff&app=<app>`
- sound: the engine's `score.mjs` at `--lufs -14 --tp -1.5`

The PortalIQ closings: design-system commit `efa639b1ffd944ad8e68305b532ce90e1c9c90fe` (deploy-main, 2026-12-06), the same pages with `app=portaliq`, rendered with `render.sh <checkout> portaliq`.

The Connect pieces: design-system commit `7e92ea022c228eb0b375a489ab077f49f6f53e52` (main, 2026-12-07), pages `preview/films/opening-connect/index.html?c=C1&handover`, `preview/films/closing-connect/index.html` and `?nl`, rendered with `render.sh <checkout> --connect`.

Measured on the files in git (ffmpeg `ebur128=peak=true`):

| File | Integrated | True peak |
|---|---|---|
| `opening.mp4` | -14.2 LUFS | -2.2 dBTP |
| `closing-dossiq.nl.mp4` | -14.0 LUFS | -3.0 dBTP |
| `closing-dossiq.en.mp4` | -14.0 LUFS | -3.0 dBTP |
| `closing-portaliq.nl.mp4` | -14.0 LUFS | -3.0 dBTP |
| `closing-portaliq.en.mp4` | -14.0 LUFS | -3.0 dBTP |
| `opening-connect.mp4` | -14.2 LUFS | -1.9 dBTP |
| `closing-connect.en.mp4` | -14.1 LUFS | -2.0 dBTP |
| `closing-connect.nl.mp4` | -14.1 LUFS | -2.0 dBTP |

`score.mjs` mixes each piece to -14 LUFS and -1.5 dBTP in its WAV, but the AAC encoder then pushes the opening's crackle up to -0.2 dBTP. So `render.sh` encodes the sound once more through a limiter at four times the sample rate, stepping gain and ceiling until the AAC itself measures -14 LUFS (within 0.3 LU) under -1.5 dBTP. The whole movie is normalised again when it is cut.

## Render them again

```bash
git clone --depth 1 https://github.com/ConductionNL/design-system ~/ds-film
movies/assets/render.sh ~/ds-film            # everything
movies/assets/render.sh ~/ds-film dossiq     # only the closings of one app
movies/assets/render.sh ~/ds-film --connect  # only the Connect intro and closings
```

`render.sh` uses this repository's Playwright and ffmpeg (`movies/node_modules`) and the headless Chromium build 1243 the engine looks for. It serves a copy of the checkout made of links, with the kit's NL/EN switch (`preview/lang.js`) left out, because it would be drawn into every frame. It renders each piece with `film.mjs render --fps 25 --scale 0.83333334 --blur 4 --bitrate 3M`, then lays the sound under it as above. A render takes about four minutes.
