# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Helpers for demos/<demo>/smoke.sh, sourced with DEMO set and the demo up.
# Every check prints what it checked; the first failure stops the script.

cd "$(dirname "$0")/../.."
dc() { docker compose "$@"; }
occ() { dc exec -T -u www-data nextcloud php occ "$@"; }
# The address the demo publishes a container port on, as http://localhost:<port>.
published() { echo "http://localhost:$(dc port "$1" "$2" | sed 's/.*://')"; }
base=$(published nextcloud 80)
# GET with retries, as a user (user:password) or anonymous ("").
get() {
    local auth=$1; shift
    curl -fs --retry 3 --retry-all-errors --retry-delay 2 ${auth:+-u "$auth"} -H 'OCS-APIRequest: true' "$@"
}
ok() { echo "ok   $*"; }
enabled() {
    local list; list=$(occ app:list --enabled)
    for app in "$@"; do
        echo "$list" | grep -qE "^\s+- $app:" || { echo "FAIL $app is not enabled" >&2; exit 1; }
    done
    ok "enabled: $*"
}
# The number in "total" of an OpenRegister listing.
total() { grep -o '"total":[0-9]*' | head -n 1 | cut -d: -f2; }
# Every demo starts on Launchpad. Nextcloud's Dashboard app stays enabled (its
# widget-items API feeds the Launchpad cards) but is never pinned.
launchpad_start() {
    occ config:system:get defaultapp | grep -qx launchpad || fail "launchpad is the start page"
    ok "launchpad is the start page"
    if occ config:app:get thematiq menu.pinned | grep -q '"dashboard"'; then fail "the Dashboard is not pinned"; fi
    ok "the Dashboard is not pinned"
}
fail() { echo "FAIL $*" >&2; exit 1; }
# The number of events from yesterday to tomorrow (UTC days) in all calendars
# of one person (user:password), read over CalDAV.
events_today() {
    local auth=$1 user=${1%%:*} home cal count=0 n body
    home="$base/remote.php/dav/calendars/$user/"
    body='<?xml version="1.0"?><c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:getetag/></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:time-range start="'"$(date -u -d yesterday +%Y%m%dT000000Z)"'" end="'"$(date -u -d '+2 days' +%Y%m%dT000000Z)"'"/></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>'
    for cal in $(get "$auth" -X PROPFIND -H 'Depth: 1' "$home" | grep -o '<d:href>[^<]*/</d:href>' | sed 's/<[^>]*>//g'); do
        case "$cal" in */inbox/|*/outbox/|*/trashbin/|"/remote.php/dav/calendars/$user/") continue ;; esac
        n=$(get "$auth" -X REPORT -H 'Depth: 1' -H 'Content-Type: application/xml' --data "$body" "$base$cal" | grep -o '<d:getetag>' | wc -l) || n=0
        count=$((count + n))
    done
    echo "$count"
}
# The day of one person (user:password): unread mail and calendar events, as
# the start page widgets read them. The first start fetches the mail in the
# background, so this waits up to a minute for it. The calendar widget lists
# only events still to come, so after the last appointment of the day (the
# image workflow runs at any hour) the events of today count, read over CalDAV.
workday() {
    local auth=$1 widget tries today
    for widget in mail-unread calendar; do
        tries=0
        until get "$auth" "$base/ocs/v2.php/apps/dashboard/api/v2/widget-items?widgets%5B%5D=$widget&format=json" | grep -q '"items":\[{'; do
            if [ "$widget" = calendar ] && today=$(events_today "$auth") && [ "$today" -gt 0 ]; then
                ok "calendar for ${auth%%:*}: nothing still to come today, $today events around today over CalDAV"
                continue 2
            fi
            tries=$((tries + 1))
            [ "$tries" -lt 30 ] || fail "$widget for ${auth%%:*}"
            sleep 2
        done
        ok "$widget for ${auth%%:*}"
    done
}
# A demo on the shared GreenMail (demos/<demo>/mail-domains): Nextcloud hands
# a test mail to the shared `mail` over SMTP, addressed on the demo's own mail
# domain, and GreenMail's API (./demo infra up publishes it on
# SHARED_MAIL_API_PORT) shows it in that inbox and in no other demo's.
shared_mail() {
    local domain to subject api
    domain=$(grep -v '^[[:space:]]*\(#\|$\)' "demos/$DEMO/mail-domains" | head -n 1 | cut -d= -f2)
    [ -n "$domain" ] || fail "demos/$DEMO/mail-domains names no mail domain"
    to="smoke@$domain" subject="smoke $DEMO $(date +%s)"
    dc exec -T nextcloud php -r '
        [$to, $subject] = [$argv[1], $argv[2]];
        $s = fsockopen("mail", 3025, $errno, $error, 10) or exit(1);
        $say = function ($line) use ($s) { if ($line !== null) { fwrite($s, "$line\r\n"); } do { $r = fgets($s); } while ($r !== false && $r[3] === "-"); return (int)$r; };
        $say(null); $say("HELO smoke"); $say("MAIL FROM:<smoke@workspace-demo.example>");
        $say("RCPT TO:<$to>"); $say("DATA");
        exit($say("Subject: $subject\r\nTo: <$to>\r\n\r\nsmoke\r\n.") === 250 ? 0 : 1);
    ' "$to" "$subject" || fail "SMTP to the shared GreenMail as $to"
    api="http://localhost:${SHARED_MAIL_API_PORT:-8091}"
    get "" "$api/api/user/$to/messages/INBOX" | grep -q "$subject" || fail "test mail in the $to inbox"
    ok "shared GreenMail: a test mail to $to arrived in its own inbox"
}
if [ -f "demos/$DEMO/mail-domains" ]; then
    shared_mail
fi
