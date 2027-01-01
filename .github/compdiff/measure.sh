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
# A row may carry `--user-setting <TAB> "<app> <key> <value>"`: the account the
# boards log in with (COMPDIFF_USER) gets that setting with occ before the row
# is measured, and the flag is dropped from the row (compdiff does not read it).
# Nextcloud's Files follows the user's files/grid_view setting, not the URL, and
# compdiff blocks the toggle's PUT. A spec with such a row is measured row by
# row, in order; one without is measured in one batch, as before.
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
# A row with `--service <TAB> <name>` measures another container of the demo
# (OpenProject): its address is the port that service publishes, as --base.
services=
for service in $(awk 'BEGIN { FS = "\t" } { for (i = 2; i < NF; i++) if ($i == "--service") print $(i + 1) }' "$here/$spec.tsv" | sort -u); do
    services="$services $service=http://localhost:$(dc port "$service" 80 | sed 's/.*://')"
done
# BOARDS (names separated by spaces or commas) keeps only those rows of the spec.
awk -v base="$base" -v only="${BOARDS:-}" -v services="$services" 'BEGIN { FS = OFS = "\t"; n = split(only, list, /[ ,]+/); for (i = 1; i <= n; i++) if (list[i] != "") keep[list[i]] = 1
      m = split(services, pairs, / /); for (i = 1; i <= m; i++) if (pairs[i] != "") { eq = index(pairs[i], "="); at[substr(pairs[i], 1, eq - 1)] = substr(pairs[i], eq + 1) } }
    NF == 0 { print; next }
    only != "" && !($1 in keep) { next }
    { own = 0
      for (i = 2; i < NF; i++) if ($i == "--service") { own = 1; $i = "--base"; $(i + 1) = at[$(i + 1)] }
      if (!own) for (i = 2; i < NF; i++) if ($i == "--base") { own = 1; port = base; sub(/.*:/, "", port); sub(/:[0-9]+$/, ":" port, $(i + 1)) }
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

if grep -q -- $'\t--user-setting\t' "$specs"; then
    # Row by row: apply the row's setting, drop the flag, measure that row alone.
    # The login is per run.sh call, so a row never reuses the previous row's view.
    full=$tmp/$spec.full.tsv
    : > "$full"
    n=0
    # Commands inside this loop read from /dev/null, or they swallow the remaining rows of $specs.
    while IFS= read -r row || [ -n "$row" ]; do
        if [ -z "$row" ] || [[ $row == \#* ]]; then
            echo "$row" >> "$full"
            continue
        fi
        one=$tmp/row-$((n += 1)).tsv
        setting=$(awk 'BEGIN { FS = "\t" } { for (i = 2; i < NF; i++) if ($i == "--user-setting") { print $(i + 1); exit } }' <<< "$row")
        awk 'BEGIN { FS = OFS = "\t" } { out = $1; for (i = 2; i <= NF; i++) { if ($i == "--user-setting") { i++; continue } out = out OFS $i } print out }' <<< "$row" > "$one"
        cat "$one" >> "$full"
        if [ -n "$setting" ]; then
            read -r s_app s_key s_value <<< "$setting"
            echo "Setting $s_app $s_key=$s_value for $COMPDIFF_USER before $(cut -f1 "$one")"
            dc exec -T -u www-data nextcloud php occ user:setting "$COMPDIFF_USER" "$s_app" "$s_key" "$s_value" < /dev/null
        fi
        RUN_PHASE=measure "$here/run.sh" "$ds" "$one" "$out" < /dev/null
    done < "$specs"
    RUN_PHASE=report "$here/run.sh" "$ds" "$full" "$out" $baseline
else
    "$here/run.sh" "$ds" "$specs" "$out" $baseline
fi
