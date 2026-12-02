# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Sourced by base/snapshot.sh. Zuiddrecht installs OpenProject next to
# Nextcloud, in the same database server: OpenProject migrates and seeds while
# Nextcloud installs, then openproject/ fills it with the demo users and a
# project, links the two and connects every user ahead of time. All three
# containers share one network namespace, so Nextcloud and OpenProject reach
# each other on the localhost addresses a browser uses with the default ports.

PASSWORD='Zuiddrecht-demo-2026!'
DATABASES="nextcloud openproject"
nc_url=http://localhost:8080
op_url=http://localhost:8081
op=

before_seed() {
    openproject_image=$(sed -n 's/^ *image: \(openproject\/openproject:.*\)$/\1/p' demos/zuiddrecht/compose.yaml)
    docker exec "$pg" psql -q -U nextcloud -d postgres \
        -c "CREATE ROLE openproject LOGIN PASSWORD 'zuiddrecht'" \
        -c "CREATE DATABASE openproject OWNER openproject"
    # Migrating and seeding OpenProject takes minutes; Nextcloud installs meanwhile.
    op=$(docker run -d --network "container:$pg" \
        -e DATABASE_URL=postgres://openproject:zuiddrecht@localhost/openproject \
        -e SECRET_KEY_BASE=snapshot-only -e PORT=8081 \
        -e OPENPROJECT_HOST__NAME=localhost:8081 -e OPENPROJECT_HTTPS=false \
        -e OPENPROJECT_DEFAULT__LANGUAGE=en \
        -e OPENPROJECT_SEED__ADMIN__USER__PASSWORD__RESET=false \
        -e OPENPROJECT_SSRF__PROTECTION__IP__ALLOWLIST=127.0.0.1/32,::1/128 \
        "$openproject_image" bash -c './docker/prod/seeder && exec ./docker/prod/web')
    EXTRA_CONTAINERS=$op
}

after_seed() {
    # Serve Nextcloud on the port OpenProject knows it by.
    docker exec "$nc" sh -c 'echo "Listen 8080" > /etc/apache2/conf-enabled/demo-port.conf && apache2ctl start'
    until docker exec "$nc" curl -fs "$op_url/health_checks/default" >/dev/null 2>&1; do
        if [ "$(docker inspect -f '{{.State.Running}}' "$op")" != true ]; then
            docker logs --tail 50 "$op" >&2
            exit 1
        fi
        sleep 5
    done

    users=$(occ user:list --info --output=json | docker exec -i "$nc" php -r '
        $users = [];
        foreach (json_decode(stream_get_contents(STDIN), true) as $id => $info) {
            // People have an email address; admin and the service accounts of the apps have none.
            if ($id !== "admin" && ($info["email"] ?? "") !== "") {
                $users[] = ["id" => $id, "name" => $info["display_name"], "email" => $info["email"]];
            }
        }
        echo json_encode($users);')
    echo "$users" | docker exec -i "$op" sh -c 'cat > /tmp/users.json'
    docker cp demos/zuiddrecht/snapshot/openproject/seed.rb "$op":/tmp/seed.rb
    docker cp demos/zuiddrecht/snapshot/openproject/tokens.rb "$op":/tmp/tokens.rb
    docker exec "$op" bundle exec rails runner /tmp/seed.rb /tmp/users.json "$PASSWORD"

    docker exec -u www-data "$nc" php /snapshot/openproject/link.php "$nc_url" "$op_url" "$(docker exec "$op" cat /tmp/apikey)"
    logins=$(echo "$users" | docker exec -i "$nc" php -r 'foreach (json_decode(stream_get_contents(STDIN), true) as $u) { echo $u["id"], " "; }')
    # shellcheck disable=SC2086
    docker exec "$op" bundle exec rails runner /tmp/tokens.rb $logins | tail -n 1 \
        | docker exec -i -u www-data "$nc" php /snapshot/openproject/tokens.php

    # The day the snapshot was made; the first start moves the work package dates from it.
    docker exec "$pg" psql -q -U openproject -d openproject \
        -c 'CREATE TABLE zuiddrecht_demo (baked date NOT NULL)' \
        -c 'INSERT INTO zuiddrecht_demo VALUES (current_date)'

    docker exec "$nc" apache2ctl stop
    docker stop "$op" >/dev/null
}
