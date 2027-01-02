# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# One Dockerfile for every demo. DEMO picks the folder under demos/: its
# apps.env says which apps go in and at which version, its image/ folder adds
# the demo's own files. The build context is the repository root.
#
#   ./demo build <demo>     # snapshot first, then both images
#
# By hand, after base/snapshot.sh <demo> has written out/<demo>/:
#
#   docker build -f base/Dockerfile --build-arg DEMO=zuiddrecht --target db \
#       -t ghcr.io/conductionnl/workspace-demo-zuiddrecht-db .
#   docker build -f base/Dockerfile --build-arg DEMO=zuiddrecht \
#       -t ghcr.io/conductionnl/workspace-demo-zuiddrecht .

ARG NEXTCLOUD_VERSION=35.0.4-apache
ARG APPS_IMAGE=ghcr.io/conductionnl/workspace-demo-apps:latest

FROM --platform=$BUILDPLATFORM node:22.23.5-bookworm-slim AS node
FROM --platform=$BUILDPLATFORM composer:2.11.3 AS composer

# Puts the ConductionNL apps of the demo in place: a release package, or a
# commit built from source (build-app.sh). What it makes is the same on every
# CPU, so it runs once, on the platform of the builder.
FROM --platform=$BUILDPLATFORM nextcloud:${NEXTCLOUD_VERSION} AS buildenv

COPY --from=composer /usr/bin/composer /usr/local/bin/composer
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules

# A cloud session reaches the internet through a proxy with its own CA
# (./demo build passes the bundle as the optional secret proxy_ca). When the
# secret is there, the CA is installed for curl, git and composer, and node
# reads it through NODE_EXTRA_CA_CERTS (set by build-app.sh, and here for npm).
# Without the secret (CI, a laptop) nothing is installed. This stage only builds
# the apps, it is not part of any image that ships.
RUN --mount=type=secret,id=proxy_ca \
    set -eux; \
    ca=/usr/local/share/ca-certificates/session-proxy-ca.crt; \
    if [ -s /run/secrets/proxy_ca ]; then \
        cp /run/secrets/proxy_ca "$ca"; \
        update-ca-certificates; \
        export NODE_EXTRA_CA_CERTS="$ca"; \
    fi; \
    apt-get update; \
    apt-get install -y --no-install-recommends git unzip patch python3 make g++; \
    rm -rf /var/lib/apt/lists/*; \
    ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm; \
    ln -s /usr/local/lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx; \
    npm install -g npm@11

ENV COMPOSER_ALLOW_SUPERUSER=1
COPY --chmod=0755 base/build-app.sh base/build-apps.sh /usr/local/bin/

# base/prebuild-apps.sh runs base/build-app.sh in this stage, one container per
# app, and leaves the results in out/apps/, which the build stage copies.
FROM buildenv AS build

ARG DEMO
# A pin given as a build argument wins over apps.env: a commit or branch, or
# v<version> for a release. It builds that app for this demo, on top of the
# central image.
ARG THEMATIQ_REF
ARG LAUNCHPAD_REF
ARG OPENREGISTER_REF
ARG DOSSIQ_REF
ARG PIPELINQ_REF
ARG OPENCATALOGI_REF
ARG LEARNIQ_REF
ARG DECIDIQ_REF
ARG PORTALIQ_REF
ARG BUILDIQ_REF
ARG SHILLINQ_REF
ARG HUMANIQ_REF
ARG PLANNINQ_REF
# Only the demo's exceptions: the apps whose pin differs from base/apps.env.
COPY demos/${DEMO}/apps.env /apps.env
RUN --mount=type=secret,id=github_token --mount=type=bind,source=out/apps,target=/prebuilt \
    build-apps.sh /apps.env

# The central image, ghcr.io/conductionnl/workspace-demo-apps: Nextcloud with
# every app of base/apps.env, shared by all demos. Its ConductionNL apps come
# from out/apps-central/, which base/prebuild-apps.sh base fills, at the
# commits it resolved (base.refs).
FROM buildenv AS central-build

COPY base/apps.env /apps.env
RUN --mount=type=secret,id=github_token --mount=type=bind,source=out/apps-central,target=/prebuilt \
    build-apps.sh /apps.env /prebuilt/base.refs

FROM nextcloud:${NEXTCLOUD_VERSION} AS central

ARG NEXTCLOUD_VERSION
COPY --chmod=0755 base/appstore-apps.sh base/install-apps.sh /usr/local/bin/
COPY base/apps.env /opt/demo-base/apps.env
# Every app is owned by www-data in the layer that writes it. A later
# chown -R would copy all of custom_apps into a layer of its own: on 24 Dec
# 2026 that layer was 687 MB compressed, the largest of the image.
RUN set -eux; \
    install-apps.sh /opt/demo-base/apps.env "${NEXTCLOUD_VERSION%%-*}"; \
    chown -R www-data:www-data /usr/src/nextcloud/custom_apps
COPY --from=central-build --chown=www-data:www-data /usr/src/nextcloud/custom_apps/ /usr/src/nextcloud/custom_apps/

# Nextcloud is served from /usr/src/nextcloud, on every port Apache listens on.
RUN set -eux; \
    chown www-data:www-data /usr/src/nextcloud/config /usr/src/nextcloud/data /usr/src/nextcloud/.htaccess; \
    sed -i 's#/var/www/html#/usr/src/nextcloud#' \
        /etc/apache2/sites-available/000-default.conf /var/spool/cron/crontabs/www-data; \
    sed -i 's#<VirtualHost \*:80>#<VirtualHost *:*>#' /etc/apache2/sites-available/000-default.conf

LABEL org.opencontainers.image.source="https://github.com/ConductionNL/workspace-demo" \
      org.opencontainers.image.description="Nextcloud with the apps every workspace demo starts from, not installed" \
      org.opencontainers.image.licenses="EUPL-1.2"

# The demo's other Nextcloud apps (RELEASE_APPS, RELEASE_URLS, APPSTORE_APPS
# in its apps.env), apart, so they replace the central copy as a whole.
FROM nextcloud:${NEXTCLOUD_VERSION} AS extras

ARG DEMO
ARG NEXTCLOUD_VERSION
COPY --chmod=0755 base/appstore-apps.sh base/install-apps.sh /usr/local/bin/
COPY demos/${DEMO}/apps.env /apps.env
RUN install-apps.sh /apps.env "${NEXTCLOUD_VERSION%%-*}"

# The demo: the central image (APPS_IMAGE, see ./demo build), without the
# central apps the demo does not carry (APPS), with its exceptions in their
# place. Only what changes is written, so the central layers stay shared.
FROM ${APPS_IMAGE} AS apps

ARG DEMO
COPY demos/${DEMO}/apps.env /apps.env
RUN --mount=type=bind,from=extras,source=/usr/src/nextcloud/custom_apps,target=/extras \
    --mount=type=bind,from=build,source=/usr/src/nextcloud/custom_apps,target=/built \
    set -eu; \
    . /apps.env; \
    cd /usr/src/nextcloud/custom_apps; \
    for app in *; do \
        if [ -e "/extras/$app" ] || [ -e "/built/$app" ]; then rm -rf "$app"; continue; fi; \
        if [ -n "${APPS:-}" ]; then \
            case " $(echo $APPS) " in *" $app "*) ;; *) rm -rf "$app" ;; esac; \
        fi; \
    done
COPY --from=extras --chown=www-data:www-data /usr/src/nextcloud/custom_apps/ /usr/src/nextcloud/custom_apps/
COPY --from=build --chown=www-data:www-data /usr/src/nextcloud/custom_apps/ /usr/src/nextcloud/custom_apps/
COPY demos/${DEMO}/image/ /opt/demo/
# The calendar, weather and mail of the day (base/workday.php), for the seed
# and the first start.
COPY base/workday.php /opt/demo-base/workday.php

# The demo's own config (*.config.php) and Apache rules (apache.conf) go next
# to the shared ones.
RUN set -eux; \
    . /apps.env; \
    cd /usr/src/nextcloud/custom_apps; \
    for app in ${APPS:-}; do test -f "$app/appinfo/info.xml"; done; \
    for file in ${REQUIRED_FILES:-}; do test -e "$file"; done; \
    for config in /opt/demo/*.config.php; do \
        [ -e "$config" ] && cp "$config" /usr/src/nextcloud/config/; \
    done; \
    if [ -f /opt/demo/apache.conf ]; then cp /opt/demo/apache.conf /etc/apache2/conf-enabled/demo-routes.conf; fi

COPY base/apache.conf /etc/apache2/conf-enabled/demo.conf
COPY base/demo.config.php /usr/src/nextcloud/config/
COPY --chmod=0755 base/entrypoint.sh /demo-entrypoint.sh

WORKDIR /usr/src/nextcloud
ENTRYPOINT ["/demo-entrypoint.sh"]
CMD ["apache2-foreground"]

LABEL org.opencontainers.image.source="https://github.com/ConductionNL/workspace-demo" \
      org.opencontainers.image.licenses="EUPL-1.2"

# The database with the demo restored into a data directory outside the
# image's volume, so a new container starts on it at once. Restoring per
# architecture keeps the data directory native to each platform.
FROM postgres:17-alpine AS db

ARG DEMO
ENV PGDATA=/var/lib/postgresql/seed

COPY out/${DEMO}/db.sql /tmp/db.sql
RUN set -eux; \
    install -d -o postgres -g postgres -m 0700 "$PGDATA"; \
    gosu postgres initdb --username=nextcloud --auth-local=trust --auth-host=scram-sha-256 >/dev/null; \
    echo 'host all all all scram-sha-256' >> "$PGDATA/pg_hba.conf"; \
    echo 'max_locks_per_transaction = 1024' >> "$PGDATA/postgresql.conf"; \
    gosu postgres pg_ctl -w -o "-c listen_addresses=''" start; \
    gosu postgres psql -q -v ON_ERROR_STOP=1 -U nextcloud -d postgres -f /tmp/db.sql >/dev/null; \
    gosu postgres pg_ctl -w -m fast stop; \
    rm /tmp/db.sql

LABEL org.opencontainers.image.source="https://github.com/ConductionNL/workspace-demo" \
      org.opencontainers.image.description="Database of a workspace demo, with the demo loaded" \
      org.opencontainers.image.licenses="EUPL-1.2"

FROM apps AS nextcloud

# Nextcloud with twenty apps (OpenRegister's vendor tree among them) holds far
# more than the image's 10000 opcache slots and 128 MB, so PHP kept compiling.
ENV PHP_OPCACHE_MEMORY_CONSUMPTION=512 PHP_MEMORY_LIMIT=1G
RUN { echo 'opcache.max_accelerated_files=60000'; echo 'opcache.interned_strings_buffer=64'; } \
    > /usr/local/etc/php/conf.d/zz-demo-opcache.ini

ARG DEMO
COPY --chown=www-data:www-data out/${DEMO}/config.php /usr/src/nextcloud/config/config.php
COPY --chown=www-data:www-data out/${DEMO}/data/ /usr/src/nextcloud/data/
COPY --chown=www-data:www-data out/${DEMO}/.htaccess /usr/src/nextcloud/.htaccess
RUN rm /usr/src/nextcloud/config/CAN_INSTALL

LABEL org.opencontainers.image.description="Nextcloud workspace demo, installed and seeded, see https://github.com/ConductionNL/workspace-demo"
