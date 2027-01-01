#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Smoke test of a running vng demo: ./demo check vng
# No pipefail: grep -q ends a pipe early, and the check is the grep.
set -eu
# shellcheck source=../../base/smoke-lib.sh
. "$(dirname "$0")/../../base/smoke-lib.sh"
pw='VNG-demo-2026!'

enabled thematiq launchpad openregister dossiq pipelinq opencatalogi spreed calendar mail contacts
occ config:app:get thematiq token_set | grep -qx vng || fail "token set vng"; ok "token set vng"
occ config:app:get theming name | grep -qx 'VNG' || fail "theming name"; ok "theming name"
occ config:app:get theming slogan | grep -q 'powered by Conduction' || fail "the mark is powered by Conduction"; ok "the mark is powered by Conduction"
launchpad_start
occ config:app:get thematiq menu.pinned | grep -qx '\["launchpad","files","dossiq","calendar","spreed"\]' || fail "pinned apps"; ok "pinned apps"
# A workspace only: no portal app, no public site.
if occ app:list --enabled | grep -q -- '- portaliq:'; then fail "no portal in the vng workspace"; fi
ok "no portal in the vng workspace"
for user in sanne.willems marijke.bosman daan.kuipers fleur.jansen; do
    get "$user:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "$user logs in"; ok "$user logs in"
done
for group in informatiecentrum fysiek-domein juridische-zaken; do
    occ group:list | grep -q "$group" || fail "group $group"; ok "group $group"
done
get "sanne.willems:$pw" -X PROPFIND -H 'Depth: 1' "$base/remote.php/dav/files/sanne.willems/Ledenbrieven/" \
    | grep -q 'Lbr.%2026-072' || fail "Sanne's draft member letter"; ok "Sanne's draft member letter"
get "fleur.jansen:$pw" -X PROPFIND -H 'Depth: 1' "$base/remote.php/dav/files/fleur.jansen/" \
    | grep -q 'Ledenbrieven' || fail "Juridische Zaken sees the member letters"; ok "Juridische Zaken sees the member letters"
[ "$(events_today "sanne.willems:$pw")" -ge 3 ] || fail "sanne.willems has her appointments of the day"; ok "sanne.willems has her appointments of the day"
# The vng example set: the case type of the Informatiecentrum, the board's case
# Z-2026-04817 and the accounts of the set.
api=$base/index.php/apps/openregister/api/objects
get "sanne.willems:$pw" "$api/dossiq/caseType?identifier=vraag-informatiecentrum" | grep -q 'Vraag Informatiecentrum' || fail "case type Vraag Informatiecentrum"; ok "case type Vraag Informatiecentrum"
[ "$(get "sanne.willems:$pw" "$api/dossiq/case?identifier=Z-2026-04817" | total)" = 1 ] || fail "case Z-2026-04817"; ok "case Z-2026-04817"
[ "$(get "sanne.willems:$pw" "$api/dossiq/case?_limit=1" | total)" -ge 6 ] || fail "the six questions of board LpToday as cases"; ok "the six questions of board LpToday as cases"
for user in marijke.deboer tom.jansen; do
    get "$user:$pw" "$base/ocs/v2.php/cloud/user" >/dev/null || fail "$user logs in"; ok "$user logs in"
done
occ group:list | grep -q "vng-informatiecentrum" || fail "group vng-informatiecentrum"; ok "group vng-informatiecentrum"
