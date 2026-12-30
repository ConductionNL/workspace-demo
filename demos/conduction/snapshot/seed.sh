#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Loads the conduction setup (Conduction's services team, its client boards and
# the client portals Mijn Conduction and Mijn commonground.nu) into a freshly
# installed Nextcloud, once, for the snapshot. base/snapshot.sh runs it as root
# in a container of the image's `apps` stage, with the demo password as its
# argument.
#
#   seed.sh <demo password>
set -eu

password=$1
cd /usr/src/nextcloud
occ() { setpriv --reuid=www-data --regid=www-data --init-groups php occ "$@"; }

demo_apps="thematiq openregister launchpad pipelinq portaliq stackiq shillinq dossiq spreed calendar deck contacts notes tables mail tasks"
for app in $demo_apps; do
    occ app:enable "$app"
done
# pipelinq imports its register and schemas while it is being enabled and
# stores the register id and one key per schema when that worked. The register
# row is written before the schemas, so an import that stops part-way leaves the
# register id behind but no lead schema. Without the schemas the example set
# below refuses every ticket and lead, so check both here and show what the app
# logged (its repair step catches a failing import and only logs it).
if [ -z "$(occ config:app:get pipelinq register 2>/dev/null || true)" ] \
    || [ -z "$(occ config:app:get pipelinq lead_schema 2>/dev/null || true)" ]; then
    echo "pipelinq enabled without its register and lead schema; the conduction example set needs them." >&2
    echo "pipelinq app config after the enable loop:" >&2
    occ config:list pipelinq 2>&1 | cut -c1-600 >&2 || true
    echo "pipelinq installed_version: $(occ config:app:get pipelinq installed_version 2>&1 || true)" >&2
    occ app:list 2>&1 | grep -i -E 'pipelinq|openregister|launchpad' >&2 || true
    grep -h -i -E 'pipelinq|ImportHandler|SchemaMapper|Failed to load configuration' data/nextcloud.log 2>/dev/null | grep -v -E 'Dropped [0-9]+ unknown|Listed object skipped' | tail -n 30 | cut -c1-600 >&2 || true
    echo "errors and warnings (level 3 and 4) of the enable loop:" >&2
    grep -h -E '"level":[34],' data/nextcloud.log 2>/dev/null | tail -n 20 | cut -c1-600 >&2 || true
    echo "log lines that name the lead or ticket schema:" >&2
    grep -h -i -E 'schema[^"]{0,30}(\\"|")(lead|ticket)(\\"|")' data/nextcloud.log 2>/dev/null | tail -n 10 | cut -c1-600 >&2 || true
    exit 1
fi
occ app:disable firstrunwizard
# Launchpad is the start page. The Dashboard app stays enabled because its
# widget-items API feeds the Launchpad cards that show a Nextcloud widget
# ("Unread mail", "Recente bestanden"); it is never pinned and stays out of
# the menu: the conduction-new set hides it (thematiq token-set-menu-defaults).
occ app:enable dashboard
occ background:cron

occ config:system:set default_language --value=nl
occ config:system:set default_locale --value=nl_NL
occ config:system:set default_phone_region --value=NL
occ config:system:set defaultapp --value=launchpad

# Conduction's house style (cobalt workplace bar, sidebar rail), before the
# apps load their data. --sync-core does not set the name.
occ thematiq:theme:set conduction-new --sync-core
occ theming:config name "Conduction"
occ theming:config slogan "Demo-omgeving, alle gegevens zijn verzonnen"
occ theming:config url "https://github.com/ConductionNL/workspace-demo"

# The two client portals, before the example set: the set's client contacts
# sign in to them. PortalIQ's own "Open Catalogi" sample portal stays out.
# No host is claimed: locally each portal is opened by its slug, Mijn
# Conduction on localhost and Mijn commonground.nu on 127.0.0.1, so each has
# its own origin and so its own client session (see the README).
occ config:app:set portaliq demo_portal --value=no
occ portaliq:example-site:install mijn-conduction
occ portaliq:example-site:install mijn-commonground
occ config:app:set portaliq email_link_signin --value=1
# keepiq's credential handover stays off (no hardening gate, no demo flag):
# the credentials pages show their designed 'not available yet' state.

# The services team's start pages (board conduction/LpToday). The seed makes
# noor, jules, sam, fenna and daan.visser with the demo password; the example
# set adopts the first four.
occ launchpad:demo:load --seed conduction-boards

# The Issue case type of dossiq (Conduction's own bugs, wishes, questions and
# tasks). The set loader cannot install a package, so it goes in first; the
# conduction set then adds the twelve demo issues.
occ dossiq:package:install conduction-issues

# The cast and the client data: OpenRegister's cast (joris and the client
# accounts fatima.elidrissi, bram.koster and sanne.devries.nw) and pipelinq's
# clients, contacts, tickets (T-2026-0871 among them), contracts, SLA policies
# and leads. --daily keeps the dates relative to the day the demo is viewed.
OC_PASS="$password" occ openregister:example-set:install conduction \
    --adopt noor --adopt jules --adopt sam --adopt fenna --password-from-env --daily
# Team Dienstverlening works the Issue cases (board conduction/Shell). dossiq's
# register reads to dossiq-medewerkers only, so without the group a team member
# sees a case list whose status column holds raw status ids and no case type
# catalogue. Everyone in the team joins it, as the zuiddrecht demo does for its
# permits team.
for user in $(occ group:list --output=json | php -r 'echo implode(" ", json_decode(stream_get_contents(STDIN), true)["conduction-dienstverlening"] ?? []);'); do
    occ group:adduser dossiq-medewerkers "$user"
done
if [ -z "$(occ group:list --output=json | php -r 'echo implode(" ", json_decode(stream_get_contents(STDIN), true)["dossiq-medewerkers"] ?? []);')" ]; then
    echo "Nobody joined dossiq-medewerkers; Team Dienstverlening would not read its cases' statuses." >&2
    exit 1
fi
# One cron run fills what the apps derive from the set.
setpriv --reuid=www-data --regid=www-data --init-groups php cron.php

# The widget Omgevingen met storing (board conduction/LpToday) lists the client
# environments whose current stackiq check is failed or warning. stackiq's part
# of the set has every check ok, so the seed turns one into a warning: last
# night's back-up of Gemeente Zuiddrecht. Through OpenRegister's API, as an
# administrator, on a web server that lives for this step only.
setpriv --reuid=www-data --regid=www-data --init-groups php -S 127.0.0.1:8099 -t /usr/src/nextcloud >/tmp/php-server.log 2>&1 &
server=$!
base=http://127.0.0.1:8099/index.php/apps/openregister/api/objects/stackiq/environmentCheck
api() { curl -sS --fail-with-body -u admin:admin -H 'OCS-APIRequest: true' -H 'Content-Type: application/json' "$@"; }
tries=0
until curl -fs http://127.0.0.1:8099/status.php >/dev/null; do
    tries=$((tries + 1)); [ "$tries" -lt 30 ] || { cat /tmp/php-server.log >&2; exit 1; }; sleep 1
done
check=$(api "$base?service=backup&_extend%5B%5D=environment&_limit=50" | php -r '
foreach (json_decode(stream_get_contents(STDIN), true)["results"] ?? [] as $row) {
    if (($row["environment"]["host"] ?? "") === "zuiddrecht.conduction.cloud") { echo $row["id"] ?? $row["@self"]["id"]; exit; }
}')
if [ -z "$check" ]; then
    echo "No back-up check of zuiddrecht.conduction.cloud in stackiq; the widget Omgevingen met storing would stay empty." >&2
    kill "$server"; exit 1
fi
# stackiq keeps its environment schemas administrators-only until the admin
# setting environment_staff_groups is saved (ADR-102, fails closed). Save the
# demo's staff group, so Noor, who is not an administrator, sees the Omgevingen
# KPIs of the dashboard. The only staff group the demo creates is Team
# Dienstverlening. Route environment#setStaffGroups, body key `groups`.
api -X PUT http://127.0.0.1:8099/index.php/apps/stackiq/api/settings/environment-staff-groups -d '{"groups": ["conduction-dienstverlening"]}' >/dev/null
api -X PATCH "$base/$check" -d '{"state": "warning", "text": "Back-up van vannacht duurde langer dan verwacht"}' >/dev/null
# Mijn Conduction's figure Facturen (board conduction/PtHome: "€ 4.840") reads
# shillinq's invoices for the client organisation a portal account is linked
# to: the customer whose externalReference is that pipelinq client's id
# (shillinq portal-client-invoices). The example set cannot write the link, it
# installs without pipelinq, so the seed writes it here: each shillinq
# customer gets the id of the pipelinq client of the same name.
objects=http://127.0.0.1:8099/index.php/apps/openregister/api/objects
api "$objects/pipelinq/client?_limit=100" >/tmp/clients.json
links=$(api "$objects/shillinq/CustomerMaster?_limit=100" | php -r '
$clients = [];
foreach (json_decode(file_get_contents("/tmp/clients.json"), true)["results"] ?? [] as $row) {
    $clients[$row["name"] ?? ""] = $row["id"] ?? $row["@self"]["id"] ?? "";
}
foreach (json_decode(stream_get_contents(STDIN), true)["results"] ?? [] as $row) {
    $client = $clients[$row["legalName"] ?? ""] ?? "";
    if ($client !== "") { echo ($row["id"] ?? $row["@self"]["id"]), " ", $client, "\n"; }
}')
if [ -z "$links" ]; then
    echo "No shillinq customer matches a pipelinq client by name; Mijn Conduction would show no invoices." >&2
    kill "$server"; exit 1
fi
echo "$links" | while read -r customer client; do
    api -X PATCH "$objects/shillinq/CustomerMaster/$customer" -d "{\"externalReference\": \"$client\"}" >/dev/null
done
kill "$server"; wait "$server" 2>/dev/null || true

# The day of the services team: today's appointments in each person's calendar
# and their to-dos in the VTODO calendar "taken", the two things the start page
# reads over CalDAV (base/workday.php). The first start moves them to the day
# the demo starts, so "today" is always the day it is viewed.
setpriv --reuid=www-data --regid=www-data --init-groups php /opt/demo-base/workday.php seed /snapshot/workday.json

# What thematiq's core-apps check opens as noor (tests/e2e/core-apps in
# thematiq, names start with "core-apps check"): a Talk conversation with jules
# and sam holding a bulleted list, a numbered list, a code block, a quote and a
# link; a note; a table with rows; a Deck board; a Files folder; a contact.
# Her calendar already has the day's appointments. Over the apps' own APIs, as
# noor, on a web server that lives for this step only.
setpriv --reuid=www-data --regid=www-data --init-groups php -S 127.0.0.1:8099 -t /usr/src/nextcloud >/tmp/php-server.log 2>&1 &
server=$!
nc=http://127.0.0.1:8099
name='core-apps check'
as_noor() { curl -sS --fail-with-body -u "noor:$password" -H 'OCS-APIRequest: true' -H 'Accept: application/json' "$@"; }
tries=0
until curl -fs "$nc/status.php" >/dev/null; do
    tries=$((tries + 1)); [ "$tries" -lt 30 ] || { cat /tmp/php-server.log >&2; exit 1; }; sleep 1
done
as_noor -X MKCOL "$nc/remote.php/dav/files/noor/core-apps%20check" >/dev/null
room=$(as_noor -X POST --data-urlencode roomType=2 --data-urlencode "roomName=$name" "$nc/ocs/v2.php/apps/spreed/api/v4/room" \
    | php -r 'echo json_decode(stream_get_contents(STDIN), true)["ocs"]["data"]["token"] ?? "";')
if [ -z "$room" ]; then
    echo "Talk did not create the conversation '$name'; the core-apps check would have no conversation to open." >&2
    kill "$server"; exit 1
fi
for uid in jules sam; do
    as_noor -X POST --data-urlencode "newParticipant=$uid" --data-urlencode source=users "$nc/ocs/v2.php/apps/spreed/api/v4/room/$room/participants" >/dev/null
done
say() { as_noor -X POST --data-urlencode "message=$1" "$nc/ocs/v2.php/apps/spreed/api/v1/chat/$room" >/dev/null; }
say "Agenda voor vandaag:
- de upgrade van Zuiddrecht
- de offerte voor Noorderwaard
- de back-up van vannacht"
say "Stappen:
1. open het draaiboek
2. loop de lijst na
3. meld je klaar"
say '```
occ thematiq:theme:set conduction-new --sync-core
```'
say '> Een citaat dat op elke huisstijl leesbaar moet blijven.'
say 'Een link: https://conduction.nl, **vet** en `code`.'
as_noor -X POST -H 'Content-Type: application/json' \
    -d '{"title": "core-apps check", "content": "# core-apps check\n\n- een lijst\n- met punten\n\n> een citaat\n\n[een link](https://conduction.nl)\n", "category": ""}' \
    "$nc/index.php/apps/notes/api/v1/notes" >/dev/null
# Tables' to-do template comes with columns and example rows.
as_noor -X POST -H 'Content-Type: application/json' -d '{"title": "core-apps check", "template": "todo", "emoji": ""}' \
    "$nc/ocs/v2.php/apps/tables/api/2/tables" >/dev/null
board=$(as_noor -X POST -H 'Content-Type: application/json' -d '{"title": "core-apps check", "color": "0082c9"}' "$nc/index.php/apps/deck/api/v1.0/boards" \
    | php -r 'echo json_decode(stream_get_contents(STDIN), true)["id"] ?? "";')
if [ -n "$board" ]; then
    stack=$(as_noor -X POST -H 'Content-Type: application/json' -d '{"title": "Te doen", "order": 1}' "$nc/index.php/apps/deck/api/v1.0/boards/$board/stacks" \
        | php -r 'echo json_decode(stream_get_contents(STDIN), true)["id"] ?? "";')
    [ -z "$stack" ] || as_noor -X POST -H 'Content-Type: application/json' -d '{"title": "Draaiboek nalopen", "type": "plain", "order": 1}' \
        "$nc/index.php/apps/deck/api/v1.0/boards/$board/stacks/$stack/cards" >/dev/null
fi
as_noor -X PUT -H 'Content-Type: text/vcard' \
    --data-binary "$(printf 'BEGIN:VCARD\r\nVERSION:3.0\r\nUID:core-apps-check\r\nFN:core-apps check\r\nN:check;core-apps;;;\r\nEMAIL:core-apps@example.org\r\nEND:VCARD\r\n')" \
    "$nc/remote.php/dav/addressbooks/users/noor/contacts/core-apps-check.vcf" >/dev/null
kill "$server"; wait "$server" 2>/dev/null || true

# The start page of Team Dienstverlening.
occ launchpad:template:install conduction --group conduction-dienstverlening

# The portals link a client's account to their pipelinq contact by verified
# e-mail (the sites' clientLink). Stop here when a client account lacks the
# address its contact carries, rather than ship a portal that shows nothing.
# The client portals have no registration group, so each client gets their
# portal account here, before the first sign-in: the seed is the operator and
# vouches for the address the example set gave the account (portaliq
# client-portal-provisioned-accounts, REQ-NCL-009/010).
for client in fatima.elidrissi:mijn-conduction bram.koster:mijn-conduction sanne.devries.nw:mijn-commonground; do
    uid=${client%%:*}
    portal=${client#*:}
    email=$(occ user:info "$uid" --output=json | php -r 'echo json_decode(stream_get_contents(STDIN), true)["email"] ?? "";')
    if [ -z "$email" ]; then
        echo "Client account $uid has no e-mail address; its portal cannot link it to its pipelinq contact." >&2
        exit 1
    fi
    occ portaliq:account:provision "$portal" "$uid" --audience client --email "$email" --verified-email
done

# The top bar of boards conduction/Shell and conduction/LpToday, for everyone who
# has not chosen their own (Vandaag, Bestanden, Dossiq, Pipelinq and Agenda as
# text tabs, the Dashboard hidden) comes from the conduction-new set's menu
# block: thematiq token-set-menu-defaults reads it between the shipped values
# and the administrator's, so the seed writes no menu.* app config.

# The top bar's search field reads "Zoeken" on board conduction/Shell, also on
# Dossiq's pages, where Dossiq's own words would otherwise win over `*`.
occ config:app:set thematiq search_placeholders --value='{"*": {"nl": "Zoeken", "en": "Search"}, "dossiq": {"nl": "Zoeken", "en": "Search"}}'

# The top bar's tabs are per person: the services team's own apps. Each
# account gets the demo's language and locale too; without one, Nextcloud
# takes the browser's language at the first sign-in.
while read -r uid; do
    occ user:setting "$uid" thematiq menu.pinned '["launchpad","files","dossiq","pipelinq","calendar"]'
    occ user:setting "$uid" core lang nl
    occ user:setting "$uid" core locale nl_NL
done < /snapshot/staff.txt
for uid in fatima.elidrissi bram.koster sanne.devries.nw; do
    occ user:setting "$uid" core lang nl
    occ user:setting "$uid" core locale nl_NL
done

# A demo shows no donation request: the first-open support note counts as seen
# for every account in every app the demo enables. The apps keep it as the
# per-user flag their preferences endpoint writes
# (/api/preferences/support-dialog-seen, stored as pref_support-dialog-seen).
# It runs over the demo's own app list above, so a new app needs no edit here;
# an app that keeps no such flag ignores the setting.
occ user:list --output=json | php -r 'foreach (array_keys(json_decode(stream_get_contents(STDIN), true)) as $uid) { echo $uid, "\n"; }' \
    | while read -r uid; do
        for app in $demo_apps; do
            occ user:setting "$uid" "$app" pref_support-dialog-seen 1 </dev/null
        done
    done
# Dossiq also keeps an app-wide switch for the note.
occ config:app:set dossiq show_support_note --value=false

# OpenRegister caches schema permissions per web server. Nothing serves
# requests during the seed, and the demo starts from the snapshot with a fresh
# web server and an empty Redis, so the set's permissions apply from the first
# request. After changing permissions on a running demo, restart it:
# ./demo down conduction && ./demo up conduction.
