#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Loads the Northwind setup (a small company that rolls out Nextcloud and
# OpenProject for public organisations; it does not exist) into a freshly
# installed Nextcloud, once, for the snapshot. base/snapshot.sh runs it as root
# in a container of the image's `apps` stage, with the demo password as its
# argument.
#
#   seed.sh <demo password>
set -eu

password=$1
cd /usr/src/nextcloud
occ() { setpriv --reuid=www-data --regid=www-data --init-groups php occ "$@"; }

for app in thematiq user_oidc calendar mail deck contacts; do
    occ app:enable "$app"
done
occ app:disable firstrunwizard
# Launchpad is the start page. The Dashboard app stays enabled because its
# widget-items API feeds the Launchpad cards that show a Nextcloud widget
# ("Unread mail", "Recente bestanden"); it is never pinned and stays out of
# the menu (menu.hidden).
occ app:enable dashboard
# Stops the build when an app's register did not import in full (base/register-import-check.sh).
sh /snapshot/register-import-check.sh
occ config:app:set thematiq menu.hidden --value='["dashboard"]'
occ background:cron
occ config:app:set user_oidc allow_insecure_http --value=1 --type=boolean --lazy

occ config:system:set default_language --value=en
occ config:system:set default_locale --value=en_GB
occ config:system:set default_phone_region --value=NL
occ config:system:set defaultapp --value=files

# The Conduction look the stage's boards are drawn in (design-system's
# "conduction" system is thematiq's conduction-new set), under Northwind's name.
occ thematiq:theme:set conduction-new --sync-core
# One create menu: the top bar's + New button stays, the apps menu's create row is off.
occ config:app:set thematiq menu.showCreateRow --value=false
occ theming:config name "Northwind"
occ theming:config slogan "Demo environment, all data is made up"
occ theming:config url "https://github.com/ConductionNL/workspace-demo"
# The login page in Northwind's words (the set's own copy says Conduction).
occ config:app:set thematiq login_copy --value="$(cat /snapshot/login-copy.json)"

# The cast. Bas Hendriks (the ministry) and Jana Köhler (Stadtwerke Kassel) are
# outside contacts: they only write mail.
group=northwind
occ group:add "$group" --display-name=Northwind
while IFS='|' read -r uid name mail; do
    OC_PASS="$password" occ user:add --password-from-env --display-name="$name" --group="$group" --email="$mail" "$uid"
    occ user:setting "$uid" core lang en
    occ user:setting "$uid" core locale en_GB
done <<PEOPLE
olivia.brandt|Olivia Brandt|olivia@northwind-projects.test
tom.achterberg|Tom Achterberg|tom@northwind-projects.test
priya.raman|Priya Raman|priya@northwind-projects.test
PEOPLE
occ user:profile olivia.brandt role "Delivery lead" 2>/dev/null || true
occ user:profile tom.achterberg role "Integration engineer" 2>/dev/null || true
occ user:profile priya.raman role "Developer" 2>/dev/null || true

# The Deck board the film follows, Olivia's, shared with Tom.
setpriv --reuid=www-data --regid=www-data --init-groups php /snapshot/deck.php
