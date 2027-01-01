#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Installs a demo once and writes the result to out/<demo>: the database as
# SQL and the Nextcloud config, data directory and .htaccess. None of it
# depends on the CPU architecture, so one snapshot feeds amd64 and arm64.
#
#   base/snapshot.sh <demo>
#
# It builds the image's `apps` stage, starts PostgreSQL and a Nextcloud
# container that shares its network namespace (so the database is on
# localhost), installs Nextcloud and runs demos/<demo>/snapshot/seed.sh inside
# it. demos/<demo>/snapshot/hooks.sh sets the demo password and may define
# before_seed and after_seed, which run here on the host.
#
# BUILD_FLAGS: extra flags for docker build, such as --build-arg THEMATIQ_REF=...
# and --secret id=github_token,env=GITHUB_TOKEN. KEEP=1 leaves the containers
# running after a failure, to look inside.
set -eu

demo=${1:?usage: base/snapshot.sh <demo>}
cd "$(dirname "$0")/.."
dir=demos/$demo
out=out/$demo
[ -f "$dir/apps.env" ] || { echo "No demo $demo in demos/" >&2; exit 2; }

PASSWORD=
DATABASES=nextcloud
before_seed() { :; }
after_seed() { :; }
# shellcheck disable=SC1090
. "$dir/snapshot/hooks.sh"

pg=
nc=
av=
cleanup() {
    status=$?
    if [ $status -ne 0 ] && [ "${KEEP:-}" = 1 ]; then
        echo "Kept: pg=$pg nc=$nc av=$av ${EXTRA_CONTAINERS:-}" >&2
        return
    fi
    # shellcheck disable=SC2086
    docker rm -f $pg $nc $av ${EXTRA_CONTAINERS:-} >/dev/null 2>&1 || true
}
trap cleanup EXIT

occ() { docker exec -u www-data "$nc" php occ "$@"; }
psql_nc() { docker exec -i "$pg" psql -q -v ON_ERROR_STOP=1 -U nextcloud -d nextcloud "$@"; }

# Large example sets (the business set) write many objects in one transaction;
# PostgreSQL's default of 64 locks per transaction aborts them.
pg=$(docker run -d -e POSTGRES_DB=nextcloud -e POSTGRES_USER=nextcloud \
    -e POSTGRES_PASSWORD="$demo" postgres:17-alpine -c max_locks_per_transaction=1024)
# OpenRegister refuses every file until a virus scanner answers, so the
# example sets' documents need one during the seed: a ClamAV next to the
# build's Nextcloud (same network, localhost), started now so it loads its
# signatures while the image builds. The stack's own ClamAV
# (base/compose.yaml) takes over after the seed.
# A demo without an APPS line carries every app of the central image.
if grep -q files_antivirus "$dir/apps.env" || ! grep -q '^APPS=' "$dir/apps.env"; then
    av=$(docker run -d --network "container:$pg" clamav/clamav:1.4.7)
fi
until docker exec "$pg" pg_isready -q -h localhost -U nextcloud -d nextcloud; do sleep 1; done

before_seed

# The database, the scanner and before_seed's services start while this builds.
mkdir -p out/apps
# shellcheck disable=SC2086
docker build -f base/Dockerfile --build-arg DEMO="$demo" --target apps ${BUILD_FLAGS:-} \
    -t "workspace-demo-$demo-apps" .

nc=$(docker create --network "container:$pg" --entrypoint sleep "workspace-demo-$demo-apps" infinity)
docker cp "$dir/snapshot/." "$nc":/snapshot/
docker start "$nc" >/dev/null
docker exec -u www-data "$nc" php occ maintenance:install -n \
    --database=pgsql --database-host=localhost --database-name=nextcloud \
    --database-user=nextcloud --database-pass="$demo" \
    --admin-user=admin --admin-pass=admin \
    --data-dir=/usr/src/nextcloud/data
scanner=no
if docker exec "$nc" test -d /usr/src/nextcloud/custom_apps/files_antivirus; then
    [ -n "$av" ] || av=$(docker run -d --network "container:$pg" clamav/clamav:1.4.7)
    for _ in $(seq 120); do
        docker exec "$av" clamdcheck.sh > /dev/null 2>&1 && scanner=yes && break
        sleep 5
    done
    occ app:enable files_antivirus
    occ config:app:set files_antivirus av_mode --value=daemon
    occ config:app:set files_antivirus av_host --value=localhost
    occ config:app:set files_antivirus av_port --value=3310
    occ config:app:set files_antivirus av_infected_action --value=delete
    echo "Virus scanner for the seed: $scanner" >&2
fi
docker exec "$nc" sh /snapshot/seed.sh "$PASSWORD"
if docker exec "$nc" test -d /usr/src/nextcloud/custom_apps/files_antivirus; then
    occ config:app:set files_antivirus av_host --value=clamav
fi

after_seed

# Values encrypted with the instance secret would be unreadable once a
# container picks its own secret. The notifications app makes new Web Push
# keys, and OpenRegister starts a new audit chain without its tenant keys.
occ config:app:delete notifications webpush_vapid_pubkey
occ config:app:delete notifications webpush_vapid_privkey
occ config:app:delete openregister audit_chain_keyed_from
# Decidiq (in the KVK demo) writes this key on install, encrypted the same way,
# and makes a new one on first use. Without Decidiq the delete changes nothing.
occ config:app:delete decidiq voter_token_secret
# Contacts caches the federated address books it found, encrypted the same
# way, and fills the cache again on its next run.
occ config:app:delete contacts federations_cache
# PortalIQ makes its session signing secret on install, encrypted the same
# way; the first start of a container makes a new one (base/entrypoint.sh).
occ config:app:delete portaliq jwt_signing_secret
# A demo without OpenRegister (Northwind) has neither table, so each delete
# runs only when its table exists.
psql_nc -c "DO \$\$ BEGIN IF to_regclass('oc_openregister_tenant_keys') IS NOT NULL THEN DELETE FROM oc_openregister_tenant_keys; END IF; END \$\$"
# Dossiq registers two API consumers for its development and test clients,
# with credentials encrypted the same way. The demos do not use them.
psql_nc -c "DO \$\$ BEGIN IF to_regclass('oc_openregister_consumers') IS NOT NULL THEN DELETE FROM oc_openregister_consumers WHERE name IN ('procest-admin', 'procest-limited'); END IF; END \$\$"
# Keepiq creates its certificate authority on install, with the private keys
# encrypted the same way; a container with an empty table bootstraps its own.
psql_nc -c "DO \$\$ BEGIN IF to_regclass('oc_keepiq_ca_certs') IS NOT NULL THEN DELETE FROM oc_keepiq_ca_certs; END IF; END \$\$"
# A user made with an email address gets a welcome mail with a password reset
# token, encrypted the same way; a snapshot needs no reset tokens.
psql_nc -c "DELETE FROM oc_preferences WHERE appid = 'core' AND configkey = 'lostpassword'"
occ maintenance:update:htaccess
# The running stack reaches the database by its service name.
occ config:system:set dbhost --value=db

rm -rf "$out"
mkdir -p "$out"
docker cp "$nc":/usr/src/nextcloud/config/config.php "$out/config.php"
docker cp "$nc":/usr/src/nextcloud/data "$out/data"
rm -f "$out/data/nextcloud.log"
docker cp "$nc":/usr/src/nextcloud/.htaccess "$out/.htaccess"
{
    docker exec "$pg" pg_dumpall -U nextcloud --roles-only | grep -vx 'CREATE ROLE nextcloud;'
    for database in $DATABASES; do
        docker exec "$pg" pg_dump -U nextcloud --create "$database"
    done
} > "$out/db.sql"

if grep -q -E 'Encryption\$|\|[0-9a-f]{32}\|[0-9a-f]{128}\|[0-9]' "$out/db.sql"; then
    echo "The snapshot holds values encrypted with the instance secret:" >&2
    grep -n -E 'Encryption\$|\|[0-9a-f]{32}\|[0-9a-f]{128}\|[0-9]' "$out/db.sql" | cut -c1-200 | head >&2
    exit 1
fi
echo "Snapshot written to $out."
