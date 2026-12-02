#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Puts every ConductionNL app of a demo in custom_apps, one at a time.
#
#   build-apps.sh <apps.env>
#
# apps.env lists the apps in CONDUCTION_APPS. Each has an <APP>_VERSION, a
# release, and may have an <APP>_REF, a commit or branch built from source
# instead. An <APP>_REF in the environment (a build argument) wins over both.
set -eu

overrides=$(env | grep -E '^[A-Z]+_REF=.' || true)
# shellcheck disable=SC1090
. "$1"
while IFS='=' read -r var value; do
    [ -n "$var" ] && eval "$var=\$value"
done <<EOT
$overrides
EOT

for app in $CONDUCTION_APPS; do
    var=$(echo "$app" | tr a-z A-Z)
    eval "ref=\${${var}_REF:-} version=\${${var}_VERSION:-}"
    if [ -z "$ref" ] && [ -z "$version" ]; then
        echo "$app has neither ${var}_REF nor ${var}_VERSION in $1" >&2
        exit 1
    fi
    echo "== $app ${ref:-v$version}"
    build-app.sh "$app" "${ref:-v$version}"
done
