#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Starts the pre-installed demo. On the first start of a container it gives the
# instance its own secret, applies the passwords, language and addresses from
# the environment and registers Keycloak as the OpenID Connect provider. Then
# it runs cron and Apache.
set -eu

cd /usr/src/nextcloud
occ() { setpriv --reuid=www-data --regid=www-data --init-groups php occ "$@"; }
# Every account but admin, one per line.
users() {
    occ user:list --output=json | php -r 'foreach (json_decode(stream_get_contents(STDIN), true) as $id => $name) { if ($id !== "admin") { echo $id, "\n"; } }'
}

if [ ! -f config/secret.config.php ]; then
    php -r 'file_put_contents("config/secret.config.php", "<?php\n\$CONFIG = " . var_export([
        "secret" => base64_encode(random_bytes(48)),
        "passwordsalt" => base64_encode(random_bytes(30)),
    ], true) . ";\n");'
    chown www-data:www-data config/secret.config.php
    chmod 0640 config/secret.config.php
fi

# A service that shares this container's network (OpenProject in Zuiddrecht)
# calls Nextcloud on the port the browser uses, so Apache listens there too.
if [ -n "${NEXTCLOUD_PORT:-}" ] && [ "$NEXTCLOUD_PORT" != 80 ]; then
    echo "Listen $NEXTCLOUD_PORT" > /etc/apache2/conf-enabled/demo-port.conf
fi

if [ ! -f data/.first-start-done ]; then
    if [ -n "${ADMIN_PASSWORD:-}" ] && [ "$ADMIN_PASSWORD" != admin ]; then
        OC_PASS="$ADMIN_PASSWORD" occ user:resetpassword --password-from-env admin
    fi
    if [ -n "${DEMO_PASSWORD:-}" ]; then
        for user in $(users); do
            OC_PASS="$DEMO_PASSWORD" occ user:resetpassword --password-from-env "$user"
        done
    fi
    # The snapshot was seeded in SNAPSHOT_LANGUAGE. Another DEMO_LANGUAGE
    # becomes the default, and accounts that carry the snapshot's language
    # follow it. Each user can still switch in their personal settings.
    snapshot_language=${SNAPSHOT_LANGUAGE:-en}
    if [ "${DEMO_LANGUAGE:-$snapshot_language}" != "$snapshot_language" ]; then
        occ config:system:set default_language --value="$DEMO_LANGUAGE"
        for user in $(users); do
            if [ "$(occ user:setting --default-value= "$user" core lang)" = "$snapshot_language" ]; then
                occ user:setting "$user" core lang "$DEMO_LANGUAGE"
            fi
        done
    fi
    # Registered here and not in the snapshot: user_oidc encrypts the client
    # secret with the instance secret, which is new in every container.
    if [ -n "${OIDC_DISCOVERY_URI:-}" ]; then
        occ user_oidc:provider "${OIDC_PROVIDER:-Keycloak}" \
            --clientid="${OIDC_CLIENT_ID:-nextcloud}" \
            --clientsecret-env=OIDC_CLIENT_SECRET \
            --discoveryuri="$OIDC_DISCOVERY_URI" \
            --scope="openid email profile" \
            --unique-uid=0 \
            --mapping-uid=preferred_username \
            --mapping-display-name=name \
            --mapping-email=email
    fi
    # PortalIQ signs portal sessions with a secret of its own, stored encrypted
    # with the instance secret, so each container makes a new one.
    if occ config:app:get portaliq installed_version > /dev/null 2>&1; then
        occ config:app:set portaliq jwt_signing_secret --sensitive \
            --value="$(php -r 'echo bin2hex(random_bytes(24));')" > /dev/null
    fi
    # Keepiq's certificate authority is left out of the snapshot (its keys are
    # encrypted with the instance secret); its repair step makes a new one.
    if occ config:app:get keepiq installed_version > /dev/null 2>&1; then
        occ maintenance:repair > /dev/null || echo "Keepiq's certificate authority was not created" >&2
    fi
    # The demo's own first start, when it has one (demos/<demo>/image/first-start.php).
    if [ -f /opt/demo/first-start.php ]; then
        setpriv --reuid=www-data --regid=www-data --init-groups php /opt/demo/first-start.php \
            || echo "The demo's first start did not finish; is the database up?" >&2
    fi
    # The calendar events move to today, and every person gets a Mail account
    # on the demo's mail server (MAIL_HOST). Mail encrypts the password with
    # the instance secret, so this cannot be in the snapshot.
    setpriv --reuid=www-data --regid=www-data --init-groups php /opt/demo-base/workday.php first-start \
        || echo "The calendar and mail of the day were not set up." >&2
    touch data/.first-start-done
    # Fetch the mail while Apache starts, so the widgets show it at once.
    if [ -n "${MAIL_HOST:-}" ]; then
        setpriv --reuid=www-data --regid=www-data --init-groups php /opt/demo-base/workday.php mail-sync &
    fi
fi

busybox crond -L /dev/stderr
exec "$@"
