#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Loads the Office EU demo into a freshly installed Nextcloud, once, for the
# snapshot: a small European company of five people in two teams, Files as the
# start app in the officeeu house style, and the project folder Architectenbureau
# Lindt that the officeeu Files boards draw (FilesList, FilesDetails,
# FilesSharing). base/snapshot.sh runs it as root in a container of the image's
# `apps` stage, with the demo password as its argument.
#
#   seed.sh <demo password>
set -eu

password=$1
cd /usr/src/nextcloud
occ() { setpriv --reuid=www-data --regid=www-data --init-groups php occ "$@"; }

for app in thematiq eurooffice; do
    occ app:enable "$app"
done
occ app:disable firstrunwizard || true
occ background:cron

occ config:system:set default_language --value=nl
occ config:system:set default_locale --value=nl_NL
occ config:system:set defaultapp --value=files
# Versions: Nextcloud's own thinning, and nothing older than 30 days. A named
# version is never expired. thematiq's Office EU set says so under Versions
# (board officeeu/FilesDetails).
occ config:system:set versions_retention_obligation --value='auto, 30'
# A new account starts with an empty home, not with Nextcloud's sample files
# (Readme.md, Nextcloud intro.mp4, Documents, Photos, ...), so Files shows only
# the office's own content. Set before the accounts are made: a home folder is
# filled once, at the first sign-in or user:add.
occ config:system:set skeletondirectory --value=''
occ config:system:set templatedirectory --value=''

# The officeeu house style; --sync-core does not set the name. It is another
# organisation's style, so the demo confirms it first, as an administrator
# does on Thematiq's admin page (./demo style --confirm does the same).
occ config:app:set thematiq restricted_set_confirmations \
    --value="{\"officeeu\":{\"uid\":\"admin\",\"at\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}}"
occ thematiq:theme:set officeeu --sync-core
occ theming:config name "Office EU"
occ theming:config slogan "Demo-omgeving, alle gegevens zijn verzonnen"

# Five people, one of them the administrator, in two teams. The mail domain
# is the demo's own (officeeu.demo.example), so mail stays apart from the
# other demos on the shared GreenMail.
add_user() { # uid, display name, team
    OC_PASS="$password" occ user:add --password-from-env --display-name "$2" --group "$3" "$1"
    occ user:setting "$1" settings email "$1@officeeu.demo.example"
    # Dutch accounts, so Euro-Office's menus are Dutch. Spellcheck follows the
    # language stored in the document itself: the seeded docx and pptx files
    # carry nl-NL as their default language for that reason.
    occ user:setting "$1" core lang nl
    occ user:setting "$1" core locale nl_NL
}
occ user:setting admin core lang nl
occ user:setting admin core locale nl_NL
occ group:add klantsucces --display-name "Team klantsucces"
occ group:add financien --display-name "Team financiën"
add_user youssef.achahbar "Youssef Achahbar" klantsucces
add_user lena.bakker "Lena Bakker" klantsucces
add_user sanne.devries "Sanne de Vries" klantsucces
add_user milan.kovac "Milan Kovač" financien
add_user eva.horvath "Eva Horváth" financien
occ group:adduser admin eva.horvath

# Youssef's files, uploaded over WebDAV on a web server that lives for this
# step only, so Nextcloud records owners, versions and shares as it would.
setpriv --reuid=www-data --regid=www-data --init-groups php -S 127.0.0.1:8099 -t /usr/src/nextcloud >/tmp/php-server.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
tries=0
until curl -fs http://127.0.0.1:8099/status.php >/dev/null; do
    tries=$((tries + 1)); [ "$tries" -lt 30 ] || { cat /tmp/php-server.log >&2; exit 1; }; sleep 1
done
dav=http://127.0.0.1:8099/remote.php/dav/files/youssef.achahbar
auth="youssef.achahbar:$password"
urlpath() { printf '%s' "$1" | sed 's/ /%20/g'; }
mkcol() { curl -fsS -u "$auth" -X MKCOL "$dav/$(urlpath "$1")" >/dev/null; }
put() { curl -fsS -u "$auth" -T "$2" "$dav/$(urlpath "$1")" >/dev/null; }

cd /snapshot/files
find . -mindepth 1 -type d | sort | while read -r dir; do mkcol "${dir#./}"; done
# The Migratieplan gets a version history: the concept first, then the plan.
put "Architectenbureau Lindt/Migratieplan Lindt.docx" "/snapshot/files-versions/Migratieplan Lindt.docx"
find . -type f | sort | while read -r file; do put "${file#./}" "$file"; done
cd /usr/src/nextcloud

# Favourites (board FilesList stars Tekeningen) over WebDAV.
curl -fsS -u "$auth" -X PROPPATCH -H 'Content-Type: application/xml' \
    --data '<?xml version="1.0"?><d:propertyupdate xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns"><d:set><d:prop><oc:favorite>1</oc:favorite></d:prop></d:set></d:propertyupdate>' \
    "$dav/$(urlpath 'Architectenbureau Lindt/Tekeningen')" >/dev/null

# Shares, as board FilesList shows them: 03 Migratie with Team klantsucces,
# 02 Contract and Gebruikersoverzicht with Sanne de Vries, the project folder
# with Lena Bakker so she can edit the Migratieplan.
share() { # path, shareType (0 user, 1 group), with, permissions
    curl -fsS -u "$auth" -H 'OCS-APIRequest: true' \
        --data-urlencode "path=/$1" --data "shareType=$2" --data-urlencode "shareWith=$3" --data "permissions=$4" \
        http://127.0.0.1:8099/ocs/v2.php/apps/files_sharing/api/v1/shares >/dev/null
}
share "Architectenbureau Lindt/03 Migratie" 1 klantsucces 31
share "Architectenbureau Lindt/02 Contract" 0 sanne.devries 1
share "Architectenbureau Lindt/Gebruikersoverzicht.xlsx" 0 sanne.devries 19
share "Architectenbureau Lindt" 0 lena.bakker 31

occ files:scan --all > /dev/null
