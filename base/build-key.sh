#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Prints the key of everything a demo's images are built from:
#
#   base/build-key.sh <demo>        # e.g. key-3f9c0a1b2c4d5e6f7a8b
#
# It covers each app's commit or release (base/pins.sh, so the <APP>_REF
# overrides in the environment count), the files in base/, demos/<demo>/ and
# ./demo, and the app store releases an APPSTORE_APPS line would fetch today.
# Two builds with the same key make the same demo, so the Image workflow
# reuses the images pushed under it instead of building them again.
set -euo pipefail

demo=${1:?usage: base/build-key.sh <demo>}
cd "$(dirname "$0")/.."

{
    base/pins.sh "$demo"
    git ls-files -z base "demos/$demo" demo | sort -z | xargs -0 sha256sum
    # shellcheck disable=SC1090
    appstore=$(. "demos/$demo/apps.env"; echo "${APPSTORE_APPS:-}")
    if [ -n "$appstore" ]; then
        platform=$(sed -n 's/^ARG NEXTCLOUD_VERSION=\([0-9.]*\).*/\1/p' base/Dockerfile)
        # shellcheck disable=SC2086
        curl -fsSL --retry 3 "https://apps.nextcloud.com/api/v1/platform/$platform/apps.json" \
            | python3 -c '
import json, sys
apps = sys.argv[1:]
for entry in json.load(sys.stdin):
    if entry.get("id") in apps:
        versions = [r["version"] for r in entry.get("releases", [])
                    if not r.get("isNightly") and "-" not in str(r["version"])]
        print(entry["id"], sorted(versions, key=lambda v: [int(p) if p.isdigit() else 0 for p in v.split(".")])[-1:] )
' $appstore
    fi
} | sha256sum | cut -c1-20 | sed 's/^/key-/'
