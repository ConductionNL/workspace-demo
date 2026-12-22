#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Turns the bare zuiddrecht-prod tenant (https://cloud.zuiddrecht.nl) into the
# public Zuiddrecht demo. The platform installs the apps and nothing else; this
# script adds the house style, the demo users and groups, the start pages and
# the example data of demos/zuiddrecht, minus what the tenant does not have
# (Keycloak, OpenProject, ClamAV, a mail server, Calendar, Mail, Euro-Office).
#
# How a human runs it, on the Nextcloud pod of the tenant:
#
#   kubectl -n <tenant namespace> cp setup.sh <nextcloud pod>:/tmp/setup.sh
#   kubectl -n <tenant namespace> exec -it <nextcloud pod> -- sh /tmp/setup.sh
#
# It runs as root or as www-data, from any directory; occ always runs as
# www-data in /var/www/html (NC_ROOT overrides the path). It is idempotent:
# a second run changes nothing that the first one set, and only refreshes the
# dates of the example cases.
#
# What it changes:
#   - System config: English by default (en_GB), phone region NL, Launchpad as
#     the default app.
#   - thematiq: the zuiddrecht token set, the top bar pins, and the login page
#     copy that shows the public demo password.
#   - OpenRegister example set `zuiddrecht`: staff, residents and businesses
#     (fictional BRP and KVK registers), cases, customer contacts, decisions
#     and publications of every enabled app. Refreshed daily from then on.
#   - Launchpad demo: users pieter, marieke, sanne, hanneke, communicatie,
#     beheer, nieuw (and the other colleagues of the seed), groups and boards.
#   - One public password for every demo user (DEMO_PASSWORD, default below).
#   - Hardening: nobody but the platform's own administrators is in group
#     admin. The administrators are recorded on the first run, before the demo
#     adds anyone, in app config workspace_demo/platform_admins. `beheer`
#     manages the apps through their admin groups, not as Nextcloud admin.
#   - Registration (app registration): new accounts land only in group
#     demo-bezoekers, which has no rights beyond a plain account.
#
# Settings, as environment variables:
#   DEMO_PASSWORD   the public password of the demo users
#                   (default Zuiddrecht-demo-2026!)
#   NC_ROOT         the Nextcloud directory (default /var/www/html)
set -eu

PASSWORD=${DEMO_PASSWORD:-Zuiddrecht-demo-2026!}
NC_ROOT=${NC_ROOT:-/var/www/html}
VISITOR_GROUP=demo-bezoekers
# The people of the story every visitor may log in as; the README lists them.
DEMO_USERS="pieter marieke sanne hanneke communicatie beheer nieuw"

cd "$NC_ROOT"

# occ as www-data, whoever runs the script. Extra environment (OC_PASS) is
# passed through `env` so it survives the user switch.
as_www() {
    if [ "$(id -u)" -eq 0 ]; then
        setpriv --reuid=www-data --regid=www-data --init-groups "$@"
    else
        "$@"
    fi
}
occ() { as_www php occ "$@"; }
occ_pass() { as_www env OC_PASS="$PASSWORD" php occ "$@"; }
enabled() { occ app:list --enabled --output=json | grep -q "\"$1\""; }
group_exists() { occ group:info "$1" >/dev/null 2>&1; }
user_exists() { occ user:info "$1" >/dev/null 2>&1; }
step() { printf '\n== %s\n' "$*"; }

for app in openregister thematiq launchpad dossiq pipelinq; do
    if ! enabled "$app"; then
        echo "App $app is not enabled; the platform installs it. Stopping." >&2
        exit 1
    fi
done

step "Platform administrators"
# Recorded once, before the demo creates any account, so the hardening below
# never takes the platform's own administrator out of group admin.
admins=$(occ config:app:get workspace_demo platform_admins 2>/dev/null || true)
if [ -z "$admins" ]; then
    admins=$(occ group:list --output=json | php -r '
        $groups = json_decode(stream_get_contents(STDIN), true);
        echo implode(" ", $groups["admin"] ?? []);')
    occ config:app:set workspace_demo platform_admins --value="$admins"
fi
echo "Kept in group admin: $admins"

step "Language and start page"
occ config:system:set default_language --value=en
occ config:system:set default_locale --value=en_GB
occ config:system:set default_phone_region --value=NL
occ config:system:set defaultapp --value=launchpad
# Launchpad is the start page. The Dashboard app stays enabled: its widget API
# feeds Launchpad's widget cards. It is hidden from the menu below.
occ app:enable dashboard
if enabled firstrunwizard; then
    occ app:disable firstrunwizard
fi

step "House style"
occ thematiq:theme:set zuiddrecht --sync-core
occ config:app:set thematiq menu.showCreateRow --value=false
# Mail and Calendar, pinned in the local demo, are not on the tenant.
occ config:app:set thematiq menu.pinned --value='["dossiq","pipelinq"]'
occ config:app:set thematiq menu.hidden --value='["dashboard"]'
# The login page names the demo accounts and their password. Only the subtitle
# and footer hint are set; the rest of the page keeps the set's own words.
login_copy=$(PASSWORD="$PASSWORD" USERS="$DEMO_USERS" php -r '
    $users = str_replace(" ", ", ", getenv("USERS"));
    $password = getenv("PASSWORD");
    echo json_encode([
        "subtitle" => [
            "en" => "A public demo of a municipal workplace. Everything in it is made up.",
            "nl" => "Een openbare demo van een gemeentelijke werkplek. Alles erin is verzonnen.",
        ],
        "footer_hint" => [
            "en" => "Log in as $users with password $password",
            "nl" => "Log in als $users met wachtwoord $password",
        ],
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);')
occ config:app:set thematiq login_copy --value="$login_copy"

step "Apps"
# A demo shows no donation request.
occ config:app:set dossiq show_support_note --value=false
# The enforcement matrix (the example set changes it) and the administrative
# decision-making route (College-besluit). Both are idempotent.
occ dossiq:package:install lhs-matrix
occ dossiq:package:install besluitvorming
if enabled opencatalogi; then
    # TOOI value lists; without them every Woo publication of the set is
    # refused. Needs outbound HTTPS to repository.officiele-overheidspublicaties.nl.
    occ opencatalogi:value-lists:refresh || echo "Value lists not refreshed; cron fetches them later." >&2
else
    echo "opencatalogi is not enabled: the Woo publications of the set are skipped." >&2
fi

step "Example set zuiddrecht"
# Exit 2 means: installed, but some objects did not arrive (each is named).
# The rest of the demo is usable then, so only a refusal (1) counts as failed.
set_installed() {
    occ openregister:example-set:list | grep -q '^zuiddrecht (installed'
}
status=0
if set_installed; then
    occ openregister:example-set:install zuiddrecht --refresh || status=$?
else
    # An earlier run whose set was refused still let Launchpad create its
    # people (pieter, marieke). The set leaves an account it did not create
    # alone unless it may adopt it, so adopt exactly the ones the check names.
    check=$(occ openregister:example-set:install zuiddrecht --check 2>&1) || true
    printf '%s\n' "$check" | grep -vE ' checked$' || true
    adopt=$(printf '%s\n' "$check" | sed -n 's/^Refused: account "\([^"]*\)" exists and this set did not create it.*/--adopt=\1/p' | tr '\n' ' ')
    [ -z "$adopt" ] || echo "Adopting the existing accounts: $adopt"
    # shellcheck disable=SC2086 # one word per --adopt option
    occ_pass openregister:example-set:install zuiddrecht --password-from-env --daily $adopt || status=$?
fi
set_refused=0
if [ "$status" -ne 0 ] && [ "$status" -ne 2 ]; then
    # A refusal writes nothing of the set. The house style, users and boards
    # below still make a usable workplace, so the script goes on and ends with
    # exit 3 to say the cases and customer contacts are missing.
    echo "The example set was refused (exit $status): no cases or customer contacts." >&2
    set_refused=1
fi
# One cron run carries each case's handling teams to the read rules.
as_www php -f cron.php

step "Launchpad demo"
# Users, groups and the boards of every language the seed ships. Existing
# users keep their password here; the password step below sets it.
occ launchpad:demo:load --seed=zuiddrecht-boards --retire-showcases --password="$PASSWORD"

step "Users"
# Everyone the demo made: the seed's people and the set's staff (group
# medewerkers). Registered visitors are left alone.
demo_users=$(
    {
        for user in $DEMO_USERS; do echo "$user"; done
        occ group:list --output=json | php -r '
            $groups = json_decode(stream_get_contents(STDIN), true);
            foreach ($groups["medewerkers"] ?? [] as $user) { echo $user, "\n"; }'
    } | sort -u
)
for user in $demo_users; do
    case " $admins " in *" $user "*) continue ;; esac
    user_exists "$user" || continue
    occ_pass user:resetpassword --password-from-env "$user" >/dev/null
    [ -n "$(occ user:setting --default-value= "$user" core lang)" ] || occ user:setting "$user" core lang en
done
# pieter knows his workplace: no apps menu tour for him.
occ user:setting pieter thematiq apps_menu_walkthrough_seen_version "$(occ config:app:get thematiq installed_version)"
# Hanneke closed the case system's maintenance notice.
occ user:setting hanneke launchpad pref_dismissed-notices '["5d0c3a91-7e2b-4f60-9a1d-2b8e6c4f0a12"]'
# The permits team works the cases and the customer side too.
for group in dossiq-medewerkers behandelaars sales klantcontact; do
    group_exists "$group" || continue
    for user in pieter marieke sanne; do
        occ group:adduser "$group" "$user"
    done
done

step "Hardening"
# Nobody but the platform administrators is a Nextcloud administrator.
for user in $(occ group:list --output=json | php -r '
    $groups = json_decode(stream_get_contents(STDIN), true);
    echo implode(" ", $groups["admin"] ?? []);'); do
    case " $admins " in *" $user "*) continue ;; esac
    occ group:removeuser admin "$user"
    echo "Removed $user from group admin."
done
# beheer manages the apps through their own admin groups.
for group in launchpad-beheer; do
    group_exists "$group" || occ group:add "$group"
    occ group:adduser "$group" beheer
done
# Registration: a visitor's account lands in the visitor group only, after
# confirming the e-mail address.
group_exists "$VISITOR_GROUP" || occ group:add "$VISITOR_GROUP" --display-name="Demo visitors"
occ config:app:set registration registered_user_group --value="$VISITOR_GROUP"
occ config:app:set registration admin_approval_required --value=no
occ config:app:set registration disable_email_verification --value=no

step "Done"
echo "The Zuiddrecht demo is set up. Demo users ($DEMO_USERS) log in with the password shown on the login page."
if [ "$set_refused" -eq 1 ]; then
    echo "Except the example set, which was refused: see its refusals above, fix the app versions, and run this script again." >&2
    exit 3
fi
