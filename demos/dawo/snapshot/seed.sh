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

for app in thematiq eurooffice calendar mail contacts spreed openregister dossiq launchpad; do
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

# The files of board LpWorkspace (Recente bestanden), uploaded over WebDAV on
# a web server that lives for this step only, so Nextcloud records owners and
# shares as it would. snapshot/files/<uid>/... is that account's home.
setpriv --reuid=www-data --regid=www-data --init-groups php -S 127.0.0.1:8099 -t /usr/src/nextcloud >/tmp/php-server.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
tries=0
until curl -fs http://127.0.0.1:8099/status.php >/dev/null; do
    tries=$((tries + 1)); [ "$tries" -lt 30 ] || { cat /tmp/php-server.log >&2; exit 1; }; sleep 1
done
web=http://127.0.0.1:8099
# Percent-encodes each segment of a path (spaces, commas).
urlpath() { php -r 'echo implode("/", array_map("rawurlencode", explode("/", $argv[1])));' "$1"; }
as() { # uid, curl arguments...
    uid=$1; shift
    curl -fsS -u "$uid:$password" "$@"
}
dav() { printf '%s/remote.php/dav/files/%s/%s' "$web" "$1" "$(urlpath "$2")"; }
for home in /snapshot/files/*/; do
    uid=$(basename "$home")
    cd "$home"
    find . -mindepth 1 -type d | sort | while read -r dir; do
        as "$uid" -X MKCOL "$(dav "$uid" "${dir#./}")" >/dev/null
    done
    find . -type f | sort | while read -r file; do
        as "$uid" -T "$file" "$(dav "$uid" "${file#./}")" >/dev/null
    done
done
cd /usr/src/nextcloud
share() { # uid, path, shareType (0 user, 1 group), with, permissions
    as "$1" -H 'OCS-APIRequest: true' --data-urlencode "path=/$2" --data "shareType=$3" \
        --data-urlencode "shareWith=$4" --data "permissions=$5" \
        "$web/ocs/v2.php/apps/files_sharing/api/v1/shares" >/dev/null
}
# Lotte shares the counter roster with Mohammed; the team folder is the team's.
share lotte.jansen "Baliebezetting Q1.xlsx" 0 mohammed.elidrissi 19
share mohammed.elidrissi "Team Burgerzaken" 1 burgerzaken 31
occ files:scan --all > /dev/null

# The cases of board DqCases in Zaken, on dossiq's Woo-verzoek (shipped),
# Burgerzaken and Bezwaar case types, all assigned to Mohammed. The --file
# option of dossiq:demo:seed is dossiq#11005; a dossiq without it seeds no
# cases here rather than its own unrelated caseload.
occ config:app:set dossiq show_support_note --value=false
occ dossiq:package:install burgerzaken
occ dossiq:package:install bezwaar-beroep
# Dossiq's repair step writes the *_schema keys when the app is enabled, which
# can run before OpenRegister has imported the case schemas. Running the
# repair steps once more now that the packages are in finds them; the keys
# are listed so a run that still lacks one shows which.
occ maintenance:repair > /tmp/repair.log 2>&1 || { tail -20 /tmp/repair.log >&2; }
occ config:list dossiq >&2 || true
if occ dossiq:demo:seed --help | grep -q -- '--file'; then
    occ dossiq:demo:seed --file /snapshot/cases.json
else
    echo "This dossiq has no dossiq:demo:seed --file (dossiq#11005); the DAWO cases are not seeded." >&2
fi

# The start page of board LpWorkspace: launchpad's dawo-boards seed
# (launchpad#5277) builds it for team Burgerzaken on the accounts made above.
# A launchpad without that seed shows its own default start page.
if [ -f custom_apps/launchpad/data/demo-seed/dawo-boards.json ]; then
    occ launchpad:demo:load --seed dawo-boards
else
    echo "This launchpad ships no dawo-boards seed (launchpad#5277); its default start page is used."
fi

# The day of board LpWorkspace in the calendars (base/workday.php): the first
# start moves the events to the day the demo starts and gives every person a
# Mail account on the shared GreenMail, which loads demos/dawo/mail.
setpriv --reuid=www-data --regid=www-data --init-groups php /opt/demo-base/workday.php seed /snapshot/workday.json
