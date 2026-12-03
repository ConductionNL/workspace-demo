#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Smoke test of a running education setup: ./demo check education
# No pipefail: grep -q ends a pipe early, and the check is the grep.
set -eu
# shellcheck source=../../base/smoke-lib.sh
. "$(dirname "$0")/../../base/smoke-lib.sh"
pw='Zuiddrecht-demo-2026!'

enabled thematiq launchpad user_oidc openregister learniq portaliq calendar mail
occ config:app:get thematiq token_set | grep -qx vaartveld || fail "token set vaartveld"; ok "token set vaartveld"
occ config:app:get theming name | grep -qx 'Zuiddrecht College' || fail "theming name"; ok "theming name"
occ config:system:get defaultapp | grep -qx launchpad || fail "launchpad is the start page"; ok "launchpad is the start page"
language=$(dc exec -T nextcloud printenv DEMO_LANGUAGE)
occ config:system:get default_language | grep -qx "$language" || fail "default language $language"; ok "default language $language"

for user in vo-docent-01 vo-leerling-121 vo-administratie-01; do
    get "$user:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "$user logs in"; ok "$user logs in"
done
occ user_oidc:provider | grep -q Schoolaccount || fail "Schoolaccount is the OpenID Connect provider"; ok "Schoolaccount is the OpenID Connect provider"
kc=$(published keycloak 8080)
get "" "$kc/realms/education/.well-known/openid-configuration" | grep -q '"issuer"' || fail "Keycloak realm education"; ok "Keycloak realm education"

api=$base/index.php/apps/openregister/api/objects
cohorts=$(get admin:admin "$api/learniq/cohort?_limit=1" | total)
[ "${cohorts:-0}" -ge 1 ] || fail "classes: $cohorts"; ok "classes: $cohorts"
get "" "$base/index.php/apps/portaliq/site?portal=vaartveld" >/dev/null || fail "Mijn Zuiddrecht answers"; ok "Mijn Zuiddrecht answers"
occ dav:list-subscriptions vo-leerling-121 2>/dev/null | grep -q Lesrooster || fail "Fenna's Lesrooster subscription"; ok "Fenna's Lesrooster subscription"
