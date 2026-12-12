#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Smoke test of a running La Frankendesk demo: ./demo check frankendesk
# The optional parts are checked when they run.
# No pipefail: grep -q ends a pipe early, and the check is the grep.
set -eu
# shellcheck source=../../base/smoke-lib.sh
. "$(dirname "$0")/../../base/smoke-lib.sh"
pw='Frankendesk-demo-2026!'

enabled thematiq launchpad openregister dossiq decidiq pipelinq portaliq buildiq eurooffice user_oidc calendar contacts deck tasks spreed mail
occ config:app:get thematiq token_set | grep -qx frankendesk || fail "token set frankendesk"; ok "token set frankendesk"
occ config:system:get defaultapp | grep -qx launchpad || fail "launchpad is the start page"; ok "launchpad is the start page"
get "" "$base/login" | grep -q frankendesk || fail "login page"; ok "login page"
get "ines:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "ines logs in"; ok "ines logs in"
for path in dossiq/case pipelinq/lead; do
    n=$(get "ines:$pw" "$base/apps/openregister/api/v1/objects/$path?_limit=1" | total)
    [ "${n:-0}" -gt 0 ] || { echo "FAIL ines reads no $path" >&2; exit 1; }
    ok "ines reads $path: $n"
done
# The movie's project board, which the example set writes into Deck.
get "ines:$pw" "$base/index.php/apps/deck/api/v1.0/boards" | grep -q '"title":"Hot-desking policy"' \
    || fail "ines has the Hot-desking policy board in Deck"; ok "ines has the Hot-desking policy board in Deck"
# Ines's Today: the office's own documents, questions and papers (snapshot/start-page.php).
get "ines:$pw" -o /dev/null "$base/remote.php/dav/files/ines/Hot-desking%20policy%20draft%203.docx" \
    || fail "ines has the hot-desking policy draft in Files"; ok "ines has the hot-desking policy draft in Files"
get "ines:$pw" "$base/apps/openregister/api/v1/objects/pipelinq/ticket?assignee=ines&_limit=50" | grep -q 'Backup location for Stadt Freiburg' \
    || fail "ines has the English customer questions"; ok "ines has the English customer questions"
get "ines:$pw" "$base/apps/openregister/api/v1/objects/decidiq/decision?_limit=50" | grep -q 'Data processing agreement with Stadt Freiburg' \
    || fail "ines has papers for decision"; ok "ines has papers for decision"
# Mijn Lindenmark, the citizen portal.
get "" "$base/index.php/apps/portaliq/site?portal=mijn-lindenmark" | grep -q 'Mijn Lindenmark' \
    || fail "Mijn Lindenmark answers"; ok "Mijn Lindenmark answers"
occ user_oidc:provider | grep -q Keycloak || fail "Keycloak is the OpenID Connect provider"; ok "Keycloak is the OpenID Connect provider"
kc=$(published keycloak 8080)
get "" "$kc/realms/frankendesk/.well-known/openid-configuration" | grep -q '"issuer"' || fail "Keycloak realm frankendesk"; ok "Keycloak realm frankendesk"
get "" "$base/login" | grep -o 'alternativeLogins" value="[^"]*' | cut -d'"' -f3 | base64 -d | grep -q 'Log in with Keycloak' \
    || fail "login button Log in with Keycloak"; ok "login button Log in with Keycloak"

running() { [ -n "$(dc ps -q --status running "$1" 2>/dev/null)" ]; }
if running office; then
    occ eurooffice:documentserver --check >/dev/null || fail "Euro-Office answers Nextcloud"; ok "Euro-Office answers Nextcloud"
fi
if running synapse; then
    login=$(get "" "$(published synapse 8008)/_matrix/client/v3/login")
    echo "$login" | grep -q '"m.login.sso"' && ! echo "$login" | grep -q '"m.login.password"' || fail "chat signs in through Keycloak only"; ok "chat signs in through Keycloak only"
fi
if running docs-frontend; then
    get "" -o /dev/null -w '%{redirect_url}' "$(published docs-frontend 8083)/api/v1.0/authenticate/" \
        | grep -q '/realms/frankendesk/protocol/openid-connect/auth?.*client_id=docs' || fail "Docs signs in through Keycloak"; ok "Docs signs in through Keycloak"
fi
if running openproject; then
    get "" "$(published openproject 8080)/health_checks/default" >/dev/null || fail "OpenProject answers"; ok "OpenProject answers"
fi
if running xwiki; then
    get "" -o /dev/null "$(published xwiki 8080)/xwiki/rest/" || fail "XWiki answers"; ok "XWiki answers"
fi
workday "ines:$pw"
