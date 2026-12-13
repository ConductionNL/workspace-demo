#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Measures a running demo against its boards in design-system, with compdiff.
# The same steps run locally (./demo measure) and in the Image workflow.
#
#   [STYLE=<set>] [BOARDS=<board,...>] measure.sh <demo> <design-system checkout> <outdir>
#
# Reads <spec>.tsv (board, route, flags), <spec>.env (the accounts) and, when
# it exists, <spec>.baseline.json: then it exits 1 when a board's high or
# medium flag count rises above the baseline. The demo's address is the port
# its nextcloud container publishes, so the specs carry no --base. A row that
# needs another host for the same demo (a second portal on its own origin,
# http://127.0.0.1:<port>) keeps its --base, and gets the demo's port in it.
#
# <spec> is <demo>-<STYLE> when STYLE names the house style the demo wears
# and that spec exists (zuiddrecht-baarn, frankendesk-rijkshuisstijl), else
# <demo>. A style spec without its own .env takes <demo>.env. A baseline is
# only read for the style it was recorded in: <demo>.baseline.json counts
# when STYLE is empty or the demo's own (STYLE=zuiddrecht), never for
# another style measured against <demo>.tsv.
set -euo pipefail

demo=${1:?usage: measure.sh <demo> <design-system checkout> <outdir>}
ds=$2
out=$3
here=$(cd "$(dirname "$0")" && pwd)
cd "$here/../.."

style=${STYLE:-}
spec=$demo
if [ -n "$style" ] && [ -f "$here/$demo-$style.tsv" ]; then
    spec=$demo-$style
fi
env_file=$here/$spec.env
[ -f "$env_file" ] || env_file=$here/$demo.env
baseline=
if [ -f "$here/$spec.baseline.json" ] && { [ "$spec" != "$demo" ] || [ -z "$style" ] || [ "$style" = "$demo" ]; }; then
    baseline=$here/$spec.baseline.json
fi

set -a
# shellcheck disable=SC1090
. "$env_file"
set +a
dc() { DEMO=$demo docker compose "$@"; }
base="http://localhost:$(dc port nextcloud 80 | sed 's/.*://')"
echo "Measuring $demo${style:+ in style $style} at $base with $spec.tsv${baseline:+ and $(basename "$baseline")}"

for user in ${COMPDIFF_DUTCH_USERS:-}; do
    dc exec -T -u www-data nextcloud php occ user:setting "$user" core lang nl
    dc exec -T -u www-data nextcloud php occ user:setting "$user" core locale nl_NL
done

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
specs=$tmp/$spec.tsv
# BOARDS (names separated by spaces or commas) keeps only those rows of the spec.
awk -v base="$base" -v only="${BOARDS:-}" 'BEGIN { FS = OFS = "\t"; n = split(only, list, /[ ,]+/); for (i = 1; i <= n; i++) if (list[i] != "") keep[list[i]] = 1 }
    NF == 0 { print; next }
    only != "" && !($1 in keep) { next }
    { own = 0
      for (i = 2; i < NF; i++) if ($i == "--base") { own = 1; port = base; sub(/.*:/, "", port); sub(/:[0-9]+$/, ":" port, $(i + 1)) }
      if (own) print; else print $0, "--base", base }' \
    "$here/$spec.tsv" > "$specs"

# What was measured, next to the report: the workspace-demo and design-system
# commits and every app pin of the demo: the central pins of base/apps.env for
# the apps it carries, then its own exceptions (a *_REF or *_VERSION in the
# environment, as the Image workflow's Pins step sets it, wins over both).
mkdir -p "$out"
{
    echo "measured $(date -u +%Y-%m-%dT%H:%M:%SZ) demo=$demo spec=$spec${style:+ style=$style}${BOARDS:+ boards=$BOARDS}"
    echo "workspace-demo $(git rev-parse HEAD 2>/dev/null || echo unknown)"
    echo "design-system $(git -C "$ds" rev-parse HEAD 2>/dev/null || echo unknown)"
    if [ -f "demos/$demo/apps.env" ]; then
        carries=$(sed -n 's/^APPS="\(.*\)"$/ \1 /p' "demos/$demo/apps.env")
        for file in base/apps.env "demos/$demo/apps.env"; do
            grep -oE '^[A-Z][A-Z0-9_]*_(REF|VERSION)=' "$file" | tr -d = | awk '!seen[$0]++' | while read -r var; do
                app=$(echo "${var%_*}" | tr A-Z a-z)
                if [ "$file" = base/apps.env ]; then
                    grep -qE "^$var=" "demos/$demo/apps.env" && continue
                    [ -z "$carries" ] || [[ $carries == *" $app "* ]] || continue
                fi
                pinned=$(grep -E "^$var=" "$file" | tail -1 | cut -d= -f2-)
                echo "$var=${!var:-$pinned}"
            done
        done
    fi
} > "$out/refs.txt"
cat "$out/refs.txt"

"$here/run.sh" "$ds" "$specs" "$out" $baseline
