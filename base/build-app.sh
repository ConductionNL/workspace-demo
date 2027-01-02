#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Puts one ConductionNL app in custom_apps.
#
#   build-app.sh <app> <ref>
#
# A ref that starts with v is a release: its package is downloaded. Any other
# ref is a commit: the app is built from source the way the release workflow
# builds it (npm ci and npm run build, composer install without dev) and
# assembled with the release's rsync rules, so it holds what the release
# package holds. That lets the demo carry a merged change before the app's
# next release.
set -eu

# The session proxy's CA, when base/Dockerfile installed it (see its buildenv stage).
if [ -f /usr/local/share/ca-certificates/session-proxy-ca.crt ]; then
    export NODE_EXTRA_CA_CERTS=/usr/local/share/ca-certificates/session-proxy-ca.crt
fi

app=$1
ref=$2
cd /usr/src/nextcloud/custom_apps

case "$ref" in
v*)
    curl -fsSL --retry 3 "https://github.com/ConductionNL/$app/releases/download/$ref/$app-${ref#v}.tar.gz" | tar -xz
    ;;
*)
    # Built ahead by base/prebuild-apps.sh from this very commit.
    if [ "$(cat "/prebuilt/$app/.built-from-commit" 2>/dev/null)" = "$ref" ]; then
        cp -a "/prebuilt/$app" "/usr/src/nextcloud/custom_apps/$app"
        echo "$app $ref: prebuilt"
        test -f "/usr/src/nextcloud/custom_apps/$app/appinfo/info.xml"
        exit 0
    fi
    src=/build/$app
    mkdir -p "$src"
    curl -fsSL --retry 3 "https://codeload.github.com/ConductionNL/$app/tar.gz/$ref" \
        | tar -xz --strip-components=1 -C "$src"
    cd "$src"
    # Composer reads GitHub-hosted packages through the GitHub API, which
    # limits anonymous callers hard. CI hands its token in as a build secret.
    if [ -s /run/secrets/github_token ]; then
        COMPOSER_AUTH="{\"github-oauth\":{\"github.com\":\"$(cat /run/secrets/github_token)\"}}"
        export COMPOSER_AUTH
    fi
    # npm ci refuses a lock that a newer npm resolved differently; the
    # install then follows the lock as far as it can.
    npm ci --no-audit --no-fund || npm install --no-audit --no-fund
    NODE_OPTIONS=--max-old-space-size=6144 npm run build
    composer install --no-dev --no-interaction --optimize-autoloader --classmap-authoritative
    # The rules of "Copy files into package directory" in the shared release
    # workflow (ConductionNL/.github, .github/workflows/release.yml), with the
    # extra includes of the app's own release.yml.
    set --
    if [ "$app" = launchpad ]; then
        set -- --include='/data/' --include='/data/demo-seed/***' \
            --include='/data/demo-showcases/***' --include='/data/templates/***'
    fi
    rsync -a "$@" \
        --exclude='/package' --exclude='/.git' --exclude='/.github' --exclude='/.claude' \
        --exclude='/.hydra' --exclude='/.cursor' --exclude='/.vscode' --exclude='/.nextcloud' \
        --exclude='/docker' --exclude='/docker-compose.yml' \
        --include='/docs/' --include='/docs/features.json' --exclude='/docs/*' \
        --exclude='/docusaurus' --exclude='/website' --exclude='/node_modules' \
        --include='/src/' --include='/src/manifest.json' --exclude='/src/*' \
        --exclude='/phpcs-custom-sniffs' --exclude='/resources' --exclude='/tests' \
        --exclude='/data' --exclude='/openspec' \
        --exclude='/package.json' --exclude='/package-lock.json' \
        --exclude='/composer.json' --exclude='/composer.lock' --exclude='/composer-setup.php' \
        --exclude='/phpcs.xml' --exclude='/phpmd.xml' --exclude='/psalm.xml' \
        --exclude='/phpunit.xml' --exclude='/phpunit-unit.xml' \
        --exclude='/.phpunit.cache' --exclude='.phpunit.result.cache' \
        --exclude='/jest.config.js' --exclude='/eslint.config.js' --exclude='/webpack.config.js' \
        --exclude='/tsconfig.json' --exclude='/.babelrc' --exclude='/.eslintrc.js' \
        --exclude='/.prettierrc' --exclude='/stylelint.config.js' --exclude='/.spectral.yml' \
        --exclude='/.gitignore' --exclude='/.gitattributes' --exclude='/.php-cs-fixer.dist.php' \
        --exclude='/.nvmrc' --exclude='/changelog-ci-config.json' --exclude='/coverage.txt' \
        --exclude='/.coverage-baseline' --exclude='/signing-key.key' --exclude='/signing-cert.crt' \
        --exclude='/openapi.json' --exclude='/.phpqa.yml' --exclude='/.grype.yaml' \
        --exclude='/sbom.cdx.json' --exclude='/bom-npm-test.cdx.json' \
        --exclude='/*_ANALYSIS.md' --exclude='/*_FIX.md' --exclude='/*_SUMMARY.md' \
        --exclude='/*_GUIDE.md' --exclude='/CHANGELOG.md' --exclude='/CONTRIBUTING.md' \
        ./ "/usr/src/nextcloud/custom_apps/$app/"
    cd /
    rm -rf "$src"
    echo "$ref" > "/usr/src/nextcloud/custom_apps/$app/.built-from-commit"
    ;;
esac

test -f "/usr/src/nextcloud/custom_apps/$app/appinfo/info.xml"
