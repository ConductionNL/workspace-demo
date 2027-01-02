#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Stops a demo's snapshot when an app's register did not import in full. Run by
# each demo's seed.sh right after the apps are enabled. `occ app:enable` reports
# success even when OpenRegister refuses a schema (a pin that drifted from an
# app, for example an authorization action the pinned OpenRegister does not
# know), and the build then fails much later, when an example set is refused for
# the missing schemas. OpenRegister's own inventory names the app, the register
# and the missing schema slugs; this prints them with the refusals the log holds
# for that app, and exits non-zero.
#
#   sh /snapshot/register-import-check.sh
#
# NEXTCLOUD_DIR overrides the Nextcloud directory (the test points it at a fixture).
#
# It prints one summary line when every register is current.
set -eu

cd "${NEXTCLOUD_DIR:-/usr/src/nextcloud}"
# A demo without OpenRegister (Northwind) has no register to check.
if [ ! -d custom_apps/openregister ] && [ ! -d apps/openregister ]; then
    echo "OpenRegister is not in this image; no register to check."
    exit 0
fi

occ() { setpriv --reuid=www-data --regid=www-data --init-groups php occ "$@"; }

report=$(occ openregister:descriptors:list --problems-only 2>&1) || {
    echo "The register check could not run: occ openregister:descriptors:list failed." >&2
    echo "$report" >&2
    exit 1
}

# A problem row starts with two spaces (app, register, state, missing schemas);
# the summary line and the blank line before it do not.
problems=$(printf '%s\n' "$report" | grep '^  ' || true)
summary=$(printf '%s\n' "$report" | grep -v '^$' | tail -n 1)
# The summary ("N declared · N current · N behind · N ABSENT") is the second
# witness: a non-zero behind or ABSENT count stops the build even when the rows
# above it are not in the format this script knows.
counted=$(printf '%s\n' "$summary" | sed -n 's/.*· \([0-9][0-9]*\) behind · \([0-9][0-9]*\) ABSENT.*/\1 \2/p')
if [ -z "$problems" ] && [ "${counted:-0 0}" = "0 0" ]; then
    printf '%s\n' "$summary"
    exit 0
fi
if [ -z "$problems" ]; then
    problems=$summary
fi

echo "An app's register did not import in full:" >&2
printf '%s\n' "$problems" >&2
log=data/nextcloud.log
if [ -f "$log" ]; then
    # The refusals OpenRegister logged for each app, newest last.
    for app in $(printf '%s\n' "$problems" | awk '{print $1}' | sort -u); do
        refused=$(grep -h "\"app\":\"openregister\"" "$log" | grep -i "$app" | grep -i 'skip\|refus\|fail\|not\|unknown' | tail -n 3 | cut -c1-400 || true)
        [ -n "$refused" ] || continue
        echo "OpenRegister logged for $app:" >&2
        printf '%s\n' "$refused" >&2
    done
fi
exit 1
