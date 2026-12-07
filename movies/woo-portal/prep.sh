#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Prepares a freshly reset Woo demo for the movie, off camera and as the
# administrator: provisioning a portal is an instance administrator's job in
# PortalIQ, so the portal "Woo-publicaties Zuiddrecht" is provisioned here
# with its empty home page, put live in the Zuiddrecht house style, and given
# the /publicatie page every portal needs (portaliq
# docs/operations/publication-page.md), with the communications team as its
# administrators. Ilse fills the home page on camera.
# Signs Ilse in once off camera, as a warm-up. Prints PORTAL=<slug> and
# HOME_ID=<page id> for movie.js on stdout;
# everything else goes to stderr.
#
#   movies/woo-portal/prep.sh        (./demo movie woo-portal runs it after the reset)
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../.." && pwd)
base=${MOVIE_BASE:-http://localhost:8790}
api=$base/index.php/apps/openregister/api/objects/portaliq
slug=woo-zuiddrecht
cd "$repo"

occ() { DEMO=woo docker compose exec -T -u www-data nextcloud php occ "$@"; }
call() { curl -fsS -u admin:admin -H 'OCS-APIRequest: true' -H 'Content-Type: application/json' "$@"; }
first_id() { python3 -c 'import json,sys;r=json.load(sys.stdin)["results"];print((r[0].get("id") or r[0]["@self"]["id"]) if r else "")'; }

if [ -z "$(call "$api/portal?slug=$slug" | first_id)" ]; then
    occ portaliq:portal:provision zuiddrecht "$slug" 'Woo-publicaties Zuiddrecht' woo.zuiddrecht.example >&2
fi
portal=$(call "$api/portal?slug=$slug" | first_id)
# PortalIQ's support note and first-visit tour stay off Ilse's screen (the
# seed does this for images made after it).
occ user:setting ilse.brouwer portaliq support-dialog-seen 1
occ user:setting ilse.brouwer portaliq walkthrough_completed_version 999.0.0
# The note reads its own preference, so it is set the way the note writes it,
# as Ilse (portaliq tests/e2e/ci-seed.sh does the same for the admin).
ilse_password=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["actors"]["ilse"]["password"])' "$here/movie.json")
code=$(curl -sS -o /dev/null -w '%{http_code}' -u "ilse.brouwer:$ilse_password" -X PUT \
    -H 'Content-Type: application/json' -H 'OCS-APIRequest: true' --data '{"value":"1"}' \
    "$base/index.php/apps/portaliq/api/preferences/support-dialog-seen" || echo 000)
echo "support note marked seen for Ilse: HTTP $code" >&2
# The communications team administers the portal: it lists the portal for
# them, and its pages are theirs to edit.
call -o /dev/null -X PATCH "$api/portal/$portal" -d '{"status":"published","theme":"zuiddrecht","adminGroups":["zuiddrecht-communicatie"]}'

home=$(call "$api/page?portal=$slug&route=%2F" | first_id)
if [ -z "$(call "$api/page?portal=$slug&route=%2Fpublicatie" | first_id)" ]; then
    call -o /dev/null -X POST "$api/page" -d "{
        \"route\": \"/publicatie\", \"title\": \"Publicatie\", \"portal\": \"$slug\",
        \"status\": \"published\", \"locale\": \"nl\",
        \"body\": {\"type\": \"grid\", \"widgets\": [
            {\"id\": \"publication\", \"slot\": \"body\", \"widgetKey\": \"publicationDetail\",
             \"gridX\": 0, \"gridY\": 0, \"gridWidth\": 12, \"gridHeight\": 6}]}}"
fi
echo "portal $portal, home page $home" >&2

# The first sign-in on a fresh image is slow; one off camera warms it up.
HOME_ID=$home PORTAL=$slug node "$here/warm-login.js" >&2 || echo "warm-up failed" >&2

echo "PORTAL=$slug"
echo "HOME_ID=$home"
