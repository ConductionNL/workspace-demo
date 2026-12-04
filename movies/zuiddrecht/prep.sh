#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Prepares a freshly reset Zuiddrecht demo for the movie: the support note
# off, the apps menu tour marked seen for the three actors, a check that Lars
# reads the College-besluit case type, and Euro-Office warmed up. The case
# itself is made live in the movie, so there is no case id to print. Prints
# DEMO_PASSWORD=... when the demo's .env sets another password for the demo
# users; everything else goes to stderr.
#
#   movies/zuiddrecht/prep.sh   (./demo movie zuiddrecht runs it after the reset;
#                                movies/baarn/prep.sh runs it too)
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../.." && pwd)
base=${MOVIE_BASE:-http://localhost:8080}
api=$base/index.php/apps/openregister/api/objects
env=$repo/demos/zuiddrecht/.env
cd "$repo"

# The passwords as the demo's .env sets them (demos/zuiddrecht/.env.example).
admin_password=$(sed -n 's/^ADMIN_PASSWORD=//p' "$env" 2>/dev/null || true)
admin_password=${admin_password:-admin}
demo_password=$(sed -n 's/^DEMO_PASSWORD=//p' "$env" 2>/dev/null || true)
password=${demo_password:-Zuiddrecht-demo-2026!}

occ() { DEMO=zuiddrecht docker compose exec -T -u www-data nextcloud php occ "$@"; }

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


occ config:app:set dossiq show_support_note --value=false > /dev/null
version=$(occ config:app:get thematiq installed_version 2>/dev/null || true)
for user in lars.dekoning marleen.postma karin.verbeek; do
    [ -n "$version" ] && occ user:setting "$user" thematiq apps_menu_walkthrough_seen_version "$version" > /dev/null 2>&1 || true
    # The launchpad tour (version 3) would cover the first Vandaag.
    occ user:setting "$user" launchpad pref_walkthroughcompletedversion 3 > /dev/null 2>&1 || true
done

if curl -fs -u "lars.dekoning:$password" -H 'OCS-APIRequest: true' "$api/dossiq/caseType?_search=College-besluit&_limit=5" | grep -q 'College-besluit'; then
    echo "Lars reads the College-besluit case type" >&2
else
    echo "warning: Lars reads no College-besluit case type (besluitvorming package?)" >&2
fi

wait "$warm" || true

if [ -n "$demo_password" ]; then
    echo "DEMO_PASSWORD=$demo_password"
fi
