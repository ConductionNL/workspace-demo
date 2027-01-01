# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Northwind's OpenProject: the official all-in-one image with the
# openproject-thematiq plugin, and its database installed and seeded in the
# image, like the demo's Nextcloud. Built by ./demo build northwind:
#
#   docker build demos/northwind/openproject -t ghcr.io/conductionnl/workspace-demo-northwind-openproject:local
#
# The official image keeps its database in the volume /var/openproject/pgdata,
# and a volume drops what the build writes there. PGDATA points at a folder
# that is no volume, so the installed database ships with the image and a new
# container starts from it. The container's data goes with the container:
# ./demo down northwind throws it away.

# The release openproject-thematiq is tested on, pinned by digest: the :17 tag moves.
FROM openproject/openproject:17.9.12@sha256:06694bce8d5538e22edc2daa6fca3ccf8d6c5290f4d209e1043e077fa72624d2

# The plugin, at a commit of its main branch.
ARG THEMATIQ_PLUGIN_REF=1b20f5df5c86045d79588fe3f155072869eee544

ENV PGDATA=/var/openproject/demo-pgdata

RUN mkdir -p /app/custom-plugins/openproject-thematiq \
 && curl -fsSL --retry 3 "https://codeload.github.com/ConductionNL/openproject-thematiq/tar.gz/${THEMATIQ_PLUGIN_REF}" \
    | tar -xz --strip-components=1 -C /app/custom-plugins/openproject-thematiq \
 && printf '%s\n' 'group :opf_plugins do' \
    '  gem "openproject-thematiq", path: "/app/custom-plugins/openproject-thematiq"' 'end' > /app/Gemfile.plugins \
 && bundle config unset deployment && bundle install && bundle config set deployment 'true'

COPY install.sh seed.rb /demo/

# Creates the database, runs OpenProject's migrations and seed, then the
# demo's own seed (seed.rb), and stops PostgreSQL again.
RUN /demo/install.sh
