#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Loads the La Frankendesk demo into a freshly installed Nextcloud, once, for
# the snapshot. base/snapshot.sh runs it as root in a container of the image's
# `apps` stage, with the demo password as its argument.
#
#   seed.sh <demo password>
set -eu

password=$1

cd /usr/src/nextcloud
occ() { setpriv --reuid=www-data --regid=www-data --init-groups php occ "$@"; }

occ app:enable thematiq
occ app:enable launchpad
occ app:enable openregister
# Case handling and customer contact, both on OpenRegister.
occ app:enable dossiq
# A demo shows no donation request: dossiq's support note stays off for everyone.
occ config:app:set dossiq show_support_note --value=false
occ app:enable pipelinq
occ app:enable eurooffice
occ app:enable user_oidc
# Calendar, contacts, task boards and Talk, so their launchpad tiles appear.
occ app:enable calendar contacts deck spreed
# Mail, with a mailbox per person on the demo's mail server (base/mail).
occ app:enable mail
# Tasks and decidiq go in before the example set: the movie's task lands in
# Tasks, and decidiq's part of the set writes the approval route and the draft
# decision.
occ app:enable tasks decidiq
occ app:disable firstrunwizard
# Launchpad is the start page. The Dashboard app stays enabled because its
# widget-items API feeds the Launchpad cards that show a Nextcloud widget
# ("Unread mail", "Recente bestanden"); it is never pinned and stays out of
# the menu (menu.hidden).
occ app:enable dashboard
# Stops the build when an app's register did not import in full (base/register-import-check.sh).
sh /snapshot/register-import-check.sh
occ background:cron

occ config:system:set default_language --value=en
occ config:system:set default_locale --value=en_GB
occ config:system:set defaultapp --value=launchpad
# Cron writes the links in notifications, such as Approve on a step of an
# approval route, from this address. The default port; a container started
# with NEXTCLOUD_URL uses that instead (image/frankendesk.config.php).
occ config:system:set overwrite.cli.url --value=http://localhost:8700
# A new account starts with an empty home, not with Nextcloud's sample files
# (Mother's day.odt, Pitch deck.odp, ...), so the Documents widget on Today
# shows the office's own documents (start-page.php). Set before the Launchpad
# seed makes the accounts: a home folder is filled once.
occ config:system:set skeletondirectory --value=''
occ config:system:set templatedirectory --value=''

# The office server and the identity provider run next to Nextcloud, on the
# demo's own Docker network.
occ config:system:set allow_local_remote_servers --value=true --type=boolean
# The demo runs on plain http on localhost. The Keycloak provider itself is
# registered on the first start: user_oidc encrypts its client secret with
# the instance secret.
occ config:app:set user_oidc allow_insecure_http --value=1 --type=boolean --lazy

# La Frankendesk's own layout in La Suite's design language on every Nextcloud
# surface, the login page included.
occ thematiq:theme:set frankendesk --sync-core
occ theming:config name "La Frankendesk"
# The organisation the workplace belongs to: the frankendesk set shows it under
# the logo in the top bar (board Header), where the name is already the logo.
occ theming:config slogan "Joint Office for Shared Workplaces"
# Board AppMenu: the office's own systems under "Systemen van het bureau",
# each opening in a new tab (thematiq's external apps, the list an
# administrator keeps in Menu settings). The portals are fictional. Keycloak
# and the staff portal take the line icons the board draws (thematiq#2959).
occ config:app:set thematiq menu.externalApps --value='[{"id":"keycloak","title":"Keycloak","payoff":{"nl":"accounts en realms","en":"accounts and realms"},"url":"http://localhost:8702/admin/","icon":{"library":"shield-line"},"order":0},{"id":"personeel","title":{"nl":"Personeelsportaal","en":"HR portal"},"payoff":{"nl":"verlof en declaraties","en":"leave and expenses"},"url":"https://personeel.frankendesk.example/","icon":{"library":"person-line"},"order":1},{"id":"uren","title":{"nl":"Urenregistratie","en":"Time sheets"},"payoff":{"nl":"uren per werkplek","en":"hours per workplace"},"url":"https://uren.frankendesk.example/","icon":{"library":"chart"},"order":2},{"id":"status","title":{"nl":"Statuspagina","en":"Status page"},"payoff":{"nl":"storing en onderhoud","en":"outages and maintenance"},"url":"http://localhost:8700/status.php","icon":{"library":"support"},"order":3}]'

# Boards AppMenu and Header draw no Create row, no quick add button and no
# contacts button, and the Dashboard, Photos and Activity apps are not part of the menu, nor
# are PortalIQ and buildiq, which serve the citizen portal (thematiq's menu
# settings, the defaults an administrator sets in Menu settings).
occ config:app:set thematiq menu.showCreateRow --value=false
occ config:app:set thematiq menu.showCreateButton --value=false
occ config:app:set thematiq menu.showContactsMenu --value=false
occ config:app:set thematiq menu.hidden --value='["dashboard","photos","activity","mail","portaliq","buildiq"]'
# Nextcloud 34 and later end the apps menu with an "App store" tile for accounts
# without admin rights; board AppMenu has none. Core's own switch hides it.
occ config:app:set core appstore_link_shown --value=false --type=boolean
# Board AppMenu's twelve apps fit above the fold, so the menu needs no "Meer"
# toggle and its footer shows "Appmenu instellen" and "12 apps, 4 systemen".
occ config:app:set thematiq menu.rowsAboveFold --value=3
# Board AppMenu lists twelve apps in this order (Ruben, 5 Dec: install the
# parts the boards show). Docs, Euro-Office, Element, OpenProject and XWiki
# have no navigation entry of their own, so each is a link tile (a grouped
# app with a local href): Nextcloud forwards /docs/, /element/, /openproject/
# and /xwiki/ to the compose profiles of the same names (image/apache.conf);
# Euro-Office opens documents from Files. The other texts and glyphs are the
# frankendesk set's own; an administrator's groups replace the set's list.
occ config:app:set thematiq app_menu_config --value='{
  "groups": [{"title": {"nl": "Apps", "en": "Apps"}, "apps": [
    {"id": "launchpad", "title": {"nl": "Vandaag", "en": "Today"}, "description": {"nl": "launchpad, de start van de dag", "en": "launchpad, the start of the day"}},
    {"id": "dossiq", "description": {"nl": "zaken gedeelde werkplekken", "en": "shared workplace cases"}},
    {"id": "pipelinq", "description": {"nl": "organisaties en contact", "en": "organisations and contact"}},
    {"id": "files", "title": {"nl": "Bestanden", "en": "Files"}, "description": {"nl": "documenten en mappen", "en": "documents and folders"}},
    {"id": "docs", "title": "Docs", "description": {"nl": "samen schrijven", "en": "writing together"}, "href": "/docs/"},
    {"id": "eurooffice", "title": "Euro-Office", "description": {"nl": "tekst, rekenblad, presentatie", "en": "text, spreadsheet, presentation"}, "href": "/apps/files/"},
    {"id": "calendar", "title": {"nl": "Agenda", "en": "Calendar"}, "description": {"nl": "afspraken en zalen", "en": "appointments and rooms"}},
    {"id": "element", "title": "Element", "description": {"nl": "gesprekken en kanalen", "en": "conversations and channels"}, "href": "/element/"},
    {"id": "spreed", "title": {"nl": "Meet", "en": "Meet"}, "description": {"nl": "videogesprekken", "en": "video calls"}},
    {"id": "openproject", "title": "OpenProject", "description": {"nl": "projecten en planning", "en": "projects and planning"}, "href": "/openproject/"},
    {"id": "xwiki", "title": "XWiki", "description": {"nl": "runbooks en kennis", "en": "runbooks and knowledge"}, "href": "/xwiki/"},
    {"id": "contacts", "title": {"nl": "Contacten", "en": "Contacts"}, "description": {"nl": "collega'"'"'s van het bureau", "en": "colleagues at the office"}}
  ]}],
  "app_icons": {
    "docs": {"path": "M6 3h9l5 5v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v6h6M8 13h8M8 17h5", "stroke": 1.6},
    "element": {"path": "M4 5h16v11H9l-5 4zM8 9h8M8 12h5", "stroke": 1.6},
    "openproject": {"path": "M4 5h16v2H4zM4 11h10v2H4zM4 17h13v2H4z", "stroke": 1.6},
    "xwiki": {"path": "M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h11", "stroke": 1.6}
  }
}'

# Demo users, groups and boards, with their texts in English and Dutch.
occ launchpad:demo:load --seed=frankendesk-boards --retire-showcases --password="$password"
# Deck gives every account a "Welcome to Nextcloud Deck!" board on its first
# visit, and its cards then fill the Documents widget. The demo's boards come
# from the example set instead.
for u in ines anneli lukas matteo aoife; do
    occ user:setting "$u" deck firstRun no
done

# Demo cases, tasks, clients and leads. The digital policy unit handles cases
# and sees the customers; snapshot/demo.sql hands them the cases.
occ dossiq:demo:seed
occ pipelinq:demo:seed
# Stadt Freiburg and its onboarding, as boards PqOrganisation and DqCase draw
# them: the organisation onboarding and workplace management case types (the
# cases of board DqCases look theirs up), then the frankendesk example set
# (OpenRegister's cast, Pipelinq's client, contacts and contact moments,
# Dossiq's case 2026-0412, and the movie's hot-desking policy case 2026-0421 on
# the beleidsnota case type with its Deck board, and decidiq's approval route
# and draft decision). Ines, Anneli, Lukas and Matteo come from the Launchpad
# seed, so the set adopts them; its dates follow the day the demo is viewed.
occ dossiq:package:install organisatie-onboarding werkplek-beheer beleidsnota burgerzaken woo-verzoek
# Mijn Lindenmark, the citizen portal of boards frankendesk/PtHeader to
# PtMyData, goes in after the burgerzaken case types and before the example
# set: the set adds Noor Lindqvist's portal account, her mandates and messages
# and the Verhuizing doorgeven form (drawn by buildiq) to it. It is the demo's
# only portal: PortalIQ's own "Open Catalogi" sample portal stays out. Noor
# signs in with one click (the example resident's demo login).
occ config:app:set portaliq demo_portal --value=no
occ app:enable buildiq portaliq
occ portaliq:example-site:install mijn-lindenmark
occ config:app:set portaliq example_resident_demo_login --value=yes
export OC_PASS="$password"
occ openregister:example-set:install frankendesk --adopt ines --adopt anneli --adopt lukas --adopt matteo --password-from-env --daily
unset OC_PASS
# decidiq's first-visit support dialog stays closed for the movie's cast.
for u in ines matteo lukas; do
    occ user:setting "$u" decidiq pref_support-dialog-seen 1
done
# Dossiq's navigation (board Sidebar) and Ines's case list (board DqCases) come
# with Dossiq's frankendesk example set (menu_overlay), installed above.
for user in ines lukas aoife matteo; do
    occ group:adduser behandelaars "$user"
    occ group:adduser sales "$user"
done
# Board LpTeamLead: Anneli's "Lead time per case type" card and lead-time figure
# read Dossiq's /api/doorlooptijd/metrics, a report over every case that Dossiq
# answers only for its controllers and beheerders groups (403 otherwise). The
# team lead oversees the whole unit's cases, so she is a controller (the kvk set
# does the same for Ruud).
occ group:adduser controllers anneli
# Board Header: Ines's top bar pins Today, Files, Docs, Dossiq and Calendar beside
# the apps button (thematiq's per-person pins, the same setting a drag onto the
# bar saves), and her role reads under her name (the account's role property).
# The names beside the pinned apps, as the board's links (thematiq's "Show
# titles in the top bar").
occ config:app:set thematiq menu.topBarTitles --value=true
# Docs is a link tile; thematiq#2937 draws a pin for one.
occ user:setting ines thematiq menu.pinned '["launchpad","files","docs","dossiq","calendar"]'
occ user:profile ines role 'Shared workplace adviser'
# Board Sidebar: Ines pinned two views of Dossiq's case list under My views
# (Dossiq's frankendesk example set ships them as default views); the list is
# her own preference, the one Add to menu in the Filters panel saves.
occ user:setting ines dossiq pref_cn_saved_view_menu '[{"id":"default:onboardings-this-month","page":"Cases","name":"Onboardings this month"},{"id":"default:awaiting-organisation","page":"Cases","name":"Waiting on the organisation"}]'
# Pipelinq's first-run wizard asks for a currency and an organisation; the
# demo answers it.
occ config:app:set pipelinq currency --value=EUR
occ config:app:set pipelinq receipt_company_name --value="Joint Office for Shared Workplaces"
occ config:app:set pipelinq demo_data_decided --value=1
occ config:app:set pipelinq setup_dismissed_version --value=1

# The calendar of the day for the digital policy unit, and Brussels as the
# weather location (base/workday.php). The first start moves the events to the
# day the demo starts and gives every person a Mail account on the demo's
# mail server.
setpriv --reuid=www-data --regid=www-data --init-groups php /opt/demo-base/workday.php seed /snapshot/workday.json

# Ines's Today: her documents, four English customer questions from the
# organisations the office works for, and three papers for decision on their
# route, through the apps' own APIs on a web server that lives for this step
# only. Before the bell's two notifications: the questions and the route
# notify too, and snapshot/demo.sql keeps only the last two of hers.
setpriv --reuid=www-data --regid=www-data --init-groups php -S 127.0.0.1:8099 -t /usr/src/nextcloud >/tmp/php-server.log 2>&1 &
server=$!
tries=0
until curl -fs http://127.0.0.1:8099/status.php >/dev/null; do
    tries=$((tries + 1)); [ "$tries" -lt 30 ] || { cat /tmp/php-server.log >&2; exit 1; }; sleep 1
done
php /snapshot/start-page.php http://127.0.0.1:8099 "$password" || { kill "$server"; cat /tmp/php-server.log >&2; exit 1; }
kill "$server"

# Board Header: the bell in Ines's top bar carries 2. These are the two;
# snapshot/demo.sql clears the notifications earlier steps gave her (the
# example set and the Launchpad seed), as she would with "Dismiss all". A
# release without the notifications app's admin command leaves the bell
# empty; the seed goes on.
for msg in \
    "Stadt Freiburg has delivered the documents for 2026-0412" \
    "Anneli asks you to read policy note 2026-0421 today"; do
    occ notification:generate ines "$msg" </dev/null \
        || echo "Could not notify ines; the bell stays empty." >&2
done
