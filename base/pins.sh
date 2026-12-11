#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Prints the ConductionNL apps a build puts in place with the ref each is
# built from, one line per app:
#
#   base/pins.sh base       # the central image, base/apps.env
#   base/pins.sh <demo>     # the demo's exceptions on top of it
#   openregister 7ee61dce5101d1f43a4493b44bc7fd66920fd420
#   thematiq v1.2.55-unstable.20261201170057
#
# The same rules as base/build-apps.sh: an app with an <APP>_REF or
# <APP>_VERSION in the file is built, an <APP>_REF in the environment wins
# over the file and, for a demo, adds that app to its exceptions; a ref wins
# over a version, and v<version> is a release package. The environment never
# changes the central image. A branch, tag or short commit is resolved to its full commit, so
# the line names exactly what gets built.
set -euo pipefail

demo=${1:?usage: base/pins.sh <demo>|base}
cd "$(dirname "$0")/.."
env_file=demos/$demo/apps.env
# Only an app pinned in base/apps.env or the demo's file can be overridden:
# CI sets GITHUB_REF and friends, which are not apps.
pinned=(base/apps.env)
[ -f "$env_file" ] && pinned+=("$env_file")
known=$(grep -ohE '^[A-Z]+_(REF|VERSION)=' "${pinned[@]}" | sed -E 's/_(REF|VERSION)=$//' | sort -u | paste -sd'|' -)
overrides=$(env | grep -E "^(${known:-NONE})_REF=." || true)
if [ "$demo" = base ]; then
    env_file=base/apps.env overrides=
fi
[ -f "$env_file" ] || { echo "No demo $demo in demos/" >&2; exit 2; }

# shellcheck disable=SC1090
. "$env_file"
while IFS='=' read -r var value; do
    [ -n "$var" ] && printf -v "$var" '%s' "$value"
done <<< "$overrides"

resolve() {
    local app=$1 ref=$2 sha=''
    if [[ $ref =~ ^[0-9a-f]{40}$ ]]; then
        echo "$ref"
        return
    fi
    local refs
    refs=$(git ls-remote "https://github.com/ConductionNL/$app" "refs/heads/$ref" "refs/tags/$ref" "refs/tags/$ref^{}")
    # A branch first; for an annotated tag, the commit it points to.
    sha=$(awk -v r="refs/heads/$ref" '$2 == r { print $1 }' <<< "$refs")
    [ -n "$sha" ] || sha=$(awk -v r="refs/tags/$ref^{}" '$2 == r { print $1 }' <<< "$refs")
    [ -n "$sha" ] || sha=$(awk -v r="refs/tags/$ref" '$2 == r { print $1 }' <<< "$refs")
    if [ -z "$sha" ] && [[ $ref =~ ^[0-9a-f]{7,39}$ ]]; then
        local auth=()
        [ -n "${GITHUB_TOKEN:-}" ] && auth=(-H "Authorization: Bearer $GITHUB_TOKEN")
        sha=$(curl -fsSL "${auth[@]}" "https://api.github.com/repos/ConductionNL/$app/commits/$ref" \
            | sed -n 's/^  "sha": "\([0-9a-f]\{40\}\)",$/\1/p' | head -n 1)
    fi
    if [ -z "$sha" ]; then
        echo "Cannot resolve $app $ref to a commit" >&2
        return 1
    fi
    echo "$sha"
}

apps=$(
    grep -oE '^[A-Z]+_(REF|VERSION)=' "$env_file" | sed -E 's/_(REF|VERSION)=$//'
    printf '%s\n' "$overrides" | sed -nE 's/^([A-Z]+)_REF=.*/\1/p'
)
for app in $(tr A-Z a-z <<< "$apps" | awk 'NF && !seen[$0]++'); do
    var=$(echo "$app" | tr a-z A-Z)
    ref_var=${var}_REF version_var=${var}_VERSION
    ref=${!ref_var:-} version=${!version_var:-}
    if [ -z "$ref" ] && [ -z "$version" ]; then
        echo "$app has neither ${var}_REF nor ${var}_VERSION in $env_file" >&2
        exit 1
    fi
    ref=${ref:-v$version}
    case "$ref" in
    v*) echo "$app $ref" ;;
    *) echo "$app $(resolve "$app" "$ref")" ;;
    esac
done
