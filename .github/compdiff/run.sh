#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Measures the demo's boards with design-system's compdiff against the running
# demo at the --base of each row, one board per row of the specs file.
#
#   run.sh <design-system checkout> <specs.tsv> <outdir> [<baseline.json>]
#
# Writes the reports (json, md, png) and counts.md to <outdir> and the counts
# to the step summary. With a baseline it exits 1 when a board's high or
# medium flag count rises above it (compdiff gate.mjs).
#
# RUN_PHASE=measure only measures the rows (appends to <outdir>); RUN_PHASE=report
# only summarizes and gates what <outdir> holds; unset does both. measure.sh uses
# the two to measure a spec row by row (a row that sets a user setting first).
set -eu
ds=$(cd "$1" && pwd)
specs=$(cd "$(dirname "$2")" && pwd)/$(basename "$2")
mkdir -p "$3"
out=$(cd "$3" && pwd)
baseline=${4:-}
compdiff=$ds/scripts/screens/compdiff

# PLAYWRIGHT_MODULE may point at a playwright package already on this machine.
if [ -z "${PLAYWRIGHT_MODULE:-}" ] || [ ! -d "$PLAYWRIGHT_MODULE" ]; then
    tools=$(mktemp -d)
    npm install --prefix "$tools" --no-save --no-audit --no-fund playwright@1.63.0 >/dev/null
    export PLAYWRIGHT_MODULE="$tools/node_modules/playwright"
fi
# The runner's own Chrome, which has its system libraries; else Playwright's Chromium.
CHROME=$(command -v google-chrome || command -v google-chrome-stable || command -v chromium || true)
if [ -z "$CHROME" ]; then
    node "$PLAYWRIGHT_MODULE/cli.js" install --with-deps chromium >/dev/null
    CHROME=$(node -e "console.log(require(process.env.PLAYWRIGHT_MODULE).chromium.executablePath())")
fi
echo "compdiff browser: $CHROME ($("$CHROME" --version 2>/dev/null))"
export CHROME

if [ "${RUN_PHASE:-}" != report ]; then
    "$compdiff/runall.sh" "$out" "$specs" || true
fi
[ "${RUN_PHASE:-}" = measure ] && exit 0
# Why a board was not measured: compdiff writes it to run.log, which only the artifact holds.
grep -v -e Fontconfig -e '^\s*$' "$out/run.log" 2>/dev/null | grep -iE 'refused|stale|error|matches nothing|no account|timeout' | tail -40 || true
node "$compdiff/summarize.mjs" "$out" || true
# Each board's report in the job log too: the artifact cannot be downloaded where the
# blob host is not reachable (cloud sessions), the job log can.
for md in "$out"/*.md; do
    [ -f "$md" ] || continue
    echo "::group::compdiff report $(basename "$md")"
    cat "$md"
    echo "::endgroup::"
done
summary=${GITHUB_STEP_SUMMARY:-/dev/null}
echo "### compdiff: $(basename "$specs" .tsv) boards (design-system $(git -C "$ds" rev-parse --short HEAD))" >> "$summary"
if [ -n "$baseline" ]; then
    node "$compdiff/gate.mjs" "$out" --baseline "$baseline" --summary "$summary"
else
    node "$compdiff/gate.mjs" "$out" --summary "$summary"
fi
