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

# MijnOverheid (voorbeeld), the citizens' portal, goes in before the example
# set: the set adds Esther van Dam's portal account and her messages to it.
occ portaliq:example-site:install mijnoverheid-voorbeeld
occ config:app:set portaliq example_resident_demo_login --value=yes

# The staff and their start pages: Vandaag for the case workers, Mijn team for
# Hans Koster. Before the example set, which adopts these accounts.
occ launchpad:demo:load --seed=voorbeeldzaken-boards --retire-showcases --password="$password"

# The case types: subsidies, Kamervragen and policy notes (Woo comes with dossiq).
occ dossiq:package:install subsidie kamervragen beleidsnota

# The ministry's work: Woo requests (Esther van Dam's among them), Kamervragen,
# subsidy decisions and the Wdto policy notes, with relations, contacts and
# appointments. --daily keeps its dates relative to the day the demo is viewed.
OC_PASS="$password" occ openregister:example-set:install voorbeeldzaken \
    --adopt=femke.dewit --adopt=daan.mulder --adopt=yasmin.bouzid --adopt=wouter.dijkstra \
    --adopt=lieke.brouwer --adopt=hans.koster --adopt=annemiek.vos --adopt=sophie.vanleeuwen \
    --password-from-env --daily

# decidiq's first-visit support dialog stays closed for the movie's cast.
for user in wouter.dijkstra daan.mulder hans.koster; do
    occ user:setting "$user" decidiq pref_support-dialog-seen 1
done

# Pipelinq's background job writes the CRM groups into the register access;
# without it the staff read none of the relations. Run it now for the snapshot.
job=$(occ background-job:list --class='OCA\Pipelinq\BackgroundJob\SyncRegisterAccessJob' --output=json \
    | php -r '$jobs = json_decode(stream_get_contents(STDIN), true); echo $jobs[0]["id"] ?? "";')
if [ -n "$job" ]; then
    occ background-job:execute "$job" --force-execute
else
    echo "Pipelinq's register access job is not registered; cron applies the CRM groups on the first start." >&2
fi
