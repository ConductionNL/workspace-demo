#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Loads the VNG demo workspace into a freshly installed Nextcloud, once, for
# the snapshot. It is the workplace of the VNG Informatiecentrum as the boards
# of design-system screens-src/vng draw it (rows Werkplek and De apps in de
# schil): Sanne Willems, adviser in the cluster fysiek domein, answers the
# questions municipalities ask. A workspace only: no public site, no portal.
# base/snapshot.sh runs it as root in a container of the image's `apps`
# stage, with the demo password as its argument.
#
#   seed.sh <demo password>
set -eu

password=$1
cd /usr/src/nextcloud
occ() { setpriv --reuid=www-data --regid=www-data --init-groups php occ "$@"; }

for app in thematiq launchpad openregister dossiq pipelinq opencatalogi spreed calendar mail contacts; do
    occ app:enable "$app"
done
occ app:disable firstrunwizard || true
# Launchpad is the start page. The Dashboard app stays enabled because its
# widget-items API feeds the Launchpad cards that show a Nextcloud widget; it is
# never pinned and stays out of the menu (menu.hidden below).
occ app:enable dashboard || true
# Stops the build when an app's register did not import in full (base/register-import-check.sh).
sh /snapshot/register-import-check.sh
occ background:cron

occ config:system:set default_language --value=nl
occ config:system:set default_locale --value=nl_NL
occ config:system:set default_phone_region --value=NL
occ config:system:set defaultapp --value=launchpad
# A new account starts with an empty home, so Files shows only the demo's own
# content. Set before the accounts are made.
occ config:system:set skeletondirectory --value=''
occ config:system:set templatedirectory --value=''

# VNG's house style as vng.nl wears it (thematiq set vng). It is another
# organisation's style, so the demo confirms it first, as an administrator does
# on Thematiq's admin page (./demo style --confirm does the same). The mark is
# "powered by Conduction": no hosting or operations partner is named.
occ config:app:set thematiq restricted_set_confirmations \
    --value="{\"vng\":{\"uid\":\"admin\",\"at\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}}"
occ thematiq:theme:set vng --sync-core
occ theming:config name "VNG"
occ theming:config slogan "Demo-werkplek, alle gegevens zijn verzonnen · powered by Conduction"

# The accounts: the Informatiecentrum's cluster fysiek domein, its team lead
# and a lawyer of Juridische Zaken who reads the member letters. The admin
# account is Functioneel beheer.
add_user() { # uid, display name, group...
    uid=$1 name=$2; shift 2
    groups=
    for group in "$@"; do groups="$groups --group $group"; done
    # shellcheck disable=SC2086
    OC_PASS="$password" occ user:add --password-from-env --display-name "$name" $groups "$uid"
    occ user:setting "$uid" settings email "$uid@vng.demo.example"
    occ user:setting "$uid" core lang nl
    occ user:setting "$uid" core locale nl_NL
}
occ user:setting admin core lang nl
occ user:setting admin core locale nl_NL
occ group:add informatiecentrum --display-name "Informatiecentrum"
occ group:add fysiek-domein --display-name "Cluster fysiek domein"
occ group:add juridische-zaken --display-name "Juridische Zaken"
add_user sanne.willems "Sanne Willems" informatiecentrum fysiek-domein dossiq-medewerkers
add_user marijke.bosman "Marijke Bosman" informatiecentrum fysiek-domein dossiq-medewerkers
add_user daan.kuipers "Daan Kuipers" informatiecentrum fysiek-domein dossiq-medewerkers
add_user fleur.jansen "Fleur Jansen" juridische-zaken
occ user:setting sanne.willems settings profile_title "Adviseur Informatiecentrum" || true

# The files, uploaded over WebDAV on a web server that lives for this step
# only, so Nextcloud records owners and shares as it would.
setpriv --reuid=www-data --regid=www-data --init-groups php -S 127.0.0.1:8099 -t /usr/src/nextcloud >/tmp/php-server.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
tries=0
until curl -fs http://127.0.0.1:8099/status.php >/dev/null; do
    tries=$((tries + 1)); [ "$tries" -lt 30 ] || { cat /tmp/php-server.log >&2; exit 1; }; sleep 1
done
web=http://127.0.0.1:8099
urlpath() { php -r 'echo implode("/", array_map("rawurlencode", explode("/", $argv[1])));' "$1"; }
as() { # uid, curl arguments...
    uid=$1; shift
    curl -fsS -u "$uid:$password" "$@"
}
dav() { printf '%s/remote.php/dav/files/%s/%s' "$web" "$1" "$(urlpath "$2")"; }
share() { # uid, path, shareType (0 user, 1 group), with, permissions
    as "$1" -H 'OCS-APIRequest: true' "$web/ocs/v2.php/apps/files_sharing/api/v1/shares" \
        --data-urlencode "path=/$2" --data "shareType=$3" --data-urlencode "shareWith=$4" --data "permissions=$5" >/dev/null
}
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
# Juridische Zaken reads along on the member letters; the cluster shares the
# Informatiecentrum folder.
share sanne.willems "Ledenbrieven" 1 juridische-zaken 31
share sanne.willems "Informatiecentrum" 1 fysiek-domein 31
kill "$server"; wait "$server" 2>/dev/null || true
trap - EXIT
occ files:scan --all > /dev/null

# The day of the cluster: today's appointments (board vng/LpToday, "Agenda van
# vandaag"), read over CalDAV. The first start moves them to the day the demo
# starts (base/workday.php).
setpriv --reuid=www-data --regid=www-data --init-groups php /opt/demo-base/workday.php seed /snapshot/workday.json

# The questions of the Informatiecentrum as Dossiq cases and the municipalities
# as Pipelinq clients: the vng example set (dossiq and pipelinq pinned in
# apps.env). It adopts Sanne, who exists, and makes marijke.deboer and
# tom.jansen and the group vng-informatiecentrum with the demo password. First a
# dry run that validates every object, then the install. --daily keeps the dates
# relative to the day the demo is viewed.
OC_PASS="$password" occ openregister:example-set:install vng --check --adopt sanne.willems --password-from-env
OC_PASS="$password" occ openregister:example-set:install vng --adopt sanne.willems --password-from-env --daily
# Dossiq's register reads to dossiq-medewerkers only, so the two accounts of the
# set join it as the other advisers did.
occ group:adduser dossiq-medewerkers marijke.deboer
occ group:adduser dossiq-medewerkers tom.jansen

# The start page of board vng/LpToday: launchpad's vng-boards seed (pinned in
# apps.env), on the accounts made above. Mijn werkdag stays installed as the
# fallback template for anyone the seed does not name.
occ launchpad:template:install mijn-werkdag --default
occ launchpad:demo:load --seed vng-boards

# A demo shows no donation request: the first-open support note counts as seen
# for every account in the Conduction apps it carries.
occ user:list --output=json | php -r 'foreach (array_keys(json_decode(stream_get_contents(STDIN), true)) as $uid) { echo $uid, "\n"; }' \
    | while read -r uid; do
        for app in openregister dossiq pipelinq opencatalogi launchpad; do
            occ user:setting "$uid" "$app" pref_support-dialog-seen 1 </dev/null
        done
    done

# The top bar's tabs, as board vng/Header pins them: Vandaag, Bestanden,
# Dossiq, Agenda, Talk. The Dashboard stays out of the menu.
occ config:app:set thematiq menu.pinned --value='["launchpad","files","dossiq","calendar","spreed"]'
occ config:app:set thematiq menu.hidden --value='["dashboard","photos","activity"]'
occ config:app:set thematiq menu.topBarTitles --value=true
