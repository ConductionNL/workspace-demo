#!/bin/bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Installs OpenProject's database into the image, at image build time. The
# steps are those of the image's own first start (docker/prod/supervisord):
# a PostgreSQL cluster in $PGDATA, the openproject user and database, the
# migrations and OpenProject's seed. Then seed.rb adds Northwind's admin
# password and settings. A container's first start then finds the cluster and
# only checks the migrations.
set -euo pipefail

cd "$APP_PATH"
PGCONF_FILE=/etc/postgresql/$PGVERSION/main/postgresql.conf
SECRET_KEY_BASE=$(openssl rand -hex 64)
export SECRET_KEY_BASE

if [ ! -d "/etc/postgresql/$PGVERSION" ]; then
    pg_createcluster "$PGVERSION" main
    sed -i '/^port =/d; /^data_directory =/d' "$PGCONF_FILE"
    rm -rf "/var/lib/postgresql/$PGVERSION/main"
fi
mkdir -p "$PGDATA"
chown -R postgres:postgres "$PGDATA"
PGBIN=$PGBIN PGDATA=$PGDATA ./docker/prod/postgres-db-init
pg() { su postgres -c "$*"; }
pg "$PGBIN/pg_ctl -w -l /tmp/pg.log -o '-c config_file=$PGCONF_FILE -c data_directory=$PGDATA -c port=5432' -D '$PGDATA' start"
pg "$PGBIN/psql --command \"CREATE USER openproject WITH SUPERUSER PASSWORD 'openproject';\""
pg "$PGBIN/createdb -O openproject openproject"

/etc/init.d/memcached start
./docker/prod/migrate
su app -c "SECRET_KEY_BASE=$SECRET_KEY_BASE $APP_PATH/docker/prod/seeder --skip-migrate"
su app -c "SECRET_KEY_BASE=$SECRET_KEY_BASE bundle exec rails runner /demo/seed.rb"
/etc/init.d/memcached stop || true

pg "$PGBIN/pg_ctl -w -D '$PGDATA' stop"
rm -f /tmp/pg.log
