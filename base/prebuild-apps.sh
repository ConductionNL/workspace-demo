#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Builds the ConductionNL apps of a demo that come from source, before the
# image build, and keeps each build for reuse:
#
#   base/prebuild-apps.sh <demo>
#   base/prebuild-apps.sh base      # the apps of the central image
#
# An app built from one commit with one recipe (base/build-app.sh and the
# build environment in base/Dockerfile) is the same everywhere, so it is
# built once and kept as a small image, <APP_CACHE>:<app>-<commit>-<recipe>,
# which every later build of any demo pulls instead. The apps not in the
# cache build side by side, each in a container of the Dockerfile's buildenv
# stage running base/build-app.sh exactly as the image build would.
#
# It writes out/apps/<app>/ for every app built from source, which the
# Dockerfile's build stage copies instead of building (base/build-app.sh),
# and out/apps/<demo>.refs with an <APP>_REF=<commit> line per app, which
# ./demo build passes on as build arguments so the two agree. For base, the
# apps of base/apps.env, it writes out/apps-central/ and base.refs there,
# which the central-build stage reads: a demo's exception can pin the same
# app at another commit, so the two sets never share a folder.
#
# APP_CACHE        the image repository of the cache (default
#                  ghcr.io/conductionnl/workspace-demo-app-cache); empty: none
# APP_CACHE_PUSH   1: push what was built to APP_CACHE
# APP_BUILD_JOBS   builds at a time (default: by CPUs and memory, 5 GB each)
# DOWNLOAD_CACHE   host folder for the npm and composer download caches
#                  (default ~/.cache/workspace-demo)
# GITHUB_TOKEN     lifts composer's GitHub API limit, as in ./demo build
set -euo pipefail

demo=${1:?usage: base/prebuild-apps.sh <demo>|base}
cd "$(dirname "$0")/.."
out=out/apps
[ "$demo" = base ] && out=out/apps-central
cache_repo=${APP_CACHE-ghcr.io/conductionnl/workspace-demo-app-cache}
downloads=${DOWNLOAD_CACHE:-$HOME/.cache/workspace-demo}
buildenv=workspace-demo-buildenv
mkdir -p "$out" "$downloads/npm" "$downloads/composer"
downloads=$(cd "$downloads" && pwd)

# The recipe: the build environment (everything in the Dockerfile up to the
# build stage) and the build script. Changing either builds every app anew.
# The APPS_IMAGE argument only names the demo stages' base image.
recipe=$( { sed -n '1,/^FROM buildenv AS build$/p' base/Dockerfile | grep -v '^ARG APPS_IMAGE='; cat base/build-app.sh; } | sha256sum | cut -c1-12)

if [ -z "${APP_BUILD_JOBS:-}" ]; then
    mem_gb=$(awk '/^MemTotal:/ { print int($2 / 1048576) }' /proc/meminfo)
    APP_BUILD_JOBS=$(( mem_gb / 5 ))
    (( APP_BUILD_JOBS > $(nproc) )) && APP_BUILD_JOBS=$(nproc)
    (( APP_BUILD_JOBS < 1 )) && APP_BUILD_JOBS=1
fi

pins=$(base/pins.sh "$demo")
refs=$out/$demo.refs
: > "$refs"
sources=()
while read -r app ref; do
    # A demo without exceptions has no pins; <<< still feeds one empty line.
    [ -n "$app" ] || continue
    echo "$(echo "$app" | tr a-z A-Z)_REF=$ref" >> "$refs"
    case "$ref" in v*) ;; *) sources+=("$app=$ref") ;; esac
done <<< "$pins"

group() { [ -n "${GITHUB_ACTIONS:-}" ] && echo "::group::$*" || echo "== $*"; }
endgroup() { [ -n "${GITHUB_ACTIONS:-}" ] && echo "::endgroup::" || true; }

token_file=
cleanup() { [ -n "$token_file" ] && rm -f "$token_file"; rm -rf "$out"/.work-*; }
trap cleanup EXIT

# Puts the cached build of $1 at $2 in place; fails when the cache has none.
fetch() {
    local app=$1 sha=$2 tag="$cache_repo:$1-$2-$recipe" work=$out/.work-$1 cid
    [ -n "$cache_repo" ] || return 1
    docker pull -q "$tag" > /dev/null 2>&1 || return 1
    rm -rf "$work" && mkdir -p "$work"
    cid=$(docker create "$tag" none)
    docker cp -q "$cid:/$app" "$work/" && docker rm "$cid" > /dev/null
    docker rmi "$tag" > /dev/null 2>&1 || true
    [ "$(cat "$work/$app/.built-from-commit")" = "$sha" ] || return 1
    rm -rf "${out:?}/$app" && mv "$work/$app" "$out/$app"
}

# Builds $1 at $2 with base/build-app.sh in the buildenv image.
build() {
    local app=$1 sha=$2 work=$out/.work-$1 start=$SECONDS
    rm -rf "$work" && mkdir -p "$work"
    local mounts=(-v "$PWD/$work:/usr/src/nextcloud/custom_apps"
        -v "$downloads/npm:/cache/npm" -v "$downloads/composer:/cache/composer")
    [ -n "$token_file" ] && mounts+=(-v "$token_file:/run/secrets/github_token:ro")
    # The download caches change where npm and composer keep what they fetch,
    # not what they install. The build leaves its files to the host user.
    if ! docker run --rm "${mounts[@]}" -e npm_config_cache=/cache/npm -e COMPOSER_CACHE_DIR=/cache/composer \
        --entrypoint sh "$buildenv" -c 'build-app.sh "$1" "$2"; status=$?; chown -R "$3" /usr/src/nextcloud/custom_apps; exit $status' \
        sh "$app" "$sha" "$(id -u):$(id -g)" > "$out/$app.log" 2>&1; then
        group "$app $sha: build failed"; tail -n 80 "$out/$app.log"; endgroup
        return 1
    fi
    echo "$app $sha built in $(( SECONDS - start )) s"
    if [ -n "$cache_repo" ] && [ "${APP_CACHE_PUSH:-}" = 1 ]; then
        local tag="$cache_repo:$app-$sha-$recipe"
        if printf 'FROM scratch\nCOPY %s /%s\nLABEL org.opencontainers.image.source=https://github.com/ConductionNL/workspace-demo\n' "$app" "$app" \
                | docker build -q -t "$tag" -f - "$work" > /dev/null \
            && docker push -q "$tag" > /dev/null; then
            echo "$app $sha cached as $tag"
            docker rmi "$tag" > /dev/null 2>&1 || true
        else
            echo "::warning::$app $sha could not be pushed to $cache_repo"
        fi
    fi
    rm -rf "${out:?}/$app" && mv "$work/$app" "$out/$app"
}

# What is here already, then what the cache has, then the rest is built.
start=$SECONDS
missing=()
pids=() names=()
for entry in "${sources[@]}"; do
    app=${entry%%=*} sha=${entry#*=}
    if [ "$(cat "$out/$app/.built-from-commit" 2>/dev/null)" = "$sha" ] \
        && [ "$(cat "$out/$app.recipe" 2>/dev/null)" = "$recipe" ]; then
        echo "$app $sha: already here"
        continue
    fi
    ( fetch "$app" "$sha" ) & pids+=($!) names+=("$entry")
done
for i in "${!pids[@]}"; do
    app=${names[$i]%%=*} sha=${names[$i]#*=}
    if wait "${pids[$i]}"; then
        echo "$recipe" > "$out/$app.recipe"
        echo "$app $sha: from the cache"
    else
        missing+=("${names[$i]}")
    fi
done
echo "Cache lookups done in $(( SECONDS - start )) s; ${#missing[@]} of ${#sources[@]} apps to build."

if [ ${#missing[@]} -gt 0 ]; then
    ca=${PROXY_CA_BUNDLE:-/root/.ccr/ca-bundle.crt}
    ca_flags=()
    [ -s "$ca" ] && ca_flags+=(--secret "id=proxy_ca,src=$ca")
    docker build -q -f base/Dockerfile --target buildenv "${ca_flags[@]}" -t "$buildenv" . > /dev/null
    if [ -n "${GITHUB_TOKEN:-}" ]; then
        token_file=$(mktemp)
        printf '%s' "$GITHUB_TOKEN" > "$token_file"
    fi
    echo "Building ${#missing[@]} apps, $APP_BUILD_JOBS at a time."
    failed=0 running=0
    for entry in "${missing[@]}"; do
        if (( running >= APP_BUILD_JOBS )); then
            wait -n || failed=1
            running=$(( running - 1 ))
        fi
        app=${entry%%=*} sha=${entry#*=}
        ( build "$app" "$sha" && echo "$recipe" > "$out/$app.recipe" ) &
        running=$(( running + 1 ))
    done
    while (( running > 0 )); do
        wait -n || failed=1
        running=$(( running - 1 ))
    done
    # Root in the build containers wrote the download caches.
    docker run --rm -v "$downloads:/cache" --entrypoint chown "$buildenv" -R "$(id -u):$(id -g)" /cache
    if [ "$failed" -ne 0 ]; then
        echo "An app did not build; its log is above and in $out/<app>.log." >&2
        exit 1
    fi
fi
echo "${#missing[@]}" > "$out/$demo.built"
echo "Apps of $demo ready in $(( SECONDS - start )) s."
