#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Smoke test of a running dawo demo: ./demo check dawo
# No pipefail: grep -q ends a pipe early, and the check is the grep.
set -eu
# shellcheck source=../../base/smoke-lib.sh
. "$(dirname "$0")/../../base/smoke-lib.sh"
pw='DAWO-demo-2026!'

enabled thematiq eurooffice launchpad mail calendar spreed openregister dossiq
occ config:app:get thematiq token_set | grep -qx commonground || fail "token set commonground"; ok "token set commonground"
occ config:app:get theming name | grep -qx 'DAWO' || fail "theming name"; ok "theming name"
launchpad_start
occ config:app:get thematiq menu.pinned | grep -qx '\["launchpad","files","mail","calendar","dossiq"\]' || fail "pinned apps"; ok "pinned apps"
for user in mohammed.elidrissi lotte.jansen pieter.vandam fatima.yilmaz anouk.degroot; do
    get "$user:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "$user logs in"; ok "$user logs in"
done
for group in noorderwaard burgerzaken; do
    occ group:list | grep -q "$group" || fail "group $group"; ok "group $group"
done
# Workspace only: no portal app.
occ app:list --enabled | grep -q 'portaliq' && fail "no portal in the workspace"; ok "no portal in the workspace"
# The day of board LpWorkspace: Mohammed's unread mail and calendar, his files
# and the counter roster Lotte shares with him.
workday "mohammed.elidrissi:$pw"
get "mohammed.elidrissi:$pw" -X PROPFIND -H 'Depth: 1' "$base/remote.php/dav/files/mohammed.elidrissi/" \
    | grep -q 'Baliebezetting%20Q1.xlsx' || fail "roster shared by Lotte"; ok "roster shared by Lotte"
get "mohammed.elidrissi:$pw" -X PROPFIND -H 'Depth: 1' "$base/remote.php/dav/files/mohammed.elidrissi/Kennisbank/" \
    | grep -q 'Werkinstructie%20verhuizing.pdf' || fail "Mohammed's own files"; ok "Mohammed's own files"
get "fatima.yilmaz:$pw" -X PROPFIND -H 'Depth: 1' "$base/remote.php/dav/files/fatima.yilmaz/" \
    | grep -q 'Team%20Burgerzaken' || fail "team folder for the team"; ok "team folder for the team"
# The cases of board DqCases, once dossiq has dossiq:demo:seed --file (dossiq#11005).
if occ dossiq:demo:seed --help | grep -q -- '--file'; then
    occ dossiq:demo:seed --verify-only | grep -Eq 'open cases *= *[1-9]' || fail "cases of team Burgerzaken"; ok "cases of team Burgerzaken"
fi
