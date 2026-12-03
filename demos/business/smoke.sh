#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Smoke test of a running business setup: ./demo check business
# No pipefail: grep -q ends a pipe early, and the check is the grep.
set -eu
# shellcheck source=../../base/smoke-lib.sh
. "$(dirname "$0")/../../base/smoke-lib.sh"
pw='Zuidwaard-demo-2026!'

enabled thematiq launchpad user_oidc openregister pipelinq shillinq humaniq planninq portaliq calendar mail
occ config:app:get thematiq token_set | grep -qx zuidwaard || fail "token set zuidwaard"; ok "token set zuidwaard"
occ config:app:get theming name | grep -qx 'Zuidwaard Installatietechniek' || fail "theming name"; ok "theming name"
occ config:system:get defaultapp | grep -qx launchpad || fail "launchpad is the start page"; ok "launchpad is the start page"
language=$(dc exec -T nextcloud printenv DEMO_LANGUAGE)
occ config:system:get default_language | grep -qx "$language" || fail "default language $language"; ok "default language $language"

for user in marloes.verbrugge ilse.dewit youssef.haddaoui femke.stam; do
    get "$user:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "$user logs in"; ok "$user logs in"
done
occ user:setting ilse.dewit thematiq menu.pinned | grep -q planninq || fail "Ilse's tabs"; ok "Ilse's tabs"
occ user_oidc:provider | grep -q Zuidwaard-account || fail "Zuidwaard-account is the OpenID Connect provider"; ok "Zuidwaard-account is the OpenID Connect provider"
kc=$(published keycloak 8080)
get "" "$kc/realms/business/.well-known/openid-configuration" | grep -q '"issuer"' || fail "Keycloak realm business"; ok "Keycloak realm business"

occ openregister:example-set:list | grep -q '^zuidwaard (installed)' || fail "the zuidwaard set is installed"; ok "the zuidwaard set is installed"
get "" "$base/index.php/apps/portaliq/site?portal=mijn-zuidwaard" >/dev/null || fail "Mijn Zuidwaard answers"; ok "Mijn Zuidwaard answers"
