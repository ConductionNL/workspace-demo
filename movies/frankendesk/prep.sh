#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Prepares a freshly reset La Frankendesk demo for the movie: the apps menu
# and launchpad tours and decidiq's support dialog marked seen for the three
# actors, the ids of case 2026-0421 and the Hot-desking policy Deck board, and
# Euro-Office warmed up. Prints CASE_ID=..., BOARD_ID=... and, when the demo's
# .env sets another password for the demo users, DEMO_PASSWORD=...; everything
# else goes to stderr.
#
#   movies/frankendesk/prep.sh   (./demo movie frankendesk runs it after the reset)
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../.." && pwd)
base=${MOVIE_BASE:-http://localhost:8700}
api=$base/index.php/apps/openregister/api/objects
env=$repo/demos/frankendesk/.env
cd "$repo"

# The passwords as the demo's .env sets them (demos/frankendesk/README.md).
admin_password=$(sed -n 's/^ADMIN_PASSWORD=//p' "$env" 2>/dev/null || true)
admin_password=${admin_password:-admin}
demo_password=$(sed -n 's/^DEMO_PASSWORD=//p' "$env" 2>/dev/null || true)
password=${demo_password:-Frankendesk-demo-2026!}
ines="ines:$password"

occ() { DEMO=frankendesk docker compose exec -T -u www-data nextcloud php occ "$@"; }
# The id of the first result of an OpenRegister list.
first_id() {
    python3 -c 'import json,sys;r=json.load(sys.stdin)["results"][0];print(r.get("id") or r["@self"]["id"])'
}

version=$(occ config:app:get thematiq installed_version 2>/dev/null || true)
for user in ines matteo lukas; do
    [ -n "$version" ] && occ user:setting "$user" thematiq apps_menu_walkthrough_seen_version "$version" > /dev/null 2>&1 || true
    # The launchpad tour (version 3) would cover the first Today.
    occ user:setting "$user" launchpad pref_walkthroughcompletedversion 3 > /dev/null 2>&1 || true
    occ user:setting "$user" decidiq pref_support-dialog-seen 1 > /dev/null 2>&1 || true
    # Decidiq's welcome tour (manifest walkthrough version 1) would cover its pages.
    occ user:setting "$user" decidiq pref_walkthroughcompletedversion 1 > /dev/null 2>&1 || true
done

case_id=$(curl -fs -u "$ines" -H 'OCS-APIRequest: true' "$api/dossiq/case?identifier=2026-0421&_limit=1" | first_id || true)
echo "case 2026-0421: ${case_id:-not found}" >&2
board_id=$(curl -fs -u "$ines" -H 'OCS-APIRequest: true' "$base/index.php/apps/deck/api/v1.0/boards" \
    | python3 -c 'import json,sys;print(next((b["id"] for b in json.load(sys.stdin) if b.get("title")=="Hot-desking policy"),""))' || true)
echo "Hot-desking policy board: ${board_id:-not found}" >&2

# Euro-Office starts cold after a reset; one opening off camera warms it up,
# with the ministry movie's warm-up on a copy of the KVK movie's letter in the
# administrator's files, removed after.
dav=$base/remote.php/dav/files/admin/movie-warm-up.docx
if curl -fs -o /dev/null -u "admin:$admin_password" -T "$repo/movies/kvk/Bevestiging inschrijving Bakkerij De Gouden Korst.docx" "$dav"; then
    file_id=$(curl -fs -u "admin:$admin_password" -X PROPFIND -H 'Depth: 0' \
        --data '<?xml version="1.0"?><d:propfind xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns"><d:prop><oc:fileid/></d:prop></d:propfind>' \
        "$dav" | sed -n 's:.*<oc\:fileid>\([0-9]*\)</oc\:fileid>.*:\1:p' || true)
    MOVIE_BASE=$base FILE_ID=$file_id ADMIN_PASSWORD=$admin_password node "$repo/movies/ministry/warm-office.js" >&2 || echo "office warm-up failed" >&2
    curl -fs -o /dev/null -u "admin:$admin_password" -X DELETE "$dav" || true
else
    echo "office warm-up skipped: the upload failed" >&2
fi

echo "CASE_ID=$case_id"
echo "BOARD_ID=$board_id"
if [ -n "$demo_password" ]; then
    echo "DEMO_PASSWORD=$demo_password"
fi
