#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Takes the README screenshots of a running demo: its login page, signed out,
# its start page, signed in, and its public portal, signed out, each in the
# view and at the size of the board that draws it in design-system, in the
# language the demo started in. The same steps run locally and in the Image
# workflow.
#
#   [STYLE=<set>] take.sh <demo> <design-system checkout> [<outdir>]
#
# Writes <outdir>/<name>-login.png, <name>-start.png and, for a demo with a
# portal, <name>-portal.png (outdir defaults to docs/screenshots). <name> is the demo, or the style when STYLE
# names a style other than the demo's own (baarn on zuiddrecht).
#
# The boards come from the compdiff spec measure.sh reads (<demo>-<STYLE>.tsv
# when it exists, else <demo>.tsv) and its .env: the login page is the row
# whose route is /login, the start page the row of board LpToday, else LpStart
# (with or without the spec's prefix). The row gives the route, the account
# (--login), the language (--lang) and the width (--width); the board's height
# is read from the board itself, as compdiff reads it. The portal is the row of
# board PtStart; a demo whose portal has no board names its route and size in
# portals.tsv next to this script.
#
# A demo with journeys/<demo>.tsv next to this script also gets one screenshot
# per step of its personas' journeys (use-cases/journeys/<demo>.md), signed in
# with the accounts of journeys/<demo>.env, as docs/journeys/<demo>/<journey>-<step>.png.
set -euo pipefail

demo=${1:?usage: take.sh <demo> <design-system checkout> [<outdir>]}
ds=$(cd "${2:?usage: take.sh <demo> <design-system checkout> [<outdir>]}" && pwd)
here=$(cd "$(dirname "$0")" && pwd)
cd "$here/../.."
out=${3:-docs/screenshots}
mkdir -p "$out"
out=$(cd "$out" && pwd)
specs=.github/compdiff

style=${STYLE:-}
spec=$demo
if [ -n "$style" ] && [ -f "$specs/$demo-$style.tsv" ]; then
    spec=$demo-$style
fi
portal=$(awk -F'\t' -v d="$demo" '!/^#/ && $1 == d { print $2 "\t" $3; exit }' "$here/portals.tsv")
journeys=$here/journeys/$demo.tsv
if [ ! -f "$specs/$spec.tsv" ] && [ -z "$portal" ] && [ ! -f "$journeys" ]; then
    echo "No compdiff spec for $demo ($specs/$spec.tsv), no portal in portals.tsv and no journeys: no screenshots to take." >&2
    exit 0
fi

# The demo's own style: setups.tsv's style for the folder, else the folder name
# (frankendesk wears frankendesk).
own=$(awk -F'\t' -v d="$demo" '!/^#/ && $2 == d { print $4; exit }' setups.tsv)
own=${own:-$demo}
name=$demo
if [ -n "$style" ] && [ "$style" != "$own" ]; then
    name=$style
fi

spec_args=()
if [ -f "$specs/$spec.tsv" ]; then
    env_file=$specs/$spec.env
    [ -f "$env_file" ] || env_file=$specs/$demo.env
    set -a
    # shellcheck disable=SC1090
    . "$env_file"
    set +a
    spec_args=(--spec "$specs/$spec.tsv")
fi
portal_args=()
if [ -n "$portal" ]; then
    portal_args=(--portal "${portal%%$'\t'*}" --portal-size "${portal#*$'\t'}")
fi
journey_args=()
if [ -f "$journeys" ]; then
    set -a
    # shellcheck disable=SC1090
    . "${journeys%.tsv}.env"
    set +a
    journey_args=(--journeys "$journeys" --journeys-out "$PWD/docs/journeys/$demo")
fi
dc() { DEMO=$demo docker compose "$@"; }
base="http://localhost:$(dc port nextcloud 80 | sed 's/.*://')"

# The README shows the demo in the language it started in. The boards draw
# some accounts in Dutch and measure.sh switches those to Dutch, so they go
# back to the demo's language here.
lang=$(dc exec -T nextcloud printenv DEMO_LANGUAGE 2>/dev/null | tr -d '\r' || true)
lang=${lang:-en}
for user in ${COMPDIFF_DUTCH_USERS:-}; do
    dc exec -T -u www-data nextcloud php occ user:setting "$user" core lang "$lang"
    if [ "$lang" = nl ]; then
        dc exec -T -u www-data nextcloud php occ user:setting "$user" core locale nl_NL
    else
        dc exec -T -u www-data nextcloud php occ user:setting --delete "$user" core locale
    fi
done

# Playwright from movies/node_modules (the movies' pin), driving the runner's
# own Chrome when there is one, else Playwright's Chromium.
if [ -z "${PLAYWRIGHT_MODULE:-}" ] || [ ! -d "$PLAYWRIGHT_MODULE" ]; then
    [ -d movies/node_modules/playwright ] || (cd movies && npm ci --no-audit --no-fund > /dev/null)
    export PLAYWRIGHT_MODULE=$PWD/movies/node_modules/playwright
fi
CHROME=${CHROME:-$(command -v google-chrome || command -v google-chrome-stable || command -v chromium || true)}
if [ -z "$CHROME" ]; then
    node "$PLAYWRIGHT_MODULE/cli.js" install --with-deps chromium > /dev/null
    CHROME=$(node -e "console.log(require(process.env.PLAYWRIGHT_MODULE).chromium.executablePath())")
fi
export CHROME

# The name, for the workflow's artifact and pull request.
if [ -n "${GITHUB_OUTPUT:-}" ]; then echo "name=$name" >> "$GITHUB_OUTPUT"; fi

echo "Screenshots of $demo${style:+ in style $style} at $base in $lang${spec_args:+ by $spec.tsv}${portal:+ with the portal from portals.tsv}, as $name-*.png"
node "$here/take.mjs" "${spec_args[@]}" "${portal_args[@]}" "${journey_args[@]}" --lang "$lang" --ds "$ds" --base "$base" --name "$name" --out "$out"
