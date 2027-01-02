#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Loads the Woo demo into a freshly installed Nextcloud, once, for the
# snapshot: Gemeente Zuiddrecht with its Woo publications in OpenCatalogi,
# and PortalIQ ready for the communications team to build a public Woo
# portal on them. base/snapshot.sh runs it as root in a container of the
# image's `apps` stage, with the demo password as its argument.
#
#   seed.sh <demo password>
set -eu

password=$1

cd /usr/src/nextcloud
occ() { setpriv --reuid=www-data --regid=www-data --init-groups php occ "$@"; }

occ app:enable thematiq
occ app:enable launchpad
occ app:enable user_oidc
occ app:enable openregister
# OpenCatalogi holds the Woo publications the portal shows.
occ app:enable opencatalogi
occ app:enable dossiq
occ config:app:set dossiq show_support_note --value=false
occ app:enable pipelinq
occ app:enable calendar
occ app:enable mail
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
occ config:system:set default_phone_region --value=NL
occ config:system:set defaultapp --value=launchpad

occ thematiq:theme:set zuiddrecht --sync-core
# One create menu: the top bar's + New button stays, the apps menu's create row is off.
occ config:app:set thematiq menu.showCreateRow --value=false
occ config:app:set thematiq menu.pinned --value='["mail","calendar","opencatalogi","portaliq"]'
occ config:app:set thematiq menu.hidden --value='["dashboard"]'

# The Zuiddrecht example set: its cast (with accounts and groups), cases,
# customer contacts and the Woo publications with their documents. The
# lhs-matrix and besluitvorming packages go first, as in the Zuiddrecht demo.
# OpenCatalogi's TOOI value lists are fetched first: without them every Woo
# publication is refused ('DiWoo metadata is incomplete'). The install exits 2
# when something did not arrive and names each; only a refusal (1) stops.
occ dossiq:package:install lhs-matrix
occ dossiq:package:install besluitvorming
occ opencatalogi:value-lists:refresh
occ openregister:example-set:install zuiddrecht --check
status=0
setpriv --reuid=www-data --regid=www-data --init-groups env OC_PASS="$password" \
    php occ openregister:example-set:install zuiddrecht --password-from-env --daily || status=$?
if [ "$status" -ne 0 ] && [ "$status" -ne 2 ]; then
    exit "$status"
fi
setpriv --reuid=www-data --regid=www-data --init-groups php cron.php

# PortalIQ goes in after the example set, so the set's portal part (Mijn
# Zuiddrecht's accounts and cases) stays out: the Woo portal is built from an
# empty page, in the movie. No sample portal either.
occ config:app:set portaliq demo_portal --value=no
occ app:enable portaliq
# The communications team edits the portal pages: members of
# zuiddrecht-communicatie may write pages, menus, media and shared blocks,
# and read the portals as PortalIQ staff do.
setpriv --reuid=www-data --regid=www-data --init-groups php -r '
require "/usr/src/nextcloud/lib/base.php";
\OCP\Server::get(\OCP\App\IAppManager::class)->loadApp("portaliq");
$groups = \OCP\Server::get(\OCA\Portaliq\Service\PageEditorService::class)->setEditorGroups(["zuiddrecht-communicatie"]);
echo "Page editor groups: ", implode(", ", $groups), "\n";'
occ group:add portaliq-medewerkers > /dev/null 2>&1 || true
occ group:adduser portaliq-medewerkers ilse.brouwer

occ launchpad:demo:load --retire-showcases

for user in $(occ user:list --output=json | php -r 'foreach (json_decode(stream_get_contents(STDIN), true) as $id => $name) { if ($id !== "admin") { echo $id, "\n"; } }'); do
    [ -n "$(occ user:setting --default-value= "$user" core lang)" ] || occ user:setting "$user" core lang en
done
# The apps menu's first-run tour is seen by every account, so it never
# covers the menu in the demo.
thematiq_version=$(occ config:app:get thematiq installed_version)
for user in $(occ user:list --output=json | php -r 'foreach (array_keys(json_decode(stream_get_contents(STDIN), true)) as $id) { echo $id, "\n"; }'); do
    occ user:setting "$user" thematiq apps_menu_walkthrough_seen_version "$thematiq_version"
    # A demo shows no donation request, and no first-visit tour over the
    # editor: PortalIQ's support note and walkthrough count as seen.
    occ user:setting "$user" portaliq support-dialog-seen 1
    occ user:setting "$user" portaliq walkthrough_completed_version 999.0.0
done

for group in dossiq-medewerkers behandelaars sales klantcontact; do
    for user in pieter marieke sanne; do
        occ group:adduser "$group" "$user"
    done
done

setpriv --reuid=www-data --regid=www-data --init-groups php /opt/demo-base/workday.php seed /snapshot/workday.json

# Keycloak runs on plain http on localhost. The provider itself is registered
# on the first start: user_oidc encrypts its client secret with the instance secret.
occ config:app:set user_oidc allow_insecure_http --value=1 --type=boolean --lazy
