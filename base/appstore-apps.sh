#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Puts apps from the Nextcloud app store in custom_apps, each at its newest
# stable release for this Nextcloud version:
#
#   appstore-apps.sh <nextcloud version, e.g. 34.0.6> <app id>...
#
# The snapshot keeps only the database, config and data, so an app installed by
# the seed with `occ app:install` is gone from the image; apps must be here.
# An app the store cannot deliver is skipped with a warning: the demo goes on
# without it, as the seed does.
set -eu
platform=$1
shift
cd /usr/src/nextcloud/custom_apps
index=$(mktemp)
if ! curl -fsSL --retry 3 "https://apps.nextcloud.com/api/v1/platform/$platform/apps.json" -o "$index"; then
    echo "The app store could not be reached; skipping: $*" >&2
    rm -f "$index"
    exit 0
fi
for app in "$@"; do
    url=$(php -r '
        $best = null;
        foreach (json_decode(file_get_contents($argv[1]), true) ?? [] as $entry) {
            if (($entry["id"] ?? null) !== $argv[2]) {
                continue;
            }
            foreach ($entry["releases"] ?? [] as $release) {
                if (!empty($release["isNightly"]) || str_contains((string)$release["version"], "-")) {
                    continue;
                }
                if ($best === null || version_compare($release["version"], $best["version"], ">")) {
                    $best = $release;
                }
            }
        }
        echo $best["download"] ?? "";
    ' -- "$index" "$app")
    if [ -z "$url" ] || ! curl -fsSL --retry 3 "$url" | tar -xz || [ ! -f "$app/appinfo/info.xml" ]; then
        echo "$app could not be fetched from the app store for Nextcloud $platform; the demo goes on without it." >&2
        rm -rf "$app"
        continue
    fi
    echo "$app: $(grep -o '<version>[^<]*' "$app/appinfo/info.xml" | head -1 | cut -c10-)"
done
rm -f "$index"
