#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Fills GreenMail with a folder of .eml files and gives each Nextcloud user who
# owns one of those addresses a Mail account on it, synced, so Mail and its
# "Unread mail" widget show the mail at once. Works with any Nextcloud that has
# the Mail app and can reach GreenMail.
#
#   base/mail/seed-mailboxes.sh <nextcloud-container> <eml-dir> [mail-host]
#
# <eml-dir>/<address>/<folder>/*.eml, for example
#   mail/pieter@zuiddrecht.example/INBOX/01-woo-request.eml
# The address is matched to the Nextcloud user with that email address.
# A Date header may be a GNU date expression ("35 minutes ago"); a mail with
# "X-Demo-Read: yes" starts as read. mail-host is GreenMail's name as the
# Nextcloud container sees it (default: mail).
#
# The mail is appended over IMAP, so run this once per GreenMail start. A
# GreenMail started from base/mail/compose.yaml with the same folder as
# MAILBOXES loads it by itself; then the script only adds the accounts (it
# skips a mailbox that already holds mail).
set -euo pipefail

nc=${1:?usage: seed-mailboxes.sh <nextcloud-container> <eml-dir> [mail-host]}
dir=${2:?usage: seed-mailboxes.sh <nextcloud-container> <eml-dir> [mail-host]}
host=${3:-mail}
password=demo

occ() { docker exec -u www-data "$nc" php occ "$@"; }
imap() { docker exec -i "$nc" curl -sS --user "$1:$password" "imap://$host:3143/$2" "${@:3}"; }

users=$(occ user:list --info --output=json)
uid_for() {
    echo "$users" | docker exec -i "$nc" php -r '
        foreach (json_decode(stream_get_contents(STDIN), true) as $id => $info) {
            if (strcasecmp($info["email"] ?? "", $argv[1]) === 0) { echo $id; break; }
        }' "$1"
}

for mailbox in "$dir"/*/; do
    address=$(basename "$mailbox")
    uid=$(uid_for "$address")
    if [ -z "$uid" ]; then
        echo "No Nextcloud user has $address; its mail is skipped." >&2
        continue
    fi

    if [ -z "$(imap "$address" INBOX -X 'SEARCH ALL' | sed -n 's/^\* SEARCH *//p' | tr -d '\r')" ]; then
        for folder in "$mailbox"*/; do
            name=$(basename "$folder")
            [ "$name" = INBOX ] || imap "$address" "" -X "CREATE \"$name\"" >/dev/null || true
            for file in "$folder"*.eml; do
                [ -e "$file" ] || continue
                expression=$(sed -n '1,/^\r\{0,1\}$/{s/^Date: *\(.*[^\r]\)\r\{0,1\}$/\1/p}' "$file" | head -n 1)
                date=$(date -R -d "${expression:-now}")
                sed "0,/^Date: [^\r]*/s//Date: $date/" "$file" | sed 's/\r\{0,1\}$/\r/' \
                    | docker exec -i "$nc" sh -c 'f=$(mktemp) && cat > "$f" && curl -sS --user "$1:$2" -T "$f" "$3"; s=$?; rm -f "$f"; exit $s' \
                        sh "$address" "$password" "imap://$host:3143/$name"
            done
            # curl appends as read; only the X-Demo-Read mail stays read.
            imap "$address" "$name" -X 'STORE 1:* -FLAGS.SILENT (\Seen)' >/dev/null
            read_mail=$(imap "$address" "$name" -X 'SEARCH HEADER X-Demo-Read yes' | sed -n 's/^\* SEARCH *//p' | tr -d '\r' | tr ' ' ',')
            if [ -n "$read_mail" ]; then
                imap "$address" "$name" -X "STORE $read_mail +FLAGS.SILENT (\\Seen)" >/dev/null
            fi
        done
        echo "Mail for $address loaded."
    fi

    account=$(occ mail:account:export "$uid" --output=json | docker exec -i "$nc" php -r '
        foreach (json_decode(stream_get_contents(STDIN), true) ?: [] as $a) {
            if (strcasecmp($a["email"] ?? "", $argv[1]) === 0) { echo $a["id"]; break; }
        }' "$address")
    if [ -z "$account" ]; then
        name=$(echo "$users" | docker exec -i "$nc" php -r 'echo json_decode(stream_get_contents(STDIN), true)[$argv[1]]["display_name"] ?? $argv[1];' "$uid")
        account=$(occ mail:account:create-imap "$uid" "$name" "$address" \
            "$host" 3143 none "$address" "$password" "$host" 3025 none "$address" "$password" \
            | sed -n 's/^Account \([0-9]*\) for .*/\1/p')
    fi
    occ mail:account:sync "$account" >/dev/null
    echo "Mail account $account for $uid ($address) synced."
done
