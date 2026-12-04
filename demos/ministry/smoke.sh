#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Smoke test of a running ministry setup: ./demo check ministry
# No pipefail: grep -q ends a pipe early, and the check is the grep.
set -eu
# shellcheck source=../../base/smoke-lib.sh
. "$(dirname "$0")/../../base/smoke-lib.sh"
pw='Voorbeeldzaken-demo-2026!'

enabled thematiq launchpad user_oidc openregister dossiq decidiq pipelinq portaliq eurooffice calendar mail deck tasks
occ config:app:get thematiq token_set | grep -qx rijkshuisstijl || fail "token set rijkshuisstijl"; ok "token set rijkshuisstijl"
occ config:app:get theming name | grep -qx 'Ministerie van Voorbeeldzaken' || fail "theming name"; ok "theming name"
occ config:app:get thematiq login_copy | grep -q '"brand_name"' || fail "login copy of the ministry"; ok "login copy of the ministry"
occ config:app:get thematiq menu.pinned | grep -qx '\["launchpad","dossiq","pipelinq","calendar","mail"\]' || fail "pinned apps"; ok "pinned apps"
occ config:system:get defaultapp | grep -qx launchpad || fail "launchpad is the start page"; ok "launchpad is the start page"
language=$(dc exec -T nextcloud printenv DEMO_LANGUAGE)
occ config:system:get default_language | grep -qx "$language" || fail "default language $language"; ok "default language $language"

for user in femke.dewit wouter.dijkstra hans.koster; do
    get "$user:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "$user logs in"; ok "$user logs in"
done
occ user_oidc:provider | grep -q Rijksaccount || fail "Rijksaccount is the OpenID Connect provider"; ok "Rijksaccount is the OpenID Connect provider"
kc=$(published keycloak 8080)
get "" "$kc/realms/ministry/.well-known/openid-configuration" | grep -q '"issuer"' || fail "Keycloak realm ministry"; ok "Keycloak realm ministry"

api=$base/index.php/apps/openregister/api/objects
cases=$(get admin:admin "$api/dossiq/case?_limit=1" | total)
[ "${cases:-0}" -ge 14 ] || fail "cases: $cases"; ok "cases: $cases"
[ "$(get "femke.dewit:$pw" "$api/dossiq/case?_limit=1" | total)" -ge 1 ] || fail "femke reads cases"; ok "femke reads cases"
[ "$(get "femke.dewit:$pw" "$api/pipelinq/client?_limit=1" | total)" -ge 1 ] || fail "femke reads relations"; ok "femke reads relations"
get "" "$base/index.php/apps/portaliq/site?portal=mijnoverheid-voorbeeld" >/dev/null || fail "MijnOverheid (voorbeeld) answers"; ok "MijnOverheid (voorbeeld) answers"
# The movie's project board, which the example set writes into Deck.
get "wouter.dijkstra:$pw" "$base/index.php/apps/deck/api/v1.0/boards" | grep -q '"title":"Wet digitale toegang overheid"' \
    || fail "wouter has the Wdto board in Deck"; ok "wouter has the Wdto board in Deck"
