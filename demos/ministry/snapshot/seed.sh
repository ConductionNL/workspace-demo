#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Loads the ministry setup (Ministerie van Voorbeeldzaken, a ministry that does
# not exist) into a freshly installed Nextcloud, once, for the snapshot.
# base/snapshot.sh runs it as root in a container of the image's `apps` stage,
# with the demo password as its argument.
#
#   seed.sh <demo password>
set -eu

password=$1
cd /usr/src/nextcloud
occ() { setpriv --reuid=www-data --regid=www-data --init-groups php occ "$@"; }

# Deck, Tasks and decidiq go in before the example set: the set writes the Wdto
# Deck board, and decidiq's approval route and draft decision.
for app in thematiq openregister launchpad dossiq decidiq pipelinq portaliq buildiq eurooffice user_oidc calendar mail deck tasks dashboard; do
    occ app:enable "$app"
done
# buildiq imports its register in an install repair step whose warnings
# app:enable does not print, and on this seed it imported nothing. Run the
# apps' repair steps again so buildiq's InitializeSettings imports the
# register, and show what it says about buildiq.
occ maintenance:repair 2>&1 | grep -i -B1 -A3 buildiq || true
# Diagnostics (dry runs, change nothing): a duplicate 'buildiq' register or
# a buildiq register whose schemas list is empty both hide registrationForm
# from a register-scoped lookup.
occ openregister:registers:dedupe --dry-run 2>&1 | grep -i -B2 -A6 buildiq || true
occ openregister:registers:relink-schemas 2>&1 | grep -i -B2 -A6 buildiq || true
occ app:disable firstrunwizard
occ background:cron
# A demo shows no donation request: dossiq's support note stays off for everyone.
occ config:app:set dossiq show_support_note --value=false
# The office server and the identity provider run next to Nextcloud.
occ config:system:set allow_local_remote_servers --value=true --type=boolean
occ config:app:set user_oidc allow_insecure_http --value=1 --type=boolean --lazy

occ config:system:set default_language --value=nl
occ config:system:set default_locale --value=nl_NL
occ config:system:set default_phone_region --value=NL
occ config:system:set defaultapp --value=launchpad
# Cron writes the links in notifications, such as Goedkeuren on a step of an
# approval route, from this address. The default port; a container started
# with NEXTCLOUD_URL uses that instead (image/ministry.config.php).
occ config:system:set overwrite.cli.url --value=http://localhost:8780

# The Rijkshuisstijl is another organisation's house style: thematiq applies it
# only once an administrator confirms the organisation may use it. It is this
# setup's own style (setups.tsv), so the seed records that confirmation the way
# thematiq's admin page does.
occ config:app:set thematiq restricted_set_confirmations \
    --value="{\"rijkshuisstijl\":{\"uid\":\"admin\",\"at\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}}"
occ thematiq:theme:set rijkshuisstijl --sync-core
occ theming:config name "Ministerie van Voorbeeldzaken"
occ theming:config slogan "Demo-omgeving, alle gegevens zijn verzonnen"
occ theming:config url "https://github.com/ConductionNL/workspace-demo"
# The login page of the board rijkshuisstijl/SignIn: the set brings the Rijk's
# own words; the ministry's name and tagline beside the lint, its footer line,
# the two figures and the Werkplek block are this ministry's, so they go in as
# the administrator's login copy (thematiq merges it over the set's, key by key).
occ config:app:set thematiq login_copy --value="$(cat /snapshot/login-copy.json)"

# The top bar and the apps menu of boards rijkshuisstijl/Header and
# rijkshuisstijl/AppMenu, for everyone who has not chosen their own: five
# pinned apps as text tabs (Intranet, Dossiq, Pipelinq, Agenda, Mail), the
# panel titled "Apps van de werkplek" with the ministry beside it, each app's
# purpose and outline icon, the Rijk's systems in their own open section, the
# footer's "Appmenu instellen" and count (Deck and Decidiq are not on the
# board, so they sit behind "More" (menu.folded): out of first sight, but the
# movie unfolds More and opens them visibly), and no create row (the board draws the create button in the
# bar). Apps the board names that this setup does not install (Talk, learniq,
# Contacten) are left out.
occ config:app:set thematiq menu.pinned --value='["launchpad","dossiq","pipelinq","calendar","mail"]'
occ config:app:set thematiq menu.showCreateRow --value=false
occ config:app:set thematiq menu.topBarTitles --value=true
occ config:app:set thematiq menu.hidden --value='["dashboard","photos","activity","openregister","richdocuments","buildiq","portaliq"]'
occ config:app:set thematiq menu.folded --value='["deck","decidiq"]'
occ config:app:set core appstore_link_shown --value=false --type=boolean
occ config:app:set thematiq menu.rowsAboveFold --value=3
occ config:app:set thematiq menu.personalPolicy --value='{"pinned":"additive","hidden":"additive"}'
occ config:app:set thematiq app_menu_config --value='{
  "groups": [{"title": {"nl": "Apps van de werkplek", "en": "Workplace apps"}, "apps": [
    {"id": "launchpad", "title": {"nl": "Intranet", "en": "Intranet"}, "description": {"nl": "nieuws en mijn dag", "en": "news and my day"}},
    {"id": "dossiq", "description": {"nl": "dossiers, nota'"'"'s, Kamervragen", "en": "files, memos, parliamentary questions"}},
    {"id": "pipelinq", "description": {"nl": "stakeholders en contact", "en": "stakeholders and contact"}},
    {"id": "files", "description": {"nl": "dossiermappen en delen", "en": "file folders and sharing"}},
    {"id": "eurooffice", "title": {"nl": "Office", "en": "Office"}, "description": {"nl": "nota'"'"'s en brieven schrijven", "en": "write memos and letters"}},
    {"id": "calendar", "title": {"nl": "Agenda", "en": "Calendar"}, "description": {"nl": "overleg en Kamerdebatten", "en": "meetings and debates"}},
    {"id": "mail", "title": {"nl": "Mail", "en": "Mail"}, "description": {"nl": "postbus en parafen per mail", "en": "mailbox and sign-offs by mail"}},
    {"id": "tasks", "title": {"nl": "Taken", "en": "Tasks"}, "description": {"nl": "acties uit overleggen", "en": "actions from meetings"}},
    {"id": "thematiq", "title": {"nl": "Thema", "en": "Theme"}, "description": {"nl": "thematiq, huisstijl", "en": "thematiq, house style"}, "href": "/index.php/settings/user/theming"}
  ]}],
  "title": {"nl": "Apps van de werkplek", "en": "Workplace apps"},
  "hint": {"nl": "Ministerie van Voorbeeldzaken · directie Beleid", "en": "Ministerie van Voorbeeldzaken · directie Beleid"},
  "hint_place": "title",
  "external_title": {"nl": "Systemen van het Rijk", "en": "Government systems"},
  "external_open": true,
  "manage_label": {"nl": "Appmenu instellen", "en": "Set up the apps menu"},
  "settings_label": {"nl": "Appmenu instellen", "en": "Set up the apps menu"},
  "count": {"nl": "{apps} apps, {systems} systemen", "en": "{apps} apps, {systems} systems"},
  "app_icons": {
    "launchpad": {"path": "M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z", "stroke": 1.6},
    "dossiq": {"path": "M3 7h18v13H3zM8 7V4h8v3M3 12h18", "stroke": 1.6},
    "pipelinq": {"path": "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2", "stroke": 1.6},
    "files": {"path": "M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", "stroke": 1.6},
    "eurooffice": {"path": "M6 3h9l5 5v13H6zM15 3v5h5M9 13h6M9 17h6", "stroke": 1.6},
    "calendar": {"path": "M4 5h16v15H4zM8 3v4M16 3v4M4 10h16", "stroke": 1.6},
    "mail": {"path": "M3 6h18v12H3zM3 7l9 6 9-6", "stroke": 1.6},
    "tasks": {"path": "M4 5h16v15H4zM8 12l3 3 5-6", "stroke": 1.6},
    "thematiq": {"path": "M12 3a9 9 0 1 0 0 18c1 0 1.5-.7 1.5-1.5S13 18 12 18a2 2 0 0 1 0-4h2a4 4 0 0 0 4-4c0-4-3-7-6-7zM8 12h.01M10 8h.01M15 8h.01", "stroke": 1.6},
    "external-kamerstukken": {"path": "M6 3h12v18H6zM9 8h6M9 12h6M9 16h4", "stroke": 1.6},
    "external-wetgevingsagenda": {"path": "M4 5h16v15H4zM8 3v4M16 3v4M8 14h3M13 14h3", "stroke": 1.6},
    "external-documentair-systeem": {"path": "M4 4h16v4H4zM4 8v12h16V8M10 12h4", "stroke": 1.6},
    "external-personeelsportaal": {"path": "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6", "stroke": 1.6}
  }
}'
occ config:app:set thematiq menu.externalApps --value='[
  {"id": "kamerstukken", "title": {"nl": "Kamerstukken", "en": "Parliamentary papers"}, "payoff": {"nl": "parlementaire documenten", "en": "parliamentary documents"}, "url": "https://www.tweedekamer.nl/kamerstukken", "icon": {"library": "book"}, "visible": true, "order": 0},
  {"id": "wetgevingsagenda", "title": {"nl": "Wetgevingsagenda", "en": "Legislative agenda"}, "payoff": {"nl": "planning van wetsvoorstellen", "en": "planning of bills"}, "url": "https://wetgevingskalender.overheid.nl/", "icon": {"library": "key"}, "visible": true, "order": 1},
  {"id": "documentair-systeem", "title": {"nl": "Documentair systeem", "en": "Records system"}, "payoff": {"nl": "archief van het ministerie", "en": "the ministry’s archive"}, "url": "https://example.org/documentair-systeem", "icon": {"library": "building"}, "visible": true, "order": 2},
  {"id": "personeelsportaal", "title": {"nl": "Personeelsportaal", "en": "HR portal"}, "payoff": {"nl": "verlof, declaraties, rooster", "en": "leave, expenses, roster"}, "url": "https://example.org/personeelsportaal", "icon": {"library": "people"}, "visible": true, "order": 3}
]'
# The words in the top bar's search field (board rijkshuisstijl/Header), per
# language: a plain entry is an English source string for the app's catalogue,
# so Dutch words would show on an English page too.
occ config:app:set thematiq search_placeholders --value='{"dossiq": {"nl": "Zoek op dossier of nota", "en": "Search by file or memo"}, "pipelinq": {"nl": "Zoek een organisatie of persoon", "en": "Search for an organisation or person"}, "launchpad": {"nl": "Zoek op het intranet", "en": "Search the intranet"}}'

# MijnOverheid (voorbeeld), the citizens' portal, goes in before the example
# set: the set adds Esther van Dam's portal account and her messages to it.
occ portaliq:example-site:install mijnoverheid-voorbeeld
occ config:app:set portaliq example_resident_demo_login --value=yes

# The case types: subsidies, Kamervragen, policy notes and the policy dossier (Woo comes with dossiq).
occ dossiq:package:install subsidie kamervragen beleidsnota beleidsdossier

# The ministry's work: Woo requests (Esther van Dam's among them), Kamervragen,
# subsidy decisions and the Wdto policy notes, with relations, contacts and
# appointments. --daily keeps its dates relative to the day the demo is viewed.
OC_PASS="$password" occ openregister:example-set:install voorbeeldzaken \
    --adopt=femke.dewit --adopt=daan.mulder --adopt=yasmin.bouzid --adopt=wouter.dijkstra \
    --adopt=lieke.brouwer --adopt=hans.koster --adopt=annemiek.vos --adopt=sophie.vanleeuwen \
    --password-from-env --daily

# The staff's start pages: Vandaag for the case workers, Mijn team for Hans
# Koster. After the example set: an example set grants sub-admin rights only on
# groups it created itself, so the mvz-* groups must come from the set, not from
# this seed. The set creates the accounts; this seed adds the rest.
occ launchpad:demo:load --seed=voorbeeldzaken-boards --retire-showcases --password="$password"

# The first-visit support dialogs of decidiq and openregister stay closed for
# the movie's cast.
for user in wouter.dijkstra daan.mulder hans.koster; do
    occ user:setting "$user" decidiq pref_support-dialog-seen 1
    occ user:setting "$user" openregister pref_support-dialog-seen 1
done

# English job titles for the cast. The voorbeeldzaken set writes each function
# in Dutch; thematiq shows the role_translations entry for the reader's
# language in the header, so an English reader sees "Senior policy officer",
# not "Senior beleidsmedewerker".
while IFS='|' read -r uid role; do
    occ user:setting "$uid" thematiq role_translations "{\"en\":\"$role\"}" </dev/null
done <<'ROLES'
wouter.dijkstra|Senior policy officer
daan.mulder|Legal adviser, Open Government Act
hans.koster|Head of Information and Parliament
femke.dewit|Open Government Act coordinator
yasmin.bouzid|Parliamentary adviser
lieke.brouwer|Grants adviser
annemiek.vos|Director of Policy
sophie.vanleeuwen|Communications adviser
ROLES

# Pipelinq's background job writes the CRM groups into the register access;
# without it the staff read none of the relations. Run it now for the snapshot.
job=$(occ background-job:list --class='OCA\Pipelinq\BackgroundJob\SyncRegisterAccessJob' --output=json \
    | php -r '$jobs = json_decode(stream_get_contents(STDIN), true); echo $jobs[0]["id"] ?? "";')
if [ -n "$job" ]; then
    occ background-job:execute "$job" --force-execute
else
    echo "Pipelinq's register access job is not registered; cron applies the CRM groups on the first start." >&2
fi

# The Nextcloud and OpenProject film (movies/op-connect): Jesse Kramer's Deck
# board "Implementatie Wdto" (and Jesse's account, when the staff seed has not
# made it). Its mail thread is in Wouter's folder Wdto / Kamer (mail/), outside
# his inbox, so the ministry film's inbox stays as it was.
setpriv --reuid=www-data --regid=www-data --init-groups php /snapshot/op-connect-deck.php "$password"
