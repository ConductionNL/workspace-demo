#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Prepares a freshly reset ministry demo for the movie: the apps menu tour
# marked seen for the three actors, the ids of case MVZ-2026-4021 and the Wdto
# Deck board, and Euro-Office warmed up. Prints CASE_ID=..., BOARD_ID=... and,
# when the demo's .env sets another password for the demo users,
# DEMO_PASSWORD=...; everything else goes to stderr.
#
#   movies/ministry/prep.sh   (./demo movie ministry runs it after the reset)
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../.." && pwd)
base=${MOVIE_BASE:-http://localhost:8780}
api=$base/index.php/apps/openregister/api/objects
env=$repo/demos/ministry/.env
cd "$repo"

# The passwords as the demo's .env sets them (demos/ministry/.env.example).
admin_password=$(sed -n 's/^ADMIN_PASSWORD=//p' "$env" 2>/dev/null || true)
admin_password=${admin_password:-admin}
demo_password=$(sed -n 's/^DEMO_PASSWORD=//p' "$env" 2>/dev/null || true)
password=${demo_password:-Voorbeeldzaken-demo-2026!}
wouter="wouter.dijkstra:$password"

occ() { DEMO=ministry docker compose exec -T -u www-data nextcloud php occ "$@"; }

# Euro-Office starts cold after a reset; one opening off camera warms it up,
# alongside the settings below (it is waited for before the movie starts).
warm_office() {
    # A copy of the KVK movie's letter in the administrator's files, removed after.
    dav=$base/remote.php/dav/files/admin/movie-warm-up.docx
    if curl -fs -o /dev/null -u "admin:$admin_password" -T "$repo/movies/kvk/Bevestiging inschrijving Bakkerij De Gouden Korst.docx" "$dav"; then
        file_id=$(curl -fs -u "admin:$admin_password" -X PROPFIND -H 'Depth: 0' \
            --data '<?xml version="1.0"?><d:propfind xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns"><d:prop><oc:fileid/></d:prop></d:propfind>' \
            "$dav" | sed -n 's:.*<oc\:fileid>\([0-9]*\)</oc\:fileid>.*:\1:p' || true)
        FILE_ID=$file_id ADMIN_PASSWORD=$admin_password node "$here/warm-office.js" >&2 || echo "office warm-up failed" >&2
        curl -fs -o /dev/null -u "admin:$admin_password" -X DELETE "$dav" || true
    else
        echo "office warm-up skipped: the upload failed" >&2
    fi
}
warm_office &
warm=$!

# The id of the first result of an OpenRegister list.
first_id() {
    python3 -c 'import json,sys;r=json.load(sys.stdin)["results"][0];print(r.get("id") or r["@self"]["id"])'
}

version=$(occ config:app:get thematiq installed_version 2>/dev/null || true)
for user in wouter.dijkstra daan.mulder hans.koster; do
    [ -n "$version" ] && occ user:setting "$user" thematiq apps_menu_walkthrough_seen_version "$version" > /dev/null 2>&1 || true
    # The launchpad tour (version 3) would cover the first Vandaag.
    occ user:setting "$user" launchpad pref_walkthroughcompletedversion 3 > /dev/null 2>&1 || true
    occ user:setting "$user" decidiq pref_support-dialog-seen 1 > /dev/null 2>&1 || true
    # Decidiq's welcome tour (manifest walkthrough version 1) would cover Besluiten.
    occ user:setting "$user" decidiq pref_walkthroughcompletedversion 1 > /dev/null 2>&1 || true
done

case_id=$(curl -fs -u "$wouter" -H 'OCS-APIRequest: true' "$api/dossiq/case?identifier=MVZ-2026-4021&_limit=1" | first_id || true)
echo "case MVZ-2026-4021: ${case_id:-not found}" >&2
board_id=$(curl -fs -u "$wouter" -H 'OCS-APIRequest: true' "$base/index.php/apps/deck/api/v1.0/boards" \
    | python3 -c 'import json,sys;print(next((b["id"] for b in json.load(sys.stdin) if b.get("title")=="Wet digitale toegang overheid"),""))' || true)
echo "Wdto board: ${board_id:-not found}" >&2

wait "$warm" || true

# The voorbeeldzaken set's Nota is refused while the image is built (no virus
# scanner runs then), so Wouter uploads the set's own file the normal way,
# scanned by ClamAV, from the dossiq commit the demo pins.
nota="Nota hoofdlijnen Wdto v3.docx"
if [ -n "$case_id" ] && ! curl -fs -u "$wouter" -H 'OCS-APIRequest: true' "$api/dossiq/case/$case_id/files" | grep -q "$nota"; then
    ref=$(sed -n 's/^DOSSIQ_REF=//p' "$repo/demos/ministry/apps.env")
    [ -n "$ref" ] || ref=$(sed -n 's/^DOSSIQ_REF=//p' "$repo/base/apps.env")
    copy=$repo/out/movies/ministry-nota.docx
    mkdir -p "$(dirname "$copy")"
    curl -fsL -o "$copy" "https://raw.githubusercontent.com/ConductionNL/dossiq/$ref/lib/Settings/example-sets/voorbeeldzaken/Nota%20hoofdlijnen%20Wdto%20v3.docx" || true
    code=none
    # ClamAV needs a few minutes after the start; until then the upload is refused.
    for _ in $(seq 60); do
        [ -s "$copy" ] || break
        code=$(curl -s -o /dev/null -w '%{http_code}' -u "$wouter" -H 'OCS-APIRequest: true' -X POST \
            -F "files[]=@$copy;filename=$nota" "$api/dossiq/case/$case_id/filesMultipart" || true)
        [ "$code" = 200 ] && break
        sleep 5
    done
    echo "nota upload: $code" >&2
fi

echo "CASE_ID=$case_id"
echo "BOARD_ID=$board_id"
if [ -n "$demo_password" ]; then
    echo "DEMO_PASSWORD=$demo_password"
fi
