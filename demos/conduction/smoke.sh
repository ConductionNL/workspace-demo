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

enabled thematiq launchpad openregister pipelinq portaliq
occ config:app:get thematiq token_set | grep -qx conduction-new || fail "token set conduction-new"; ok "token set conduction-new"
occ config:app:get theming name | grep -qx 'Conduction' || fail "theming name"; ok "theming name"
occ config:system:get defaultapp | grep -qx launchpad || fail "launchpad is the start page"; ok "launchpad is the start page"
language=$(dc exec -T nextcloud printenv DEMO_LANGUAGE)
occ config:system:get default_language | grep -qx "$language" || fail "default language $language"; ok "default language $language"

for user in noor fatima.elidrissi bram.koster sanne.devries.nw; do
    get "$user:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "$user logs in"; ok "$user logs in"
done
occ group:list | grep -q conduction-dienstverlening || fail "group Team Dienstverlening"; ok "group Team Dienstverlening"
occ openregister:example-set:list | grep -q '^conduction (installed)' || fail "the conduction set is installed"; ok "the conduction set is installed"
get "" "$base/index.php/apps/portaliq/site?portal=mijn-conduction" >/dev/null || fail "Mijn Conduction answers"; ok "Mijn Conduction answers"
get "" "$base/index.php/apps/portaliq/site?portal=mijn-commonground" >/dev/null || fail "Mijn commonground.nu answers"; ok "Mijn commonground.nu answers"
