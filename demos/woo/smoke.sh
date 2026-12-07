#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Smoke test of a running Woo demo: ./demo check woo
# No pipefail: grep -q ends a pipe early, and the check is the grep.
set -eu
# shellcheck source=../../base/smoke-lib.sh
. "$(dirname "$0")/../../base/smoke-lib.sh"
pw='Zuiddrecht-demo-2026!'

enabled thematiq launchpad openregister opencatalogi dossiq pipelinq portaliq calendar mail dashboard user_oidc
occ config:app:get thematiq token_set | grep -qx zuiddrecht || fail "token set zuiddrecht"; ok "token set zuiddrecht"
occ config:system:get defaultapp | grep -qx launchpad || fail "launchpad is the start page"; ok "launchpad is the start page"
get "" "$base/login" | grep -qi zuiddrecht || fail "login page"; ok "login page"
get "ilse.brouwer:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "ilse.brouwer logs in"; ok "ilse.brouwer logs in"

occ user_oidc:provider | grep -q Keycloak || fail "Keycloak is the OpenID Connect provider"; ok "Keycloak is the OpenID Connect provider"
kc=$(published keycloak 8080)
get "" "$kc/realms/zuiddrecht/.well-known/openid-configuration" | grep -q '"issuer"' || fail "Keycloak realm zuiddrecht"; ok "Keycloak realm zuiddrecht"

occ openregister:example-set:list | grep -q '^zuiddrecht (installed)' || fail "example set zuiddrecht installed"; ok "example set zuiddrecht installed"
# The Woo publications, as a visitor of the portal reads them.
get "" "$base/index.php/apps/opencatalogi/api/federation/publications?_limit=3" | grep -q '"title"' \
    || fail "public Woo publications"; ok "public Woo publications"
occ config:app:get portaliq editor_groups | grep -q zuiddrecht-communicatie || fail "communications team edits portal pages"; ok "communications team edits portal pages"
get "ilse.brouwer:$pw" "$base/index.php/apps/portaliq/" >/dev/null || fail "PortalIQ opens for ilse.brouwer"; ok "PortalIQ opens for ilse.brouwer"
