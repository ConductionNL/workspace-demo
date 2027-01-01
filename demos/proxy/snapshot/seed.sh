#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Loads the Proxy demo into a freshly installed Nextcloud, once, for the
# snapshot. Proxy is the workspace of a Nextcloud partner's servicedesk: the
# engineers start their day in Launchpad (board proxyservices/LpEngineer) and
# run a customer change as a case in Dossiq (board proxyservices/DqCase), in
# the proxyservices house style. A workspace only: no public site, no portal.
# base/snapshot.sh runs it as root in a container of the image's `apps` stage,
# with the demo password as its argument.
#
#   seed.sh <demo password>
set -eu

password=$1
cd /usr/src/nextcloud
occ() { setpriv --reuid=www-data --regid=www-data --init-groups php occ "$@"; }

for app in thematiq calendar mail openregister dossiq launchpad; do
    occ app:enable "$app"
done
occ app:disable firstrunwizard || true
# Launchpad is the start page. The Dashboard app stays enabled because its
# widget-items API feeds the Launchpad cards that show a Nextcloud widget; it is
# never pinned and stays out of the menu (menu.hidden below).
occ app:enable dashboard || true
occ background:cron

occ config:system:set default_language --value=nl
occ config:system:set default_locale --value=nl_NL
occ config:system:set defaultapp --value=launchpad
# A new account starts with an empty home, not with Nextcloud's sample files.
# Set before the accounts are made: a home folder is filled once.
occ config:system:set skeletondirectory --value=''
occ config:system:set templatedirectory --value=''

# The proxyservices house style; --sync-core does not set the name. It is
# another organisation's style, so the demo confirms it first, as an
# administrator does on Thematiq's admin page (./demo style --confirm does the same).
occ config:app:set thematiq restricted_set_confirmations \
    --value="{\"proxyservices\":{\"uid\":\"admin\",\"at\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}}"
occ thematiq:theme:set proxyservices --sync-core
occ theming:config name "Proxy"
occ theming:config slogan "Demo-omgeving, alle gegevens zijn verzonnen · powered by Conduction"

# The accounts: the servicedesk of board proxyservices/LpEngineer. The mail
# domain is the demo's own (proxy.demo.example), so mail stays apart from the
# other demos on the shared GreenMail.
add_user() { # uid, display name, group...
    uid=$1 name=$2; shift 2
    groups=
    for group in "$@"; do groups="$groups --group $group"; done
    # shellcheck disable=SC2086
    OC_PASS="$password" occ user:add --password-from-env --display-name "$name" $groups "$uid"
    occ user:setting "$uid" settings email "$uid@proxy.demo.example"
    occ user:setting "$uid" core lang nl
    occ user:setting "$uid" core locale nl_NL
}
occ user:setting admin core lang nl
occ user:setting admin core locale nl_NL

occ group:add --display-name "Servicedesk" servicedesk
occ group:add --display-name "Linux-engineers" engineers
add_user sander.vos "Sander Vos" servicedesk engineers
add_user mirthe.deboer "Mirthe de Boer" servicedesk engineers
add_user daan.vermeer "Daan Vermeer" servicedesk engineers

occ files:scan --all > /dev/null

# The start page: launchpad's proxyservices-boards seed builds board
# proxyservices/LpEngineer for the engineers. Launchpad is always the start
# app; a launchpad without that seed shows its own default page, and the board
# loads as soon as the seed is in the image.
if [ -f custom_apps/launchpad/data/demo-seed/proxyservices-boards.json ]; then
    occ launchpad:demo:load --seed proxyservices-boards
else
    echo "This launchpad ships no proxyservices-boards seed; its default start page is used."
fi

# Dossiq: the customer changes as cases (board proxyservices/DqCase), from
# dossiq's proxyservices example set. A dossiq without that set starts empty.
# The set finds its case type, statuses and fields by lookup, so the
# proxy-change case type package is installed first.
# The seed creates all three demo accounts above, so the set adopts them all.
if [ -f custom_apps/dossiq/lib/Settings/example-sets/proxyservices.json ]; then
    occ dossiq:package:install proxy-change
    OC_PASS="$password" occ openregister:example-set:install proxyservices --adopt sander.vos --adopt mirthe.deboer --adopt daan.vermeer --password-from-env \
        || echo "The proxyservices example set did not install; Dossiq starts empty." >&2
else
    echo "This dossiq ships no proxyservices example set; Dossiq starts empty."
fi

# A demo shows no donation request: the first-open support note counts as seen
# for every account in the Conduction apps it carries.
occ user:list --output=json | php -r 'foreach (array_keys(json_decode(stream_get_contents(STDIN), true)) as $uid) { echo $uid, "\n"; }' \
    | while read -r uid; do
        for app in openregister dossiq launchpad; do
            occ user:setting "$uid" "$app" pref_support-dialog-seen 1 </dev/null
        done
    done

# The top bar's tabs for everyone who has not chosen their own: the workplace
# first, then the servicedesk's own apps. The Dashboard stays out of the menu.
occ config:app:set thematiq menu.pinned --value='["launchpad","dossiq","files","calendar","mail"]'
occ config:app:set thematiq menu.hidden --value='["dashboard","photos","activity","openregister"]'
occ config:app:set thematiq menu.topBarTitles --value=true
