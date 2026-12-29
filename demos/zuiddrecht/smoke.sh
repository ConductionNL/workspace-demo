#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Smoke test of a running Zuiddrecht demo: ./demo check zuiddrecht
# No pipefail: grep -q ends a pipe early, and the check is the grep.
set -eu
# shellcheck source=../../base/smoke-lib.sh
. "$(dirname "$0")/../../base/smoke-lib.sh"
pw='Zuiddrecht-demo-2026!'

enabled thematiq launchpad integration_openproject openregister opencatalogi dossiq pipelinq portaliq calendar mail user_oidc
occ config:app:get thematiq token_set | grep -qx zuiddrecht || fail "token set zuiddrecht"; ok "token set zuiddrecht"
occ config:app:get thematiq menu.pinned | grep -qx '\["mail","calendar","dossiq","pipelinq"\]' || fail "pinned apps"; ok "pinned apps"
launchpad_start
get "" "$base/login" | grep -qi zuiddrecht || fail "login page"; ok "login page"
get "pieter:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "pieter logs in"; ok "pieter logs in"
get "pieter:$pw" "$base/index.php/apps/mail/" >/dev/null || fail "Mail opens"; ok "Mail opens"

occ user_oidc:provider | grep -q Keycloak || fail "Keycloak is the OpenID Connect provider"; ok "Keycloak is the OpenID Connect provider"
kc=$(published keycloak 8080)
get "" "$kc/realms/zuiddrecht/.well-known/openid-configuration" | grep -q '"issuer"' || fail "Keycloak realm zuiddrecht"; ok "Keycloak realm zuiddrecht"
get "" "$base/login" | grep -o 'alternativeLogins" value="[^"]*' | cut -d'"' -f3 | base64 -d | grep -q 'Log in with Keycloak' \
    || fail "login button Log in with Keycloak"; ok "login button Log in with Keycloak"

api=$base/index.php/apps/openregister/api/objects
for path in dossiq/case pipelinq/lead brp/ingeschreven-persoon kvk/maatschappelijke-activiteit kvk/vestiging; do
    n=$(get "pieter:$pw" "$api/$path?_limit=1" | total)
    [ "${n:-0}" -gt 0 ] || { echo "FAIL no objects in $path" >&2; exit 1; }
    ok "$path: $n"
done
occ openregister:example-set:list | grep -q '^zuiddrecht (installed)' || fail "example set zuiddrecht installed"; ok "example set zuiddrecht installed"
get "" "$base/index.php/apps/portaliq/site?portal=zuiddrecht" >/dev/null || fail "zuiddrecht.nl answers"; ok "zuiddrecht.nl answers"
get "" "$base/index.php/apps/portaliq/api/content/site?portal=zuiddrecht" | grep -q '"registerUrl":""' \
    || fail "Mijn Zuiddrecht offers no Account aanmaken"; ok "Mijn Zuiddrecht offers no Account aanmaken"
get "pieter:$pw" "$api/brp/ingeschreven-persoon?burgerservicenummer=999994001" | grep -q '"geslachtsnaam":"Vries"' || fail "BRP 999994001"; ok "BRP 999994001"
get "pieter:$pw" "$api/kvk/maatschappelijke-activiteit?kvkNummer=00001001" | grep -q 'Slagerij Van der Berg' || fail "KVK 00001001"; ok "KVK 00001001"

op=$(dc exec -T nextcloud printenv OPENPROJECT_URL)
dc exec -T nextcloud curl -fs "$op/health_checks/default" >/dev/null || fail "OpenProject at $op"; ok "OpenProject at $op"
get "pieter:$pw" "$base/index.php/apps/launchpad/api/work-packages?scope=mine&limit=4" | grep -q '"state":"ok"' \
    || fail "pieter reads his work packages from OpenProject"; ok "pieter reads his work packages from OpenProject"
workday "pieter:$pw"
