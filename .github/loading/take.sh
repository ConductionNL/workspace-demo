#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Takes the loading state of a running demo's start page in one or more house
# styles, beside the loaded page (see take.mjs for the pictures). Each style is
# put on the demo with ./demo style before its pictures; the demo is left in
# the last one.
#
#   take.sh <demo> <design-system checkout> <outdir> <style> [<style>...]
set -euo pipefail

demo=${1:?usage: take.sh <demo> <design-system checkout> <outdir> <style>...}
ds=$(cd "${2:?}" && pwd)
here=$(cd "$(dirname "$0")" && pwd)
cd "$here/../.."
mkdir -p "${3:?}"
out=$(cd "$3" && pwd)
shift 3
[ $# -gt 0 ] || { echo "No styles given." >&2; exit 2; }
specs=.github/compdiff
[ -f "$specs/$demo.tsv" ] || { echo "No compdiff spec $specs/$demo.tsv" >&2; exit 0; }

set -a
# shellcheck disable=SC1090
. "$specs/$demo.env"
set +a
dc() { DEMO=$demo docker compose "$@"; }
base="http://localhost:$(dc port nextcloud 80 | sed 's/.*://')"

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

failed=0
for style in "$@"; do
    echo "Loading state of $demo in style $style"
    if ! DEMO="$demo" ./demo style "$demo" "$style" --confirm; then
        echo "Could not put $demo in style $style" >&2
        failed=1
        continue
    fi
    node "$here/take.mjs" --spec "$specs/$demo.tsv" --ds "$ds" --base "$base" --name "$style" --out "$out" || failed=1
done
exit "$failed"
