#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Loads the business setup (Zuidwaard Installatietechniek, an installer of heat
# pumps and solar panels) into a freshly installed Nextcloud, once, for the
# snapshot. base/snapshot.sh runs it as root in a container of the image's
# `apps` stage, with the demo password as its argument.
#
#   seed.sh <demo password>
set -eu

password=$1
cd /usr/src/nextcloud
occ() { setpriv --reuid=www-data --regid=www-data --init-groups php occ "$@"; }

for app in thematiq openregister launchpad pipelinq shillinq humaniq planninq portaliq buildiq user_oidc calendar mail; do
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

occ config:system:set default_language --value=nl
occ config:system:set default_locale --value=nl_NL
occ config:system:set default_phone_region --value=NL
occ config:system:set defaultapp --value=launchpad
occ config:app:set user_oidc allow_insecure_http --value=1 --type=boolean --lazy

# Zuidwaard's own house style, before the apps load their data. --sync-core
# does not set the name; the brand block and the login footer read it.
occ thematiq:theme:set zuidwaard --sync-core
# One create menu: the top bar's + New button stays, the apps menu's create row is off.
occ config:app:set thematiq menu.showCreateRow --value=false
occ theming:config name "Zuidwaard Installatietechniek"
occ theming:config slogan "Demo-omgeving, alle gegevens zijn verzonnen"
occ theming:config url "https://github.com/ConductionNL/workspace-demo"

# Mijn Zuidwaard, the customers' portal, goes in before the example set: the
# set adds Wilma Brands' portal account to it. The portal shows the e-mail
# sign-in and a one-click demo sign-in for Wilma.
occ portaliq:example-site:install mijn-zuidwaard
occ config:app:set portaliq email_link_signin --value=1
occ config:app:set portaliq example_resident_demo_login --value=yes

# The company: staff, customers, leads and quotes (pipelinq), invoices and the
# payment run (shillinq), staff, contracts and leave (humaniq), field jobs,
# crews and the maintenance round (planninq). --daily keeps its dates relative
# to the day the demo is viewed.
OC_PASS="$password" occ openregister:example-set:install zuidwaard --password-from-env --daily
# One cron run fills what the apps derive from the set (planning, receivables).
setpriv --reuid=www-data --regid=www-data --init-groups php cron.php

# Start pages for owner, sales, planner, technician and finance (nl and en).
occ launchpad:demo:load --seed zuidwaard-boards

# The top bar's tabs are per person: the company's own apps, in work order.
while read -r uid; do
    occ user:setting "$uid" thematiq menu.pinned '["launchpad","pipelinq","planninq","shillinq","humaniq","calendar"]'
done < /snapshot/staff.txt
