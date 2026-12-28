#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Smoke test of a running Northwind setup: ./demo check northwind
# No pipefail: grep -q ends a pipe early, and the check is the grep.
set -eu
# shellcheck source=../../base/smoke-lib.sh
. "$(dirname "$0")/../../base/smoke-lib.sh"
pw='Northwind-demo-2026!'

enabled thematiq user_oidc calendar mail deck contacts
occ config:app:get theming name | grep -qx 'Northwind' || fail "theming name"; ok "theming name"
for user in olivia.brandt tom.achterberg priya.raman; do
    get "$user:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "$user logs in"; ok "$user logs in"
done
get "olivia.brandt:$pw" "$base/index.php/apps/deck/api/v1.0/boards" | grep -q 'Northwind rollout Voorbeeldzaken' \
    || fail "Olivia's Deck board"; ok "Olivia's Deck board"
get "tom.achterberg:$pw" "$base/index.php/apps/deck/api/v1.0/boards" | grep -q 'Northwind rollout Voorbeeldzaken' \
    || fail "the board is shared with Tom"; ok "the board is shared with Tom"
occ user_oidc:provider | grep -q Northwind-account || fail "Northwind-account is the OpenID Connect provider"; ok "Northwind-account is the OpenID Connect provider"
kc=$(published keycloak 8080)
get "" "$kc/realms/northwind/.well-known/openid-configuration" | grep -q '"issuer"' || fail "Keycloak realm northwind"; ok "Keycloak realm northwind"
for page in "" deck.html stage.js ds/preview/screens/boards/MlThread.html ds/preview/screens/theme.js; do
    get "" "$base/stage/$page" >/dev/null || fail "the stage serves /stage/$page"; ok "the stage serves /stage/$page"
done
op=$(published openproject 80)
get "" "$op/health_checks/default" >/dev/null || fail "OpenProject answers on $op"; ok "OpenProject answers on $op"
get "" "$op/login" | grep -q 'openproject-thematiq-early' || fail "the thematiq plugin styles OpenProject's sign-in page"
ok "the thematiq plugin styles OpenProject's sign-in page"
dc exec -T openproject bash -lc 'cd /app && bundle exec rake thematiq:status 2>/dev/null' | grep -q '(conduction-new)' \
    || fail "OpenProject wears the token set conduction-new"; ok "OpenProject wears the token set conduction-new"
dc exec -T openproject bash -lc 'cd /app && bundle exec rails runner "p = Project.find_by!(name: %q(Northwind rollout Voorbeeldzaken)); w = WorkPackage.find(58412); puts(w.project == p ? w.subject : %q(elsewhere))" 2>/dev/null' \
    | grep -qx 'Link Nextcloud project folders on rollout' \
    || fail "OpenProject holds the project Northwind rollout Voorbeeldzaken with #58412"
ok "OpenProject holds the project Northwind rollout Voorbeeldzaken with #58412"
