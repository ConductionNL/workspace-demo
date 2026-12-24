#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Smoke test of a running conduction setup: ./demo check conduction
# No pipefail: grep -q ends a pipe early, and the check is the grep.
set -eu
# shellcheck source=../../base/smoke-lib.sh
. "$(dirname "$0")/../../base/smoke-lib.sh"
pw='Conduction-demo-2026!'

enabled thematiq launchpad openregister pipelinq portaliq stackiq
enabled spreed notes tables deck calendar contacts mail tasks
occ config:app:get thematiq token_set | grep -qx conduction-new || fail "token set conduction-new"; ok "token set conduction-new"
occ config:app:get theming name | grep -qx 'Conduction' || fail "theming name"; ok "theming name"
occ config:app:get thematiq search_placeholders | grep -q '"Zoeken"' || fail "search field reads Zoeken"; ok "search field reads Zoeken"
launchpad_start
language=$(dc exec -T nextcloud printenv DEMO_LANGUAGE)
occ config:system:get default_language | grep -qx "$language" || fail "default language $language"; ok "default language $language"

for user in noor fatima.elidrissi bram.koster sanne.devries.nw; do
    get "$user:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "$user logs in"; ok "$user logs in"
done
occ group:list | grep -q conduction-dienstverlening || fail "group Team Dienstverlening"; ok "group Team Dienstverlening"
occ openregister:example-set:list | grep -q '^conduction (installed)' || fail "the conduction set is installed"; ok "the conduction set is installed"
get "" "$base/index.php/apps/portaliq/site?portal=mijn-conduction" >/dev/null || fail "Mijn Conduction answers"; ok "Mijn Conduction answers"
get "" "$base/index.php/apps/portaliq/site?portal=mijn-commonground" >/dev/null || fail "Mijn commonground.nu answers"; ok "Mijn commonground.nu answers"

# Noor's day: her appointments and her to-dos, both read over CalDAV.
[ "$(events_today "noor:$pw")" -ge 5 ] || fail "noor has her appointments of the day"; ok "noor has her appointments of the day"
get "noor:$pw" -X REPORT -H 'Depth: 1' -H 'Content-Type: application/xml' \
    --data '<?xml version="1.0"?><c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><c:calendar-data/></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VTODO"/></c:comp-filter></c:filter></c:calendar-query>' \
    "$base/remote.php/dav/calendars/noor/taken/" | grep -q 'Draaiboek upgrade Zuiddrecht aanpassen' || fail "noor has her to-dos"; ok "noor has her to-dos"

# The content thematiq's core-apps check opens: Noor's Talk conversation and note.
get "noor:$pw" -H 'Accept: application/json' "$base/ocs/v2.php/apps/spreed/api/v4/room" | grep -q '"core-apps check"' || fail "noor has the Talk conversation core-apps check"; ok "noor has the Talk conversation core-apps check"
get "noor:$pw" "$base/index.php/apps/notes/api/v1/notes" | grep -q '"core-apps check"' || fail "noor has the note core-apps check"; ok "noor has the note core-apps check"
