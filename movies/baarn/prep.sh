#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# The Baarn movie runs on the Zuiddrecht demo: the same preparation, and then
# Karin's mail to Lars speaks of Gemeente Baarn. The mail is seeded from
# demos/zuiddrecht/mail before the style is known, so its signature and her
# address said Zuiddrecht, and Linking the mail carried that into the case.
# Here the mail is put back with styles/baarn/rename applied (Zuiddrecht=Baarn
# in the text, zuiddrecht=baarn in her address), unread, and Lars's Mail
# account is synced. Lars's own mailbox keeps its address (his login maps on it).
# The copy is the one GreenMail holds, not the .eml: base/mail/greenmail.sh
# wraps a single-part mail in a multipart/mixed (Mail cannot load the body of a
# single-part message from GreenMail: BODY[1.MIME] fails, Mail answers 500 and
# shows 'Niet gevonden'), and dates it; the re-appended mail keeps both.
#
#   movies/baarn/prep.sh   (./demo movie baarn runs it after the reset)
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../.." && pwd)

"$here/../zuiddrecht/prep.sh"

restyle_mail() {
    local mailbox=lars.dekoning@zuiddrecht.example
    local rename="$repo/styles/baarn/rename"
    local nc original script from to lfrom lto uids account
    [ -f "$rename" ] || { echo "restyle mail: $rename missing" >&2; return 0; }
    nc=$(cd "$repo" && DEMO=zuiddrecht docker compose ps -q nextcloud)
    [ -n "$nc" ] || { echo "restyle mail: no nextcloud container" >&2; return 0; }
    imap() { docker exec -i "$nc" curl -sS --user "$mailbox:demo" "imap://mail:3143/INBOX" "$@"; }
    occ() { docker exec -u www-data "$nc" php occ "$@"; }

    if [ -n "$(imap -X 'SEARCH HEADER Message-ID zuiddrecht-lars-01-baarn' | sed -n 's/^\* SEARCH *//p' | tr -d '\r ')" ]; then
        echo "Karin's mail already speaks of Baarn" >&2
        return 0
    fi

    # The body and the From line: <from> becomes <to>, and in her address the
    # lower-case name; the Message-ID is the mail's own, so Mail sees a new mail.
    script='s/zuiddrecht-lars-01@/zuiddrecht-lars-01-baarn@/'
    while IFS='=' read -r from to || [ -n "$from" ]; do
        case $from in ''|\#*) continue ;; esac
        [ -n "$to" ] || continue
        lfrom=$(printf '%s' "$from" | tr '[:upper:]' '[:lower:]')
        lto=$(printf '%s' "$to" | tr '[:upper:]' '[:lower:]')
        script="$script;/^From:/s/@$lfrom\\./@$lto./;/^\r\{0,1\}\$/,\$s/$from/$to/g"
    done < "$rename"

    uids=$(imap -X 'SEARCH HEADER Message-ID zuiddrecht-lars-01@' | sed -n 's/^\* SEARCH *//p' | tr -d '\r' | tr ' ' ',')
    [ -n "$uids" ] || { echo "restyle mail: Karin's mail is not in Lars's INBOX" >&2; return 0; }
    original=$(docker exec "$nc" curl -sS --user "$mailbox:demo" "imap://mail:3143/INBOX;UID=${uids%%,*}")
    printf '%s\n' "$original" | grep -qi '^Content-Type: *multipart/' \
        || { echo "restyle mail: GreenMail's copy is not multipart; left as it is" >&2; return 0; }
    printf '%s\n' "$original" | sed "$script" | sed 's/\r\{0,1\}$/\r/' \
        | docker exec -i "$nc" sh -c 'f=$(mktemp) && cat > "$f" && curl -sS --user "$1:demo" -T "$f" "imap://mail:3143/INBOX"; s=$?; rm -f "$f"; exit $s' sh "$mailbox"

    if [ -n "$uids" ]; then
        imap -X "STORE $uids +FLAGS.SILENT (\\Deleted)" > /dev/null
        imap -X 'EXPUNGE' > /dev/null
    fi
    # curl appends as read; Karin's mail starts unread, as in the Zuiddrecht movie.
    uids=$(imap -X 'SEARCH HEADER Message-ID zuiddrecht-lars-01-baarn' | sed -n 's/^\* SEARCH *//p' | tr -d '\r' | tr ' ' ',')
    [ -z "$uids" ] || imap -X "STORE $uids -FLAGS.SILENT (\\Seen)" > /dev/null

    account=$(occ mail:account:export lars.dekoning --output=json | docker exec -i "$nc" php -r '
        foreach (json_decode(stream_get_contents(STDIN), true) ?: [] as $a) {
            if (strcasecmp($a["email"] ?? "", $argv[1]) === 0) { echo $a["id"]; break; }
        }' "$mailbox")
    [ -z "$account" ] || occ mail:account:sync --force "$account" > /dev/null
    echo "Karin's mail to Lars speaks of Gemeente Baarn" >&2
}
restyle_mail || echo "warning: Karin's mail could not be restyled; it still says Zuiddrecht" >&2
