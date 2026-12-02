#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Smoke test of a running La Frankendesk demo: ./demo check frankendesk
# The optional parts are checked when they run.
set -euo pipefail
# shellcheck source=../../base/smoke-lib.sh
. "$(dirname "$0")/../../base/smoke-lib.sh"
pw='Frankendesk-demo-2026!'

enabled thematiq launchpad openregister dossiq pipelinq eurooffice user_oidc calendar contacts deck spreed
occ config:app:get thematiq token_set | grep -qx frankendesk && ok "token set frankendesk"
occ config:system:get defaultapp | grep -qx launchpad && ok "launchpad is the start page"
get "" "$base/login" | grep -q frankendesk && ok "login page"
get "ines:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null && ok "ines logs in"
for path in dossiq/case pipelinq/lead; do
    n=$(get "ines:$pw" "$base/apps/openregister/api/v1/objects/$path?_limit=1" | total)
    [ "${n:-0}" -gt 0 ] || { echo "FAIL ines reads no $path" >&2; exit 1; }
    ok "ines reads $path: $n"
done
occ user_oidc:provider | grep -q Keycloak && ok "Keycloak is the OpenID Connect provider"
kc=$(published keycloak 8080)
get "" "$kc/realms/frankendesk/.well-known/openid-configuration" | grep -q '"issuer"' && ok "Keycloak realm frankendesk"
get "" "$base/login" | grep -o 'alternativeLogins" value="[^"]*' | cut -d'"' -f3 | base64 -d | grep -q 'Log in with Keycloak' \
    && ok "login button Log in with Keycloak"

running() { [ -n "$(dc ps -q --status running "$1" 2>/dev/null)" ]; }
if running office; then
    occ eurooffice:documentserver --check >/dev/null && ok "Euro-Office answers Nextcloud"
fi
if running synapse; then
    login=$(get "" "$(published synapse 8008)/_matrix/client/v3/login")
    echo "$login" | grep -q '"m.login.sso"' && ! echo "$login" | grep -q '"m.login.password"' && ok "chat signs in through Keycloak only"
fi
if running docs-frontend; then
    get "" -o /dev/null -w '%{redirect_url}' "$(published docs-frontend 8083)/api/v1.0/authenticate/" \
        | grep -q '/realms/frankendesk/protocol/openid-connect/auth?.*client_id=docs' && ok "Docs signs in through Keycloak"
fi
if running openproject; then
    get "" "$(published openproject 8080)/health_checks/default" >/dev/null && ok "OpenProject answers"
fi
if running xwiki; then
    get "" -o /dev/null "$(published xwiki 8080)/xwiki/rest/" && ok "XWiki answers"
fi
