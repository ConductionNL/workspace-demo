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

enabled thematiq launchpad integration_openproject openregister opencatalogi dossiq pipelinq calendar mail user_oidc
occ config:app:get thematiq token_set | grep -qx zuiddrecht || fail "token set zuiddrecht"; ok "token set zuiddrecht"
occ config:app:get thematiq menu.pinned | grep -qx '\["mail","calendar","dossiq","pipelinq"\]' || fail "pinned apps"; ok "pinned apps"
launchpad_start
get "" "$base/login" | grep -qi zuiddrecht || fail "login page"; ok "login page"
get "pieter:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "pieter logs in"; ok "pieter logs in"
get "pieter:$pw" "$base/index.php/apps/mail/" >/dev/null || fail "Mail opens"; ok "Mail opens"

enabled richdocuments
occ config:app:get richdocuments wopi_url | grep -qx 'http://collabora:9980' || fail "richdocuments points at Collabora"; ok "richdocuments points at Collabora"
co=$(published collabora 9980)
get "" "$co/hosting/discovery" | grep -q 'urlsrc' || fail "Collabora discovery"; ok "Collabora discovery"
# Nextcloud keeps Collabora's discovery in its cache; fetch it again from
# inside the network (the first fetch can have happened before Collabora was
# up) and say what Nextcloud itself gets back, so a failure explains itself.
dc exec -T nextcloud sh -c 'curl -s -m 10 -o /dev/null -w "discovery from Nextcloud: HTTP %{http_code}, %{size_download} bytes\n" http://collabora:9980/hosting/discovery' >&2 || echo "discovery from Nextcloud: not reachable" >&2
occ richdocuments:activate-config 2>&1 | cut -c1-300 >&2 || echo "activate-config failed" >&2
# pieter opens a new .odt: Nextcloud makes the document, hands out an editor
# link, and the editor page carries Collabora's editor address and a WOPI token.
ocs=$base/ocs/v2.php/apps/richdocuments/api/v1
doc=smoke-$(date +%s).odt
id=$(get "pieter:$pw" -X POST "$ocs/file" -d mimeType=application/vnd.oasis.opendocument.text -d "fileName=$doc" \
    | grep -o '"id":[0-9]*' | head -n 1 | cut -d: -f2)
[ -n "$id" ] || fail "pieter creates a document"; ok "pieter creates a document ($id)"
link=$(get "pieter:$pw" -X POST "$ocs/document?format=json" -d "fileId=$id" | grep -o '"url":"[^"]*' | cut -d'"' -f4 | sed 's#\\/#/#g')
[ -n "$link" ] || fail "editor link"
page=$(get "" "$link") || {
    # Say why the editor page was refused, so a failing run explains itself.
    curl -s -o /dev/null -w 'editor page answered HTTP %{http_code}\n' "$link" >&2 || true
    curl -s -D - -o /dev/null "$link" 2>&1 | head -n 12 >&2 || true
    dc exec -T nextcloud sh -c 'f=$(php occ config:system:get logfile 2>/dev/null); [ -n "$f" ] || f=$(php occ config:system:get datadirectory)/nextcloud.log; tail -n 5 "$f"' 2>&1 | cut -c1-900 >&2 || true
    occ config:list richdocuments 2>&1 | cut -c1-700 >&2 || true
    fail "the editor page opens"
}
# Nextcloud hands the editor its settings as initial state: base64 JSON in
# hidden inputs named initial-state-richdocuments-*. Decode them and look for
# Collabora's editor address (the published one, or richdocuments' own public
# URL, which can differ) and the WOPI token; say what the page held otherwise.
pub=$(occ config:app:get richdocuments public_wopi_url 2>/dev/null || true)
state=$(echo "$page" | grep -o 'id="initial-state-richdocuments-[^"]*" value="[^"]*"' | sed 's/.*value="//; s/"$//' \
    | while read -r v; do echo "$v" | base64 -d 2>/dev/null; echo; done)
{ echo "$page$state" | grep -q "${co#http://}" || { [ -n "$pub" ] && echo "$page$state" | grep -q "${pub#http://}"; }; } \
    && echo "$page$state" | grep -qi token \
    || { echo "editor page: ${#page} bytes; published ${co#http://}; public_wopi_url '${pub}'" >&2
         echo "$page" | grep -o 'id="initial-state-richdocuments-[^"]*"' | head -n 8 >&2 || true
         echo "$state" | cut -c1-300 | head -n 6 >&2
         fail "the document opens in Collabora"; }
ok "the document opens in Collabora"
get "pieter:$pw" -X DELETE "$base/remote.php/dav/files/pieter/$doc" >/dev/null || true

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
get "pieter:$pw" "$api/brp/ingeschreven-persoon?burgerservicenummer=999994001" | grep -q '"geslachtsnaam":"Vries"' || fail "BRP 999994001"; ok "BRP 999994001"
get "pieter:$pw" "$api/kvk/maatschappelijke-activiteit?kvkNummer=00001001" | grep -q 'Slagerij Van der Berg' || fail "KVK 00001001"; ok "KVK 00001001"

op=$(dc exec -T nextcloud printenv OPENPROJECT_URL)
dc exec -T nextcloud curl -fs "$op/health_checks/default" >/dev/null || fail "OpenProject at $op"; ok "OpenProject at $op"
get "pieter:$pw" "$base/index.php/apps/launchpad/api/work-packages?scope=mine&limit=4" | grep -q '"state":"ok"' \
    || fail "pieter reads his work packages from OpenProject"; ok "pieter reads his work packages from OpenProject"
workday "pieter:$pw"
