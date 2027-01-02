#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Loads the KVK demo into a freshly installed Nextcloud, once, for the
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
occ app:enable user_oidc
occ app:enable openregister
occ app:enable dossiq
# A demo shows no donation request: dossiq's support note stays off for everyone.
occ config:app:set dossiq show_support_note --value=false
occ app:enable pipelinq
# Werkinstructies (learniq) and Besluiten (decidiq), two tiles of board
# kvk/AppMenu. Both keep their data in OpenRegister, enabled above. If one
# cannot be enabled, the demo goes on without its tile.
for app in learniq decidiq; do
    occ app:enable "$app" || echo "$app could not be enabled; the demo goes on without it." >&2
done
occ app:enable calendar
# Euro-Office opens the documents in Files and in a case's files in the browser.
# The document server runs next to Nextcloud with --with office.
occ app:enable eurooffice
occ config:system:set allow_local_remote_servers --value=true --type=boolean
occ app:disable firstrunwizard
# Launchpad is the start page. The Dashboard app stays enabled because its
# widget-items API feeds the Launchpad cards that show a Nextcloud widget
# ("Unread mail", "Recente bestanden"); it is never pinned and stays out of
# the menu (menu.hidden).
occ app:enable dashboard
# Stops the build when an app's register did not import in full (base/register-import-check.sh).
sh /snapshot/register-import-check.sh
# Mail (the Mail tab and the Postbus widget), Talk and Contacts: three of the
# eleven apps of board kvk/AppMenu. The image fetched them from the app store
# (image/appstore-apps.sh); an app it could not fetch is left out. Each
# colleague's mailbox is on the demo's mail server (base/mail); the account is
# made on the first start.
for app in mail spreed contacts; do
    occ app:enable "$app" || echo "$app is not in the image; the demo goes on without it." >&2
done
occ background:cron

# A new account starts with the demo's work instructions in Werkinstructies, not
# with Nextcloud's sample files, so "Recente bestanden" shows KVK documents.
# Set before the example set makes the accounts: a home folder is filled once.
occ config:system:set skeletondirectory --value=/opt/demo/skeleton
occ config:system:set templatedirectory --value=''

# People pickers and the colleague finder list the colleagues of your own
# groups. The staff share kvk-medewerkers; the service accounts (admin,
# openregister) are in none of the staff's groups, so they are not offered.
occ config:app:set core shareapi_restrict_user_enumeration_to_group --value=yes

# Dutch by default; every user can switch to English in their personal settings.
occ config:system:set default_language --value=nl
occ config:system:set default_locale --value=nl_NL
occ config:system:set default_phone_region --value=NL
occ config:system:set defaultapp --value=launchpad

# The KVK token set, also applied to Nextcloud's own theming. It is another
# organisation's house style: thematiq applies it only after an administrator
# has confirmed in its admin settings that the organisation may use it. For
# this demo that confirmation was given by Ruben van der Linde on
# 30 Nov 2026: KVK gave permission to use its house style for a hackathon.
# The seed records it the way thematiq's admin page does.
occ config:app:set thematiq restricted_set_confirmations \
    --value="{\"kvk\":{\"uid\":\"admin\",\"at\":\"2026-11-30T14:37:00Z\"}}"
occ thematiq:theme:set kvk --sync-core
# The KVK logo, used with KVK's permission for a hackathon. Thematiq does not
# ship organisation logos, so the instance uploads them. The kvk set draws the
# full wordmark at the start of its white top bar (layout workplace_bar_logo
# "wordmark", board kvk/Header) and on the white login panel: the coloured
# logo goes in both places. The organisation's name is the small line over
# the app's name in the bar.
occ theming:config logo /snapshot/logos/logo.svg
occ theming:config logoheader /snapshot/logos/logo.svg
occ theming:config favicon /snapshot/logos/emblem.svg
occ theming:config name "Kamer van Koophandel"
occ theming:config slogan "Demo-omgeving, alle gegevens zijn verzonnen"
occ theming:config url "https://github.com/ConductionNL/workspace-demo"

# The top bar and the apps menu of boards kvk/Header and kvk/AppMenu, for
# everyone who has not chosen their own: five pinned apps as text tabs, one
# "Apps" section with each app's purpose, the KVK systems as external apps,
# and no create row (the boards draw the create button in the bar only).
occ config:app:set thematiq menu.pinned --value='["launchpad","dossiq","pipelinq","calendar","mail"]'
occ config:app:set thematiq menu.showCreateRow --value=false
# The pins as text tabs (icon and name), as board kvk/Header draws them.
occ config:app:set thematiq menu.topBarTitles --value=true
# Nextcloud's own apps the boards do not list stay out of the menu for everyone
# (an administrator still reaches them by address). Portaliq and Buildiq run
# Mijn KVK and its forms for the KVK movie; they are no tile of board
# kvk/AppMenu (an extra tile pushes the "11 apps, 4 systemen" footer down).
occ config:app:set thematiq menu.hidden --value='["dashboard","photos","activity","openregister","richdocuments","office","portaliq","buildiq"]'
# Nextcloud 34 and later end the apps menu with an "App store" tile (apps.nextcloud.com)
# for accounts without admin rights; board kvk/AppMenu has none. Core's own
# switch hides it, administrators keep their "More apps" tile.
occ config:app:set core appstore_link_shown --value=false --type=boolean
# Eleven apps fit above the fold, so the menu needs no "Meer" toggle.
occ config:app:set thematiq menu.rowsAboveFold --value=3
# Users keep the five admin pins and may add their own (up to five) or hide
# extra apps; ignored by a thematiq without the option.
occ config:app:set thematiq menu.personalPolicy --value='{"pinned":"additive","hidden":"additive"}'
occ config:app:set thematiq app_menu_config --value='{
  "groups": [{"title": {"nl": "Apps", "en": "Apps"}, "apps": [
    {"id": "launchpad", "title": {"nl": "Intranet", "en": "Intranet"}, "description": {"nl": "nieuws en mijn werk", "en": "news and my work"}},
    {"id": "dossiq", "description": {"nl": "zaken Handelsregister", "en": "Business Register cases"}},
    {"id": "pipelinq", "description": {"nl": "klantcontact KCC", "en": "customer contact centre"}},
    {"id": "files", "description": {"nl": "documenten en dossiers", "en": "documents and files"}},
    {"id": "calendar", "description": {"nl": "afspraken en spreekuren", "en": "appointments and office hours"}},
    {"id": "mail", "title": {"nl": "Mail", "en": "Mail"}, "description": {"nl": "postbus Handelsregister", "en": "Business Register mailbox"}},
    {"id": "spreed", "description": {"nl": "overleg met je team", "en": "talk with your team"}},
    {"id": "learniq", "title": {"nl": "Werkinstructies", "en": "Work instructions"}, "description": {"nl": "learniq, procedures", "en": "learniq, procedures"}},
    {"id": "decidiq", "title": {"nl": "Besluiten", "en": "Decisions"}, "description": {"nl": "decidiq, weigeringen", "en": "decidiq, refusals"}},
    {"id": "thematiq", "title": {"nl": "Thema", "en": "Theme"}, "description": {"nl": "thematiq, huisstijl", "en": "thematiq, house style"}, "href": "/index.php/settings/user/theming"},
    {"id": "contacts", "title": {"nl": "Contacten", "en": "Contacts"}, "description": {"nl": "collega'"'"'s en kantoren", "en": "colleagues and offices"}}
  ]}],
  "external_title": {"nl": "KVK-systemen", "en": "KVK systems"},
  "hint": {"nl": "Sleep een app naar de bovenbalk om hem vast te zetten", "en": "Drag an app to the top bar to pin it"},
  "manage_label": {"nl": "Appmenu instellen", "en": "Set up the apps menu"}
}'
occ config:app:set thematiq menu.externalApps --value='[
  {"id": "handelsregister", "title": {"nl": "Handelsregister", "en": "Business Register"}, "payoff": {"nl": "HR-kernregistratie", "en": "the core register"}, "url": "https://www.kvk.nl/zoeken/", "icon": {"library": "building"}, "visible": true, "order": 0},
  {"id": "mijn-kvk", "title": "Mijn KVK", "payoff": {"nl": "de klantomgeving", "en": "the customer portal"}, "url": "https://mijn.kvk.nl/", "icon": {"library": "people"}, "visible": true, "order": 1},
  {"id": "ubo-register", "title": {"nl": "UBO-register", "en": "UBO register"}, "payoff": {"nl": "belanghebbenden", "en": "beneficial owners"}, "url": "https://www.kvk.nl/ubo/", "icon": {"library": "key"}, "visible": true, "order": 2},
  {"id": "deponeringen", "title": {"nl": "Deponeringen", "en": "Filings"}, "payoff": {"nl": "jaarrekeningen", "en": "annual accounts"}, "url": "https://www.kvk.nl/deponeren/", "icon": {"library": "book"}, "visible": true, "order": 3}
]'

# The words in the top bar's search field (boards kvk/Header, kvk/LpStart and
# kvk/Dashboard): the work apps read the generic "Zoeken in KVK" (Ruben, 3 Dec),
# the intranet searches itself, a dashboard opened by its address searches
# every app (a key starting with / names the start of a page address and wins
# over the app's words). Launchpad serves a dashboard under its slug
# (/apps/launchpad/demo-kcc; /dashboards/<uuid> redirects there), so the KCC
# dashboard is keyed on both. `*` gives every other app the same generic words.
# Each entry holds the words per language (thematiq search words per language).
kvk_search='{"nl": "Zoeken in KVK", "en": "Search KVK"}'
all_apps='{"nl": "Zoek in alle apps", "en": "Search all apps"}'
occ config:app:set thematiq search_placeholders --value="{\"*\": $kvk_search, \"dossiq\": $kvk_search, \"pipelinq\": $kvk_search, \"launchpad\": {\"nl\": \"Zoek op het intranet\", \"en\": \"Search the intranet\"}, \"/apps/launchpad/dashboards/\": $all_apps, \"/apps/launchpad/demo-kcc\": $all_apps}"

# The case types: objections and appeals, and the three Handelsregister packages.
occ dossiq:package:install bezwaar-beroep handelsregister-inschrijving handelsregister-mutaties handelsregister-kwaliteit

# Mijn KVK, the business portal of the KVK movie. Its site goes in before the
# example set, which adds the portal's own objects (the move form needs buildiq).
# Mijn KVK is the demo's only portal. PortalIQ's install otherwise provisions
# its own "Open Catalogi" sample portal (slug demo) on an empty register, which
# is no part of the KVK story and does not wear the KVK house style.
occ config:app:set portaliq demo_portal --value=no
occ app:enable buildiq portaliq
occ portaliq:example-site:install mijn-kvk

# The kvk example set: staff accounts and groups from the cast, the mock BRP,
# BAG and KVK registers, the cases and the customer contacts. First a dry run that
# validates every object, then the install. --daily keeps its dates relative
# to the day the demo is viewed.
OC_PASS="$password" occ openregister:example-set:install kvk --check --password-from-env
OC_PASS="$password" occ openregister:example-set:install kvk --password-from-env --daily
# "Account aanmaken" on an organisation makes its account on Mijn KVK. The
# registration team may do that: portaliq lets only admins provision accounts
# until its action matrix (app config `actions`) names a group.
occ config:app:set portaliq object_account_portal --value=mijn-kvk
actions=$(occ config:app:get portaliq actions 2>/dev/null \
    | php -r '$a = json_decode(stream_get_contents(STDIN), true) ?: []; $a["portal.provision"] = ["kvk-registratie"]; echo json_encode($a);')
occ config:app:set portaliq actions --value="$actions"

# The apps menu's first-run tour is marked seen for every account the set made,
# at the installed thematiq version, so it never covers the menu in the demo.
thematiq_version=$(occ config:app:get thematiq installed_version)
occ user:list --output=json | php -r 'foreach (array_keys(json_decode(stream_get_contents(STDIN), true)) as $uid) { echo $uid, "\n"; }' \
    | while read -r uid; do
        occ user:setting "$uid" thematiq apps_menu_walkthrough_seen_version "$thematiq_version" </dev/null
    done

# English job titles for the cast. The example set writes each role in Dutch;
# thematiq shows the role_translations entry for the reader's language in the
# header, so an English reader sees "Registration officer", not
# "Registratiemedewerker".
while IFS='|' read -r uid role; do
    occ user:setting "$uid" thematiq role_translations "{\"en\":\"$role\"}" </dev/null
done <<'ROLES'
sanne.verhoeven|Registration officer
yusuf.demir|Registration officer
iris.brouwer|UBO register officer
marco.hendriks|Business Register quality officer
petra.kwakman|Business Register enforcement officer
thomas.akkerman|Legal officer
noor.elidrissi|Shielding and privacy officer
ruud.hofstede|Registration team lead
lotte.degraaf|Filings officer
esmee.vos|Customer adviser
bas.wolters|Customer adviser
ROLES

# The set names the CRM groups in Pipelinq's app config: the KCC works the CRM,
# every colleague reads its parties and contact moments. Pipelinq's background
# job writes them into the register access; run it now so the snapshot has them.
job=$(occ background-job:list --class='OCA\Pipelinq\BackgroundJob\SyncRegisterAccessJob' --output=json \
    | php -r '$jobs = json_decode(stream_get_contents(STDIN), true); echo $jobs[0]["id"] ?? "";')
if [ -n "$job" ]; then
    occ background-job:execute "$job" --force-execute
else
    echo "Pipelinq's register access job is not registered; cron applies the CRM groups on the first start." >&2
fi

# Start pages. Every colleague gets the working day page; the team lead gets the
# team page once the launchpad release in use ships it.
occ launchpad:template:install mijn-werkdag --default
if occ launchpad:template:install --help | grep -q teamleider; then
    occ launchpad:template:install teamleider --group dossiq-coordinators
else
    echo "This launchpad release ships no teamleider template; the team lead starts on the working day page."
fi

# The role start pages of the story (boards kvk/LpStart, kvk/LpTeamLead): a
# group page for team registratie and the KCC, the team lead's own page, each
# the chosen start of the cast members it is for. Launchpad data, on the
# accounts the example set made above; it creates or changes none.
occ launchpad:demo:load --seed kvk-boards

# The steps below go through the apps' own APIs, as an administrator, on a web
# server that lives for this seed only.
setpriv --reuid=www-data --regid=www-data --init-groups php -S 127.0.0.1:8099 -t /usr/src/nextcloud >/tmp/php-server.log 2>&1 &
server=$!
base=http://127.0.0.1:8099/index.php
api() { curl -sS --fail-with-body -u admin:admin -H 'OCS-APIRequest: true' -H 'Content-Type: application/json' "$@"; }
tries=0
until curl -fs http://127.0.0.1:8099/status.php >/dev/null; do
    tries=$((tries + 1)); [ "$tries" -lt 30 ] || { cat /tmp/php-server.log >&2; exit 1; }; sleep 1
done

# Nextcloud fills a home folder from the skeleton at the first sign-in. Sign
# every colleague of the cast in once, over WebDAV, so the work instructions are
# in Werkinstructies before anyone opens the demo and "Recente bestanden"
# (recommendations: recently changed files) is not empty on the first visit.
php -r 'foreach (json_decode(file_get_contents("custom_apps/openregister/lib/Settings/example-sets/kvk.json"), true)["cast"]["people"] as $p) { if (isset($p["uid"]) === true) { echo $p["uid"], "\n"; } }' \
    | while read -r uid; do
        curl -sS -o /dev/null --fail -u "$uid:$password" -X PROPFIND -H 'Depth: 0' "http://127.0.0.1:8099/remote.php/dav/files/$uid/" \
            || echo "Could not sign $uid in once; their home is filled at their first sign-in instead." >&2
    done

# Only the KvK case types. Dossiq also installs its automatic packages and its
# register's own demo types (municipal procedures, the English demo caseload)
# on every instance. They do not belong in a KVK stack, so every case type the
# four packages above do not ship is purged, with the cases of those types.
# What stays: the case types in the packages' case-type.json, by id or identifier.
packages="bezwaar-beroep handelsregister-inschrijving handelsregister-mutaties handelsregister-kwaliteit"
php -r 'foreach (array_slice($argv, 1) as $p) { foreach (json_decode(file_get_contents("custom_apps/dossiq/lib/Settings/packages/$p/case-type.json"), true)["caseType"] as $t) { echo $t["id"], "\n", $t["identifier"], "\n"; } }' \
    $packages > /tmp/keep-case-types
# Every object of one schema, one JSON listing per line.
listing() {
    page=1
    while :; do
        rows=$(api "$base/apps/openregister/api/objects/dossiq/$1?_limit=200&_page=$page")
        echo "$rows" | php -r 'exit(count(json_decode(stream_get_contents(STDIN), true)["results"] ?? []) > 0 ? 0 : 1);' || break
        echo "$rows" | php -r 'echo json_encode(json_decode(stream_get_contents(STDIN), true)["results"]), "\n";'
        page=$((page + 1))
        [ "$page" -le 50 ] || { echo "More than 50 pages of $1." >&2; exit 1; }
    done
}
listing caseType > /tmp/case-types.jsonl
listing case > /tmp/cases.jsonl
# Prints "type <uuid>" for each case type not kept and "case <uuid>" for each case of those types.
cat > /tmp/prune.php <<'PHP'
<?php
$keep = array_flip(file($argv[1], FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES));
$rows = static fn (string $file): array => array_merge([], ...array_map(static fn (string $l): array => json_decode($l, true), file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES)));
$id = static fn ($r): string => is_array($r) ? (string) ($r['id'] ?? $r['@self']['id'] ?? $r['uuid'] ?? '') : (string) $r;
$kept = [];
$drop = [];
foreach ($rows($argv[2]) as $type) {
    if (isset($keep[$id($type)]) || isset($keep[(string) ($type['identifier'] ?? '')])) {
        $kept[$id($type)] = true;
    } else {
        $drop[] = 'type ' . $id($type);
    }
}
if (count($kept) < 23) {
    fwrite(STDERR, 'Only ' . count($kept) . " KvK case types found; nothing purged.\n");
    exit(1);
}
foreach ($rows($argv[3]) as $case) {
    $type = $id($case['caseType'] ?? '');
    if ($type !== '' && isset($kept[$type]) === false) {
        $drop[] = 'case ' . $id($case);
    }
}
fwrite(STDERR, count($kept) . ' case types kept, ' . count($drop) . " case types and cases purged.\n");
echo implode("\n", array_filter($drop, static fn (string $line): bool => preg_match('/^(type|case) \S+$/', $line) === 1)), "\n";
PHP
php /tmp/prune.php /tmp/keep-case-types /tmp/case-types.jsonl /tmp/cases.jsonl > /tmp/purge
# Dossiq deletes a case type only when it is a draft that no case uses
# (CaseTypeDeleteGuard, which then takes its status types along): the cases
# go first, then each case type is set back to draft and purged.
cases=$(sed -n 's/^case //p' /tmp/purge)
types=$(sed -n 's/^type //p' /tmp/purge)
if [ -n "$cases" ]; then
    # shellcheck disable=SC2086
    occ openregister:objects:purge --force --apply $cases
fi
for type in $types; do
    api -X PATCH "$base/apps/openregister/api/objects/dossiq/caseType/$type" -d '{"isDraft": true}' >/dev/null
done
if [ -n "$types" ]; then
    # shellcheck disable=SC2086
    occ openregister:objects:purge --force --apply $types
fi

# Five cases wait on the entrepreneur (board LpTeamLead: "wacht op ondernemer
# 5, klok staat stil"): the four in Wacht op aanvulling and Kwakkel's dissolution
# waiting on its accounts. The set makes their statutory terms running, as every
# new case gets; here each is marked paused from the day its case entered that
# status. The end date is not moved, so the deadlines stay the board's dates.
cat > /tmp/pause-terms.php <<'PHP'
<?php
$waiting = ['HR-2026-0410', 'HR-2026-0393', 'HR-2026-0392', 'HR-2026-0391', 'HR-2026-0405'];
$cases = array_merge([], ...array_map(static fn (string $l): array => json_decode($l, true), file($argv[1], FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES)));
foreach ($cases as $case) {
    if (in_array((string) ($case['identifier'] ?? ''), $waiting, true) === true) {
        $since = substr((string) ($case['currentStatusEnteredAt'] ?? ''), 0, 10);
        echo ($case['id'] ?? $case['@self']['id'] ?? ''), ' ', $case['identifier'], ' ', ($since !== '' ? $since : date('Y-m-d')), "\n";
    }
}
PHP
# Prints the id of the case's running statutory term, else of any running term.
cat > /tmp/running-term.php <<'PHP'
<?php
$rows = json_decode(stream_get_contents(STDIN), true)['results'] ?? [];
$running = array_values(array_filter($rows, static fn (array $r): bool => in_array((string) ($r['status'] ?? ''), ['lopend', 'verlengd'], true)));
usort($running, static fn (array $a, array $b): int => (int) (in_array((string) ($b['kind'] ?? 'statutory'), ['', 'statutory'], true)) <=> (int) (in_array((string) ($a['kind'] ?? 'statutory'), ['', 'statutory'], true)));
echo $running[0]['id'] ?? $running[0]['@self']['id'] ?? '';
PHP
php /tmp/pause-terms.php /tmp/cases.jsonl | while read -r case identifier since; do
    term=$(api "$base/apps/openregister/api/objects/dossiq/deadlineInstance?case=$case&_limit=50" | php /tmp/running-term.php)
    if [ -z "$term" ]; then
        echo "No running term on $identifier; it is not counted as waiting on the entrepreneur." >&2
        continue
    fi
    api -X PATCH "$base/apps/openregister/api/objects/dossiq/deadlineInstance/$term" \
        -d "{\"status\": \"paused\", \"pauzeStartDatum\": \"$since\"}" >/dev/null \
        || echo "Could not pause the term of $identifier." >&2
done

# The intranet news of board LpStart comes with launchpad's kvk-boards seed
# (launchpad:demo:load above, fixed uuids), so it is not announced here again.
# Board LpTeamLead shows the team lead two of those items, Handelsregister and
# Facilitair: Ruud has already closed the IT outage notice (the x of the news
# card), so his "Nieuws van KVK" skips it. Sanne and Esmée still read all three.
curl -sS -o /dev/null --fail-with-body -u "ruud.hofstede:$password" -H 'OCS-APIRequest: true' -H 'Content-Type: application/json' \
    -X POST "$base/apps/launchpad/api/announcements/3f6b2d84-7c1e-4a09-b5d2-6e8f0a1c0e02/confirm" -d '{"via": "x"}' \
    || echo "Could not close the IT news item for ruud.hofstede; his team page shows it." >&2

# A business account on Mijn KVK for measuring the signed-in portal boards
# (kvk/PtHome, PtStatus, PtMessages, PtCompany; compdiff --login business).
# It is made the way "Account aanmaken" makes one, for Bakkerij De Gouden
# Korst, under its own address: the movie's own account for Fenna
# (fenna@degoudenkorst.example) is still made live by Sanne. Any failure
# leaves the portal boards unmeasured; the seed goes on.
korst=$(api "$base/apps/openregister/api/objects/dossiq/kvkCompany?_search=Gouden%20Korst&_limit=5" 2>/dev/null \
    | php -r '$a = json_decode(stream_get_contents(STDIN), true) ?: []; foreach (($a["results"] ?? []) as $o) { $n = (string) ($o["name"] ?? ($o["@self"]["name"] ?? "")); if (stripos($n, "Gouden Korst") !== false) { echo $o["@self"]["id"] ?? ($o["id"] ?? ($o["uuid"] ?? "")); break; } }' || true)
# What Fenna's Mijn gegevens shows of her company, written before her
# account so its claims can name registeredOn (board kvk/PtCompany; portaliq
# details-from-linked-record draws the account's linked record with the
# mijn-kvk site's detailsRecord). Every field is one dossiq's kvkCompany
# schema declares (1.10.0, company-record-details and
# company-record-last-changed): OpenRegister drops an
# undeclared property on save without an error. The main establishment and
# the main activity keep what the example set gives them, its dates and
# numbers included (the desk boards and the movie read them), and gain the board's extra facts; the two secondary activities
# are added after it. Dates are offsets from the seed day, every name and
# number fictional. The officers stay as the example set gives them.
if [ -n "$korst" ]; then
    started=$(date -u -d '-5 days' +%F)
    korst_body=$(api "$base/apps/openregister/api/objects/dossiq/kvkCompany/$korst" 2>/dev/null \
        | STARTED="$started" REGISTERED="$(date -u -d '-3 days' +%F)" CHANGED="$(TZ=Europe/Amsterdam date +%FT09:14:00%:z)" php -r '
            $o = json_decode(stream_get_contents(STDIN), true) ?: [];
            $names = ["Bakkerij De Gouden Korst", "De Gouden Korst Banket"];
            $est = is_array($o["establishments"] ?? null) ? $o["establishments"] : [];
            $at = 0;
            foreach ($est as $i => $e) { if (!empty($e["main"])) { $at = $i; break; } }
            $est[$at] = array_merge(["employees" => 3, "startedOn" => getenv("STARTED")],
                $est[$at] ?? ["identifier" => "990000412701", "main" => true, "commercial" => true],
                ["tradeNames" => $names, "postalAddress" => "Zelfde als het bezoekadres", "addressShielding" => "Nee, dit is ook je winkeladres"]);
            if (!isset($est[$at]["address"]) || !is_array($est[$at]["address"])) {
                $est[$at]["address"] = ["street" => "Broodmarkt", "houseNumber" => "12", "postcode" => "3811 KX", "place" => "Amersfoort"];
            }
            $codes = is_array($o["activityCodes"] ?? null) ? array_values($o["activityCodes"]) : [];
            $first = array_merge($codes[0] ?? ["code" => "10711", "description" => "Brood- en banketbakkerijen", "main" => true],
                ["kind" => "Hoofdactiviteit", "note" => "Het bakken van brood, banket en taarten op bestelling"]);
            $body = [
                "tradeNames" => $names,
                "incorporatedOn" => getenv("STARTED"),
                "registeredOn" => getenv("REGISTERED"),
                "lastChangedAt" => getenv("CHANGED"),
                "employees" => 3,
                "registrationChannel" => "Online via Mijn KVK, afgerond op KVK-kantoor Utrecht",
                "establishments" => array_values($est),
                "activityCodes" => [
                    $first,
                    ["code" => "4724", "description" => "Winkels in brood en banket", "main" => false, "kind" => "Nevenactiviteit", "note" => "De winkel aan de Broodmarkt"],
                    ["code" => "4781", "description" => "Markthandel in voedings- en genotmiddelen", "main" => false, "kind" => "Nevenactiviteit", "note" => "De kraam op de zaterdagmarkt"],
                ],
                "activityDescription" => "het bakken en verkopen van brood, banket en taarten op bestelling, in de winkel en op de markt.",
                "pendingChange" => ["title" => "Nevenvestiging Marktplein 4, 3811 LP Amersfoort", "reportedOn" => getenv("STARTED"), "caseReference" => "HR-2026-0431"],
                "representationNote" => "Er zijn geen gevolmachtigden ingeschreven. Wil je dat iemand anders namens je bakkerij mag tekenen, bijvoorbeeld als je ziek bent of op vakantie? Schrijf die persoon in als gevolmachtigde en leg vast wat hij of zij mag.",
                "contactDetails" => ["phone" => "033 123 45 67 (voorbeeldnummer)", "email" => "info@degoudenkorst.example", "website" => "www.degoudenkorst.example", "messageBox" => "Bakkerij De Gouden Korst"],
            ];
            echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        ' || true)
    if [ -n "$korst_body" ]; then
        api -o /dev/null -X PATCH "$base/apps/openregister/api/objects/dossiq/kvkCompany/$korst" -d "$korst_body" \
            || echo "Could not write the company details Fenna's Mijn gegevens shows; board PtCompany shows fewer rows." >&2
    else
        echo "Could not read Bakkerij De Gouden Korst's record; board PtCompany shows fewer rows." >&2
    fi
fi

if [ -n "$korst" ] \
    && api -o /tmp/fenna-account.json -X POST "$base/apps/portaliq/api/accounts/for-object" \
        -d "{\"register\": \"dossiq\", \"schema\": \"kvkCompany\", \"objectId\": \"$korst\", \"email\": \"fenna.roelofs@degoudenkorst.example\", \"displayName\": \"Fenna Roelofs\", \"claimFields\": {\"kvkNumber\": \"kvkNumber\", \"legalForm\": \"legalForm\", \"address\": \"{address.streetName} {address.houseNumber}, {address.postcode} {address.place}\", \"activity\": \"{activityCodes.0.code} {activityCodes.0.description}\", \"registeredOn\": \"registeredOn\"}}"; then
    OC_PASS="$password" occ user:resetpassword --password-from-env fenna.roelofs@degoudenkorst.example </dev/null \
        || echo "Could not set the password of the measuring business account." >&2
else
    echo "Could not make the measuring business account on Mijn KVK; the signed-in portal boards stay unmeasured." >&2
fi

# What Fenna's Mijn KVK overview lists (board kvk/PtHome: "Wat moet je regelen"
# and "Waar staan je zaken"). Dossiq scopes both by the case's and the
# request's portalSubject, which only this account's subjectRef matches. Her
# registration HR-2026-0412 stays as the desk boards and the movie need it (the
# movie's own Fenna account is made live); the overview gets its own case, the
# branch office of board PtHome, unassigned so no desk queue counts it, and two
# open requests on it. Any failure leaves the overview empty; the seed goes on.
fenna=$(php -r '$a = json_decode((string) @file_get_contents("/tmp/fenna-account.json"), true) ?: []; echo $a["subjectRef"] ?? "";')
if [ -n "$fenna" ]; then
    branch_case_body=$(api -X POST "$base/apps/openregister/api/objects/dossiq/case" -d "{
        \"identifier\": \"HR-2026-0431\",
        \"title\": \"Nevenvestiging Marktplein 4, Amersfoort\",
        \"description\": \"Bakkerij De Gouden Korst opent een tweede winkel aan het Marktplein 4 in Amersfoort.\",
        \"caseType\": \"85ea9c49-9b50-5431-958e-ccc7aa8a7eeb\",
        \"status\": \"76586f51-184b-5da5-865a-2d1a43a0d00a\",
        \"requester\": \"$korst\",
        \"initiatorType\": \"company\",
        \"initiatorDisplayName\": \"Bakkerij De Gouden Korst\",
        \"intakeChannel\": \"website\",
        \"communicationChannel\": \"email\",
        \"confidentiality\": \"zaakvertrouwelijk\",
        \"portalSubject\": \"$fenna\",
        \"startDate\": \"$(date -u -d '-3 days' +%F)\",
        \"receivedAt\": \"$(date -u -d '-3 days' +%FT09:12:00Z)\",
        \"currentStatusEnteredAt\": \"$(date -u -d '-3 days' +%FT09:12:00Z)\"
    }" 2>&1 || true)
    # The case schema keeps statusHistory as a JSON-encoded string (the example
    # sets mark it jsonFields); a 400 body is echoed so the next run can read it.
    branch_case=$(printf %s "$branch_case_body" | php -r '$a = json_decode(stream_get_contents(STDIN), true) ?: []; echo $a["@self"]["id"] ?? ($a["id"] ?? ($a["uuid"] ?? ""));' || true)
    [ -n "$branch_case" ] || printf 'Branch office case refused: %.600s\n' "$branch_case_body" >&2
    if [ -n "$branch_case" ]; then
        # A new case starts in the case type's first status (the lifecycle refuses
        # any other on create); the board's "stap 2 van 4" is the move after it.
        api -o /dev/null -X PATCH "$base/apps/openregister/api/objects/dossiq/case/$branch_case" -d "{
            \"status\": \"f57484b3-92a0-5cac-9bff-b4ec3f7f8a12\",
            \"currentStatusEnteredAt\": \"$(date -u -d '-2 days' +%FT10:30:00Z)\",
            \"statusHistory\": \"[{\\\"status\\\": \\\"76586f51-184b-5da5-865a-2d1a43a0d00a\\\", \\\"enteredAt\\\": \\\"$(date -u -d '-3 days' +%FT09:12:00Z)\\\"}, {\\\"status\\\": \\\"f57484b3-92a0-5cac-9bff-b4ec3f7f8a12\\\", \\\"enteredAt\\\": \\\"$(date -u -d '-2 days' +%FT10:30:00Z)\\\"}]\"
        }" || echo "Could not move HR-2026-0431 to its second status; Fenna's overview shows it at the first." >&2
        api -o /dev/null -X POST "$base/apps/openregister/api/objects/dossiq/aanvullingsverzoek" -d "{
            \"case\": \"$branch_case\",
            \"caseTitle\": \"Nevenvestiging\",
            \"caseIdentifier\": \"HR-2026-0431\",
            \"portalSubject\": \"$fenna\",
            \"summary\": \"Stuur het huurcontract van Marktplein 4 mee\",
            \"missingItems\": [{\"item\": \"Voor je nevenvestiging hebben we een bewijs van het adres nodig. Een huurcontract of een koopakte is genoeg; een foto of scan mag.\", \"received\": false}],
            \"kind\": \"aanvulling\",
            \"actionLabel\": \"Document toevoegen\",
            \"requestedAt\": \"$(date -u -d '-2 days' +%FT10:30:00Z)\",
            \"hersteltermijn\": \"$(date -u -d '+4 days' +%F)\",
            \"state\": \"open\"
        }" || echo "Could not ask Fenna for the lease of Marktplein 4; her overview lists no task." >&2
        api -o /dev/null -X POST "$base/apps/openregister/api/objects/dossiq/aanvullingsverzoek" -d "{
            \"case\": \"$branch_case\",
            \"caseTitle\": \"Instelling van je account\",
            \"portalSubject\": \"$fenna\",
            \"summary\": \"Kies hoe je post van KVK wilt ontvangen\",
            \"missingItems\": [{\"item\": \"Nu krijg je brieven per post \u00e9n als bericht in Mijn KVK. Kies je voor digitaal, dan krijg je alleen nog een e-mail als er een nieuw bericht is.\", \"received\": false}],
            \"kind\": \"verduidelijking\",
            \"actionLabel\": \"Voorkeur kiezen\",
            \"requestedAt\": \"$(date -u -d '-1 days' +%FT08:00:00Z)\",
            \"hersteltermijn\": \"$(date -u -d '+30 days' +%F)\",
            \"state\": \"open\"
        }" || echo "Could not ask Fenna how she wants her post; her overview lists one task." >&2
    else
        echo "Could not make the branch office case of Bakkerij De Gouden Korst; Fenna's overview stays empty." >&2
    fi
fi

# The letter that confirms Fenna's registration, as a one-page PDF (Helvetica,
# no fonts embedded, plain ASCII text). The date is the seed day; every name and number is
# fictional.
cat > /tmp/kvk-letter.php <<'LETTER'
<?php
$day = $argv[1] ?? date('Y-m-d');
$months = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
[$y, $m, $d] = array_map('intval', explode('-', $day));
$date = $d . ' ' . $months[$m - 1] . ' ' . $y;
$kind = $argv[2] ?? 'confirmation';
$lines = [
    [16, 'KVK, team Registratie, kantoor Utrecht'], [11, ''],
    [11, 'Fenna Roelofs'], [11, 'Bakkerij De Gouden Korst'], [11, 'Broodmarkt 12'], [11, '3811 KX Amersfoort'], [11, ''],
    [11, 'Utrecht, ' . $date], [11, 'Ons kenmerk: HR-2026-0412'], [11, ''],
    [14, 'Bevestiging van je inschrijving'], [11, ''],
    [11, 'Beste Fenna,'], [11, ''],
    [11, 'Op ' . $date . ' hebben we Bakkerij De Gouden Korst ingeschreven in het Handelsregister.'],
    [11, 'KVK-nummer: 90412736. Vestigingsnummer: 990000412701.'],
    [11, 'Handelsnamen: Bakkerij De Gouden Korst, De Gouden Korst Banket.'],
    [11, 'Rechtsvorm: eenmanszaak. Eigenaar: Fenna Roelofs.'], [11, ''],
    [11, 'Bewaar deze brief: hij is het bewijs van je inschrijving.'],
    [11, 'Klopt er iets niet? Geef het binnen een week door via Wijziging doorgeven.'], [11, ''],
    [11, 'Sanne Verhoeven'], [11, 'team Registratie, KVK-kantoor Utrecht'], [11, ''],
    [8, 'Voorbeeldbrief in een demo. Alle gegevens zijn verzonnen.'],
];
// The extract and the appointment confirmation hang on two other messages
// (board kvk/PtMessages: three messages with an attachment).
if ($kind === 'extract') {
    $lines = [
        [16, 'KVK Handelsregister'], [11, ''],
        [14, 'Uittreksel Handelsregister'], [11, 'Bestelling B-2026-88102, ' . $date], [11, ''],
        [11, 'Handelsnaam: Bakkerij De Gouden Korst'], [11, 'Ook: De Gouden Korst Banket'],
        [11, 'KVK-nummer: 90412736'], [11, 'Vestigingsnummer: 990000412701'],
        [11, 'Rechtsvorm: eenmanszaak'], [11, 'Adres: Broodmarkt 12, 3811 KX Amersfoort'],
        [11, 'Eigenaar: Fenna Roelofs'], [11, 'Werkzame personen: 3'], [11, ''],
        [8, 'Voorbeelduittreksel in een demo. Alle gegevens zijn verzonnen.'],
    ];
} elseif ($kind === 'appointment') {
    $lines = [
        [16, 'KVK, kantoor Utrecht'], [11, ''],
        [11, 'Fenna Roelofs'], [11, 'Bakkerij De Gouden Korst'], [11, ''],
        [14, 'Bevestiging van je afspraak'], [11, ''],
        [11, 'Je afspraak bij het KVK-kantoor Utrecht staat vast.'],
        [11, 'Neem je identiteitsbewijs mee.'], [11, 'Ons kenmerk: HR-2026-0412'], [11, ''],
        [8, 'Voorbeeldbrief in een demo. Alle gegevens zijn verzonnen.'],
    ];
}
$text = "BT\n";
$yPos = 780;
foreach ($lines as [$size, $line]) {
    $esc = strtr($line, ['\\' => '\\\\', '(' => '\\(', ')' => '\\)']);
    $text .= sprintf("/F1 %d Tf 1 0 0 1 72 %d Tm (%s) Tj\n", $size, $yPos, $esc);
    $yPos -= ($size + 7);
}
$text .= "ET";
$objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    "<< /Length " . strlen($text) . " >>\nstream\n" . $text . "\nendstream",
];
$pdf = "%PDF-1.4\n";
$offsets = [];
foreach ($objects as $i => $body) {
    $offsets[] = strlen($pdf);
    $pdf .= ($i + 1) . " 0 obj\n" . $body . "\nendobj\n";
}
$xref = strlen($pdf);
$pdf .= "xref\n0 " . (count($objects) + 1) . "\n0000000000 65535 f \n";
foreach ($offsets as $o) { $pdf .= sprintf("%010d 00000 n \n", $o); }
$pdf .= "trailer\n<< /Size " . (count($objects) + 1) . " /Root 1 0 R >>\nstartxref\n" . $xref . "\n%%EOF\n";
echo $pdf;
LETTER

# Fenna's Berichten (board kvk/PtMessages): six messages from KVK, the newest
# first, two of them unread. They are portaliq's own messages, scoped on her
# account's subjectRef, so only she reads them. The registration's messages
# link HR-2026-0412, the request for the lease links the branch office case.
# Any failure leaves her inbox shorter; the seed goes on.
if [ -n "$fenna" ]; then
    registration=$(api "$base/apps/openregister/api/objects/dossiq/case?identifier=HR-2026-0412&_limit=5" 2>/dev/null \
        | php -r '$a = json_decode(stream_get_contents(STDIN), true) ?: []; foreach (($a["results"] ?? []) as $o) { if (($o["identifier"] ?? "") === "HR-2026-0412") { echo $o["@self"]["id"] ?? ($o["id"] ?? ""); break; } }' || true)
    # Board kvk/PtStatus is Fenna's own finished registration HR-2026-0412:
    # Mijn zaken lists it (under Lopend while Sanne handles it) once its portalSubject is hers. Only
    # when nobody owns it yet; the overview lists running cases only, so board
    # kvk/PtHome does not change.
    if [ -n "$registration" ]; then
        owner=$(api "$base/apps/openregister/api/objects/dossiq/case/$registration" 2>/dev/null \
            | php -r '$a = json_decode(stream_get_contents(STDIN), true) ?: []; echo $a["portalSubject"] ?? "";' || true)
        if [ -z "$owner" ]; then
            api -o /dev/null -X PATCH "$base/apps/openregister/api/objects/dossiq/case/$registration" -d "{\"portalSubject\": \"$fenna\"}" \
                || echo "Could not give HR-2026-0412 to Fenna's account; board kvk/PtStatus measures the branch office case." >&2
        fi
    fi
    # portalMessage is scoped by organisation: the inbox drops a row whose
    # organisation is not the session's, so each message carries her account's.
    fenna_org=$(api "$base/apps/openregister/api/objects/portaliq/portalAccount?subjectRef=$fenna&_limit=5" 2>/dev/null \
        | FENNA="$fenna" php -r '$a = json_decode(stream_get_contents(STDIN), true) ?: []; foreach (($a["results"] ?? []) as $o) { if (($o["subjectRef"] ?? "") === getenv("FENNA")) { echo $o["organisation"] ?? ""; break; } }' || true)
    [ -n "$fenna_org" ] || echo "Fenna's account has no organisation; her Berichten may stay empty." >&2
    FENNA="$fenna" FENNA_ORG="$fenna_org" REGISTRATION="$registration" BRANCH="${branch_case:-}" \
    T0="$(date -u +%FT08:40:00Z)" T1="$(date -u +%FT08:14:00Z)" T2="$(date -u -d '-1 days' +%FT15:40:00Z)" \
    T3="$(date -u -d '-7 days' +%FT10:05:00Z)" T4="$(date -u -d '-8 days' +%FT14:20:00Z)" T5="$(date -u -d '-8 days' +%FT14:02:00Z)" \
    php -r '
        $link = static function (string $id): ?array { return $id === "" ? null : ["app" => "dossiq", "collection" => "mijnZaken", "id" => $id]; };
        $team = "KVK, team Registratie, kantoor Utrecht";
        $rows = [
            ["Je uittreksel staat klaar", "Je uittreksel van Bakkerij De Gouden Korst staat klaar (bestelling B-2026-88102). Het is digitaal gewaarmerkt en tien dagen te downloaden.", true, getenv("T0"), null, "KVK, Uittreksels"],
            ["Bevestiging van je inschrijving", "Beste Fenna,\n\nVandaag hebben we Bakkerij De Gouden Korst ingeschreven in het Handelsregister. Je KVK-nummer en je vestigingsnummer staan in de brief.\n\nOp jouw verzoek hebben we naast Bakkerij De Gouden Korst ook de handelsnaam De Gouden Korst Banket vastgelegd, voor de taarten en het banket op bestelling. Beide namen horen bij dezelfde onderneming op hetzelfde adres.\n\nIn de brief staan alle gegevens die we hebben vastgelegd. Bewaar de brief: hij is het bewijs van je inschrijving. Klopt er iets niet? Geef het dan binnen een week door via Wijziging doorgeven.\n\nWe wensen je veel succes met je bakkerij.\n\nSanne Verhoeven\nteam Registratie, KVK-kantoor Utrecht", false, getenv("T1"), $link((string) getenv("REGISTRATION")), $team],
            ["We hebben nog een document nodig voor Marktplein 4", "Voor je nevenvestiging aan het Marktplein 4 hebben we een bewijs van het adres nodig. Een huurcontract of een koopakte is genoeg; een foto of scan mag. Voeg het toe bij de zaak.", false, getenv("T2"), $link((string) getenv("BRANCH")), $team],
            ["Je afspraak op 30 november is bevestigd", "Je afspraak bij het KVK-kantoor Utrecht staat vast. Neem je identiteitsbewijs mee.", true, getenv("T3"), $link((string) getenv("REGISTRATION")), $team],
            ["We hebben je opgave ontvangen", "We hebben je opgave voor de inschrijving van Bakkerij De Gouden Korst ontvangen. We nemen hem binnen vijf werkdagen in behandeling.", true, getenv("T4"), $link((string) getenv("REGISTRATION")), $team],
            ["Welkom bij Mijn KVK", "Welkom bij Mijn KVK. Hier vind je je zaken, je berichten en de gegevens van je onderneming.", true, getenv("T5"), null, "KVK"],
        ];
        foreach ($rows as [$subject, $body, $read, $at, $record, $sender]) {
            $row = ["subjectRef" => getenv("FENNA"), "organisation" => (string) getenv("FENNA_ORG"), "subject" => $subject, "body" => $body, "read" => $read, "receivedAt" => $at, "senderRole" => $sender];
            if ($record !== null) { $row["recordLink"] = $record; }
            // What each message is about, as the list line shows it (portaliq inbox-message-details).
            $about = ["Je uittreksel staat klaar" => "Bestelling B-2026-88102", "We hebben nog een document nodig voor Marktplein 4" => "HR-2026-0431", "Welkom bij Mijn KVK" => "Je account"];
            $row["about"] = $about[$subject] ?? "HR-2026-0412";
            if ($subject === "Bevestiging van je inschrijving") {
                $row["details"] = [["label" => "Ook per post", "value" => "Ja, naar Broodmarkt 12, 3811 KX Amersfoort"]];
                $row["fileNote"] = "Brief van vandaag · 1 pagina · ons kenmerk HR-2026-0412";
            }
            // The confirmation carries its letter (portaliq own-message-files).
            if (in_array($subject, ["Bevestiging van je inschrijving", "Je uittreksel staat klaar", "Je afspraak op 30 november is bevestigd"], true)) { $row["withFiles"] = true; }
            // KVK waits for her lease (portaliq inbox-waits-for-you: "Wacht op jou").
            if ($subject === "We hebben nog een document nodig voor Marktplein 4") { $row["waitsForYou"] = true; }
            echo json_encode($row, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), "\n";
        }
    ' | while IFS= read -r message; do
        api -o /tmp/fenna-message.json -X POST "$base/apps/openregister/api/objects/portaliq/portalMessage" -d "$message" \
            || { echo "Could not give Fenna a message; her Berichten lists fewer than six." >&2; continue; }
        # The registration confirmation's letter (board kvk/PtMessages: the
        # Bijlage card, "Brief downloaden (pdf)"): a one-page PDF on the
        # message object, fictional data only.
        case "$message" in *'"withFiles":true'*)
            case "$message" in
                *'"subject":"Je uittreksel staat klaar"'*) kind=extract; file="Uittreksel Bakkerij De Gouden Korst.pdf" ;;
                *'"subject":"Je afspraak op 30 november is bevestigd"'*) kind=appointment; file="Bevestiging afspraak 30 november.pdf" ;;
                *) kind=confirmation; file="Bevestiging inschrijving Bakkerij De Gouden Korst.pdf" ;;
            esac
            letter_id=$(php -r '$o = json_decode((string) @file_get_contents("/tmp/fenna-message.json"), true) ?: []; echo $o["@self"]["id"] ?? ($o["id"] ?? ($o["uuid"] ?? ""));')
            if [ -n "$letter_id" ] && php /tmp/kvk-letter.php "$(date -u +%F)" "$kind" > /tmp/kvk-letter.pdf; then
                curl -sS -o /dev/null --fail-with-body -u admin:admin -H 'OCS-APIRequest: true' \
                    -F "file=@/tmp/kvk-letter.pdf;type=application/pdf;filename=\"$file\"" \
                    "$base/apps/openregister/api/objects/portaliq/portalMessage/$letter_id/files-multipart" \
                    || echo "Could not attach $file to Fenna's message; it shows no attachment." >&2
            else
                echo "Could not make $file for Fenna's message; it shows no attachment." >&2
            fi
        ;; esac
    done
fi

# The bell in the top bar (boards kvk/Header, kvk/Dashboard, kvk/LpStart and
# kvk/LpTeamLead) carries 3 for Sanne and 3 for Ruud. Earlier steps notify them
# too (a shared start page, a closed news item), so their notifications are
# cleared first, as each of them would with "Alles wissen", then three are
# made through the notifications app's admin command. A release without that
# command leaves the bell empty; the seed goes on.
bell() {
    uid=$1; shift
    curl -sS -o /dev/null --fail-with-body -u "$uid:$password" -H 'OCS-APIRequest: true' \
        -X DELETE "http://127.0.0.1:8099/ocs/v2.php/apps/notifications/api/v2/notifications" \
        || echo "Could not clear the notifications of $uid; the bell may count more than 3." >&2
    for msg in "$@"; do
        occ notification:generate "$uid" "$msg" </dev/null \
            || echo "Could not notify $uid; the bell stays empty." >&2
    done
}
bell sanne.verhoeven \
    "Nieuwe zaak in de werkvoorraad: HR-2026-0411 Inschrijving Zonnepark Rijnvelden B.V." \
    "Termijn HR-2026-0380 verloopt over 3 dagen" \
    "Esmée Vos (KCC) vraagt je terug te bellen over HR-2026-0412"
bell ruud.hofstede \
    "Termijn HR-2026-0349 is 22 dagen over tijd" \
    "Nieuwe zaak voor team registratie: HR-2026-0414 Inschrijving eenmanszaak, Sem de Bruijn" \
    "Iris Brouwer vraagt je HR-2026-0410 te herverdelen"

# "Recente bestanden" on board kvk/Dashboard: Sanne's three files, newest
# first, the intake form of HR-2026-0412, the work instruction she used this
# morning and the board resolution of HR-2026-0380. The card lists the newest
# changed files of her home (Nextcloud's recommendations), so the two case
# documents are put in Zaken and every other entry is dated before them.
dav="http://127.0.0.1:8099/remote.php/dav/files/sanne.verhoeven"
now=$(date +%s)
sanne_dav() { curl -sS -o /dev/null --fail-with-body -u "sanne.verhoeven:$password" "$@"; }
# Sets a file's or folder's modification time (seconds since 1970).
sanne_touch() {
    sanne_dav -X PROPPATCH "$dav/$(printf %s "$1" | sed 's/ /%20/g')" -H 'Content-Type: application/xml' \
        -d "<?xml version=\"1.0\"?><d:propertyupdate xmlns:d=\"DAV:\"><d:set><d:prop><d:lastmodified>$2</d:lastmodified></d:prop></d:set></d:propertyupdate>" \
        || echo "Could not date $1 for sanne.verhoeven; Recente bestanden may list it in another order." >&2
}
# A one-page PDF with a title, so the documents open in the viewer.
demo_pdf() {
    stream="BT /F1 18 Tf 60 760 Td ($1) Tj ET"
    printf '%%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n4 0 obj<</Length %d>>stream\n%s\nendstream endobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%%%EOF\n' "${#stream}" "$stream"
}
for entry in Werkinstructies "Werkinstructies/Werkinstructie UBO-opgave 2.3.pdf" "Werkinstructies/Werkinstructie afschermen bij dreiging.pdf" \
    "Werkinstructies/Werkinstructie weigeringsgronden Hrb 5.pdf" Sjablonen Templates; do
    sanne_dav -X PROPFIND -H 'Depth: 0' "$dav/$(printf %s "$entry" | sed 's/ /%20/g')" 2>/dev/null && sanne_touch "$entry" $((now - 5 * 86400))
done
sanne_dav -X MKCOL "$dav/Zaken" || true
for case in HR-2026-0412 HR-2026-0380; do sanne_dav -X MKCOL "$dav/Zaken/$case" || true; done
demo_pdf "Inschrijfformulier eenmanszaak Bakkerij De Gouden Korst" > /tmp/inschrijfformulier.pdf
demo_pdf "Bestuursbesluit Stichting Buurtkracht Oost" > /tmp/bestuursbesluit.pdf
sanne_dav -T /tmp/bestuursbesluit.pdf "$dav/Zaken/HR-2026-0380/Bestuursbesluit%20Stichting%20Buurtkracht%20Oost.pdf" \
    -H "X-OC-Mtime: $((now - 26 * 3600))" || echo "Could not add the board resolution to Sanne's files." >&2
sanne_dav -T /tmp/inschrijfformulier.pdf "$dav/Zaken/HR-2026-0412/Inschrijfformulier%20Bakkerij%20De%20Gouden%20Korst.pdf" \
    -H "X-OC-Mtime: $((now - 20 * 60))" || echo "Could not add the intake form to Sanne's files." >&2
sanne_touch "Werkinstructies/Werkinstructie inschrijven eenmanszaak 4.1.pdf" $((now - 3 * 3600))
for folder in Zaken/HR-2026-0412 Zaken/HR-2026-0380 Zaken Werkinstructies; do sanne_touch "$folder" $((now - 5 * 86400)); done

kill "$server"

# Keycloak runs on plain http on localhost. The provider itself is registered
# on the first start: user_oidc encrypts its client secret with the instance secret.
occ config:app:set user_oidc allow_insecure_http --value=1 --type=boolean --lazy

# The calendar of the day for Sanne, Ruud and Esmée (base/workday.php). The
# first start moves the events to the day the demo starts and gives every
# colleague a Mail account on the demo's mail server.
setpriv --reuid=www-data --regid=www-data --init-groups php /opt/demo-base/workday.php seed /snapshot/workday.json
