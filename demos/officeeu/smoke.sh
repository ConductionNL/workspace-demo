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

enabled thematiq eurooffice
occ config:app:get thematiq token_set | grep -qx officeeu || fail "token set officeeu"; ok "token set officeeu"
occ config:app:get theming name | grep -qx 'Office EU' || fail "theming name"; ok "theming name"
occ config:system:get defaultapp | grep -qx files || fail "Files is the start app"; ok "Files is the start app"
for user in youssef.achahbar lena.bakker sanne.devries milan.kovac eva.horvath; do
    get "$user:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "$user logs in"; ok "$user logs in"
done
occ group:list | grep -q klantsucces || fail "Team klantsucces"; ok "Team klantsucces"
get "youssef.achahbar:$pw" -X PROPFIND -H 'Depth: 1' "$base/remote.php/dav/files/youssef.achahbar/Architectenbureau%20Lindt/" \
    | grep -q 'Migratieplan%20Lindt.docx' || fail "the project folder Architectenbureau Lindt"; ok "the project folder Architectenbureau Lindt"
get "lena.bakker:$pw" -X PROPFIND -H 'Depth: 1' "$base/remote.php/dav/files/lena.bakker/" \
    | grep -q 'Architectenbureau%20Lindt' || fail "Lena sees the shared project folder"; ok "Lena sees the shared project folder"
occ eurooffice:documentserver --check >/dev/null || fail "Euro-Office answers Nextcloud"; ok "Euro-Office answers Nextcloud"
