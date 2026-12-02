#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Puts the demo's other Nextcloud apps in custom_apps:
#
#   install-apps.sh <apps.env> <nextcloud version>
#
# RELEASE_APPS    <app>:<version> from github.com/nextcloud-releases/<app>
# RELEASE_URLS    release packages by their full address
# APPSTORE_APPS   from the app store, at their newest release for this Nextcloud
set -eu

# shellcheck disable=SC1090
. "$1"
cd /usr/src/nextcloud/custom_apps
for entry in ${RELEASE_APPS:-}; do
    app=${entry%%:*}
    version=${entry#*:}
    curl -fsSL --retry 3 "https://github.com/nextcloud-releases/$app/releases/download/v$version/$app-v$version.tar.gz" | tar -xz
    test -f "$app/appinfo/info.xml"
done
for url in ${RELEASE_URLS:-}; do
    curl -fsSL --retry 3 "$url" | tar -xz
done
if [ -n "${APPSTORE_APPS:-}" ]; then
    # shellcheck disable=SC2086
    appstore-apps.sh "$2" $APPSTORE_APPS
fi
