#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Prepares a freshly reset KVK demo for the movie: the support note off, the
# mijn-kvk portal bound to the instance's organisation (until portaliq's
# example site does that itself), the confirmation letter in case
# HR-2026-0412, and Euro-Office warmed up. Prints CASE_ID=... and ORG_ID=...
# for movie.js on stdout; everything else goes to stderr.
#
#   movies/kvk/prep.sh        (./demo movie kvk runs it after the reset)
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../.." && pwd)
base=${MOVIE_BASE:-http://localhost:8750}
api=$base/index.php/apps/openregister/api/objects
sanne='sanne.verhoeven:KVK-demo-2026!'
cd "$repo"

# The id of the first result of an OpenRegister list.
first_id() {
    python3 -c 'import json,sys;r=json.load(sys.stdin)["results"][0];print(r.get("id") or r["@self"]["id"])'
}

DEMO=kvk docker compose exec -T -u www-data nextcloud php occ config:app:set dossiq show_support_note --value=false > /dev/null
portal=$(curl -fs -u admin:admin "$api/portaliq/portal?slug=mijn-kvk" | first_id)
curl -fs -o /dev/null -u admin:admin -H 'OCS-APIRequest: true' -H 'Content-Type: application/json' \
    -X PATCH "$api/portaliq/portal/$portal" -d '{"organisation":"default-organisation"}'
case_id=$(curl -fs -u "$sanne" "$api/dossiq/case?identifier=HR-2026-0412" | first_id)
org_id=$(curl -fs -u "$sanne" "$api/dossiq/kvkCompany?_search=Gouden&_limit=1" | first_id)
echo "case $case_id, organisation $org_id" >&2

# The kvk set attaches a plain confirmation letter to HR-2026-0412; the movie
# shows the designed one (build-letter.py). The set's copy is removed, and
# Sanne uploads the designed letter the normal way (scanned by ClamAV).
files=$(curl -fs -u admin:admin -H 'OCS-APIRequest: true' "$api/dossiq/case/$case_id/files" || true)
for file_id in $(printf '%s' "$files" | python3 -c '
import json, sys
try:
    data = json.load(sys.stdin)
except ValueError:
    sys.exit()
for f in data.get("results", data) if isinstance(data, dict) else data:
    name = " ".join(str(f.get(k, "")) for k in ("name", "title", "path", "filename"))
    if "Bevestiging inschrijving" in name and f.get("id"):
        print(f["id"])
'); do
    curl -fs -o /dev/null -u admin:admin -H 'OCS-APIRequest: true' -X DELETE "$api/dossiq/case/$case_id/files/$file_id" \
        && echo "removed the set's letter $file_id" >&2 || echo "could not remove letter $file_id" >&2
done
# ClamAV needs a minute after the start; until then the upload is refused (503).
code=none
for _ in $(seq 60); do
    code=$(curl -s -o /dev/null -w '%{http_code}' -u "$sanne" -H 'OCS-APIRequest: true' -X POST \
        -F "files[]=@$here/Bevestiging inschrijving Bakkerij De Gouden Korst.docx" "$api/dossiq/case/$case_id/filesMultipart" || true)
    [ "$code" = 200 ] && break
    sleep 5
done
echo "letter upload: $code" >&2

# Euro-Office starts cold after a reset; one opening off camera warms it up.
CASE_ID=$case_id node "$here/warm-office.js" >&2 || echo "office warm-up failed" >&2

echo "CASE_ID=$case_id"
echo "ORG_ID=$org_id"
