#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Loads the Office EU demo into a freshly installed Nextcloud, once, for the
# snapshot. Office EU hosts Nextcloud for small businesses and single users;
# this is the environment its customers work in, with Files as the start app
# in the officeeu house style. Two example customers: Anouk Peeters, a
# self-employed photographer, and Architectenbureau Lindt, an architecture
# office of five people. Youssef's folder Architectenbureau Lindt is what the
# officeeu Files boards draw (FilesList, FilesDetails, FilesSharing). The
# admin account is Office EU's own, the operator view. base/snapshot.sh runs it as root in a container of the image's
# `apps` stage, with the demo password as its argument.
#
#   seed.sh <demo password>
set -eu

password=$1
cd /usr/src/nextcloud
occ() { setpriv --reuid=www-data --regid=www-data --init-groups php occ "$@"; }

for app in thematiq eurooffice calendar mail openregister pipelinq launchpad; do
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
occ config:system:set defaultapp --value=launchpad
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
# Customers share one server but must not find each other: sharing and the
# share search stay within a customer's own groups.
occ config:app:set core shareapi_only_share_with_group_members --value=yes
occ config:app:set core shareapi_allow_share_dialog_user_enumeration --value=yes
occ config:app:set core shareapi_restrict_user_enumeration_to_group --value=yes

# The officeeu house style; --sync-core does not set the name. It is another
# organisation's style, so the demo confirms it first, as an administrator
# does on Thematiq's admin page (./demo style --confirm does the same).
occ config:app:set thematiq restricted_set_confirmations \
    --value="{\"officeeu\":{\"uid\":\"admin\",\"at\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}}"
occ thematiq:theme:set officeeu --sync-core
occ theming:config name "Office EU"
occ theming:config slogan "Demo-omgeving, alle gegevens zijn verzonnen"

# The accounts. Every customer has a group of its own, so it shares only
# within itself; the mail domain is the demo's own (officeeu.demo.example), so
# mail stays apart from the other demos on the shared GreenMail.
add_user() { # uid, display name, group...
    uid=$1 name=$2; shift 2
    groups=
    for group in "$@"; do groups="$groups --group $group"; done
    # shellcheck disable=SC2086
    OC_PASS="$password" occ user:add --password-from-env --display-name "$name" $groups "$uid"
    occ user:setting "$uid" settings email "$uid@officeeu.demo.example"
    # Dutch accounts, so Euro-Office's menus are Dutch. Spellcheck follows the
    # language stored in the document itself: the seeded docx, xlsx and pptx
    # files carry nl-NL as their default language for that reason.
    occ user:setting "$uid" core lang nl
    occ user:setting "$uid" core locale nl_NL
}
occ user:setting admin core lang nl
occ user:setting admin core locale nl_NL

# Customer 1, a single user: Anouk Peeters, self-employed photographer in
# Utrecht, with her partner Joris on the same household subscription.
occ group:add peeters --display-name "Huishouden Peeters"
add_user anouk.peeters "Anouk Peeters" peeters
add_user joris.peeters "Joris Peeters" peeters

# Customer 2, a small business: Architectenbureau Lindt, five people in two
# teams. Eva Horváth manages the office's accounts (group admin of its groups).
occ group:add lindt --display-name "Architectenbureau Lindt"
occ group:add klantsucces --display-name "Team klantsucces"
occ group:add financien --display-name "Team financiën"
add_user youssef.achahbar "Youssef Achahbar" lindt klantsucces
add_user lena.bakker "Lena Bakker" lindt klantsucces
add_user sanne.devries "Sanne de Vries" lindt klantsucces
add_user milan.kovac "Milan Kovač" lindt financien
add_user eva.horvath "Eva Horváth" lindt financien

# The files, uploaded over WebDAV on a web server that lives for this step
# only, so Nextcloud records owners, versions and shares as it would.
setpriv --reuid=www-data --regid=www-data --init-groups php -S 127.0.0.1:8099 -t /usr/src/nextcloud >/tmp/php-server.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
tries=0
until curl -fs http://127.0.0.1:8099/status.php >/dev/null; do
    tries=$((tries + 1)); [ "$tries" -lt 30 ] || { cat /tmp/php-server.log >&2; exit 1; }; sleep 1
done
web=http://127.0.0.1:8099
# Percent-encodes each segment of a path (spaces, apostrophes, ë).
urlpath() { php -r 'echo implode("/", array_map("rawurlencode", explode("/", $argv[1])));' "$1"; }
as() { # uid, curl arguments...
    uid=$1; shift
    curl -fsS -u "$uid:$password" "$@"
}
dav() { printf '%s/remote.php/dav/files/%s/%s' "$web" "$1" "$(urlpath "$2")"; }
ocs() { # uid, OCS path, curl arguments...
    uid=$1 path=$2; shift 2
    as "$uid" -H 'OCS-APIRequest: true' "$@" "$web/ocs/v2.php/$path" >/dev/null
}

# snapshot/files/<uid>/... is that account's home. An older version of a file
# sits at the same path under snapshot/files-versions/<uid>/, and is uploaded
# first, so the file gets a version history.
for home in /snapshot/files/*/; do
    uid=$(basename "$home")
    cd "$home"
    find . -mindepth 1 -type d | sort | while read -r dir; do
        as "$uid" -X MKCOL "$(dav "$uid" "${dir#./}")" >/dev/null
    done
    if [ -d "/snapshot/files-versions/$uid" ]; then
        (cd "/snapshot/files-versions/$uid" && find . -type f | sort | while read -r file; do
            as "$uid" -T "$file" "$(dav "$uid" "${file#./}")" >/dev/null
        done)
    fi
    find . -type f | sort | while read -r file; do
        as "$uid" -T "$file" "$(dav "$uid" "${file#./}")" >/dev/null
    done
done
cd /usr/src/nextcloud

favourite() { # uid, path
    as "$1" -X PROPPATCH -H 'Content-Type: application/xml' \
        --data '<?xml version="1.0"?><d:propertyupdate xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns"><d:set><d:prop><oc:favorite>1</oc:favorite></d:prop></d:set></d:propertyupdate>' \
        "$(dav "$1" "$2")" >/dev/null
}
share() { # uid, path, shareType (0 user, 1 group, 3 public link), with, permissions
    if [ "$3" = 3 ]; then
        ocs "$1" apps/files_sharing/api/v1/shares --data-urlencode "path=/$2" --data shareType=3 --data "permissions=$5"
    else
        ocs "$1" apps/files_sharing/api/v1/shares --data-urlencode "path=/$2" --data "shareType=$3" \
            --data-urlencode "shareWith=$4" --data "permissions=$5"
    fi
}
# An appointment some days from the snapshot, so the calendar has something
# coming up: day offset and start and end as HHMM, in UTC.
event() { # uid, id, day offset, start, end, title, location
    day=$(date -u -d "+$3 days" +%Y%m%d)
    # The default calendar exists once the account has signed in; make it if not.
    as "$1" -X MKCALENDAR "$web/remote.php/dav/calendars/$1/personal/" >/dev/null 2>&1 || true
    printf 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Conduction//workspace-demo//NL\r\nBEGIN:VEVENT\r\nUID:%s@officeeu.demo.example\r\nDTSTAMP:20261201T090000Z\r\nDTSTART:%s\r\nDTEND:%s\r\nSUMMARY:%s\r\nLOCATION:%s\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n' \
        "$2" "${day}T${4}00Z" "${day}T${5}00Z" "$6" "$7" \
        | as "$1" -X PUT -H 'Content-Type: text/calendar; charset=utf-8' --data-binary @- \
            "$web/remote.php/dav/calendars/$1/personal/$2.ics" >/dev/null
}

# Anouk: her portfolio on a public link, the family folder with Joris, and
# the week's shoots in her calendar.
favourite anouk.peeters "Foto's/Bakkerij Mol"
share anouk.peeters "Foto's/Portfolio" 3 "" 1
share anouk.peeters "Familie" 0 joris.peeters 31
event anouk.peeters shoot-mol 2 0600 1030 "Fotoshoot Bakkerij Mol" "Bakkerij Mol, Utrecht"
event anouk.peeters levering-mol 7 0900 1000 "Foto's leveren aan Bakkerij Mol" ""
event anouk.peeters texel 13 0800 0900 "Boot naar Texel" "Den Helder"

# Lindt, as board FilesList shows it: Tekeningen starred, 03 Migratie with
# Team klantsucces, 02 Contract and Gebruikersoverzicht with Sanne de Vries, the
# folder Architectenbureau Lindt with Lena Bakker so she can edit the
# Migratieplan. The project folders are the whole office's.
favourite youssef.achahbar "Architectenbureau Lindt/Tekeningen"
share youssef.achahbar "Architectenbureau Lindt/03 Migratie" 1 klantsucces 31
share youssef.achahbar "Architectenbureau Lindt/02 Contract" 0 sanne.devries 1
share youssef.achahbar "Architectenbureau Lindt/Gebruikersoverzicht.xlsx" 0 sanne.devries 19
share youssef.achahbar "Architectenbureau Lindt" 0 lena.bakker 31
share youssef.achahbar "Projecten" 1 lindt 31
event youssef.achahbar locatie-vermeer 2 1300 1430 "Locatiebezoek woonhuis Vermeer" "Bilthoven"
event youssef.achahbar overleg-havenkwartier 3 0900 1000 "Bouwoverleg Kantoor Havenkwartier" "Kantoor Lindt"

# Eva manages the office's accounts as group admin, not as administrator of
# the whole server: that is Office EU (admin).
for group in lindt klantsucces financien; do
    curl -fsS -u admin:admin -H 'OCS-APIRequest: true' --data "groupid=$group" \
        "$web/ocs/v2.php/cloud/users/eva.horvath/subadmins" >/dev/null
done

occ files:scan --all > /dev/null

# The start page: launchpad's officeeu-boards seed builds board
# officeeu/LpWorkspace for each customer (Thuis for the Peeters household,
# Vandaag bij Lindt for the office) on the accounts made above. Launchpad is
# always the start app; a launchpad without that seed shows its own default
# page, and the boards load as soon as the seed is in the image.
occ config:system:set defaultapp --value=launchpad
if [ -f custom_apps/launchpad/data/demo-seed/officeeu-boards.json ]; then
    occ launchpad:demo:load --seed officeeu-boards
else
    echo "This launchpad ships no officeeu-boards seed; its default start page is used."
fi

# Pipelinq for the Lindt office: customers and requests, from the officeeu
# example set of pipelinq. A pipelinq without that set starts empty.
if [ -f custom_apps/pipelinq/lib/Settings/example-sets/officeeu.json ]; then
    OC_PASS="$password" occ openregister:example-set:install officeeu --adopt youssef.achahbar --password-from-env \
        || echo "The officeeu example set did not install; Pipelinq starts empty." >&2
else
    echo "This pipelinq ships no officeeu example set; Pipelinq starts empty."
fi
# Pipelinq lets only its staff group `sales` read leads and customers (its
# register access, register.d/99-zzz-register-access.json); the objects of an
# example set belong to no person, so without the group nobody sees them. The
# customer-success team works the office's requests. Pipelinq's repair step
# creates the group when the app is enabled.
for user in youssef.achahbar lena.bakker sanne.devries; do
    occ group:adduser sales "$user"
done

# A demo shows no donation request: the first-open support note counts as seen
# for every account in the Conduction apps it carries (the per-user flag
# pref_support-dialog-seen that their preferences endpoint writes).
occ user:list --output=json | php -r 'foreach (array_keys(json_decode(stream_get_contents(STDIN), true)) as $uid) { echo $uid, "\n"; }' \
    | while read -r uid; do
        for app in openregister pipelinq launchpad; do
            occ user:setting "$uid" "$app" pref_support-dialog-seen 1 </dev/null
        done
    done

# The top bar's tabs for everyone who has not chosen their own: the workplace
# first, then the office's own apps. Thematiq shows at most five pins
# (AppMenuSettings::MAX_PINNED) and drops the rest, so Agenda stays in the apps
# menu: the start page already shows the day's agenda. The Dashboard stays out
# of the menu.
occ config:app:set thematiq menu.pinned --value='["launchpad","files","office","mail","pipelinq"]'
occ config:app:set thematiq menu.hidden --value='["dashboard","photos","activity","openregister"]'
# The pins carry their names, as on the Office EU boards (Shell.buildmap.md:
# menu.topBarTitles true).
occ config:app:set thematiq menu.topBarTitles --value=true
