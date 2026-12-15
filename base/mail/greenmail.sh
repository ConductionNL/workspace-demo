#!/bin/bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Starts GreenMail, the demo's mail server, with the demo's mailboxes in it.
# GreenMail keeps mail in memory, so every start loads them again from
# /demo-mail/mailboxes/<address>/<folder>/*.eml. It only delivers inside the
# demo: mail to any address lands in a mailbox here, nothing goes out.
#
# Two things the files may carry for the demo:
#   Date: <expression>   a GNU date expression ("35 minutes ago", "yesterday
#                        14:20"), so the mail is always recent. A normal date
#                        stays as it is.
#   X-Demo-Read: yes     the mail starts as read; every other mail is unread.
#
# Any login is accepted with any password (the demo's mail password is
# documented as public), so every demo user can sign in to their own address.
# The healthcheck waits for /tmp/mail-ready, written once the mail is loaded.
set -eu

source=/demo-mail/mailboxes
preload=/tmp/mailboxes
rm -rf "$preload" /tmp/mail-ready
mkdir -p "$preload"
if [ -d "$source" ]; then
    cp -R "$source/." "$preload/"
fi

# The shared GreenMail (base/shared) also loads the mailboxes of every demo
# that moved onto it: /demo-mail/demos/<demo>/mail, with each address moved
# to the demo's own mail domain as demos/<demo>/mail-domains says (lines
# <from>=<to>), in the folder names and inside the mails. So two demos that
# tell the same story (woo and zuiddrecht) keep their inboxes apart.
map_domains() { # <file> <mail-domains>: rewrites @<from> to @<to> in the file
    local from to
    while IFS='=' read -r from to || [ -n "$from" ]; do
        case $from in ''|\#*) continue ;; esac
        [ -n "$to" ] || continue
        sed -i "s/@${from//./\\.}\b/@${to}/g" "$1"
    done < "$2"
}
map_address() { # <address> <mail-domains>: prints the address on the demo's domain
    local address=$1 from to
    while IFS='=' read -r from to || [ -n "$from" ]; do
        case $from in ''|\#*) continue ;; esac
        if [ -n "$to" ] && [ "${address#*@}" = "$from" ]; then
            echo "${address%@*}@$to"
            return
        fi
    done < "$2"
    echo "$address"
}
if [ -d /demo-mail/demos ]; then
    for domains in /demo-mail/demos/*/mail-domains; do
        [ -f "$domains" ] || continue
        demo_dir=${domains%/mail-domains}
        [ -d "$demo_dir/mail" ] || continue
        for box in "$demo_dir"/mail/*@*; do
            [ -d "$box" ] || continue
            target="$preload/$(map_address "$(basename "$box")" "$domains")"
            mkdir -p "$target"
            cp -R "$box/." "$target/"
            find "$target" -type f -name '*.eml' | while read -r file; do
                map_domains "$file" "$domains"
            done
        done
    done
fi

find "$preload" -type f -name '*.eml' | while read -r file; do
    expression=$(sed -n '1,/^\r\{0,1\}$/{s/^Date: *\(.*[^\r]\)\r\{0,1\}$/\1/p}' "$file" | head -n 1)
    if [ -n "$expression" ]; then
        date=$(date -R -d "$expression")
        sed -i "0,/^Date: [^\r]*/s//Date: $date/" "$file"
    fi
    # Nextcloud Mail cannot load the body of a single-part message from
    # GreenMail, so a mail that is not multipart gets its body wrapped in a
    # multipart/mixed with one part, keeping its own content headers.
    if ! sed -n '1,/^\r\{0,1\}$/p' "$file" | grep -qi '^Content-Type: *multipart/'; then
        awk '
            head && /^\r?$/ {
                print "Content-Type: multipart/mixed; boundary=\"demo-part\""
                print ""
                print "--demo-part"
                print (type != "" ? type : "Content-Type: text/plain; charset=\"utf-8\"")
                if (encoding != "") print encoding
                print ""
                head = 0
                next
            }
            head && tolower($0) ~ /^content-type:/ { type = $0; next }
            head && tolower($0) ~ /^content-transfer-encoding:/ { encoding = $0; next }
            { print }
            END { print ""; print "--demo-part--" }
        ' head=1 "$file" > "$file.wrapped"
        mv "$file.wrapped" "$file"
    fi
done

java $JAVA_OPTS \
    -Dgreenmail.setup.test.smtp -Dgreenmail.setup.test.imap \
    -Dgreenmail.hostname=0.0.0.0 \
    -Dgreenmail.auth.disabled \
    -Dgreenmail.users.login=email \
    -jar /home/greenmail/greenmail-standalone.jar &
server=$!
trap 'kill "$server"' TERM INT

until (exec 3<>/dev/tcp/127.0.0.1/3143) 2>/dev/null; do
    kill -0 "$server" || exit 1
    sleep 1
done

# One IMAP command; prints the answer up to its tagged line.
imap() {
    printf '%s\r\n' "$2" >&3
    while IFS= read -r line <&3; do
        echo "$line"
        case "$line" in "$1 "*) break ;; esac
    done
}

# Puts the mail in over IMAP once the server is up. GreenMail's own preload
# runs while the port is already open, so a login could create a user it then
# fails to create, which stopped the preload half-way; appending after the
# login has no such race. The mail starts unread; X-Demo-Read marks it read.
for mailbox in "$preload"/*/; do
    [ -d "$mailbox" ] || continue
    address=$(basename "$mailbox")
    exec 3<>/dev/tcp/127.0.0.1/3143
    read -r _ <&3
    imap a1 "a1 LOGIN $address demo" >/dev/null
    for folder in "$mailbox"*/; do
        [ -d "$folder" ] || continue
        name=$(basename "$folder")
        [ "$name" = INBOX ] || imap a0 "a0 CREATE \"$name\"" >/dev/null
        for file in "$folder"*.eml; do
            [ -e "$file" ] || continue
            sed 's/\r\{0,1\}$/\r/' "$file" > /tmp/append.eml
            printf 'a6 APPEND "%s" {%d}\r\n' "$name" "$(wc -c < /tmp/append.eml)" >&3
            read -r _ <&3
            cat /tmp/append.eml >&3
            printf '\r\n' >&3
            while IFS= read -r line <&3; do
                case "$line" in "a6 "*) break ;; esac
            done
        done
        imap a2 "a2 SELECT \"$name\"" >/dev/null
        read_mail=$(imap a3 'a3 SEARCH HEADER X-Demo-Read yes' | sed -n 's/^\* SEARCH *//p' | tr -d '\r' | tr ' ' ',')
        if [ -n "$read_mail" ]; then
            imap a4 "a4 STORE $read_mail +FLAGS.SILENT (\\Seen)" >/dev/null
        fi
    done
    imap a5 'a5 LOGOUT' >/dev/null
    exec 3>&-
    echo "Mailbox $address loaded."
done

touch /tmp/mail-ready
wait "$server"
