#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Loads the Zuiddrecht demo into a freshly installed Nextcloud, once, for the
# snapshot. base/snapshot.sh runs it as root in a container of the image's
# `apps` stage, with the demo password as its argument.
#
#   seed.sh <demo password>
set -eu

password=$1

cd /usr/src/nextcloud
occ() { setpriv --reuid=www-data --regid=www-data --init-groups php occ "$@"; }

occ app:enable thematiq
occ app:enable launchpad
occ app:enable integration_openproject
occ app:enable user_oidc
# Case management and customer contact, both on OpenRegister. Enabled before
# the demo boards load, so their widgets and tiles are placed.
occ app:enable openregister
# OpenCatalogi publishes the Woo decisions of the story's cases.
occ app:enable opencatalogi
occ app:enable dossiq
# A demo shows no donation request: dossiq's support note stays off for everyone.
occ config:app:set dossiq show_support_note --value=false
occ app:enable pipelinq
# The other Conduction apps the hosted tenant enables, so the apps menu and the
# example set match cloud.zuiddrecht.nl: documents, the software catalogue,
# bookkeeping, the portal, decision-making, the app builder, the secrets
# vault, the AI agents and the app versions page. Enabled before the example
# set, which fills every enabled app.
for app in filinq stackiq shillinq portaliq decidiq buildiq keepiq hermiq versioniq; do
    occ app:enable "$app"
done
occ app:enable calendar
occ app:enable mail
occ app:disable firstrunwizard
# Launchpad is the start page. The Dashboard app stays enabled because its
# widget-items API feeds the Launchpad cards that show a Nextcloud widget
# ("Unread mail", "Recente bestanden"); it is never pinned and stays out of
# the menu (menu.hidden).
occ app:enable dashboard
occ background:cron

# English by default; every user can switch to Dutch in their personal settings.
occ config:system:set default_language --value=en
occ config:system:set default_locale --value=en_GB
occ config:system:set default_phone_region --value=NL
occ config:system:set defaultapp --value=launchpad

occ thematiq:theme:set zuiddrecht --sync-core
# One create menu: the top bar's + New button stays, the apps menu's create row is off.
occ config:app:set thematiq menu.showCreateRow --value=false
# The apps pinned to the top bar for everyone who has not chosen their own.
occ config:app:set thematiq menu.pinned --value='["mail","calendar","dossiq","pipelinq"]'
occ config:app:set thematiq menu.hidden --value='["dashboard"]'

# The Zuiddrecht example set is the story: its cast (employees, residents and
# businesses, with accounts and groups), the cases, customer contacts and Woo
# publications of every enabled app, and OpenRegister's mock BRP and KVK
# registers with a row for every cast person and business. The set changes
# the enforcement matrix dossiq installs with its lhs-matrix package, so that
# package is installed first. The check writes nothing; the install exits 2
# when something did not arrive and names each, which leaves the rest of the
# demo usable, so only a refusal (1) stops the build. --daily keeps the dates
# of the cases following the day the demo is viewed.
# Euro-Office opens the documents on a case in the browser (--with office).
occ app:enable eurooffice
occ dossiq:package:install lhs-matrix
# Administrative decision-making: the college, council and mandate decisions
# (case type College-besluit and its route to Besluit genomen).
occ dossiq:package:install besluitvorming
# OpenCatalogi's TOOI value lists, which cron would fetch later: without them
# every Woo publication of the set is refused ('DiWoo metadata is incomplete').
# Needs outbound HTTPS to repository.officiele-overheidspublicaties.nl.
occ opencatalogi:value-lists:refresh
occ openregister:example-set:install zuiddrecht --check
status=0
setpriv --reuid=www-data --regid=www-data --init-groups env OC_PASS="$password" \
    php occ openregister:example-set:install zuiddrecht --password-from-env --daily || status=$?
if [ "$status" -ne 0 ] && [ "$status" -ne 2 ]; then
    exit "$status"
fi
# One cron run carries each case's handling teams to the read rules, so the
# college and the team leads can open the cases they sign off or decide.
# With all fifteen tenant apps enabled, this first run fetches more than
# PHP's 512 MB default holds, so this one process runs without the limit.
setpriv --reuid=www-data --regid=www-data --init-groups php -d memory_limit=-1 cron.php

# The example set carries its own pinned apps (dossiq and pipelinq) and writes them
# over the value set above. This tenant pins Mail and Calendar first, so set it again
# now that the set is in; the smoke test checks this value.
occ config:app:set thematiq menu.pinned --value='["mail","calendar","dossiq","pipelinq"]'

# Demo users, groups and the boards of identity.conduction.nl/screens, in
# every language the seed ships: each user reads them in their own language.
# After the example set, so the boards see its users and groups; pieter is
# the set's account and keeps it.
occ launchpad:demo:load --retire-showcases

# Every account reads the demo in its language (English; DEMO_LANGUAGE switches it
# at the first start). An account without one would follow the visitor's browser,
# so a Dutch browser saw the team lead's page in Dutch and pieter's in English.
for user in $(occ user:list --output=json | php -r 'foreach (json_decode(stream_get_contents(STDIN), true) as $id => $name) { if ($id !== "admin") { echo $id, "\n"; } }'); do
    [ -n "$(occ user:setting --default-value= "$user" core lang)" ] || occ user:setting "$user" core lang en
done
# pieter knows his workplace: the launchpad seed marks its walkthrough seen for
# him (walkthroughSeenVersion), and so is the apps menu's tour.
occ user:setting pieter thematiq apps_menu_walkthrough_seen_version "$(occ config:app:get thematiq installed_version)"
# Hanneke closed the case system's maintenance notice (board LpManagement draws
# her page without it; the team lead's and the intranet's still show it).
occ user:setting hanneke launchpad pref_dismissed-notices '["5d0c3a91-7e2b-4f60-9a1d-2b8e6c4f0a12"]'

# The permits team works the cases and the customer side too.
for group in dossiq-medewerkers behandelaars sales klantcontact; do
    for user in pieter marieke sanne; do
        occ group:adduser "$group" "$user"
    done
done

# The calendar of the day for the main characters, and a weather location
# (base/workday.php). The first start moves the events to the day the demo
# starts and gives every person a Mail account on the demo's mail server.
setpriv --reuid=www-data --regid=www-data --init-groups php /opt/demo-base/workday.php seed /snapshot/workday.json

# OpenProject runs next to Nextcloud on localhost, which Nextcloud otherwise refuses to call.
occ config:system:set allow_local_remote_servers --value=true --type=boolean
# Keycloak runs on plain http on localhost. The provider itself is registered
# on the first start: user_oidc encrypts its client secret with the instance secret.
occ config:app:set user_oidc allow_insecure_http --value=1 --type=boolean --lazy
