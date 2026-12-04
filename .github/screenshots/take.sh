#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Takes the README screenshots of a running demo: its login page, signed out,
# and its start page, signed in, each in the view and at the size of the board
# that draws it in design-system. The same steps run locally and in the Image
# workflow.
#
#   [STYLE=<set>] take.sh <demo> <design-system checkout> [<outdir>]
#
# Writes <outdir>/<name>-login.png and <outdir>/<name>-start.png (outdir
# defaults to docs/screenshots). <name> is the demo, or the style when STYLE
# names a style other than the demo's own (baarn on zuiddrecht).
#
# The boards come from the compdiff spec measure.sh reads (<demo>-<STYLE>.tsv
# when it exists, else <demo>.tsv) and its .env: the login page is the row
# whose route is /login, the start page the row of board LpToday, else LpStart
# (with or without the spec's prefix). The row gives the route, the account
# (--login), the language (--lang) and the width (--width); the board's height
# is read from the board itself, as compdiff reads it.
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
if [ ! -f "$specs/$spec.tsv" ]; then
    echo "No compdiff spec for $demo ($specs/$spec.tsv): no boards to take screenshots by." >&2
    exit 0
fi
env_file=$specs/$spec.env
[ -f "$env_file" ] || env_file=$specs/$demo.env

# The demo's own style: setups.tsv's style for the folder, else the folder name
# (frankendesk wears frankendesk).
own=$(awk -F'\t' -v d="$demo" '!/^#/ && $2 == d { print $4; exit }' setups.tsv)
own=${own:-$demo}
name=$demo
if [ -n "$style" ] && [ "$style" != "$own" ]; then
    name=$style
fi

set -a
# shellcheck disable=SC1090
. "$env_file"
set +a
dc() { DEMO=$demo docker compose "$@"; }
base="http://localhost:$(dc port nextcloud 80 | sed 's/.*://')"

# The boards show these accounts in Dutch with Dutch dates (as measure.sh sets them).
for user in ${COMPDIFF_DUTCH_USERS:-}; do
    dc exec -T -u www-data nextcloud php occ user:setting "$user" core lang nl
    dc exec -T -u www-data nextcloud php occ user:setting "$user" core locale nl_NL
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

echo "Screenshots of $demo${style:+ in style $style} at $base by $spec.tsv, as $name-*.png"
node "$here/take.mjs" --spec "$specs/$spec.tsv" --ds "$ds" --base "$base" --name "$name" --out "$out"
