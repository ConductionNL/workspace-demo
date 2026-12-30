#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Loads the DAWO demo into a freshly installed Nextcloud, once, for the
# snapshot. DAWO is the workspace commonground.nu offers a municipality; this
# one belongs to the made-up Gemeente Noorderwaard, team Burgerzaken, as the
# boards in design-system screens-src/commonground draw it (LpWorkspace,
# AppMenu, Header, DqCases). Workspace only: no public site, no portal.
# base/snapshot.sh runs it as root in a container of the image's `apps`
# stage, with the demo password as its argument.
#
#   seed.sh <demo password>
set -eu

password=$1
cd /usr/src/nextcloud
occ() { setpriv --reuid=www-data --regid=www-data --init-groups php occ "$@"; }

for app in thematiq calendar mail contacts spreed openregister dossiq launchpad; do
    occ app:enable "$app"
done
occ app:disable firstrunwizard || true
# Launchpad is the start page. The Dashboard app stays enabled because its
# widget-items API feeds Launchpad cards; it is never pinned and stays out of
# the menu (menu.hidden below).
occ app:enable dashboard || true
occ background:cron

occ config:system:set default_language --value=nl
occ config:system:set default_locale --value=nl_NL
occ config:system:set defaultapp --value=launchpad
occ config:system:set skeletondirectory --value=''
occ config:system:set templatedirectory --value=''

# The Common Ground house style. The brand is VNG's (a restricted set), so the
# demo confirms it first, as an administrator does on Thematiq's admin page.
occ config:app:set thematiq restricted_set_confirmations \
    --value="{\"commonground\":{\"uid\":\"admin\",\"at\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}}"
occ thematiq:theme:set commonground --sync-core
occ theming:config name "DAWO"
occ theming:config slogan "Demo-omgeving, alle gegevens zijn verzonnen · powered by Conduction"

# The accounts: team Burgerzaken of Gemeente Noorderwaard, as board
# LpWorkspace lists it. Mohammed el Idrissi is the employee the boards follow.
add_user() { # uid, display name, group...
    uid=$1 name=$2; shift 2
    groups=
    for group in "$@"; do groups="$groups --group $group"; done
    # shellcheck disable=SC2086
    OC_PASS="$password" occ user:add --password-from-env --display-name "$name" $groups "$uid"
    occ user:setting "$uid" settings email "$uid@dawo.demo.example"
    occ user:setting "$uid" core lang nl
    occ user:setting "$uid" core locale nl_NL
}
occ user:setting admin core lang nl
occ user:setting admin core locale nl_NL

occ group:add noorderwaard --display-name "Gemeente Noorderwaard"
occ group:add burgerzaken --display-name "Team Burgerzaken"
add_user mohammed.elidrissi "Mohammed el Idrissi" noorderwaard burgerzaken
add_user lotte.jansen "Lotte Jansen" noorderwaard burgerzaken
add_user pieter.vandam "Pieter van Dam" noorderwaard burgerzaken
add_user fatima.yilmaz "Fatima Yilmaz" noorderwaard burgerzaken
add_user anouk.degroot "Anouk de Groot" noorderwaard burgerzaken

# The top bar of board Header: Start, Bestanden, Mail, Agenda, Zaken.
occ config:app:set thematiq menu.pinned --value='["launchpad","files","mail","calendar","dossiq"]'
occ config:app:set thematiq menu.hidden --value='["dashboard","photos","activity","openregister"]'
occ config:app:set thematiq menu.topBarTitles --value=true
