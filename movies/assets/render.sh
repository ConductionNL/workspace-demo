#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Renders the opening, the closings and the card click with the Conduction
# film engine, from a checkout of ConductionNL/design-system:
#
#   movies/assets/render.sh [design-system checkout] [app ... | --connect]
#
#   With no app: everything, with the closings of every app a movie.json
#   names. With apps: only the closings of those apps (the movie's `app`).
#   With --connect: only the Connect pieces below. The checkout defaults
#   to ~/ds-film.
#
# opening.mp4             the Conduction opening (3 bars, never voiced), with
#                         the handover, so it ends on the plain field
# closing-<app>.nl.mp4    Built on Nextcloud with <app> as the lead cell, then
#                         the install board, in Dutch
# closing-<app>.en.mp4    the same in English
# click.wav               the house click, unnormalised, laid under every card
# opening-connect.mp4     the Connect intro (concept C1, the bridge between
#                         Nextcloud and OpenProject), with the handover
# closing-connect.en.mp4  the Connect closing: the bridge held, one line and
# closing-connect.nl.mp4  conduction.nl, in English and in Dutch (?nl)
#
# A movie picks the Connect pieces in its movie.json ("opening" and
# "closing"); cut.js reads them.
#
# All at 1600 x 900, 25 fps, H.264 + AAC, the sound mixed by the engine's
# score.mjs to -14 LUFS with the true peak at -1.5 dBTP. README.md records
# the design-system commit the files in git were made from.
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
movies=$(dirname "$here")
ds=$(cd "${1:-$HOME/ds-film}" && pwd)
shift || true
apps=("$@")
everything=no
connect=no
if [ "${apps[0]:-}" = --connect ]; then
    connect=yes
    apps=()
elif [ ${#apps[@]} -eq 0 ]; then
    everything=yes
    mapfile -t apps < <(cd "$movies" && node -e "const fs = require('fs'); const s = new Set(); for (const d of fs.readdirSync('.')) { try { s.add(require('./' + d + '/movie.json').app) } catch (e) {} } console.log([...s].filter(Boolean).join('\\n'))")
fi
for app in "${apps[@]}"; do
    [[ $app =~ ^[a-z]+$ ]] || { echo "Not an app id: $app" >&2; exit 2; }
done
[ -f "$ds/scripts/films/film.mjs" ] || { echo "No film engine in $ds (scripts/films/film.mjs)." >&2; exit 2; }
[ -d "$movies/node_modules/playwright-core" ] || (cd "$movies" && npm ci --no-audit --no-fund)

# The engine looks for these browser builds under ~/.cache/ms-playwright
# (film.mjs, chromePath); 1243 is the one this repo's playwright installs.
shell=
for v in 1243 1234 1228; do
    [ -d "$HOME/.cache/ms-playwright/chromium_headless_shell-$v" ] && shell=$v
done
[ -n "$shell" ] || (cd "$movies" && npx playwright install chromium-headless-shell)
ffmpeg=$movies/node_modules/ffmpeg-static/ffmpeg

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# A copy of the checkout made of links, with one change: the kit's NL/EN
# switch (preview/lang.js) would otherwise be drawn into every frame.
mkdir -p "$work/root/preview" "$work/tools"
for f in "$ds"/* "$ds"/.[!.]*; do
    [ -e "$f" ] || continue
    case "$(basename "$f")" in preview|node_modules|.git) ;; *) ln -s "$f" "$work/root/" ;; esac
done
for f in "$ds"/preview/*; do
    [ "$(basename "$f")" = lang.js ] || ln -s "$f" "$work/root/preview/"
done
sed "s/getAttribute('data-lang-pill') === 'off'/getAttribute('data-lang-pill') !== 'on'/" \
    "$ds/preview/lang.js" > "$work/root/preview/lang.js"
if cmp -s "$ds/preview/lang.js" "$work/root/preview/lang.js"; then
    echo "preview/lang.js changed: the NL/EN switch can no longer be switched off here." >&2
    exit 1
fi
# The engine's scripts, next to this repo's playwright and ffmpeg.
cp -r "$ds"/scripts/films/. "$work/tools/"
rm -rf "$work/tools/node_modules"
ln -s "$movies/node_modules" "$work/tools/node_modules"

cd "$work/tools"
# 1600 / 1920: the engine draws at 1920 x 1080 and captures at this scale.
scale=0.83333334

# loudness <file>: "<integrated LUFS> <true peak dBTP>" of a file's sound.
loudness() {
    "$ffmpeg" -hide_banner -nostats -i "$1" -filter_complex ebur128=peak=true -f null - 2>&1 \
        | sed -n '/Summary/,$p' | awk '$1 == "I:" { i = $2 } $1 == "Peak:" { p = $2 } END { print i, p }'
}

# render <page> <out.mp4>: cues, score, then frames with a 4-sample motion blur.
# The AAC encoder pushes sharp sounds (the opening's crackle) over the true
# peak score.mjs mixed to. So the sound is encoded again through a limiter
# at four times the sample rate, with the gain and the ceiling stepped until
# the AAC itself measures -14 LUFS (within 0.3 LU) under -1.5 dBTP.
render() {
    local page=$1 out=$2 name gain=0 ceiling=0.70 i peak
    name=$(basename "$out" .mp4)
    node film.mjs cues --root "$work/root" --page "$page" --out "$work/$name.cues.json"
    node score.mjs --cues "$work/$name.cues.json" --out "$work/$name.wav" --lufs -14 --tp -1.5
    node film.mjs render --root "$work/root" --page "$page" --out "$work/$name.picture.mp4" \
        --fps 25 --scale "$scale" --blur 4 --shutter 0.5 --bitrate 3M
    for _ in 1 2 3 4 5 6; do
        "$ffmpeg" -hide_banner -loglevel error -y -i "$work/$name.picture.mp4" -i "$work/$name.wav" -map 0:v -map 1:a -c:v copy \
            -af "volume=${gain}dB,aresample=192000,alimiter=limit=${ceiling}:level=false:attack=1:release=50,aresample=48000" \
            -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart "$out"
        read -r i peak < <(loudness "$out")
        echo "$name: gain $gain dB, ceiling $ceiling: $i LUFS, $peak dBTP" >&2
        if awk -v p="$peak" 'BEGIN { exit !(p > -1.5) }'; then
            ceiling=$(awk -v c="$ceiling" 'BEGIN { printf "%.3f", c * 0.95 }')
        elif awk -v i="$i" 'BEGIN { exit !(i < -14.3 || i > -13.7) }'; then
            gain=$(awk -v g="$gain" -v i="$i" 'BEGIN { printf "%.2f", g + (-14 - i) }')
        else
            return 0
        fi
    done
    echo "$name: kept at $i LUFS, $peak dBTP" >&2
}

# The Connect pieces (films about Nextcloud and OpenProject): the intro is
# concept C1 with its handover; the closing has its own Dutch line under ?nl.
if [ "$everything" = yes ] || [ "$connect" = yes ]; then
    render 'preview/films/opening-connect/index.html?c=C1&handover' "$here/opening-connect.mp4"
    render 'preview/films/closing-connect/index.html?nl' "$here/closing-connect.nl.mp4"
    render 'preview/films/closing-connect/index.html' "$here/closing-connect.en.mp4"
fi
[ "$connect" = no ] || { echo "Rendered opening-connect.mp4 and closing-connect.{en,nl}.mp4 in $here"; exit 0; }
if [ "$everything" = yes ]; then
    render 'preview/films/opening/index.html?handover' "$here/opening.mp4"
fi
# The closing's lead cell is the movie's app. The line under the headline
# rolls through the Nextcloud apps the lead works with and lands on the last
# one (Polls, "Peilingen"): that is the design (bible, round 28j).
for app in "${apps[@]}"; do
    render "preview/films/closing-concepts/index.html?handoff&nl&app=$app" "$here/closing-$app.nl.mp4"
    render "preview/films/closing-concepts/index.html?handoff&app=$app" "$here/closing-$app.en.mp4"
done
[ "$everything" = yes ] || { echo "Rendered the closings of ${apps[*]} in $here"; exit 0; }

# The click: the house click (dry, as on the install board's first slogan),
# kept as score.mjs mixes it, before the loudness pass (a lone click has no
# meaningful integrated loudness; cut.js sets its level in the movie).
cat > "$work/click.cues.json" <<'JSON'
{ "duration": 0.25, "bpm": 128, "cues": [{ "t": 0.005, "kind": "click", "gain": 0.34, "freq": 2600, "seed": 71, "dry": true }], "music": null }
JSON
node score.mjs --cues "$work/click.cues.json" --out "$work/click.wav" > /dev/null 2>&1 || true
[ -f "$work/click.raw.wav" ] || { echo "score.mjs made no click." >&2; exit 1; }
cp "$work/click.raw.wav" "$here/click.wav"
echo "Rendered opening.mp4, the closings of ${apps[*]} and click.wav in $here"
