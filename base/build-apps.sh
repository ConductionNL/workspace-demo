#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Puts ConductionNL apps in custom_apps, one at a time.
#
#   build-apps.sh <apps.env> [<refs file>]
#
# Every app with an <APP>_VERSION (a release) or an <APP>_REF (a commit or
# branch built from source instead) in apps.env is put in place: for
# base/apps.env the apps of the central image, for a demo its exceptions.
# The refs file (<APP>_REF=<commit> lines from base/prebuild-apps.sh) wins
# over apps.env, and an <APP>_REF in the environment (a build argument) wins
# over both and adds that app when apps.env has no pin for it.
set -eu

# Only an app pinned in apps.env or the refs file can be overridden: CI sets
# GITHUB_REF and friends, which are not apps.
known=$(grep -ohE '^[A-Z]+_(REF|VERSION)=' "$1" ${2:+"$2"} 2>/dev/null | sed -E 's/_(REF|VERSION)=$//' | sort -u | paste -sd'|' -)
overrides=$(env | grep -E "^(${known:-NONE})_REF=." || true)
# shellcheck disable=SC1090
. "$1"
if [ -n "${2:-}" ] && [ -f "$2" ]; then
    # shellcheck disable=SC1090
    . "$2"
fi
while IFS='=' read -r var value; do
    [ -n "$var" ] && eval "$var=\$value"
done <<EOT
$overrides
EOT

apps=$( {
    grep -oE '^[A-Z]+_(REF|VERSION)=' "$1" | sed -E 's/_(REF|VERSION)=$//'
    printf '%s\n' "$overrides" | sed -nE 's/^([A-Z]+)_REF=.*/\1/p'
} | tr A-Z a-z | awk 'NF && !seen[$0]++')

for app in $apps; do
    var=$(echo "$app" | tr a-z A-Z)
    eval "ref=\${${var}_REF:-} version=\${${var}_VERSION:-}"
    if [ -z "$ref" ] && [ -z "$version" ]; then
        echo "$app has neither ${var}_REF nor ${var}_VERSION in $1" >&2
        exit 1
    fi
    echo "== $app ${ref:-v$version}"
    build-app.sh "$app" "${ref:-v$version}"
done
