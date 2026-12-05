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
# its nextcloud container publishes, so the specs carry no --base.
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
    { print $0, "--base", base }' \
    "$here/$spec.tsv" > "$specs"

# What was measured, next to the report: the workspace-demo and design-system
# commits and every app pin of the demo (a *_REF or *_VERSION in the
# environment, as the Image workflow's Pins step sets it, wins over apps.env).
mkdir -p "$out"
{
    echo "measured $(date -u +%Y-%m-%dT%H:%M:%SZ) demo=$demo spec=$spec${style:+ style=$style}${BOARDS:+ boards=$BOARDS}"
    echo "workspace-demo $(git rev-parse HEAD 2>/dev/null || echo unknown)"
    echo "design-system $(git -C "$ds" rev-parse HEAD 2>/dev/null || echo unknown)"
    if [ -f "demos/$demo/apps.env" ]; then
        grep -oE '^[A-Z][A-Z0-9_]*_(REF|VERSION)=' "demos/$demo/apps.env" | tr -d = | awk '!seen[$0]++' | while read -r var; do
            pinned=$(grep -E "^$var=" "demos/$demo/apps.env" | tail -1 | cut -d= -f2-)
            echo "$var=${!var:-$pinned}"
        done
    fi
} > "$out/refs.txt"
cat "$out/refs.txt"

# Probe (lane KPB): replays the portal's in-page sign-in with curl as a
# browser would (site page, the platform's /login for its request token, then
# the post) and writes each answer and the platform's login messages to
# signin-probe.txt next to the report. Diagnostic only; never fails the run.
if [ -n "${COMPDIFF_BUSINESS_USER:-}" ] && [ "$demo" = kvk ]; then
    (
        set +e
        jar=$(mktemp); p=$out/signin-probe.txt
        site="$base/apps/portaliq/site?portal=mijn-kvk&route=%2Fmijn"
        ret='/apps/portaliq/portal/api/session/nextcloud?portal=mijn-kvk&returnTo=%2Fmijn'
        {
            echo "== GET site"; curl -s -o /dev/null -D - -c "$jar" -b "$jar" "$site" | grep -iE '^(HTTP|set-cookie|location)'
            echo "== GET /login"; page=$(curl -s -D "$jar.h" -c "$jar" -b "$jar" -H 'Accept: text/html' "$base/login"); grep -iE '^(HTTP|set-cookie|location)' "$jar.h"
            tok=$(printf '%s' "$page" | grep -o 'data-requesttoken="[^"]*"' | head -1 | sed 's/data-requesttoken="//; s/"$//; s/&#0\?43;/+/g; s/&#0\?61;/=/g; s/&#0\?47;/\//g')
            echo "token length ${#tok}"
            echo "== cookies"; grep -v '^#' "$jar" | awk 'NF { print $1, $3, $4, $6 }'
            for who in "$COMPDIFF_BUSINESS_USER" "$COMPDIFF_USER"; do
                echo "== POST /login as $who"
                curl -s -o /dev/null -D "$jar.p" -c "$jar" -b "$jar" -H "Origin: $base" -H "Referer: $site" \
                    --data-urlencode "user=$who" --data-urlencode "password=$COMPDIFF_BUSINESS_PASSWORD" \
                    --data-urlencode "requesttoken=$tok" --data-urlencode "redirect_url=$ret" \
                    --data-urlencode "timezone=Europe/Amsterdam" --data-urlencode "timezone_offset=1" "$base/login"
                grep -iE '^(HTTP|location)' "$jar.p"
                loc=$(grep -i '^location:' "$jar.p" | tail -1 | tr -d '\r' | sed 's/^[Ll]ocation: *//')
                case "$loc" in /*) loc=$base$loc ;; esac
                if [ -n "$loc" ]; then
                    echo "== GET $loc"; body=$(curl -s -D "$jar.g" -c "$jar" -b "$jar" "$loc"); grep -iE '^(HTTP|location)' "$jar.g"
                    for id in core-loginErrors core-loginMessages; do
                        v=$(printf '%s' "$body" | grep -o "id=\"initial-state-$id\" value=\"[^\"]*\"" | sed 's/.*value="//; s/"$//')
                        [ -n "$v" ] && echo "$id: $(printf '%s' "$v" | base64 -d 2>/dev/null)"
                    done
                fi
                tok=$(curl -s -c "$jar" -b "$jar" "$base/login" | grep -o 'data-requesttoken="[^"]*"' | head -1 | sed 's/data-requesttoken="//; s/"$//')
            done
            echo "== occ user:info"; dc exec -T -u www-data nextcloud php occ user:info "$COMPDIFF_BUSINESS_USER" 2>&1 | head -20
            echo "== log tail"; dc exec -T -u www-data nextcloud sh -c 'tail -n 15 "$(php occ config:system:get datadirectory)/nextcloud.log"' 2>&1 | cut -c1-600
        } > "$p" 2>&1
        rm -f "$jar" "$jar".*
    ) || true
fi

# Browser probe (lane KPB): the same sign-in through the portal form in Chromium.
if [ -n "${COMPDIFF_BUSINESS_USER:-}" ] && [ "$demo" = kvk ]; then
    (
        set +e
        pw=$(mktemp -d)
        npm install --prefix "$pw" --no-save --no-audit --no-fund playwright@1.63.0 >/dev/null 2>&1
        CHROME=$(command -v google-chrome || command -v google-chrome-stable || true) \
        PLAYWRIGHT_MODULE="$pw/node_modules/playwright" \
            timeout 180 node "$here/signin-probe.mjs" "$base" "$COMPDIFF_BUSINESS_USER" "$COMPDIFF_BUSINESS_PASSWORD" "$out/signin-browser.txt" \
            > "$out/signin-browser.log" 2>&1
    ) || true
fi

"$here/run.sh" "$ds" "$specs" "$out" $baseline
