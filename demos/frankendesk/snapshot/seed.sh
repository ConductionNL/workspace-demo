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
occ app:enable pipelinq
occ app:enable eurooffice
occ app:enable user_oidc
# Calendar, contacts, task boards and Talk, so their launchpad tiles appear.
occ app:enable calendar contacts deck spreed
# Mail, with a mailbox per person on the demo's mail server (base/mail).
occ app:enable mail
occ app:disable firstrunwizard
occ background:cron

occ config:system:set default_language --value=en
occ config:system:set default_locale --value=en_GB
occ config:system:set defaultapp --value=launchpad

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
# administrator keeps in Menu settings). The portals are fictional.
occ config:app:set thematiq menu.externalApps --value='[{"id":"keycloak","title":"Keycloak","payoff":"accounts en realms","url":"http://localhost:8702/admin/","icon":{"library":"shield"},"order":0},{"id":"personeel","title":"Personeelsportaal","payoff":"verlof en declaraties","url":"https://personeel.frankendesk.example/","icon":{"library":"people"},"order":1},{"id":"uren","title":"Urenregistratie","payoff":"uren per werkplek","url":"https://uren.frankendesk.example/","icon":{"library":"chart"},"order":2},{"id":"status","title":"Statuspagina","payoff":"storing en onderhoud","url":"http://localhost:8700/status.php","icon":{"library":"support"},"order":3}]'

# Boards AppMenu and Header draw no Create row, no quick add button and no
# contacts button, and the Dashboard app is not part of the menu (thematiq's
# menu settings, the defaults an administrator sets in Menu settings).
occ config:app:set thematiq menu.showCreateRow --value=false
occ config:app:set thematiq menu.showCreateButton --value=false
occ config:app:set thematiq menu.showContactsMenu --value=false
occ config:app:set thematiq menu.hidden --value='["dashboard"]'

# Demo users, groups and boards, with their texts in English and Dutch.
occ launchpad:demo:load --seed=frankendesk-boards --retire-showcases --password="$password"

# Demo cases, tasks, clients and leads. The digital policy unit handles cases
# and sees the customers; snapshot/demo.sql hands them the cases.
occ dossiq:demo:seed
occ pipelinq:demo:seed
# Dossiq's navigation as board Sidebar draws it for the digital policy unit:
# the handler's own entry reads My cases, the case types sit in the main list
# after the cases, the case objects entry is not part of the story, and the
# organisations come before the people. Dossiq applies this overlay over its
# simple structure profile (menu_overlay); every label is one Dossiq translates.
occ config:app:set dossiq menu_overlay --value='{"menu":[{"id":"WorkGroup","label":"My cases"},{"id":"CaseTypesMenu","section":"main","order":29},{"id":"OrganisationsMenu","order":81},{"id":"Contacts","order":83}],"removals":["CaseObjectsMenu"]}'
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
# Board Header: Ines's top bar pins Today, Files, Dossiq and Calendar beside
# the apps button (thematiq's per-person pins, the same setting a drag onto the
# bar saves), and her role reads under her name (the account's role property).
# The names beside the pinned apps, as the board's links (thematiq's "Show
# titles in the top bar").
occ config:app:set thematiq menu.topBarTitles --value=true
occ user:setting ines thematiq menu.pinned '["launchpad","files","dossiq","calendar"]'
occ user:profile ines role 'Adviseur gedeelde werkplekken'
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
