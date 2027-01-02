#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Loads the education setup (Zuiddrecht College) into a freshly installed
# Nextcloud, once, for the snapshot. base/snapshot.sh runs it as root in a
# container of the image's `apps` stage, with the demo password as its argument.
#
#   seed.sh <demo password>
set -eu

password=$1
cd /usr/src/nextcloud
occ() { setpriv --reuid=www-data --regid=www-data --init-groups php occ "$@"; }

# thematiq goes in before the school's example set. No pupils' portal: only
# portals with designed boards are in the workspace demos (Ruben, 4 Dec), and
# the set skips its portal when PortalIQ is not installed.
occ app:enable thematiq
occ app:enable openregister
occ app:enable learniq
# The school type (voortgezet onderwijs), stored in learniq's settings object.
occ learniq:setup --segment vo
occ app:enable launchpad
occ app:enable user_oidc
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
occ config:app:set thematiq menu.hidden --value='["dashboard"]'
occ background:cron

occ config:system:set default_language --value=nl
occ config:system:set default_locale --value=nl_NL
occ config:system:set default_phone_region --value=NL
occ config:system:set defaultapp --value=launchpad
occ config:app:set user_oidc allow_insecure_http --value=1 --type=boolean --lazy

# Zuiddrecht College's house style, also applied to Nextcloud's own theming.
occ thematiq:theme:set vaartveld --sync-core
# One create menu: the top bar's + New button stays, the apps menu's create row is off.
occ config:app:set thematiq menu.showCreateRow --value=false
occ theming:config name "Zuiddrecht College"
occ theming:config slogan "Demo-omgeving, alle gegevens zijn verzonnen"
occ theming:config url "https://github.com/ConductionNL/workspace-demo"

# The school: staff, pupils and a parent, classes, courses, the timetable and
# assignments in learniq. One load.
occ learniq:example-set:load vo

# Every account of the set signs in with the demo password, here and through
# Keycloak (the same user names).
for uid in $(occ user:list --output=json | php -r 'foreach (array_keys(json_decode(stream_get_contents(STDIN), true)) as $u) { if ($u !== "admin") echo $u, "\n"; }'); do
    OC_PASS="$password" occ user:resetpassword --password-from-env "$uid" > /dev/null
done

# Start pages for teacher, mentor, pupil and administration (nl and en).
occ launchpad:demo:load --seed zuiddrecht-college-boards

# Each person's timetable as a calendar ("Lesrooster"), subscribed to learniq's
# feed on the address Nextcloud reaches itself on; cron fills it after the start.
occ config:app:set dav webcalAllowLocalAccess --value=yes
for uid in vo-docent-01 vo-docent-03 vo-leerling-121 vo-administratie-01; do
    url=$(occ learniq:timetable:feed-address "$uid" --base-url=http://localhost)
    occ dav:create-subscription "$uid" Lesrooster "$url"
done
