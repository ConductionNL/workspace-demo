# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Helpers for demos/<demo>/smoke.sh, sourced with DEMO set and the demo up.
# Every check prints what it checked; the first failure stops the script.

cd "$(dirname "$0")/../.."
dc() { docker compose "$@"; }
occ() { dc exec -T -u www-data nextcloud php occ "$@"; }
# The address the demo publishes a container port on, as http://localhost:<port>.
published() { echo "http://localhost:$(dc port "$1" "$2" | sed 's/.*://')"; }
base=$(published nextcloud 80)
# GET with retries, as a user (user:password) or anonymous ("").
get() {
    local auth=$1; shift
    curl -fs --retry 3 --retry-all-errors --retry-delay 2 ${auth:+-u "$auth"} -H 'OCS-APIRequest: true' "$@"
}
ok() { echo "ok   $*"; }
enabled() {
    local list; list=$(occ app:list --enabled)
    for app in "$@"; do
        echo "$list" | grep -qE "^\s+- $app:" || { echo "FAIL $app is not enabled" >&2; exit 1; }
    done
    ok "enabled: $*"
}
# The number in "total" of an OpenRegister listing.
total() { grep -o '"total":[0-9]*' | head -n 1 | cut -d: -f2; }
fail() { echo "FAIL $*" >&2; exit 1; }
