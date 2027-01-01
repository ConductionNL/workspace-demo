#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Smoke test of a running proxy demo: ./demo check proxy
# No pipefail: grep -q ends a pipe early, and the check is the grep.
set -eu
# shellcheck source=../../base/smoke-lib.sh
. "$(dirname "$0")/../../base/smoke-lib.sh"
pw='Proxy-demo-2026!'

enabled thematiq launchpad mail openregister dossiq
occ config:app:get thematiq token_set | grep -qx proxyservices || fail "token set proxyservices"; ok "token set proxyservices"
occ config:app:get theming name | grep -qx 'Proxy' || fail "theming name"; ok "theming name"
occ config:app:get theming slogan | grep -q 'powered by Conduction' || fail "powered by Conduction"; ok "powered by Conduction"
launchpad_start
occ config:app:get thematiq menu.pinned | grep -qx '\["launchpad","dossiq","files","calendar","mail"\]' || fail "pinned apps"; ok "pinned apps"
for user in sander.vos mirthe.deboer daan.vermeer; do
    get "$user:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "$user logs in"; ok "$user logs in"
done
for group in servicedesk engineers; do
    occ group:list | grep -q "$group" || fail "group $group"; ok "group $group"
done
# A workspace only: no portal and no public site.
for app in portaliq opencatalogi; do
    occ app:list --enabled --output=json | grep -q "\"$app\"" && fail "$app is off"; ok "$app is off"
done
