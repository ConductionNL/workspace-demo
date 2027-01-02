#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Makes sure the central image is on this machine and prints its name:
#
#   base/central-image.sh
#   ghcr.io/conductionnl/workspace-demo-apps:key-0a1b2c3d4e5f6a7b8c9d
#
# The central image is Nextcloud with every app of base/apps.env, the image
# each demo's image is built on (the Dockerfile's central stage). Its tag is
# its input key (base/build-key.sh base), so one build serves every demo
# until base/apps.env, the Dockerfile or an app script changes. It is taken
# from this machine when it is here, else from ghcr.io, else built: the apps
# from source first (base/prebuild-apps.sh base, from the per-app cache).
#
# It writes out/apps-central/image (the name) and out/apps-central/source
# (here, pulled or built), for the Image workflow.
#
# APPS_REPO       the image repository (default ghcr.io/conductionnl/workspace-demo-apps)
# GITHUB_TOKEN    lifts composer's GitHub API limit, as in ./demo build
set -euo pipefail

cd "$(dirname "$0")/.."
repo=${APPS_REPO:-ghcr.io/conductionnl/workspace-demo-apps}
image=$repo:$(base/build-key.sh base)
mkdir -p out/apps-central

if docker image inspect "$image" > /dev/null 2>&1; then
    source=here
elif timeout 1200 docker pull -q "$image" > /dev/null 2>&1; then
    source=pulled
else
    start=$SECONDS
    base/prebuild-apps.sh base >&2
    flags=()
    [ -n "${GITHUB_TOKEN:-}" ] && flags+=(--secret id=github_token,env=GITHUB_TOKEN)
    [ -s "${PROXY_CA_BUNDLE:-/root/.ccr/ca-bundle.crt}" ] && flags+=(--secret "id=proxy_ca,src=${PROXY_CA_BUNDLE:-/root/.ccr/ca-bundle.crt}")
    docker build -f base/Dockerfile --target central "${flags[@]}" -t "$image" . >&2
    echo "Built the central image $image in $(( SECONDS - start )) s." >&2
    source=built
fi
echo "$image" > out/apps-central/image
echo "$source" > out/apps-central/source
echo "$image"
