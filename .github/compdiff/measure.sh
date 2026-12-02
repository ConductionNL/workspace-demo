#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Measures a running demo against its boards in design-system, with compdiff.
# The same steps run locally (./demo measure) and in the Image workflow.
#
#   measure.sh <demo> <design-system checkout> <outdir>
#
# Reads <demo>.tsv (board, route, flags), <demo>.env (the accounts) and, when
# it exists, <demo>.baseline.json: then it exits 1 when a board's high or
# medium flag count rises above the baseline. The demo's address is the port
# its nextcloud container publishes, so the specs carry no --base.
set -euo pipefail

demo=${1:?usage: measure.sh <demo> <design-system checkout> <outdir>}
ds=$2
out=$3
here=$(cd "$(dirname "$0")" && pwd)
cd "$here/../.."

set -a
# shellcheck disable=SC1090
. "$here/$demo.env"
set +a
dc() { DEMO=$demo docker compose "$@"; }
base="http://localhost:$(dc port nextcloud 80 | sed 's/.*://')"
echo "Measuring $demo at $base"

for user in ${COMPDIFF_DUTCH_USERS:-}; do
    dc exec -T -u www-data nextcloud php occ user:setting "$user" core lang nl
    dc exec -T -u www-data nextcloud php occ user:setting "$user" core locale nl_NL
done

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
specs=$tmp/$demo.tsv
awk -v base="$base" 'BEGIN { FS = OFS = "\t" } NF == 0 { print; next } { print $0, "--base", base }' \
    "$here/$demo.tsv" > "$specs"
baseline=
[ -f "$here/$demo.baseline.json" ] && baseline=$here/$demo.baseline.json
"$here/run.sh" "$ds" "$specs" "$out" $baseline
