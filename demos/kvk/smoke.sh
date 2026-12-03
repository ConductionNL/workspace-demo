#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Smoke test of a running KVK demo: ./demo check kvk
# No pipefail: grep -q ends a pipe early, and the check is the grep.
set -eu
# shellcheck source=../../base/smoke-lib.sh
. "$(dirname "$0")/../../base/smoke-lib.sh"
pw='KVK-demo-2026!'

enabled thematiq launchpad user_oidc openregister dossiq pipelinq calendar
for app in mail spreed contacts learniq decidiq; do
    if occ app:list --enabled | grep -qE "^\s+- $app:"; then ok "enabled: $app"; else echo "note $app is not enabled (left out at build time)"; fi
done
occ config:app:get thematiq token_set | grep -qx kvk || fail "token set kvk"; ok "token set kvk"
# The language the demo was started in: English unless --lang or DEMO_LANGUAGE says otherwise.
language=$(dc exec -T nextcloud printenv DEMO_LANGUAGE)
occ config:system:get default_language | grep -qx "$language" || fail "default language $language"; ok "default language $language"
occ config:system:get defaultapp | grep -qx launchpad || fail "launchpad is the start page"; ok "launchpad is the start page"
occ config:app:get theming name | grep -qx 'Kamer van Koophandel' || fail "theming name"; ok "theming name"
occ config:app:get thematiq menu.pinned | grep -qx '\["launchpad","dossiq","pipelinq","calendar","mail"\]' || fail "pinned apps"; ok "pinned apps"
get "" "$base/index.php/apps/theming/image/logo" | grep -q '<svg' || fail "KVK logo"; ok "KVK logo"
get "sanne.verhoeven:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "sanne.verhoeven logs in"; ok "sanne.verhoeven logs in"
get "sanne.verhoeven:$pw" "$base/ocs/v2.php/apps/dashboard/api/v2/widget-items?widgets%5B%5D=recommendations&format=json" | grep -q '"ocs"' \
    || fail "widget items for the Launchpad cards"; ok "widget items for the Launchpad cards"

occ user_oidc:provider | grep -q KVK-account || fail "KVK-account is the OpenID Connect provider"; ok "KVK-account is the OpenID Connect provider"
kc=$(published keycloak 8080)
get "" "$kc/realms/kvk/.well-known/openid-configuration" | grep -q '"issuer"' || fail "Keycloak realm kvk"; ok "Keycloak realm kvk"
get "" "$base/login" | grep -o 'alternativeLogins" value="[^"]*' | cut -d'"' -f3 | base64 -d | grep -q 'KVK-account' \
    || fail "login button KVK-account"; ok "login button KVK-account"

api=$base/index.php/apps/openregister/api/objects
types=$(get admin:admin "$api/dossiq/caseType?_limit=1" | total)
shipped=$(dc exec -T nextcloud php -r 'foreach (["bezwaar-beroep", "handelsregister-inschrijving", "handelsregister-mutaties", "handelsregister-kwaliteit"] as $p) { $n = ($n ?? 0) + count(json_decode(file_get_contents("custom_apps/dossiq/lib/Settings/packages/$p/case-type.json"), true)["caseType"]); } echo $n;')
[ "$types" = "$shipped" ] || fail "only the KvK case types: $types"; ok "only the KvK case types: $types"
cases=$(get admin:admin "$api/dossiq/case?_limit=1" | total)
[ "${cases:-0}" -ge 10 ] || fail "cases: $cases"; ok "cases: $cases"
[ "$(get "sanne.verhoeven:$pw" "$api/dossiq/case?_limit=1" | total)" -ge 1 ] || fail "sanne reads cases"; ok "sanne reads cases"
[ "$(get admin:admin "$api/kvk/maatschappelijke-activiteit?kvkNummer=90733105" | total)" = 1 ] || fail "KVK 90733105 Groenwerk"; ok "KVK 90733105 Groenwerk"
[ "$(get admin:admin "$api/brp/ingeschreven-persoon?burgerservicenummer=999997002" | total)" = 1 ] || fail "BRP 999997002 Fenna"; ok "BRP 999997002 Fenna"
# The announcement in the demo's language: Dutch or English.
get "sanne.verhoeven:$pw" "$base/index.php/apps/launchpad/api/announcements" | grep -qE 'Storing Mijn KVK verholpen|Mijn KVK outage resolved' || fail "KVK news"; ok "KVK news"
get "sanne.verhoeven:$pw" -X PROPFIND -H 'Depth: 1' "$base/remote.php/dav/files/sanne.verhoeven/Werkinstructies/" | grep -q 'UBO-opgave%202.3.pdf' \
    || fail "work instructions in Werkinstructies"; ok "work instructions in Werkinstructies"
# Presence of team registratie (boards kvk/LpTeamLead and kvk/LpStart): the
# cast's user statuses as stored, and as Ruud reads them one by one (the user
# status list answers nothing under group-limited enumeration). Printed as
# notes, never a failure: the lines tell why a colleague reads "Offline".
dc exec -T -u www-data nextcloud php -r 'require "lib/base.php";
$q = \OCP\Server::get(\OCP\IDBConnection::class)->getQueryBuilder();
$rows = $q->select("user_id", "status", "status_timestamp", "is_user_defined", "custom_message", "clear_at")->from("user_status")->executeQuery()->fetchAll();
echo "note user_status rows: ", count($rows), " (now ", time(), ")\n";
foreach ($rows as $r) { echo "note user_status ", implode(" | ", array_map("strval", $r)), "\n"; }' \
    || echo "note user_status rows could not be read"
for who in sanne.verhoeven petra.kwakman thomas.akkerman ruud.hofstede; do
    answer=$(curl -s -u "ruud.hofstede:$pw" -H 'OCS-APIRequest: true' -w ' HTTP %{http_code}' \
        "$base/ocs/v2.php/apps/user_status/api/v1/statuses/$who?format=json" || echo "no answer")
    echo "note status of $who as ruud.hofstede: $(printf '%s' "$answer" | tr -d '\n' | cut -c1-400)"
done
workday "sanne.verhoeven:$pw"
