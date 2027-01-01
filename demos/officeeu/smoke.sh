#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Smoke test of a running officeeu demo: ./demo check officeeu
# No pipefail: grep -q ends a pipe early, and the check is the grep.
set -eu
# shellcheck source=../../base/smoke-lib.sh
. "$(dirname "$0")/../../base/smoke-lib.sh"
pw='OfficeEU-demo-2026!'

enabled thematiq eurooffice launchpad mail openregister pipelinq
occ config:app:get thematiq token_set | grep -qx officeeu || fail "token set officeeu"; ok "token set officeeu"
occ config:app:get theming name | grep -qx 'Office EU' || fail "theming name"; ok "theming name"
launchpad_start
occ config:app:get thematiq menu.pinned | grep -qx '\["launchpad","files","office","mail","pipelinq"\]' || fail "pinned apps"; ok "pinned apps"
occ config:app:get thematiq menu.topBarTitles | grep -qx true || fail "pin names"; ok "pin names"
for user in anouk.peeters joris.peeters youssef.achahbar lena.bakker sanne.devries milan.kovac eva.horvath; do
    get "$user:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "$user logs in"; ok "$user logs in"
done
for group in peeters lindt klantsucces financien; do
    occ group:list | grep -q "$group" || fail "group $group"; ok "group $group"
done
get "youssef.achahbar:$pw" -X PROPFIND -H 'Depth: 1' "$base/remote.php/dav/files/youssef.achahbar/Architectenbureau%20Lindt/" \
    | grep -q 'Migratieplan%20Lindt.docx' || fail "the project folder Architectenbureau Lindt"; ok "the project folder Architectenbureau Lindt"
get "lena.bakker:$pw" -X PROPFIND -H 'Depth: 1' "$base/remote.php/dav/files/lena.bakker/" \
    | grep -q 'Architectenbureau%20Lindt' || fail "Lena sees the shared project folder"; ok "Lena sees the shared project folder"
# The document server answers a minute or two after its container starts; a fresh CI runner checks before that.
office_ok=no
for _ in $(seq 1 36); do
    if occ eurooffice:documentserver --check >/dev/null 2>&1; then office_ok=yes; break; fi
    sleep 5
done
[ "$office_ok" = yes ] || fail "Euro-Office answers Nextcloud"; ok "Euro-Office answers Nextcloud"
get "joris.peeters:$pw" -X PROPFIND -H 'Depth: 1' "$base/remote.php/dav/files/joris.peeters/" \
    | grep -q 'Familie' || fail "Joris sees Anouk's family folder"; ok "Joris sees Anouk's family folder"
get "anouk.peeters:$pw" -X PROPFIND -H 'Depth: 1' "$base/remote.php/dav/files/anouk.peeters/Administratie/" \
    | grep -q 'Offerte%20Bakkerij%20Mol.docx' || fail "Anouk's own files"; ok "Anouk's own files"
get "milan.kovac:$pw" -X PROPFIND -H 'Depth: 1' "$base/remote.php/dav/files/milan.kovac/" \
    | grep -q 'Projecten' || fail "the office's project folders reach Milan"; ok "the office's project folders reach Milan"
get "anouk.peeters:$pw" -H 'OCS-APIRequest: true' "$base/ocs/v2.php/apps/files_sharing/api/v1/sharees?search=lena&itemType=file" \
    | grep -q 'lena.bakker' && fail "customers do not find each other"; ok "customers do not find each other"
for user in youssef.achahbar lena.bakker sanne.devries; do
    occ group:list | sed -n '/^  - sales:/,/^  - [^ ]/p' | grep -q "    - $user" || fail "$user is in the sales group"; ok "$user is in the sales group"
done
get "lena.bakker:$pw" "$base/apps/openregister/api/objects/pipelinq/lead" \
    | grep -q 'Nieuw kantoorpand Garage Van Rijn' || fail "Lena sees the Lindt leads in Pipelinq"; ok "Lena sees the Lindt leads in Pipelinq"
