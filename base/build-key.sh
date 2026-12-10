#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Prints the key of everything an image is built from:
#
#   base/build-key.sh base          # the central image, e.g. key-0a1b2c3d4e5f6a7b8c9d
#   base/build-key.sh <demo>        # a demo's images, e.g. key-3f9c0a1b2c4d5e6f7a8b
#
# The central key covers the pins of base/apps.env (base/pins.sh base), the
# Dockerfile and the scripts that put apps in place, and the app store
# releases an APPSTORE_APPS line would fetch today. A demo's key covers the
# central key, the demo's own pins (base/pins.sh, so the <APP>_REF overrides
# in the environment count), the files in base/, demos/<demo>/ and ./demo,
# and its own app store releases. Two builds with the same key make the same
# image, so ./demo build and the Image workflow reuse the images pushed under
# it instead of building them again.
set -euo pipefail

demo=${1:?usage: base/build-key.sh <demo>|base}
cd "$(dirname "$0")/.."

appstore() {
    local appstore
    # shellcheck disable=SC1090
    appstore=$(. "$1"; echo "${APPSTORE_APPS:-}")
    [ -n "$appstore" ] || return 0
    local platform
    platform=$(sed -n 's/^ARG NEXTCLOUD_VERSION=\([0-9.]*\).*/\1/p' base/Dockerfile)
    # shellcheck disable=SC2086
    curl -fsSL --retry 3 --max-time 120 "https://apps.nextcloud.com/api/v1/platform/$platform/apps.json" \
        | python3 -c '
import json, sys
apps = sys.argv[1:]
for entry in json.load(sys.stdin):
    if entry.get("id") in apps:
        versions = [r["version"] for r in entry.get("releases", [])
                    if not r.get("isNightly") and "-" not in str(r["version"])]
        print(entry["id"], sorted(versions, key=lambda v: [int(p) if p.isdigit() else 0 for p in v.split(".")])[-1:] )
' $appstore
}

if [ "$demo" = base ]; then
    {
        base/pins.sh base
        sha256sum base/apps.env base/Dockerfile base/build-app.sh base/build-apps.sh \
            base/install-apps.sh base/appstore-apps.sh
        appstore base/apps.env
    } | sha256sum | cut -c1-20 | sed 's/^/key-/'
    exit 0
fi

{
    echo "central $(base/build-key.sh base)"
    base/pins.sh "$demo"
    git ls-files -z base "demos/$demo" demo | sort -z | xargs -0 sha256sum
    appstore "demos/$demo/apps.env"
} | sha256sum | cut -c1-20 | sed 's/^/key-/'
